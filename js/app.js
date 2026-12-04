/* AGAP Web — single-page app built from the Figma "WEB PAGE" designs.
   Runs from a plain folder (double-click index.html) — no server or internet needed. */
(function () {
  'use strict';

  /* ---------------- helpers ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtShort = d => { const [, m, day] = d.split('-'); return MONTHS[+m - 1] + ' ' + day; };              // Nov 11
  const fmtLong = d => { const [y, m, day] = d.split('-'); return day + ' ' + MONTHS[+m - 1] + ' ' + y; };       // 11 Nov 2026
  const fmtNice = d => { const [y, m, day] = d.split('-'); return MONTHS[+m - 1] + ' ' + day + ', ' + y; };      // Nov 11, 2026
  const kg = n => (n == null ? '—' : Number(n).toFixed(1));
  const fmtInt = n => Math.round(n).toLocaleString('en-US');
  const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const monthKey = iso => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'][+iso.slice(5, 7) - 1];
  /* Monday–Sunday weeks, newest first (wk0 = this week); shared by the Dashboard chart and weekly reports */
  const WEEKS = (() => {
    const t = new Date(TODAY + 'T00:00:00'), mon = new Date(t); mon.setDate(t.getDate() - (t.getDay() + 6) % 7);
    const out = [];
    for (let i = 0; i < 5; i++) {
      const a = new Date(mon); a.setDate(mon.getDate() - 7 * i); const b = new Date(a); b.setDate(a.getDate() + 6);
      const short = MONTHS[a.getMonth()] + ' ' + a.getDate() + '–' + (a.getMonth() === b.getMonth() ? '' : MONTHS[b.getMonth()] + ' ') + b.getDate();
      out.push({ key: 'wk' + i, from: isoOf(a), to: isoOf(b), short, label: short.replace('–', ' – ') + ', ' + b.getFullYear() });
    }
    return out;
  })();
  const FIRST_RECORD = BATCHES.reduce((m, b) => b.date < m ? b.date : m, TODAY);
  /* spreadsheet apps run cells that start with = + - @ as formulas; prefix them so they stay text */
  const csvSafe = v => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v);
  /* tooltips may only use <b> and <br>; everything else is shown as plain text */
  const safeTip = raw => esc(raw).replace(/&lt;(\/?)b&gt;/g, '<$1b>').replace(/&lt;br&gt;/g, '<br>');
  const genPw = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; const a = new Uint32Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return Array.from(a, x => c[x % c.length]).join(''); };
  const local = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const durMin = s => { const m = /(\d+) h (\d+) m/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  const normPhone = v => { let d = String(v || '').replace(/[^\d+]/g, ''); if (d.startsWith('+63')) d = '0' + d.slice(3); else if (d.startsWith('63') && d.length === 12) d = '0' + d.slice(2); return d; };
  const validPhone = v => /^09\d{9}$/.test(v);
  const fmtPhone = p => (p && p.length === 11 ? p.slice(0, 4) + ' ' + p.slice(4, 7) + ' ' + p.slice(7) : p || '');
  const SRC_LABEL = { app: 'Phone app', machine: 'Machine' };
  const srcCell = b => b.src === 'machine' ? '<span class="src-tag machine">Machine</span>' : '<span class="src-tag app">Phone app</span>';
  const statusIcon = s => ({ Running: '↻', Completed: '✓', Stopped: '■' }[s] || '');
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  function download(filename, rows) {
    const csv = rows.map(r => r.map(c => { const s = String(c == null ? '' : csvSafe(c)); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
    saveBlob(filename, new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  }

  function saveBlob(filename, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  let toastTimer;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ---------------- state ---------------- */
  const S = {
    session: store.get('agap.session'),
    admin: store.get('agap.admin') || Object.assign({}, ADMIN),
    members: store.get('agap.members') || MEMBERS.map(a => Object.assign({}, a)),
    password: store.get('agap.password') || DEMO_PASSWORD,
    login: { attempts: 0, lockedUntil: local.get('agap.lock') || 0, error: '', notice: '', loading: false, showPw: false, id: ADMIN.username, pw: '' },
    reset: null,
    lastReport: store.get('agap.lastReport'),
    notifRead: false,
    pop: null,            // 'notif' | 'menu' | null
    overlay: null,        // { type, ... }
    dev: { q: '', status: 'all', samahan: 'all', view: 'cards', page: 1, loading: false },
    bh: { q: '', range: 'all', samahan: 'all', device: 'all', operator: 'all', src: 'all', fish: 'all', power: 'all', status: 'all', sort: 'id', dir: -1, page: 1 },
    rep: { type: 'monthly', range: 'nov', from: '2026-11-01', to: TODAY, samahan: 'all', device: 'all', operator: 'all', src: 'all', fish: 'all', power: 'all', fmt: 'pdf', generating: false, progress: 0, showAll: false },
    mon: { q: '', samahan: 'all', fish: 'all', loading: false },
    fishTypes: (store.get('agap.fish') || FISH_TYPES.map(f => Object.assign({}, f))).map((f, i) => Object.assign({ color: FISH_PALETTE[i % FISH_PALETTE.length] }, f)),
    fishRen: store.get('agap.fishRen') || {},
    acc: { q: '', samahan: 'all', status: 'all' },
    fish: { metric: 'batches', samahan: 'all', table: false }
  };
  Object.keys(S.fishRen).forEach(old => { BATCHES.forEach(b => { if (b.fish === old) b.fish = S.fishRen[old]; }); DEVICES.forEach(d => { if (d.run && d.run.fish === old) d.run.fish = S.fishRen[old]; }); });
  if (S.password === DEMO_PASSWORD) S.login.pw = DEMO_PASSWORD;
  if (S.login.lockedUntil > Date.now()) { S.login.error = 'Too many attempts. Try again in 1 minute.'; setTimeout(() => { S.login.error = ''; if (!S.session) render(); }, S.login.lockedUntil - Date.now() + 100); }
  const saveMembers = () => store.set('agap.members', S.members);
  const saveAdmin = () => store.set('agap.admin', S.admin);

  /* ---------------- router ---------------- */
  function parseHash() {
    const h = location.hash.replace(/^#/, '') || '/dashboard';
    const [path, qs] = h.split('?');
    const query = {};
    (qs || '').split('&').filter(Boolean).forEach(p => { const [k, v] = p.split('='); query[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
    return { parts: path.split('/').filter(Boolean), query };
  }
  const go = h => { if (location.hash === h) render(); else location.hash = h; };

  const PUBLIC = ['login', 'forgot', 'reset', 'reset-sent', 'expired'];

  let lastRoute = null;
  function render() {
    const { parts, query } = parseHash();
    const routeKey = parts.join('/') + '?' + (query.tab || '');
    const page = parts[0] || 'dashboard';
    hideTip();
    if (!S.session && !PUBLIC.includes(page)) { location.replace('#/login'); return; }
    if (S.session && PUBLIC.includes(page)) { location.replace('#/dashboard'); return; }
    const app = $('#app');
    if (PUBLIC.includes(page)) { app.innerHTML = renderAuth(page); document.title = 'Sign in · AGAP Web'; focusFirst(); lastRoute = routeKey; return; }

    // apply query shortcuts (from dashboard tiles / notifications / device drawer)
    if (page === 'batches') { location.replace('#/reports'); return; }
    if (page === 'devices' && query.status) { S.dev.status = query.status; S.dev.page = 1; }
    if (page === 'reports' && !parts[1] && !query.tab) {
      const linked = query.device || query.status || query.range;
      if (linked) { Object.assign(S.bh, { q: '', range: query.range || 'all', samahan: 'all', device: query.device || 'all', operator: 'all', src: 'all', fish: 'all', power: 'all', status: query.status || 'all', page: 1 }); S.bh.fromLink = true; }
      else if (S.bh.fromLink && lastRoute && !lastRoute.startsWith('reports')) { Object.assign(S.bh, { range: 'all', device: 'all', status: 'all', page: 1 }); S.bh.fromLink = false; }
    }
    if (page === 'devices' && query.open) S.overlay = { type: 'device', id: query.open };
    if (page === 'accounts') { location.replace('#/members'); return; }

    let title = 'Dashboard', body = '', nav = 'dashboard';
    switch (page) {
      case 'dashboard': body = pageDashboard(); break;
      case 'devices': title = 'Devices'; nav = 'devices'; body = pageDevices(); break;
      case 'monitoring': title = 'Batch Monitoring'; nav = 'monitoring'; body = pageMonitoring(); break;
      case 'batch': { const bb = BATCHES.find(x => x.id === parts[1]); title = 'Batch Details'; nav = bb && bb.status === 'Running' ? 'monitoring' : 'reports'; body = pageBatch(parts[1]); break; }
      case 'reports': title = 'Reports'; nav = 'reports';
        if (parts[1] === 'preview' && !S.lastReport) { location.replace('#/reports?tab=generate'); toast('Generate a report first to see its preview.'); return; }
        body = parts[1] === 'preview' ? pageReportPreview() : pageReports(query.tab); break;
      case 'fish': title = 'Fish types'; nav = 'fish'; body = pageFish(); break;
      case 'members': title = 'Members'; nav = 'members'; body = pageMembers(); break;
      case 'profile': title = 'My profile'; nav = ''; body = pageProfile(); break;
      default: title = 'Page not found'; nav = ''; body = `<div class="card empty" style="margin-top:24px"><b>Page not found</b>The address “${esc(location.hash)}” doesn’t match any page.<br><br><a class="btn btn-primary" href="#/dashboard">Go to Dashboard</a></div>`;
    }
    document.title = title + ' · AGAP Web';
    app.innerHTML = shell(title, nav, body);
    renderOverlay();
    if (routeKey !== lastRoute) window.scrollTo(0, 0);
    lastRoute = routeKey;
  }

  function focusFirst() { const el = $('#app input:not([type=hidden])'); if (el && window.innerWidth > 900) el.focus(); }

  /* ---------------- shell ---------------- */
  const logo = (size) => `<span class="logo"><img class="logo-img" src="assets/logo.png" alt="AGAP logo" width="44" height="44"><span class="wordmark"${size ? ` style="font-size:${size}px"` : ''}>AGAP</span><span class="web">WEB</span></span>`;

  function navLinks(active) {
    const items = [['dashboard', '#/dashboard', 'Dashboard', 'dashboard'], ['devices', '#/devices', 'Devices', 'devices'], ['monitoring', '#/monitoring', 'Batch Monitoring', 'pulse'], ['reports', '#/reports', 'Reports', 'reports'], ['fish', '#/fish', 'Fish types', 'fishNav'], ['members', '#/members', 'Members', 'users']];
    const link = ([k, h, l, ic]) => `<a href="${h}" class="${active === k ? 'active' : ''}" ${active === k ? 'aria-current="page"' : ''}>${ICONS[ic]}<span>${l}</span></a>`;
    const groups = [['Monitoring', items.slice(0, 3)], ['Records', items.slice(3, 5)], ['Administration', items.slice(5)]];
    return groups.map(([g, list]) => `<div class="nav-group"><span class="nav-label">${g}</span>${list.map(link).join('')}</div>`).join('');
  }

  function shell(title, nav, body) {
    const u = S.admin;
    return `
<div class="shell">
  <aside class="sidebar" aria-label="Main navigation">
    ${logo()}
    <div class="office">OFFICE OF AGRICULTURE</div>
    <nav class="nav">${navLinks(nav)}</nav>
    <div class="notice">${ICONS.help}<b>Monitoring access</b><span>No machine controls</span></div>
  </aside>
  <div class="main">
    <header class="topbar">
      <button class="burger" data-action="mnav" aria-label="Open menu">${ICONS.menu}</button>
      <div class="title">${esc(title)}</div>
      <div class="mob-logo">${logo(28).replace('<span class="web">WEB</span>', '')}</div>
      <button class="bell" data-action="pop" data-pop="notif" aria-label="Notifications" aria-expanded="${S.pop === 'notif'}">${ICONS.bell}${S.notifRead ? '' : '<span class="dot"></span>'}</button>
      <button class="user-btn" data-action="pop" data-pop="menu" aria-label="User menu" aria-expanded="${S.pop === 'menu'}"><span class="avatar" aria-hidden="true">${esc(u.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span><span class="who"><b>${esc(u.name)}</b><small>Admin</small></span>${ICONS.chevron}</button>
      ${S.pop === 'notif' ? popNotif() : ''}${S.pop === 'menu' ? popMenu() : ''}
    </header>
    <main class="page" id="main">${body}</main>
  </div>
</div>`;
  }

  function notifications() {
    const long = runningBatches().filter(b => b.live.long).map(b => ({ icon: '↻', title: `Batch <span class="bno">${b.id}</span> on ${b.device} is running longer than usual`, meta: b.samahan + ' · ' + b.live.elapsed + ' elapsed · ' + b.by, href: '#/batch/' + b.id }));
    const off = DEVICES.filter(d => !d.on && d.lastSeen.includes(':')).map(d => ({ icon: '⚠', title: d.id + ' has no signal', meta: d.samahan + ' · Last seen ' + d.lastSeen, href: '#/devices?open=' + d.id }));
    return long.concat(off).slice(0, 4);
  }
  function popNotif() {
    return `<div class="popover notif" role="dialog" aria-label="Notifications"><h3>Notifications</h3>
      ${notifications().map(n => `<a class="notif-item" href="${n.href}" data-action="closepop"><b>${n.icon} ${n.title}</b><span>${esc(n.meta)}</span></a>`).join('')}
      <a class="btn btn-primary btn-block" style="margin-top:14px" href="#/devices" data-action="closepop">→&nbsp; View all devices</a></div>`;
  }
  function popMenu() {
    return `<div class="popover menu" role="menu"><a class="btn btn-outline btn-block" href="#/profile" data-action="closepop">♙&nbsp; My profile</a><button class="btn btn-outline btn-block" data-action="signout-ask">→&nbsp; Sign out</button></div>`;
  }

  /* ---------------- auth pages ---------------- */
  function renderAuth(page) {
    const L = S.login;
    const locked = L.lockedUntil > Date.now();
    let card = '';
    if (page === 'login') {
      card = `
      <h1>Sign in</h1><p class="lede">Admin access · Monitor devices, review batches and manage members.</p>
      <form data-submit="login" novalidate>
        <div class="field"><label for="lg-id">Username or phone number</label><input class="input" id="lg-id" name="id" type="text" autocomplete="username" value="${esc(L.id)}" placeholder="e.g. admin or 0917 123 4567" required></div>
        <div class="field"><label for="lg-pw">Password</label><div class="pw-wrap"><input class="input ${L.error ? 'invalid' : ''}" id="lg-pw" name="pw" type="${L.showPw ? 'text' : 'password'}" autocomplete="current-password" value="${esc(L.pw)}" required><button type="button" class="pw-toggle" data-action="togglepw" aria-label="${L.showPw ? 'Hide' : 'Show'} password" aria-pressed="${L.showPw}">${L.showPw ? ICONS.eyeOff : ICONS.eye}</button></div></div>
        ${L.error ? `<p class="auth-alert" role="alert">! ${esc(L.error)}</p>` : ''}${L.notice && !L.error ? `<p class="auth-ok" role="status">✓ ${esc(L.notice)}</p>` : ''}
        <div class="auth-btns">
          <button class="btn btn-primary btn-block" type="submit" ${L.loading || locked ? 'disabled' : ''}>${L.loading ? '<span class="spinner"></span> Signing in…' : '→&nbsp; Sign in'}</button>
          <a class="btn btn-outline btn-block" href="#/forgot">Forgot password</a>
        </div>
      </form>
      <div class="demo-note">Demo admin — <b>Username:</b> ${esc(S.admin.username)} (or ${fmtPhone(S.admin.phone)}) · <b>Password:</b> ${S.password === DEMO_PASSWORD ? esc(DEMO_PASSWORD) : 'the one you set in My profile'}</div>`;
    } else if (page === 'forgot') {
      card = `<h1>Forgot password</h1><p class="lede">Enter your admin username or registered phone number. We’ll send a reset code by SMS.</p>
      <form data-submit="forgot" novalidate>
        <div class="field"><label for="fp-id">Username or phone number</label><input class="input" id="fp-id" name="id" type="text" placeholder="e.g. admin or 0917 123 4567" required></div>
        <p class="auth-alert" id="fp-err" hidden></p>
        <div class="auth-btns">
          <button class="btn btn-primary btn-block" type="submit">✉&nbsp; Send reset code</button>
          <a class="btn btn-outline btn-block" href="#/login">←&nbsp; Back to sign in</a>
        </div>
      </form>`;
    } else if (page === 'reset' || page === 'reset-sent') {
      if (!S.reset) { setTimeout(() => location.replace('#/forgot')); return ''; }
      card = `<h1>Set a new password</h1><p class="lede">If the details match the admin account, a 6-digit code was sent by SMS to the registered phone number. Enter it below with your new password.</p>
      <form data-submit="reset" novalidate>
        <div class="field"><label for="rs-code">6-digit code</label><input class="input" id="rs-code" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="e.g. 123456" required></div>
        <div class="field"><label for="rs-new">New password</label><input class="input" id="rs-new" name="nw" type="password" autocomplete="new-password" placeholder="At least 12 characters" required></div>
        <div class="field"><label for="rs-conf">Confirm new password</label><input class="input" id="rs-conf" name="conf" type="password" autocomplete="new-password" placeholder="Re-enter the new password" required></div>
        <p class="auth-alert" id="rs-err" role="alert" hidden></p>
        <div class="auth-btns">
          <button class="btn btn-primary btn-block" type="submit">✓&nbsp; Save new password</button>
          <a class="btn btn-outline btn-block" href="#/login">←&nbsp; Back to sign in</a>
        </div>
      </form>
      <div class="demo-note">Demo: the SMS code is <b>${S.reset.code}</b>.</div>`;
    } else {
      card = `<h1>Session expired</h1><p class="lede" style="margin-bottom:40px">For your security, your session has ended. Sign in again to continue monitoring.</p>
      <div class="auth-btns"><a class="btn btn-primary btn-block" href="#/login">←&nbsp; Back to sign in</a></div>`;
    }
    return `<div class="auth"><main class="auth-main">
      <section class="auth-card"><div class="auth-identity">${logo()}</div>${card}</section>
      <p class="auth-foot">AGAP Web · Secure monitoring for the Office of Agriculture · ${PROVINCE}</p></main></div>`;
  }

  function doLogin(form) {
    const L = S.login;
    L.id = form.id.value.trim(); L.pw = form.pw.value;
    if (L.lockedUntil > Date.now()) { L.error = 'Too many attempts. Try again in 1 minute.'; render(); return; }
    L.notice = '';
    if (!L.id || !L.pw) { L.error = 'Enter your username or phone number and password.'; render(); return; }
    L.loading = true; L.error = ''; render();
    setTimeout(() => {
      L.loading = false;
      const isAdminId = L.id.toLowerCase() === S.admin.username.toLowerCase() || normPhone(L.id) === S.admin.phone;
      const member = !isAdminId && S.members.find(m => m.phone === normPhone(L.id));
      if (member) { L.error = 'This web portal is for the admin only. Members sign in on the AGAP mobile app.'; render(); return; }
      if (!isAdminId || L.pw !== S.password) {
        L.attempts++;
        if (L.attempts >= 5) {
          L.lockedUntil = Date.now() + 60000; local.set('agap.lock', L.lockedUntil); L.attempts = 0; L.error = 'Too many attempts. Try again in 1 minute.';
          setTimeout(() => { if (S.login.lockedUntil <= Date.now()) { S.login.error = ''; if (!S.session) render(); } }, 60100);
        } else L.error = isAdminId ? 'Wrong password. Please try again.' : 'We couldn’t find an admin account with that username or phone number.';
        render(); return;
      }
      L.attempts = 0; L.showPw = false; const t = $('#toast'); if (t) t.hidden = true;
      S.session = { user: S.admin.username, at: Date.now(), last: Date.now() };
      store.set('agap.session', S.session);
      S.notifRead = false;
      go('#/dashboard');
    }, 900);
  }

  /* ---------------- shared data helpers ---------------- */
  const inRange = (b, r) => b.date >= r[1] && b.date <= r[2];
  const monthOf = d => d.slice(0, 7);
  const fishColor = name => { const f = S.fishTypes.find(x => x.name === name); return f ? f.color : '#8a94a6'; };
  const runningBatches = () => BATCHES.filter(b => b.status === 'Running');
  const devState = d => !d.on ? 'off' : d.run ? 'running' : 'idle';
  const DEV_STATES = { running: ['Running a batch', '#0b5ed7'], idle: ['ON · idle', '#1f9d55'], off: ['OFF', '#d03b3b'] };

  /* Generic donut with % labels on the slices.
     segs: [{ label, value, color, tip }] */
  function donutChart(segs, centerBig, centerSmall, aria) {
    const total = segs.reduce((a, s) => a + s.value, 0) || 1, r = 80, C = 2 * Math.PI * r;
    const shown = segs.filter(s => s.value > 0), gap = shown.length > 1 ? 3 : 0;
    let acc = 0, labels = '';
    const arcs = shown.map(s => {
      const len = s.value / total * C, mid = (acc + len / 2) / C * 2 * Math.PI - Math.PI / 2, pct = Math.round(s.value / total * 100);
      if (pct >= 6) labels += `<text x="${(110 + r * Math.cos(mid)).toFixed(1)}" y="${(110 + r * Math.sin(mid) + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" pointer-events="none">${pct}%</text>`;
      const out = `<circle cx="110" cy="110" r="${r}" fill="none" stroke="${s.color}" stroke-width="38" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${(C - Math.max(0, len - gap)).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 110 110)" class="donut-seg" tabindex="0" data-tip="${s.tip || `<b>${esc(s.label)}</b> · ${pct}%`}"/>`;
      acc += len; return out;
    }).join('');
    return `<svg class="donut" viewBox="0 0 220 220" role="img" aria-label="${esc(aria)}: ${shown.map(s => s.label + ' ' + Math.round(s.value / total * 100) + '%').join(', ')}">
      <circle cx="110" cy="110" r="${r}" fill="none" stroke="#eef3fa" stroke-width="38"/>${arcs}${labels}
      <text x="110" y="108" text-anchor="middle" font-size="30" font-weight="700" fill="#0a2a66">${centerBig}</text>
      <text x="110" y="130" text-anchor="middle" font-size="13" fill="#4a5b7a">${centerSmall}</text></svg>`;
  }

  /* ---------------- dashboard ---------------- */
  function weeklyChart() {
    const weeks = WEEKS.slice().reverse().map((w, i) => ['W' + (i + 1), w.short, w.from, w.to, BATCHES.filter(b => b.date >= w.from && b.date <= w.to).length]);
    const Wd = 410, L = 34, R = 400, T = 26, B = 160;
    const max = Math.max(5, Math.ceil(Math.max(...weeks.map(w => w[4])) / 5) * 5);
    const y = v => B - v / max * (B - T);
    const ticks = []; for (let v = 0; v <= max; v += max > 20 ? 10 : 5) ticks.push(v);
    const slot = (R - L) / weeks.length, bw = 44, total = weeks.reduce((a, w) => a + w[4], 0);
    return { total, avg: total / weeks.length, svg: `<svg class="chart-svg" viewBox="0 0 ${Wd} 210" role="img" aria-label="Batches per week, Monday to Sunday: ${weeks.map(w => w[1] + ' ' + w[4]).join(', ')}">
      ${ticks.map(t => `<line x1="${L}" x2="${R}" y1="${y(t)}" y2="${y(t)}" stroke="${t ? '#e3ecf8' : '#cddef4'}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="12" fill="#4a5b7a">${t}</text>`).join('')}
      ${weeks.map((w, i) => { const cx = L + slot * i + slot / 2, cur = TODAY >= w[2] && TODAY <= w[3];
        return `<rect x="${cx - bw / 2}" y="${y(w[4])}" width="${bw}" height="${B - y(w[4])}" rx="4" fill="${cur ? '#0b5ed7' : '#b9d3f5'}"/>
        <rect x="${cx - slot / 2 + 2}" y="${T - 10}" width="${slot - 4}" height="${B - T + 54}" fill="transparent" tabindex="0" data-tip="<b>${w[0]} · ${w[1]}</b><br>${w[4]} batches${cur ? ' · this week so far' : ''}"/>
        <text x="${cx}" y="${y(w[4]) - 7}" text-anchor="middle" font-size="14" font-weight="700" fill="#0a2a66">${w[4]}</text>
        <text x="${cx}" y="${B + 20}" text-anchor="middle" font-size="13" font-weight="700" fill="#0f1f3d">${w[0]}</text>
        <text x="${cx}" y="${B + 38}" text-anchor="middle" font-size="12" fill="#4a5b7a">${w[1]}</text>`; }).join('')}
    </svg>` };
  }
  function deviceStatusCard() {
    const counts = { running: 0, idle: 0, off: 0 }; DEVICES.forEach(d => counts[devState(d)]++);
    const n = DEVICES.length, on = counts.running + counts.idle;
    const segs = Object.keys(DEV_STATES).map(k => ({ label: DEV_STATES[k][0], value: counts[k], color: DEV_STATES[k][1], tip: `<b>${DEV_STATES[k][0]}</b><br>${counts[k]} of ${n} devices · ${Math.round(counts[k] / n * 100)}%` }));
    return `<section class="card"><div class="card-head"><div><h2>Device status</h2><p class="sub">${Math.round(on / n * 100)}% of devices are ON · live</p></div><a class="btn btn-outline" href="#/devices">→&nbsp; View devices</a></div>
      <div class="dev-status">${donutChart(segs, Math.round(on / n * 100) + '%', 'devices ON', 'Device status')}
        <ul class="legend-list">${Object.keys(DEV_STATES).map(k => `<li><a href="#/devices?status=${k}"><span class="dot" style="background:${DEV_STATES[k][1]}"></span><span class="nm">${DEV_STATES[k][0]}</span><span class="pc">${Math.round(counts[k] / n * 100)}%</span></a></li>`).join('')}</ul></div>
      <p class="legend-note"><span><i class="dot" style="background:#1f9d55"></i>ON = connected</span><span><i class="dot" style="background:#d03b3b"></i>OFF = no signal</span><span><i class="dot" style="background:#0b5ed7"></i>Running = ON and drying a batch now</span></p></section>`;
  }
  function pageDashboard() {
    const month = BATCHES.filter(b => monthOf(b.date) === monthOf(TODAY));
    const done = month.filter(b => b.status === 'Completed');
    const dried = done.reduce((a, b) => a + b.final, 0);
    const wk = weeklyChart();
    const kpis = [
      { icon: '↻', label: 'Batches running', value: runningBatches().length, sub: 'right now', go: '#/monitoring', tone: 'blue' },
      { icon: '✓', label: 'Batches done', value: done.length, sub: 'this month', go: '#/reports?status=Completed&range=' + monthKey(TODAY) },
      { icon: '⚖', label: 'Fish dried', value: fmtInt(dried) + ' kg', sub: 'this month · completed', go: '#/reports?tab=generate' },
      { icon: '♙', label: 'Active members', value: S.members.filter(m => m.active).length, sub: 'across ' + Object.keys(SAMAHAN).length + ' samahan', go: '#/members' }
    ];
    return `
    <div class="page-head hero"><div><p class="hero-date"><span>${fmtNice(TODAY)}</span><span>${PROVINCE}</span></p><h1>Your drying network, at a glance</h1><p>Monitor association devices and batch activity in ${PROVINCE}. Updated today, ${NOW_LABEL}.</p></div>
      <div class="actions"><a class="btn btn-primary" href="#/reports?tab=generate">▦&nbsp; Generate report</a></div></div>
    <div class="kpis four">${kpis.map(k => `<a class="kpi ${k.tone ? 'tone-' + k.tone : ''}" href="${k.go}"><span class="k-label">${k.icon} ${k.label}</span><span class="k-value">${k.value}</span><span class="k-sub">${k.sub}</span></a>`).join('')}</div>
    <div class="grid-2">
      ${deviceStatusCard()}
      <section class="card"><div class="card-head" style="margin-bottom:4px"><div><h2>Batches per week</h2><p class="sub">Last 5 weeks, Monday to Sunday · ${wk.total} batches · avg. ${wk.avg.toFixed(1)} per week</p></div></div>${wk.svg}</section>
    </div>
    ${fishCard('dash', BATCHES.filter(b => monthOf(b.date) === monthOf(TODAY)), 'November 2026')}
    <section class="card"><div class="card-head"><h2>Recent batches</h2><a class="btn btn-outline" href="#/reports">→&nbsp; View batch history</a></div>
      <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Batch no.</th><th>Date</th><th>Samahan</th><th>Device</th><th>Operator</th><th>Fish type</th><th>Status</th></tr></thead><tbody>
      ${BATCHES.slice(0, 6).map(b => `<tr data-action="open-batch" data-id="${b.id}" tabindex="0"><td><b class="bno">${b.id}</b></td><td>${fmtShort(b.date)} · ${b.time}</td><td>${esc(b.samahan)}</td><td>${b.device}</td><td>${esc(b.by)}</td><td>${esc(b.fish)}</td><td class="status ${b.status === 'Running' ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }

  /* ---------------- fish types dried (donut) ---------------- */
  function fishAgg(list) {
    const rows = {};
    S.fishTypes.forEach(f => { rows[f.name] = { fish: f.name, batches: 0, kg: 0, dried: 0 }; });
    list.forEach(b => { const r = rows[b.fish] || (rows[b.fish] = { fish: b.fish, batches: 0, kg: 0, dried: 0 }); r.batches++; r.kg += b.start; if (b.status === 'Completed') r.dried += b.final; });
    return Object.values(rows);
  }
  function fishCard(ctx, source, periodLabel) {
    const list = fishAgg(source.filter(b => S.fish.samahan === 'all' || b.samahan === S.fish.samahan)).filter(r => r.batches > 0 || !S.fish.table);
    const key = S.fish.metric === 'kg' ? 'kg' : 'batches';
    const ranked = list.filter(r => r[key] > 0).sort((a, b) => b[key] - a[key]);
    const total = ranked.reduce((s, r) => s + r[key], 0);
    const unit = key === 'kg' ? 'kg loaded' : 'batches';
    const val = r => key === 'kg' ? fmtInt(r.kg) + ' kg' : r.batches + (r.batches === 1 ? ' batch' : ' batches');
    const pct = r => (total ? Math.round(r[key] / total * 100) : 0) + '%';
    const most = ranked[0], least = ranked[ranked.length - 1];
    const tag = r => (ranked.length > 1 && r === most ? '<span class="tag most">▲ Most</span>' : '') + (ranked.length > 1 && r === least ? '<span class="tag least">▼ Least</span>' : '');
    const zero = list.filter(r => r[key] === 0);
    const body = !ranked.length ? '<div class="empty"><b>No batches yet</b>Fish types will appear once batches are recorded.</div>' : S.fish.table ? `
      <div class="table-wrap fish-table"><table class="tbl lined"><thead><tr><th>Rank</th><th>Fish type</th><th class="num">Batches</th><th class="num">Fish loaded</th><th class="num">Dried output*</th><th class="num">Share</th></tr></thead><tbody>
        ${ranked.map((r, i) => `<tr><td>${i + 1}</td><td><span class="swatch" style="background:${fishColor(r.fish)}"></span><b>${esc(r.fish)}</b> ${tag(r)}</td><td class="num">${r.batches}</td><td class="num">${fmtInt(r.kg)} kg</td><td class="num">${fmtInt(r.dried)} kg</td><td class="num">${pct(r)}</td></tr>`).join('')}
      </tbody></table><p class="hint" style="margin-top:10px">*Dried output counts completed batches only.</p></div>` : `
      <div class="fish-body">
        ${donutChart(ranked.map(r => ({ label: r.fish, value: r[key], color: fishColor(r.fish), tip: `<b>${esc(r.fish)}</b><br>${r.batches} batches · ${fmtInt(r.kg)} kg loaded · ${fmtInt(r.dried)} kg dried<br>${pct(r)} of ${unit}` })), key === 'kg' ? fmtInt(total) : total, unit, 'Fish types dried')}
        <ul class="donut-legend">${ranked.map(r => `<li tabindex="0" data-tip="<b>${esc(r.fish)}</b><br>${r.batches} batches · ${fmtInt(r.kg)} kg loaded"><span class="swatch" style="background:${fishColor(r.fish)}"></span><span class="nm">${esc(r.fish)}</span><span class="vl">${val(r)}</span><span class="pc">${pct(r)}</span>${tag(r) || '<span></span>'}</li>`).join('')}
          ${zero.map(r => `<li class="zero"><span class="swatch" style="background:${fishColor(r.fish)}"></span><span class="nm">${esc(r.fish)}</span><span class="vl">No batches yet</span><span class="pc">0%</span><span></span></li>`).join('')}</ul>
        <div class="insights">
          <div><div class="lbl">▲ Most processed</div><div class="big">${esc(most.fish)}</div><div class="small">${val(most)} · ${pct(most)} of ${unit}</div></div>
          ${ranked.length > 1 ? `<div><div class="lbl">▼ Least processed</div><div class="big">${esc(least.fish)}</div><div class="small">${val(least)} · ${pct(least)} of ${unit}</div></div>
          <div class="small">${esc(most.fish)} was dried <b>${(most[key] / (least[key] || 1)).toFixed(1)}×</b> as much as ${esc(least.fish)}.</div>` : ''}
        </div>
      </div>`;
    return `<section class="card fish-card" id="fish-${ctx}">
      <div class="card-head"><div><h2>Fish types dried</h2><p class="sub">Most and least processed fish in the dehydrators · ${esc(S.fish.samahan === 'all' ? 'All samahan' : S.fish.samahan)} · ${esc(periodLabel)}</p></div>
        <div class="fish-controls no-print">
          <div class="seg" role="group" aria-label="Measure"><button class="${key === 'batches' ? 'on' : ''}" data-action="fish-metric" data-v="batches" aria-pressed="${key === 'batches'}">Batches</button><button class="${key === 'kg' ? 'on' : ''}" data-action="fish-metric" data-v="kg" aria-pressed="${key === 'kg'}">Kilograms</button></div>
          <label class="sr-only" for="fish-sam-${ctx}">Samahan</label>
          <select class="select" id="fish-sam-${ctx}" data-change="fish-samahan"><option value="all">All samahan</option>${Object.keys(SAMAHAN).map(s => `<option ${S.fish.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <button class="link-btn" data-action="fish-table">${S.fish.table ? '◔ Show chart' : '☷ Show table'}</button>
        </div></div>
      ${body}</section>`;
  }

  /* ---------------- devices ---------------- */
  function filteredDevices() {
    const q = S.dev.q.toLowerCase(), st = S.dev.status;
    return DEVICES.filter(d => (st === 'all' || (st === 'on' ? d.on : st === devState(d)))
      && (S.dev.samahan === 'all' || d.samahan === S.dev.samahan)
      && (!q || (d.id + ' ' + d.location + ' ' + d.samahan + ' ' + SAMAHAN[d.samahan].full).toLowerCase().includes(q)));
  }
  function devCurrent(d) {
    if (!d.on) return `<span class="cur alert">⚠ No signal since ${d.lastSeen}</span>`;
    if (d.run) return `<span class="cur"><span class="bno">${d.run.id}</span> · ${esc(d.run.fish)} · ${d.run.pct}% complete</span>`;
    return '<span class="cur idle">○ ON · no batch running</span>';
  }
  function pageDevices() {
    const list = filteredDevices(), per = 6, pages = Math.max(1, Math.ceil(list.length / per));
    if (S.dev.page > pages) S.dev.page = pages;
    const shown = list.slice((S.dev.page - 1) * per, S.dev.page * per);
    const c = { running: 0, idle: 0, off: 0 }; DEVICES.forEach(d => c[devState(d)]++);
    const n = DEVICES.length;
    const tiles = [
      ['all', '▣ Total devices', n, 'across ' + Object.keys(SAMAHAN).length + ' samahan', ''],
      ['on', '✓ Devices ON', c.running + c.idle, Math.round((c.running + c.idle) / n * 100) + '% · connected', 'green'],
      ['off', '○ Devices OFF', c.off, Math.round(c.off / n * 100) + '% · no signal', 'red'],
      ['running', '↻ Running a batch', c.running, Math.round(c.running / n * 100) + '% · drying now', 'blue']
    ];
    let content;
    if (S.dev.loading) content = `<div class="card empty"><span class="spinner dark"></span><b style="margin-top:12px">Refreshing devices…</b>Checking the latest signal from each dehydrator.</div>`;
    else if (!list.length) content = `<div class="card empty"><b>No devices found</b>Try a different search or filter.<br><br><button class="btn btn-outline" data-action="dev-clear">× Clear filters</button></div>`;
    else if (S.dev.view === 'cards') content = `<div class="dev-grid">${shown.map(d => `
      <button class="dev-card st-${devState(d)}" data-action="open-device" data-id="${d.id}" aria-label="${d.id}, ${d.on ? (d.run ? 'running batch ' + d.run.id : 'on, idle') : 'off'}">
        <span class="top"><b>${d.id}</b>${d.on ? '<span class="pill-on">✓ ON</span>' : '<span class="pill-off">○ OFF</span>'}</span>
        <span class="assoc">${esc(SAMAHAN[d.samahan].full)}</span><span class="loc">${esc(d.location)}</span>
        <span class="power">${POWER_ICON[d.power]} ${d.power}</span><span class="seen">Last seen: ${d.lastSeen}</span><span class="hr" aria-hidden="true"></span>${devCurrent(d)}</button>`).join('')}</div>`;
    else content = `<div class="card" style="padding:8px 12px"><div class="table-wrap"><table class="tbl lined"><thead><tr><th>Device</th><th>Samahan</th><th>Location</th><th>Status</th><th>Power</th><th>Last seen</th><th>Current batch</th></tr></thead><tbody>
      ${shown.map(d => `<tr class="click" data-action="open-device" data-id="${d.id}" tabindex="0"><td><b>${d.id}</b></td><td>${esc(d.samahan)}</td><td>${esc(d.location)}</td><td>${d.on ? '<span class="pill-on">✓ ON</span>' : '<span class="pill-off">○ OFF</span>'}</td><td>${d.power}</td><td>${d.lastSeen.replace(/^just now$/, 'Just now')}</td><td class="nw">${d.run ? `<span class="status running">↻ <span class="bno">${d.run.id}</span> · ${d.run.pct}%</span>` : '—'}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    return `
    <div class="page-head"><div><h1>Devices</h1><p>${n} dehydrators across ${Object.keys(SAMAHAN).length} fisherfolk associations in ${PROVINCE}</p></div><div class="actions"><button class="btn btn-outline" data-action="dev-refresh">⟳&nbsp; Refresh</button></div></div>
    <div class="kpis four" style="margin-bottom:14px">${tiles.map(t => `<button class="kpi ${t[4] ? 'tone-' + t[4] : ''} ${S.dev.status === t[0] && t[0] !== 'all' ? 'selected' : ''}" data-action="dev-tile" data-v="${t[0]}" aria-pressed="${S.dev.status === t[0]}"><span class="k-label">${t[1]}</span><span class="k-value">${t[2]}</span><span class="k-sub">${t[3]}</span></button>`).join('')}</div>
    <div class="legend-row"><span><i class="dot" style="background:#1f9d55"></i>ON · connected</span><span><i class="dot" style="background:#d03b3b"></i>OFF · no signal</span><span><i class="dot" style="background:#0b5ed7"></i>Running · ON and drying a batch</span></div>
    <div class="toolbar">
      <div class="search-wrap"><label class="sr-only" for="dev-q">Search device or location</label><input class="input" id="dev-q" data-input="dev-q" placeholder="Search device or location" value="${esc(S.dev.q)}"></div>
      <select class="select pill" data-change="dev-status" aria-label="Filter status">${[['all', 'Status: All'], ['on', 'Status: ON'], ['off', 'Status: OFF'], ['running', 'Status: Running'], ['idle', 'Status: ON · idle']].map(o => `<option value="${o[0]}" ${S.dev.status === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
      <select class="select pill" data-change="dev-samahan" aria-label="Filter samahan"><option value="all">All samahan</option>${Object.keys(SAMAHAN).map(s => `<option ${S.dev.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="views"><button class="btn btn-sm btn-outline ${S.dev.view === 'cards' ? 'active' : ''}" data-action="dev-view" data-v="cards">▦ Cards</button><button class="btn btn-sm btn-outline ${S.dev.view === 'table' ? 'active' : ''}" data-action="dev-view" data-v="table">☷ Table</button></div>
    </div>
    <div id="dev-results">${content}</div>
    <div class="pager"><span class="muted">Showing ${list.length ? ((S.dev.page - 1) * per + 1) + '–' + ((S.dev.page - 1) * per + shown.length) : 0} of ${list.length} devices</span>
      <div class="pg">${S.dev.page > 1 ? '<button class="btn btn-outline" data-action="dev-page" data-d="-1">←&nbsp; Previous page</button>' : ''}${S.dev.page < pages ? '<button class="btn btn-outline" data-action="dev-page" data-d="1">→&nbsp; Next page</button>' : ''}</div></div>`;
  }

  function deviceDrawer(id) {
    const d = DEVICES.find(x => x.id === id); if (!d) return '';
    const recent = BATCHES.filter(b => b.device === id && b.status !== 'Running').slice(0, 5);
    let mid;
    if (d.run) {
      const b = d.run;
      mid = `<div class="cur-batch"><h3>Current batch · <span class="bno">${b.id}</span></h3><p style="color:var(--text-2)">${esc(b.fish)} · ${b.start} kg start weight · started ${b.started}${b.long ? ' · running longer than usual' : ''}</p>
        <div class="readings"><div><small>Temperature</small><b>${b.temp} °C</b></div><div><small>Humidity</small><b>${b.hum}%</b></div><div><small>Time left</small><b>${b.left}</b></div></div>
        <div class="progress" role="progressbar" aria-valuenow="${b.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${b.pct}%"></i></div><p style="color:var(--text-2);margin-top:12px">${b.pct}% complete · Operator: ${esc((BATCHES.find(x => x.id === b.id) || {}).by || '—')}</p></div>`;
    } else if (!d.on) {
      mid = `<div class="cur-batch" style="background:var(--red-bg)"><h3>No live batch data</h3><p style="color:var(--text-2)">The device has been offline for ${d.offlineFor || 'a while'}. Last-known readings may be out of date.</p><p style="margin-top:12px;font-weight:700">Contact the association to check connectivity.</p></div>`;
    } else mid = `<div class="cur-batch" style="background:var(--green-bg)"><h3>ON · no batch running</h3><p style="color:var(--text-2)">The device is online and ready. Batches are started by the samahan operator.</p></div>`;
    return `<div class="backdrop" data-action="close-overlay"></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dd-title">
      <div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h2 id="dd-title">${d.id}</h2><p class="meta">${esc(SAMAHAN[d.samahan].full)}</p></div><button class="icon-btn" data-action="close-overlay" aria-label="Close device detail">×</button></div>
      <p class="stat-line ${d.run ? 'run' : d.on ? 'ok' : 'bad'}">${d.run ? '↻ Running a batch · Last seen ' + d.lastSeen : d.on ? '✓ ON · Last seen ' + d.lastSeen : '⚠ OFF · No signal since ' + d.lastSeen}</p>
      <p class="meta">${POWER_ICON[d.power]} ${d.power} · ${esc(d.location)}</p>
      <p class="meta">Assigned members: ${esc(S.members.filter(m => m.device === d.id).map(m => m.name).join(', ') || 'None')}</p>
      ${mid}
      <h3 style="font-size:20px">Most recent batches</h3>
      <ul class="recent-list">${recent.map(b => `<li><a href="#/batch/${b.id}" data-action="close-overlay-nav"><b class="bno">${b.id}</b> · ${fmtShort(b.date)} · ${esc(b.fish)}</a><span class="status">${statusIcon(b.status)} ${b.status}</span></li>`).join('') || '<li style="color:var(--text-2)">No batches recorded on this device yet.</li>'}</ul>
      <a class="btn btn-primary btn-block" style="margin-top:auto" href="${d.run ? '#/batch/' + d.run.id : '#/reports?device=' + d.id}" data-action="close-overlay-nav">→&nbsp; ${d.run ? 'View live batch ' + d.run.id : 'View device batch history'}</a>
    </aside>`;
  }

  /* ---------------- batch monitoring (live) ---------------- */
  function pageMonitoring() {
    const m = S.mon, q = m.q.toLowerCase();
    const all = runningBatches();
    const list = all.filter(b => (m.samahan === 'all' || b.samahan === m.samahan) && (m.fish === 'all' || b.fish === m.fish)
      && (!q || [b.id, b.device, b.by, b.samahan, b.fish].join(' ').toLowerCase().includes(q)));
    const loaded = all.reduce((a, b) => a + b.start, 0);
    const avg = all.length ? Math.round(all.reduce((a, b) => a + b.live.pct, 0) / all.length) : 0;
    const attention = all.filter(b => b.live.long);
    const today = BATCHES.filter(b => b.date === TODAY && b.status !== 'Running');
    return `
    <div class="page-head"><div><h1>Batch Monitoring</h1><p>Live view of batches drying right now · Updated today, ${NOW_LABEL}</p></div>
      <div class="actions"><button class="btn btn-outline" data-action="mon-refresh">⟳&nbsp; Refresh</button><a class="btn btn-primary" href="#/reports">☷&nbsp; Batch history</a></div></div>
    <div class="kpis four">
      <div class="kpi static tone-blue"><span class="k-label">↻ Batches running</span><span class="k-value">${all.length}</span><span class="k-sub">on ${all.length} dehydrators</span></div>
      <div class="kpi static"><span class="k-label">⚖ Fish in dehydrators</span><span class="k-value">${fmtInt(loaded)} kg</span><span class="k-sub">fresh weight loaded</span></div>
      <div class="kpi static"><span class="k-label">◔ Average progress</span><span class="k-value">${avg}%</span><span class="k-sub">toward target weight</span></div>
      <div class="kpi static ${attention.length ? 'tone-red' : ''}"><span class="k-label">⚠ Needs attention</span><span class="k-value">${attention.length}</span><span class="k-sub">${attention.length ? attention.map(b => b.id).join(', ') + ' running long' : 'all batches on track'}</span></div>
    </div>
    <div class="toolbar">
      <div class="search-wrap"><label class="sr-only" for="mon-q">Search batch, device or operator</label><input class="input" id="mon-q" data-input="mon-q" placeholder="Search batch no., device or operator" value="${esc(m.q)}"></div>
      <select class="select pill" data-change="mon" data-k="samahan" aria-label="Samahan"><option value="all">All samahan</option>${Object.keys(SAMAHAN).map(s => `<option ${m.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select pill" data-change="mon" data-k="fish" aria-label="Fish type"><option value="all">Fish: All</option>${S.fishTypes.map(f => `<option value="${esc(f.name)}" ${m.fish === f.name ? 'selected' : ''}>Fish: ${esc(f.name)}</option>`).join('')}</select>
    </div>
    ${S.mon.loading ? `<div class="card empty"><span class="spinner dark"></span><b style="margin-top:12px">Getting the latest readings…</b></div>` : list.length ? `<div class="mon-grid">${list.map(b => { const L = b.live, cur = +(b.start - b.start * 0.6 * L.pct / 100).toFixed(1); return `
      <button class="mon-card ${L.long ? 'warn' : ''}" data-action="open-batch" data-id="${b.id}">
        <span class="top"><span class="bno big">${b.id}</span><span class="status running">↻ Running</span></span>
        <span class="who">${esc(b.fish)} · ${b.device} · ${esc(b.samahan)}</span><span class="muted">${b.src === 'machine' ? 'Started on the machine (no account)' : 'Operator: ' + esc(b.by)} · started ${L.started}</span>
        <span class="progress big"><i style="width:${L.pct}%"></i></span>
        <span class="mon-pct"><b>${L.pct}%</b><span>${L.left} left</span></span>
        <span class="readings"><span><small>Weight</small><b>${b.start} → ${cur} kg</b></span><span><small>Temp.</small><b>${L.temp} °C</b></span><span><small>Humidity</small><b>${L.hum}%</b></span></span>
        ${L.long ? `<span class="alert-line">⚠ Running longer than usual · ${L.elapsed} elapsed</span>` : `<span class="muted">${POWER_ICON[b.power]} ${b.power} · ${L.elapsed} elapsed</span>`}
      </button>`; }).join('')}</div>` : `<div class="card empty"><b>No running batches match</b>Try another samahan, fish type or search.</div>`}
    <section class="card" style="margin-top:24px"><div class="card-head"><div><h2>Finished today</h2><p class="sub">${fmtNice(TODAY)} · ${today.length} batch${today.length === 1 ? '' : 'es'}</p></div><a class="btn btn-outline" href="#/reports">→&nbsp; View batch history</a></div>
      ${today.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Batch no.</th><th>Started</th><th>Device</th><th>Samahan</th><th>Operator</th><th>Fish type</th><th>Start kg</th><th>Final kg</th><th>Status</th></tr></thead><tbody>
      ${today.map(b => `<tr data-action="open-batch" data-id="${b.id}" tabindex="0"><td><b class="bno">${b.id}</b></td><td>${b.time}</td><td>${b.device}</td><td>${esc(b.samahan)}</td><td>${esc(b.by)}</td><td>${esc(b.fish)}</td><td>${kg(b.start)}</td><td>${kg(b.final)}</td><td class="status">${statusIcon(b.status)} ${b.status}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No batches have finished yet today.</p>'}
    </section>`;
  }

  /* ---------------- batch details ---------------- */
  function batchDetail(b) {
    const x = BATCH_DETAILS[b.id] || {};
    let readings = x.readings;
    if (!readings) {
      const t0 = (() => { const m = /(\d+):(\d+) (AM|PM)/.exec(b.time); return ((+m[1] % 12) + (m[3] === 'PM' ? 12 : 0)) * 60 + (+m[2]); })();
      const mins = durMin(b.dur), steps = Math.max(2, Math.min(6, Math.round(mins / 60)));
      const end = b.status === 'Running' ? +(b.start - b.start * 0.6 * b.live.pct / 100).toFixed(1) : b.final;
      readings = []; for (let i = 0; i <= steps; i++) { const t = t0 + Math.round(mins * i / steps); readings.push([Math.floor(t / 60) % 12 === 0 ? 12 + ':' + String(t % 60).padStart(2, '0') : (Math.floor(t / 60) % 12) + ':' + String(t % 60).padStart(2, '0'), +(b.start - (b.start - end) * (i / steps)).toFixed(1)]); }
    }
    const endTxt = b.status === 'Running' ? 'In progress' : b.status === 'Stopped' ? '■ Stopped' : '✓ Finished';
    return {
      readings,
      note: x.note || (b.src === 'machine' ? '“No notes. This batch was started on the machine’s touchscreen, so no member account is linked to it.”' : b.status === 'Running' ? '“Drying is in progress. Trays were checked before starting.”' : b.status === 'Stopped' ? '“Stopped early by the operator. Batch needs review.”' : '“Batch finished normally. Fish dried evenly and final weight was recorded.”'),
      noteBy: b.src === 'machine' ? 'No operator account' : b.by, noteMeta: b.src === 'machine' ? 'Started on the ' + b.device + ' touchscreen · ' + fmtNice(b.date) : b.samahan + ' · ' + fmtNice(b.date),
      timeline: x.timeline || [['✓ Started', b.time + ' · ' + b.power], ['✓ Drying monitored', 'Readings every hour'], ['ϟ Power source', b.power], [b.status === 'Running' ? '↻ Running' : endTxt, b.status === 'Running' ? b.live.pct + '% · ' + b.live.left + ' left' : 'after ' + b.dur]]
    };
  }
  function lineChart(readings) {
    const W = 640, H = 200, L = 40, B = 160, T = 10, R = 620;
    const max = Math.max(10, Math.ceil(Math.max(...readings.map(r => r[1])) / 10) * 10);
    const x = i => L + (R - L) * (readings.length === 1 ? 0 : i / (readings.length - 1));
    const y = v => B - (v / max) * (B - T);
    const grid = [0, 1 / 3, 2 / 3, 1].map(f => Math.round(max * f));
    const pts = readings.map((r, i) => `${x(i).toFixed(1)},${y(r[1]).toFixed(1)}`).join(' ');
    return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight readings: ${readings.map(r => r[0] + ' ' + r[1] + ' kg').join(', ')}">
      ${grid.map(g => `<line x1="${L}" x2="${R}" y1="${y(g)}" y2="${y(g)}" stroke="#cddef4" stroke-width="1"/><text x="${L - 14}" y="${y(g) + 4}" text-anchor="end" font-size="13" fill="#4a5b7a">${g}</text>`).join('')}
      <polyline points="${pts}" fill="none" stroke="#0b5ed7" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${readings.map((r, i) => `<circle cx="${x(i)}" cy="${y(r[1])}" r="5" fill="#0b5ed7" stroke="#fff" stroke-width="2"/><circle cx="${x(i)}" cy="${y(r[1])}" r="16" fill="transparent" tabindex="0" data-tip="<b>${r[0]}</b> · ${r[1]} kg"/><text x="${x(i)}" y="${B + 28}" text-anchor="middle" font-size="13" fill="#4a5b7a">${r[0]}</text>`).join('')}
    </svg>`;
  }
  function pageBatch(id) {
    const b = BATCHES.find(x => x.id === id);
    if (!b) return `<a class="btn btn-outline back-link" href="#/reports">←&nbsp; Batch history</a><div class="card empty"><b>Batch not found</b>We couldn’t load batch ${esc(id)}.</div>`;
    const d = batchDetail(b), running = b.status === 'Running';
    const final = running ? d.readings[d.readings.length - 1][1] : b.final;
    const reduced = Math.round((b.start - final) / b.start * 100);
    const tiles = [['Start weight', kg(b.start), 'kg'], [running ? 'Current weight' : 'Final weight', kg(final), running ? 'kg · latest reading' : 'kg'], ['Weight reduced', reduced, running ? '% so far' : '%'], ['Duration', b.dur, running ? 'elapsed · ' + b.live.left + ' left' : 'total drying time'], ['Avg. temperature', b.temp, '°C']];
    return `
    <a class="btn btn-outline back-link no-print" href="${running ? '#/monitoring' : '#/reports'}">←&nbsp; ${running ? 'Batch Monitoring' : 'Batch history'}</a>
    <div class="page-head"><div><h1>Batch <span class="bno">${b.id}</span>${running ? ' <span class="live-pill">● LIVE</span>' : ''}</h1><p>${esc(b.fish)} · ${esc(b.samahan)} · ${b.device} · ${fmtNice(b.date)}, ${b.time} · Operator: <b>${esc(b.by)}</b> · Started from: ${srcCell(b)}</p></div>
      <div class="actions" style="align-items:center"><span class="status strong ${running ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</span><button class="btn btn-primary no-print" data-action="export-batch" data-id="${b.id}">↓&nbsp; Export this batch (CSV)</button></div></div>
    <div class="kpis five-sm">${tiles.map(t => `<div class="kpi"><span class="k-label">${t[0]}</span><span class="k-value">${t[1]}</span><span class="k-sub">${t[2]}</span></div>`).join('')}</div>
    <div class="grid-detail">
      <section class="card"><h2>Weight over time</h2><p class="sub" style="margin-bottom:14px">Kilograms · readings every hour</p>${lineChart(d.readings)}</section>
      <section class="card"><h2>Operator’s notes</h2><p class="note-quote">${esc(d.note)}</p><b>${esc(d.noteBy)}</b><p class="sub">${esc(d.noteMeta)}</p></section>
    </div>
    <section class="card"><h2>Batch timeline</h2><div class="timeline">${d.timeline.map(t => `<div><b>${esc(t[0])}</b><span>${esc(t[1])}</span></div>`).join('')}</div></section>`;
  }

  /* ---------------- reports: batch history + report generation ---------------- */
  const RANGES = {
    all: ['All dates', '2026-01-01', '2026-12-31'], nov: ['November 2026', '2026-11-01', '2026-11-30'], oct: ['October 2026', '2026-10-01', '2026-10-31'],
    y2026: ['Year 2026', '2026-01-01', '2026-12-31']
  };
  WEEKS.forEach(w => { RANGES[w.key] = [w.label + (w.key === 'wk0' ? ' (this week)' : ''), w.from, w.to]; });
  const REPORT_TYPES = { weekly: ['▥ Weekly', 'One week at a time, Monday to Sunday', WEEKS.map(w => w.key)], monthly: ['▦ Monthly', 'Month overview', ['nov', 'oct']], yearly: ['▤ Yearly', 'Annual overview', ['y2026']], custom: ['☷ Custom range', 'Pick start and end dates', []] };
  const OPERATORS = sam => Array.from(new Set(BATCHES.filter(b => b.src === 'app' && (!sam || sam === 'all' || b.samahan === sam)).map(b => b.by))).sort();
  const opt = (v, cur, label) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(label || v)}</option>`;
  const filterSelects = (f, prefix, kind) => `
      <div class="field"><label for="${prefix}-sam">Samahan</label><select class="select" id="${prefix}-sam" data-change="${kind}" data-k="samahan">${opt('all', f.samahan, 'All samahan')}${Object.keys(SAMAHAN).map(s => opt(s, f.samahan)).join('')}</select></div>
      <div class="field"><label for="${prefix}-dev">Device</label><select class="select" id="${prefix}-dev" data-change="${kind}" data-k="device">${opt('all', f.device, f.samahan === 'all' ? 'All devices' : 'All ' + f.samahan + ' devices')}${DEVICES.filter(d => f.samahan === 'all' || d.samahan === f.samahan).map(d => opt(d.id, f.device)).join('')}</select></div>
      <div class="field"><label for="${prefix}-op">Operator</label><select class="select" id="${prefix}-op" data-change="${kind}" data-k="operator">${opt('all', f.operator, 'All operators')}${OPERATORS(f.samahan).map(o => opt(o, f.operator)).join('')}</select></div>
      <div class="field"><label for="${prefix}-src">Started from</label><select class="select" id="${prefix}-src" data-change="${kind}" data-k="src">${opt('all', f.src, 'Phone app and machine')}${opt('app', f.src, 'Phone app (member account)')}${opt('machine', f.src, 'Machine touchscreen (no account)')}</select></div>
      <div class="field"><label for="${prefix}-fish">Fish type</label><select class="select" id="${prefix}-fish" data-change="${kind}" data-k="fish">${opt('all', f.fish, 'All fish types')}${S.fishTypes.map(x => opt(x.name, f.fish)).join('')}</select></div>
      <div class="field"><label for="${prefix}-pow">Power source</label><select class="select" id="${prefix}-pow" data-change="${kind}" data-k="power">${opt('all', f.power, 'All power sources')}${['Electric', 'Biomass', 'Solar'].map(x => opt(x, f.power)).join('')}</select></div>`;
  /* keep Device and Operator consistent with the chosen samahan (and samahan with a chosen device) */
  function fixCascade(f, changed) {
    if (changed === 'samahan') {
      if (f.device !== 'all' && f.samahan !== 'all' && DEVICES.find(d => d.id === f.device).samahan !== f.samahan) f.device = 'all';
      if (f.operator !== 'all' && !OPERATORS(f.samahan).includes(f.operator)) f.operator = 'all';
    }
    if (changed === 'device' && f.device !== 'all') f.samahan = DEVICES.find(d => d.id === f.device).samahan;
    if (changed === 'operator' && f.operator !== 'all' && f.src === 'machine') f.src = 'all';
    if (changed === 'src' && f.src === 'machine') f.operator = 'all';
  }
  const matches = (b, f) => (f.samahan === 'all' || b.samahan === f.samahan) && (f.device === 'all' || b.device === f.device) && (f.operator === 'all' || b.by === f.operator) && (!f.src || f.src === 'all' || b.src === f.src) && (f.fish === 'all' || b.fish === f.fish) && (f.power === 'all' || b.power === f.power);

  function historyList() {
    const f = S.bh, q = f.q.toLowerCase(), r = RANGES[f.range];
    const list = BATCHES.filter(b => (!q || [b.id, b.by, b.samahan, b.device, b.fish].join(' ').toLowerCase().includes(q)) && inRange(b, r) && matches(b, f) && (f.status === 'all' || b.status === f.status));
    const k = f.sort, dir = f.dir;
    const val = b => k === 'dur' ? durMin(b.dur) : k === 'final' ? (b.final == null ? -1 : b.final) : (k === 'date' || k === 'id') ? b.id : b[k];
    return list.slice().sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  }
  function pageReports(tab) {
    const tabs = `<div class="tabs" role="tablist"><a role="tab" href="#/reports" class="${tab !== 'generate' ? 'on' : ''}" aria-selected="${tab !== 'generate'}">☷ Batch history</a><a role="tab" href="#/reports?tab=generate" class="${tab === 'generate' ? 'on' : ''}" aria-selected="${tab === 'generate'}">▦ Generate report</a></div>`;
    return `<div class="page-head"><div><h1>Reports</h1><p>The full batch history and shareable drying reports.</p></div></div>${tabs}${tab === 'generate' ? tabGenerate() : tabHistory()}`;
  }
  function tabHistory() {
    const f = S.bh, list = historyList(), per = 10, pages = Math.max(1, Math.ceil(list.length / per));
    if (f.page > pages) f.page = pages;
    const shown = list.slice((f.page - 1) * per, f.page * per);
    const cols = [['id', 'Batch no.'], ['date', 'Date'], ['samahan', 'Samahan'], ['device', 'Device'], ['by', 'Operator'], ['src', 'Started from'], ['fish', 'Fish type'], ['start', 'Start kg'], ['final', 'Final kg'], ['dur', 'Duration'], ['status', 'Status']];
    const active = f.q || f.range !== 'all' || ['samahan', 'device', 'operator', 'src', 'fish', 'power', 'status'].some(k => f[k] !== 'all');
    const dried = list.filter(b => b.status === 'Completed').reduce((a, b) => a + b.final, 0);
    return `
    <div class="filters f4">
      <div class="field"><label for="bh-q">Search</label><div class="search-wrap"><input class="input" id="bh-q" data-input="bh-q" placeholder="Batch no., operator, device…" value="${esc(f.q)}"></div></div>
      <div class="field"><label for="bh-range">Date range</label><select class="select" id="bh-range" data-change="bh" data-k="range">${['all', 'nov', 'oct'].concat(WEEKS.map(w => w.key)).map(k => opt(k, f.range, RANGES[k][0])).join('')}</select></div>
      ${filterSelects(f, 'bh', 'bh')}
      <div class="field"><label for="bh-st">Status</label><select class="select" id="bh-st" data-change="bh" data-k="status">${opt('all', f.status, 'All statuses')}${['Running', 'Completed', 'Stopped'].map(x => opt(x, f.status)).join('')}</select></div>
    </div>
    <div class="filters-row">
      <button class="btn btn-outline" data-action="bh-clear" ${active ? '' : 'disabled'}>×&nbsp; Clear filters</button>
      <button class="btn btn-outline" data-action="bh-export" ${list.length ? '' : 'disabled'}>↓&nbsp; Export list (CSV)</button>
      <span class="count"><b>${list.length}</b> batch${list.length === 1 ? '' : 'es'} found · <b>${fmtInt(dried)} kg</b> dried</span>
    </div>
    <section class="card" style="padding:4px 12px">
    ${list.length ? `<div class="table-wrap"><table class="tbl lined nowrap"><thead><tr>${cols.map(([k, l]) => `<th class="sortable" data-action="bh-sort" data-k="${k}" aria-sort="${f.sort === k ? (f.dir > 0 ? 'ascending' : 'descending') : 'none'}">${l}${f.sort === k ? (f.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>
      ${shown.map(b => `<tr class="click" data-action="open-batch" data-id="${b.id}" tabindex="0"><td class="nw"><b class="bno">${b.id}</b></td><td class="nw">${fmtShort(b.date)}</td><td class="wrap">${esc(b.samahan)}</td><td class="nw">${b.device}</td><td class="wrap ${b.src === 'machine' ? 'muted' : ''}">${esc(b.by)}</td><td class="nw">${srcCell(b)}</td><td>${esc(b.fish)}</td><td class="num">${kg(b.start)}</td><td class="num">${kg(b.final)}</td><td class="nw">${b.dur}</td><td class="status strong nw ${b.status === 'Running' ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="empty"><b>No batches match your filters</b>Try a different search, date range or filter.<br><br><button class="btn btn-outline" data-action="bh-clear">× Clear filters</button></div>`}
    </section>
    <div class="pager"><span class="muted">Showing ${list.length ? ((f.page - 1) * per + 1) + '–' + ((f.page - 1) * per + shown.length) : 0} of ${list.length} batches</span>
      <div class="pg"><button class="btn btn-outline" data-action="bh-page" data-d="-1" ${f.page <= 1 ? 'disabled' : ''}>←&nbsp; Previous</button><span>${f.page} / ${pages}</span><button class="btn btn-outline" data-action="bh-page" data-d="1" ${f.page >= pages ? 'disabled' : ''}>→&nbsp; Next</button></div></div>`;
  }
  function tabGenerate() {
    const r = S.rep;
    if (r.generating) return `<div class="gen-box" aria-live="polite"><h2><span class="spinner dark"></span> Generating your report…</h2><p class="sub" style="color:var(--text-2)">Collecting batch records, totals per fish type and operators.</p>
      <div class="progress"><i id="gen-bar" style="width:${r.progress}%"></i></div><b id="gen-txt">${r.progress}% · Collecting records</b></div>`;
    const ranges = REPORT_TYPES[r.type][2];
    if (r.type !== 'custom' && !ranges.includes(r.range)) r.range = ranges[0];
    return `
    <h2 class="section-title">1. Choose a report type</h2>
    <div class="type-grid">${Object.entries(REPORT_TYPES).map(([k, t]) => `<button class="type-card ${r.type === k ? 'active' : ''}" data-action="rep-type" data-v="${k}" aria-pressed="${r.type === k}"><b>${t[0]}</b><span>${t[1]}</span></button>`).join('')}</div>
    <section class="card"><h2 class="section-title">2. Set your filters</h2>
      <div class="report-filters">
        ${r.type === 'custom' ? `<div class="field"><label for="rp-from">From</label><input class="input" type="date" id="rp-from" data-change="rep" data-k="from" value="${r.from}" min="2026-10-01" max="${TODAY}"></div><div class="field"><label for="rp-to">To</label><input class="input" type="date" id="rp-to" data-change="rep" data-k="to" value="${r.to}" min="2026-10-01" max="${TODAY}"></div>`
          : `<div class="field"><label for="rp-range">Period</label><select class="select" id="rp-range" data-change="rep" data-k="range">${ranges.map(k => opt(k, r.range, RANGES[k][0])).join('')}</select></div>`}
        ${filterSelects(r, 'rp', 'rep')}
      </div></section>
    <section class="card" style="margin-top:20px"><h2 class="section-title">3. Choose a file format</h2>
      <div class="fmt-grid" role="radiogroup" aria-label="File format">
        <button class="fmt-card ${r.fmt === 'pdf' ? 'active' : ''}" role="radio" aria-checked="${r.fmt === 'pdf'}" data-action="rep-fmt" data-v="pdf"><span class="fmt-ic pdf">PDF</span><span><b>PDF document</b><small>Ready to print or share. Includes totals, operators and the batch list.</small></span></button>
        <button class="fmt-card ${r.fmt === 'csv' ? 'active' : ''}" role="radio" aria-checked="${r.fmt === 'csv'}" data-action="rep-fmt" data-v="csv"><span class="fmt-ic csv">CSV</span><span><b>CSV spreadsheet</b><small>Opens in Excel or Google Sheets for your own calculations.</small></span></button>
      </div>
      <button class="btn btn-primary" data-action="rep-generate" style="margin-top:22px">▦&nbsp; Generate report</button>
    </section>
    <section class="card" style="margin-top:24px"><h2 class="section-title" style="margin-bottom:14px">Recent reports</h2>
      ${RECENT_REPORTS.map((x, i) => `<div class="recent-row"><b>${esc(x.name)}</b><span>${esc(x.meta)} · ${x.fmt.toUpperCase()}</span><button class="btn btn-outline" data-action="recent-download" data-i="${i}">↓&nbsp; Download</button></div>`).join('')}
    </section>`;
  }
  function startGenerate() {
    const r = S.rep;
    if (r.type === 'custom' && (!r.from || !r.to || r.from > r.to)) { toast('Pick a start date that is on or before the end date.'); return; }
    r.generating = true; r.progress = 0; render();
    const steps = ['Collecting records', 'Adding up kilograms per fish type', 'Listing operators', 'Finishing up'];
    const tick = setInterval(() => {
      r.progress = Math.min(100, r.progress + 10);
      const bar = $('#gen-bar'), txt = $('#gen-txt');
      if (!bar) { clearInterval(tick); r.generating = false; return; }
      bar.style.width = r.progress + '%'; txt.textContent = r.progress + '% · ' + steps[Math.min(3, Math.floor(r.progress / 26))];
      if (r.progress >= 100) { clearInterval(tick); setTimeout(() => { r.generating = false; S.lastReport = Object.assign({}, r, { generating: false, progress: 0 }); store.set('agap.lastReport', S.lastReport); go('#/reports/preview'); toast('✓ Your report is ready.'); }, 250); }
    }, 120);
  }
  function groupOperators(list) {
    const m = {};
    list.forEach(b => { const key = b.src === 'machine' ? 'Started on machine' : b.by;
      const g = m[key] || (m[key] = { name: key, samahan: b.src === 'machine' ? 'Touchscreen · no account' : b.samahan, machine: b.src === 'machine', batches: 0, fresh: 0, dried: 0, devices: new Set() });
      g.batches++; g.fresh += b.start; if (b.status === 'Completed') g.dried += b.final; g.devices.add(b.device); });
    return Object.values(m).sort((a, b) => (a.machine - b.machine) || (b.dried - a.dried));
  }
  function buildReport(cfg) {
    const range = cfg.type === 'custom' ? ['custom', cfg.from, cfg.to] : RANGES[cfg.range];
    const list = BATCHES.filter(b => inRange(b, range) && matches(b, cfg));
    const done = list.filter(b => b.status === 'Completed');
    const sum = (a, k) => a.reduce((s, b) => s + (b[k] || 0), 0);
    const driedKg = sum(done, 'final'), freshDone = sum(done, 'start');
    const byFish = fishAgg(list).filter(r => r.batches > 0).sort((a, b) => b.dried - a.dried || b.batches - a.batches);
    const group = (key) => { const m = {}; list.forEach(b => { const g = m[b[key]] || (m[b[key]] = { name: b[key], samahan: b.samahan, batches: 0, fresh: 0, dried: 0, mins: 0, done: 0 }); g.batches++; g.fresh += b.start; if (b.status === 'Completed') { g.dried += b.final; g.mins += durMin(b.dur); g.done++; } }); return Object.values(m).sort((a, b) => b.dried - a.dried); };
    const avgMin = done.length ? Math.round(sum(done.map(b => ({ m: durMin(b.dur) })), 'm') / done.length) : 0;
    const title = { weekly: 'Weekly drying report', monthly: 'Monthly drying report', yearly: 'Yearly drying report', custom: 'Custom-range drying report' }[cfg.type];
    const period = cfg.type === 'custom' ? fmtNice(cfg.from) + ' – ' + fmtNice(cfg.to) : range[0];
    const note = range[1] < FIRST_RECORD ? 'Records start ' + fmtNice(FIRST_RECORD) + '; earlier dates have no data.' : '';
    const scope = [cfg.samahan === 'all' ? 'All samahan' : cfg.samahan, cfg.device === 'all' ? 'All devices' : cfg.device, cfg.operator === 'all' ? 'All operators' : cfg.operator, !cfg.src || cfg.src === 'all' ? 'Phone app and machine' : cfg.src === 'app' ? 'Phone app only' : 'Machine only', cfg.fish === 'all' ? 'All fish types' : cfg.fish, cfg.power === 'all' ? 'All power sources' : cfg.power].join(' · ');
    // batches over time
    let buckets;
    if (cfg.type === 'yearly') buckets = MONTHS.map((m, i) => [m, list.filter(b => +b.date.slice(5, 7) === i + 1).length, m + ' 2026']).slice(+FIRST_RECORD.slice(5, 7) - 1, +TODAY.slice(5, 7));
    else { const from = new Date(range[1] + 'T00:00:00'), to = new Date((range[2] < TODAY ? range[2] : TODAY) + 'T00:00:00'); buckets = [];
      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) { const iso = d.toISOString ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : ''; buckets.push([String(d.getDate()), list.filter(b => b.date === iso).length, MONTHS[d.getMonth()] + ' ' + d.getDate()]); } }
    const fromMachine = list.filter(b => b.src === 'machine').length;
    return { cfg, title, period, note, scope, list, fromMachine, done: done.length, running: list.filter(b => b.status === 'Running').length, stopped: list.filter(b => b.status === 'Stopped').length,
      fresh: sum(list, 'start'), driedKg, reduction: freshDone ? Math.round((1 - driedKg / freshDone) * 100) : 0, avgDur: Math.floor(avgMin / 60) + ' h ' + String(avgMin % 60).padStart(2, '0') + ' m',
      byFish, byOperator: groupOperators(list), bySamahan: group('samahan'), buckets, generated: fmtNice(TODAY) + ', ' + NOW_LABEL + ' · ' + S.admin.name };
  }
  function pageReportPreview() {
    const R = buildReport(S.lastReport);
    const maxB = Math.max(1, ...R.buckets.map(x => x[1]));
    const totalRowDried = R.byFish.reduce((a, r) => a + r.dried, 0);
    const listShown = S.rep.showAll ? R.list : R.list.slice(0, 12);
    const fmtBtn = f => f === 'pdf' ? '↓&nbsp; Download PDF' : '↓&nbsp; Download CSV';
    const other = S.rep.fmt === 'pdf' ? 'csv' : 'pdf';
    return `
    <div class="page-head" style="margin-bottom:18px"><div><h1>${R.title}</h1><p>${esc(R.period)} · ${esc(R.scope)}</p>${R.note ? `<p class="report-note">ⓘ ${esc(R.note)}</p>` : ''}</div></div>
    <div class="no-print report-actions">
      <a class="btn btn-outline" href="#/reports?tab=generate">←&nbsp; Edit filters</a><span class="spacer"></span>
      <button class="btn btn-primary" data-action="rep-download" data-fmt="${S.rep.fmt}">${fmtBtn(S.rep.fmt)}</button>
      <button class="btn btn-outline" data-action="rep-download" data-fmt="${other}">${fmtBtn(other)}</button>
      <button class="btn btn-outline" data-action="rep-print">⎙&nbsp; Print</button></div>
    ${!R.list.length ? `<div class="card empty"><b>No batches in this report</b>Try a different period or remove some filters.</div>` : `
    <div class="kpis">
      <div class="kpi static"><span class="k-label">Total batches</span><span class="k-value">${R.list.length}</span><span class="k-sub">${R.done} done · ${R.running} running · ${R.stopped} stopped · ${R.fromMachine} from machine</span></div>
      <div class="kpi static hero"><span class="k-label">Total fish dried</span><span class="k-value">${fmtInt(R.driedKg)} kg</span><span class="k-sub">Final weight · completed batches</span></div>
      <div class="kpi static"><span class="k-label">Fresh fish loaded</span><span class="k-value">${fmtInt(R.fresh)} kg</span><span class="k-sub">All batches in this report</span></div>
      <div class="kpi static"><span class="k-label">Avg. duration</span><span class="k-value">${R.avgDur}</span><span class="k-sub">Completed batches only</span></div>
      <div class="kpi static"><span class="k-label">Weight reduction</span><span class="k-value">${R.reduction}%</span><span class="k-sub">Completed batches only</span></div></div>
    <div class="grid-half stack-md">
      <section class="card"><h2>Kilograms dried by fish type</h2><p class="sub">How much of each fish was dried, plus the total</p>
        <div class="table-wrap" style="margin-top:12px"><table class="tbl lined"><thead><tr><th>Fish type</th><th class="num">Batches</th><th class="num">Fresh loaded</th><th class="num">Fish dried</th><th class="num">Share</th></tr></thead><tbody>
        ${R.byFish.map(r => `<tr><td><span class="swatch" style="background:${fishColor(r.fish)}"></span><b>${esc(r.fish)}</b></td><td class="num">${r.batches}</td><td class="num">${fmtInt(r.kg)} kg</td><td class="num"><b>${fmtInt(r.dried)} kg</b></td><td class="num">${totalRowDried ? Math.round(r.dried / totalRowDried * 100) : 0}%</td></tr>`).join('')}
        <tr class="total-row"><td><b>Total</b></td><td class="num"><b>${R.list.length}</b></td><td class="num"><b>${fmtInt(R.fresh)} kg</b></td><td class="num"><b>${fmtInt(R.driedKg)} kg</b></td><td class="num"><b>100%</b></td></tr></tbody></table></div></section>
      <section class="card"><h2>Fish dried share</h2><p class="sub">Share of kilograms dried</p>
        <div class="fish-body compact">${donutChart(R.byFish.filter(r => r.dried > 0).map(r => ({ label: r.fish, value: r.dried, color: fishColor(r.fish), tip: `<b>${esc(r.fish)}</b><br>${fmtInt(r.dried)} kg dried · ${r.batches} batches` })), fmtInt(R.driedKg), 'kg dried', 'Fish dried share')}
          <ul class="donut-legend">${R.byFish.map(r => `<li><span class="swatch" style="background:${fishColor(r.fish)}"></span><span class="nm">${esc(r.fish)}</span><span class="vl">${fmtInt(r.dried)} kg</span><span class="pc">${totalRowDried ? Math.round(r.dried / totalRowDried * 100) : 0}%</span><span></span></li>`).join('')}</ul></div></section>
    </div>
    <section class="card" style="margin-bottom:20px"><h2>Batches over time</h2><p class="sub">${esc(R.period)}</p>
      <div class="dbars" role="img" aria-label="Batches over time">${R.buckets.map(o => `<div class="col"><span class="v">${o[1] || ''}</span><span class="b" style="height:${Math.round(o[1] / maxB * 96)}px" tabindex="0" data-tip="<b>${o[2] || o[0]}</b> · ${o[1]} batches"></span><small>${o[0]}</small></div>`).join('')}</div></section>
    <div class="grid-half stack-md">
      <section class="card"><h2 style="margin-bottom:8px">Operators</h2><div class="table-wrap"><table class="tbl lined"><thead><tr><th>Operator</th><th>Samahan</th><th class="num">Batches</th><th class="num">Fish dried</th></tr></thead><tbody>
        ${R.byOperator.map(o => `<tr class="${o.machine ? 'machine-row' : ''}"><td><b>${esc(o.name)}</b>${o.machine ? `<br><small class="muted">${Array.from(o.devices).sort().join(', ')}</small>` : ''}</td><td>${esc(o.samahan)}</td><td class="num">${o.batches}</td><td class="num">${fmtInt(o.dried)} kg</td></tr>`).join('')}</tbody></table></div>
        <p class="hint" style="margin-top:10px">${R.fromMachine} of ${R.list.length} batches were started on the machine’s touchscreen, which has no member account, so they’re listed by device.</p></section>
      <section class="card"><h2 style="margin-bottom:8px">Association summary</h2><div class="table-wrap"><table class="tbl lined"><thead><tr><th>Samahan</th><th class="num">Batches</th><th class="num">Fish dried</th><th class="num">Avg. duration</th></tr></thead><tbody>
        ${R.bySamahan.map(o => { const m = o.done ? Math.round(o.mins / o.done) : 0; return `<tr><td><b>${esc(o.name)}</b></td><td class="num">${o.batches}</td><td class="num">${fmtInt(o.dried)} kg</td><td class="num">${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m</td></tr>`; }).join('')}</tbody></table></div></section>
    </div>
    <section class="card"><div class="card-head"><div><h2>Batch list</h2><p class="sub">${R.list.length} batches · every batch number in this report</p></div>${R.list.length > 12 ? `<button class="link-btn no-print" data-action="rep-showall">${S.rep.showAll ? 'Show first 12' : 'Show all ' + R.list.length}</button>` : ''}</div>
      <div class="table-wrap"><table class="tbl lined"><thead><tr><th>Batch no.</th><th>Date</th><th>Samahan</th><th>Device</th><th>Operator</th><th>Started from</th><th>Fish type</th><th class="num">Start kg</th><th class="num">Final kg</th><th>Status</th></tr></thead><tbody>
      ${listShown.map(b => `<tr class="click" data-action="open-batch" data-id="${b.id}"><td class="nw"><b class="bno">${b.id}</b></td><td class="nw">${fmtShort(b.date)}</td><td>${esc(b.samahan)}</td><td class="nw">${b.device}</td><td class="${b.src === 'machine' ? 'muted' : ''}">${esc(b.by)}</td><td class="nw">${srcCell(b)}</td><td>${esc(b.fish)}</td><td class="num">${kg(b.start)}</td><td class="num">${kg(b.final)}</td><td class="status nw ${b.status === 'Running' ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</td></tr>`).join('')}
      </tbody></table></div></section>`}
    <p class="foot-note">Generated ${esc(R.generated)}</p>`;
  }

  function reportCSV(R) {
    const rows = [['AGAP Web — ' + R.title], ['Period', R.period], ['Filters', R.scope], ['Generated', R.generated]].concat(R.note ? [['Note', R.note]] : [], [[]],
      [['SUMMARY'], ['Total batches', R.list.length], ['Started on machine', R.fromMachine], ['Completed', R.done], ['Running', R.running], ['Stopped', R.stopped], ['Total fish dried (kg)', R.driedKg.toFixed(1)], ['Fresh fish loaded (kg)', R.fresh.toFixed(1)], ['Average duration', R.avgDur], ['Weight reduction', R.reduction + '%'], [],
      ['KILOGRAMS DRIED BY FISH TYPE'], ['Fish type', 'Batches', 'Fresh loaded (kg)', 'Fish dried (kg)', 'Share of dried']]);
    R.byFish.forEach(r => rows.push([r.fish, r.batches, r.kg.toFixed(1), r.dried.toFixed(1), (R.driedKg ? Math.round(r.dried / R.driedKg * 100) : 0) + '%']));
    rows.push(['TOTAL', R.list.length, R.fresh.toFixed(1), R.driedKg.toFixed(1), '100%'], [], ['OPERATORS'], ['Operator', 'Samahan', 'Batches', 'Fish dried (kg)']);
    R.byOperator.forEach(o => rows.push([o.name + (o.machine ? ' (' + Array.from(o.devices).sort().join(', ') + ')' : ''), o.samahan, o.batches, o.dried.toFixed(1)]));
    rows.push([], ['ASSOCIATIONS'], ['Samahan', 'Batches', 'Fish dried (kg)']);
    R.bySamahan.forEach(o => rows.push([o.name, o.batches, o.dried.toFixed(1)]));
    rows.push([], ['BATCH LIST'], ['Batch no.', 'Date', 'Start time', 'Samahan', 'Device', 'Operator', 'Started from', 'Fish type', 'Start kg', 'Final kg', 'Duration', 'Avg. temp (°C)', 'Power source', 'Status']);
    R.list.forEach(b => rows.push([b.id, b.date, b.time, b.samahan, b.device, b.by, SRC_LABEL[b.src], b.fish, b.start, b.final == null ? '' : b.final, b.dur, b.temp, b.power, b.status]));
    return rows;
  }
  function reportPDF(R) {
    const doc = new AgapPDF(), M = 40, PW = doc.W - 2 * M;
    let y = 0;
    const header = (first) => {
      doc.rect(0, 0, doc.W, first ? 86 : 40, '#0a2a66');
      doc.text(M, first ? 30 : 25, 'AGAP Web', { size: first ? 11 : 9, bold: true, color: '#9ec5f4' });
      if (first) { doc.text(M, 56, R.title, { size: 20, bold: true, color: '#ffffff' }); doc.text(M, 74, R.period, { size: 10, color: '#ffffff' }); doc.text(doc.W - M, 30, 'Office of Agriculture · ' + PROVINCE, { size: 9, color: '#ffffff', align: 'right' }); }
      else doc.text(doc.W - M, 25, R.title + ' · ' + R.period, { size: 9, color: '#ffffff', align: 'right' });
      y = first ? 108 : 64;
    };
    const ensure = h => { if (y + h > doc.H - 50) { doc.addPage(); header(false); return true; } return false; };
    const section = t => { ensure(40); doc.text(M, y + 12, t, { size: 13, bold: true }); y += 24; };
    const table = (cols, rows, opts) => {
      opts = opts || {};
      const pad = opts.pad || 6, fs = opts.size || 9;
      const head = () => { doc.rect(M, y, PW, 20, '#eaf3ff'); let x = M; cols.forEach(c => { doc.text(c.align === 'right' ? x + c.w - pad : x + pad, y + 13.5, c.h, { size: fs - 0.5, bold: true, color: '#4a5b7a', align: c.align, maxW: c.w - pad * 2 }); x += c.w; }); y += 20; };
      head();
      rows.forEach((r, ri) => {
        if (ensure(18)) head();
        const isTotal = opts.total && ri === rows.length - 1;
        if (isTotal) doc.rect(M, y, PW, 18, '#f5f9ff');
        let x = M; cols.forEach((c, ci) => {
          let v = r[ci];
          if (c.swatch && !isTotal) { doc.rect(x + pad, y + 5, 8, 8, fishColor(v)); }
          doc.text(c.align === 'right' ? x + c.w - pad : x + pad + (c.swatch && !isTotal ? 12 : 0), y + 12.5, v, { size: fs, bold: isTotal || c.bold, align: c.align, maxW: c.w - pad * 2 });
          x += c.w;
        });
        doc.line(M, y + 18, M + PW, y + 18, '#e3ecf8'); y += 18;
      });
      y += 14;
    };
    header(true);
    doc.text(M, y, 'Filters: ' + R.scope, { size: 9, color: '#4a5b7a', maxW: PW }); y += 16;
    if (R.note) { doc.text(M, y, R.note, { size: 9, color: '#4a5b7a', maxW: PW }); y += 16; }
    const kp = [['Total batches', String(R.list.length), [R.done + ' done · ' + R.running + ' running', R.stopped + ' stopped']], ['Total fish dried', fmtInt(R.driedKg) + ' kg', 'completed batches'], ['Fresh fish loaded', fmtInt(R.fresh) + ' kg', 'all batches'], ['Avg. duration', R.avgDur, 'completed only'], ['Weight reduction', R.reduction + '%', 'completed only']];
    const bw = (PW - 4 * 8) / 5;
    kp.forEach((k, i) => { const x = M + i * (bw + 8); doc.rect(x, y, bw, 66, i === 1 ? '#eaf3ff' : '#ffffff', '#cddef4'); doc.text(x + 8, y + 15, k[0], { size: 8, color: '#4a5b7a', maxW: bw - 14 }); doc.text(x + 8, y + 35, k[1], { size: 14, bold: true, color: '#0a2a66', maxW: bw - 14 }); [].concat(k[2]).forEach((t, li) => doc.text(x + 8, y + 50 + li * 9, t, { size: 7, color: '#4a5b7a', maxW: bw - 12 })); });
    y += 84;
    section('Kilograms dried by fish type');
    table([{ h: 'Fish type', w: 165, swatch: true }, { h: 'Batches', w: 70, align: 'right' }, { h: 'Fresh fish loaded', w: 110, align: 'right' }, { h: 'Fish dried', w: 100, align: 'right', bold: true }, { h: 'Share of dried', w: PW - 445, align: 'right' }],
      R.byFish.map(r => [r.fish, String(r.batches), fmtInt(r.kg) + ' kg', fmtInt(r.dried) + ' kg', (R.driedKg ? Math.round(r.dried / R.driedKg * 100) : 0) + '%']).concat([['TOTAL', String(R.list.length), fmtInt(R.fresh) + ' kg', fmtInt(R.driedKg) + ' kg', '100%']]), { total: true });
    section('Operators');
    table([{ h: 'Operator', w: 170, bold: true }, { h: 'Samahan', w: 150 }, { h: 'Batches', w: 80, align: 'right' }, { h: 'Fish dried', w: PW - 400, align: 'right' }], R.byOperator.map(o => [o.machine ? 'Started on machine' : o.name, o.machine ? 'No account · ' + o.devices.size + ' devices' : o.samahan, String(o.batches), fmtInt(o.dried) + ' kg']));
    if (R.fromMachine) { y -= 6; doc.text(M, y, R.fromMachine + ' of ' + R.list.length + ' batches were started on the machine touchscreen (no member account) and are listed by device.', { size: 8.5, color: '#4a5b7a', maxW: PW }); y += 16; }
    section('Association summary');
    table([{ h: 'Samahan', w: 220, bold: true }, { h: 'Batches', w: 100, align: 'right' }, { h: 'Fish dried', w: PW - 320, align: 'right' }], R.bySamahan.map(o => [o.name, String(o.batches), fmtInt(o.dried) + ' kg']));
    section('Batch list (' + R.list.length + ' batches)');
    table([{ h: 'Batch no.', w: 46, bold: true }, { h: 'Date', w: 37 }, { h: 'Samahan', w: 76 }, { h: 'Device', w: 47 }, { h: 'Operator', w: 98 }, { h: 'From', w: 46 }, { h: 'Fish type', w: 56 }, { h: 'Start', w: 28, align: 'right' }, { h: 'Final', w: 28, align: 'right' }, { h: 'Status', w: PW - 462 }],
      R.list.map(b => [b.id, fmtShort(b.date), b.samahan, b.device, b.src === 'machine' ? b.device + ' (touchscreen)' : b.by, SRC_LABEL[b.src], b.fish, kg(b.start), b.final == null ? '-' : kg(b.final), b.status]), { size: 7.6, pad: 4 });
    const n = doc.pages.length;
    doc.pages.forEach((ops, i) => { doc.ops = ops; doc.line(M, doc.H - 34, doc.W - M, doc.H - 34, '#cddef4'); doc.text(M, doc.H - 22, 'Generated ' + R.generated, { size: 8, color: '#4a5b7a' }); doc.text(doc.W - M, doc.H - 22, 'Page ' + (i + 1) + ' of ' + n, { size: 8, color: '#4a5b7a', align: 'right' }); });
    return doc.output();
  }
  function downloadReport(cfg, fmt) {
    const R = buildReport(cfg), base = 'AGAP_' + (R.title + ' ' + R.period).replace(/[^\w]+/g, '_').replace(/_+$/, '');
    if (fmt === 'pdf') saveBlob(base + '.pdf', reportPDF(R)); else download(base + '.csv', reportCSV(R));
    toast(`✓ ${fmt.toUpperCase()} report downloaded · ${R.list.length} batches · ${fmtInt(R.driedKg)} kg dried`);
  }

  /* ---------------- fish types ---------------- */
  function pageFish() {
    const stats = fishAgg(BATCHES), totalDried = stats.reduce((a, r) => a + r.dried, 0);
    const activeCount = S.fishTypes.filter(f => f.active).length;
    return `
    <div class="page-head"><div><h1>Fish types</h1><p>The fish members can choose when they start a batch. New types appear in filters, charts and reports.</p></div>
      <div class="actions"><button class="btn btn-primary" data-action="fish-add" ${S.fishTypes.length >= FISH_PALETTE.length ? 'disabled title="Up to 8 fish types"' : ''}>+&nbsp; Add fish type</button></div></div>
    <section class="card" style="padding:8px 8px"><div class="table-wrap"><table class="tbl lined"><thead><tr><th>Fish type</th><th>English name</th><th>Status</th><th class="num">Batches (all time)</th><th class="num">Fish dried</th><th class="num">Share</th><th>Actions</th></tr></thead><tbody>
      ${S.fishTypes.map((f, i) => { const s = stats.find(r => r.fish === f.name) || { batches: 0, dried: 0 }; return `<tr><td><span class="swatch" style="background:${f.color}"></span><b>${esc(f.name)}</b></td><td>${esc(f.english || '—')}</td><td>${f.active ? '<span class="pill-on" style="min-width:0">✓ Active</span>' : '<span class="pill-off" style="min-width:0">○ Archived</span>'}</td><td class="num">${s.batches}</td><td class="num">${fmtInt(s.dried)} kg</td><td class="num">${totalDried ? Math.round(s.dried / totalDried * 100) : 0}%</td>
        <td><div class="row-actions one-line"><button class="btn btn-outline" data-action="fish-edit" data-i="${i}">✎ Edit</button><button class="btn btn-outline" data-action="fish-archive" data-i="${i}">${f.active ? '⊘ Archive' : '✓ Restore'}</button>${s.batches ? '' : `<button class="btn btn-outline" data-action="fish-delete" data-i="${i}" style="color:var(--danger);border-color:var(--danger)">🗑 Delete</button>`}</div></td></tr>`; }).join('')}
    </tbody></table></div></section>
    <p class="foot-note">${activeCount} active · ${S.fishTypes.length - activeCount} archived · up to ${FISH_PALETTE.length} fish types. Archived types stay in past reports but can’t be chosen for new batches. Types already used in batches can’t be deleted.</p>`;
  }
  function fishModal(o) {
    const f = o.i != null ? S.fishTypes[o.i] : { name: '', english: '' };
    return `<div class="backdrop modal-backdrop" data-action="close-overlay"></div>
    <div class="modal small" role="dialog" aria-modal="true" aria-labelledby="fm-title"><h2 id="fm-title">${o.i != null ? 'Edit fish type' : 'Add fish type'}</h2><p class="lede">${o.i != null ? 'Renaming also updates past batch records and reports.' : 'Members will be able to choose it in the AGAP mobile app.'}</p>
      <form data-submit="fish" novalidate style="display:flex;flex-direction:column;gap:18px">
        <div class="field"><label for="fm-name">Fish type (local name)</label><input class="input" id="fm-name" name="name" value="${esc(f.name)}" placeholder="e.g. Pusit" required maxlength="30"></div>
        <div class="field"><label for="fm-en">English name (optional)</label><input class="input" id="fm-en" name="english" value="${esc(f.english || '')}" placeholder="e.g. Squid" maxlength="40"></div>
        <p class="field-error" id="fm-err" role="alert" hidden></p>
        <div class="actions"><button type="button" class="btn btn-outline" data-action="close-overlay">×&nbsp; Cancel</button><button type="submit" class="btn btn-primary">✓&nbsp; Save fish type</button></div>
      </form></div>`;
  }
  function saveFish(form) {
    const o = S.overlay, err = $('#fm-err');
    const name = form.name.value.trim().replace(/\s+/g, ' '), english = form.english.value.trim();
    const fail = m => { err.textContent = '! ' + m; err.hidden = false; form.name.classList.add('invalid'); form.name.focus(); };
    if (!name) return fail('Enter the fish type name.');
    if (S.fishTypes.some((f, i) => f.name.toLowerCase() === name.toLowerCase() && i !== o.i)) return fail('That fish type already exists.');
    if (o.i == null) { const used = S.fishTypes.map(f => f.color); S.fishTypes.push({ name, english, active: true, color: FISH_PALETTE.find(c => !used.includes(c)) || FISH_PALETTE[0] }); toast(`✓ ${name} added. Members can now choose it in the app.`); }
    else {
      const f = S.fishTypes[o.i], old = f.name;
      if (old !== name) { BATCHES.forEach(b => { if (b.fish === old) b.fish = name; }); DEVICES.forEach(d => { if (d.run && d.run.fish === old) d.run.fish = name; }); S.fishRen[old] = name; Object.keys(S.fishRen).forEach(k => { if (S.fishRen[k] === old) S.fishRen[k] = name; }); store.set('agap.fishRen', S.fishRen); }
      ['mon', 'bh', 'rep'].forEach(k => { if (S[k].fish === old) S[k].fish = name; });
      Object.assign(f, { name, english }); toast(`✓ ${name} saved.`);
    }
    store.set('agap.fish', S.fishTypes); S.overlay = null; render(); restoreFocus();
  }

  /* ---------------- members ---------------- */
  function pageMembers() {
    const a = S.acc, q = a.q.toLowerCase(), qd = q.replace(/\D/g, '');
    const list = S.members.filter(x => (!q || x.name.toLowerCase().includes(q) || (qd && x.phone.includes(qd)) || x.device.toLowerCase().includes(q)) && (a.samahan === 'all' || x.samahan === a.samahan) && (a.status === 'all' || (a.status === 'active') === x.active));
    return `
    <div class="page-head"><div><h1>Members</h1><p>Manage cooperative members who operate the dehydrators with the AGAP mobile app.</p></div><div class="actions"><button class="btn btn-primary" data-action="acc-add">+&nbsp; Add member</button></div></div>
    <div class="filters f3">
      <div class="field"><label for="ac-q">Search members</label><div class="search-wrap"><input class="input" id="ac-q" data-input="acc-q" placeholder="Name, phone number or device" value="${esc(a.q)}"></div></div>
      <div class="field"><label for="ac-sam">Samahan</label><select class="select" id="ac-sam" data-change="acc" data-k="samahan"><option value="all">All samahan</option>${Object.keys(SAMAHAN).map(s => `<option ${a.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label for="ac-st">Status</label><select class="select" id="ac-st" data-change="acc" data-k="status"><option value="all">All statuses</option><option value="active" ${a.status === 'active' ? 'selected' : ''}>Active</option><option value="disabled" ${a.status === 'disabled' ? 'selected' : ''}>Disabled</option></select></div>
    </div>
    <section class="card" style="padding:8px 8px">
      ${list.length ? `<div class="table-wrap"><table class="tbl lined"><thead><tr><th>Name</th><th>Phone number</th><th>Samahan</th><th>Assigned device</th><th>Status</th><th>Last app login</th><th>Actions</th></tr></thead><tbody>
      ${list.map(x => { const i = S.members.indexOf(x); return `<tr><td class="top"><b>${esc(x.name)}</b></td><td class="top nw">${fmtPhone(x.phone)}</td><td class="top">${esc(x.samahan)}<br><small class="muted">${esc(SAMAHAN[x.samahan] ? SAMAHAN[x.samahan].town : '')}</small></td><td class="top nw">${x.device ? `<a class="link-btn" href="#/devices?open=${x.device}">${x.device}</a>` : '<span class="muted">Not assigned</span>'}</td><td class="top nw"><span class="${x.active ? 'pill-on' : 'pill-off'}" style="min-width:0">${x.active ? '✓ Active' : '○ Disabled'}</span></td><td class="top" style="max-width:110px">${esc(x.last)}</td>
        <td class="top"><div class="row-actions one-line"><button class="btn btn-outline" data-action="acc-edit" data-i="${i}" aria-label="Edit ${esc(x.name)}">✎ Edit</button><button class="btn btn-outline" data-action="acc-toggle" data-i="${i}" aria-label="${x.active ? 'Disable' : 'Enable'} ${esc(x.name)}">${x.active ? '⊘ Disable' : '✓ Enable'}</button><button class="btn btn-outline" data-action="acc-reset" data-i="${i}" title="Reset password" aria-label="Reset password for ${esc(x.name)}">⟳ Reset</button></div></td></tr>`; }).join('')}
      </tbody></table></div>` : `<div class="empty"><b>No members found</b>Try a different name, phone number, samahan or status.</div>`}
    </section>
    <p class="foot-note">${S.members.length} member${S.members.length === 1 ? '' : 's'} · Members sign in to the AGAP mobile app with their phone number.</p>
    <div class="info-bar">ⓘ The admin account isn’t listed here and can’t be deleted. Update your username, phone number and password in <a class="link-btn" href="#/profile">My profile</a>.</div>`;
  }
  function memberModal(o) {
    const x = o.i != null ? S.members[o.i] : { name: '', phone: '', samahan: Object.keys(SAMAHAN)[0], device: '' };
    const edit = o.i != null;
    return `<div class="backdrop modal-backdrop" data-action="close-overlay"></div>
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="am-title"><h2 id="am-title">${edit ? 'Edit member' : 'Add member'}</h2><p class="lede">Members use the AGAP mobile app to run and monitor their samahan’s dehydrator.</p>
      <form data-submit="member" novalidate><div class="form-grid">
        <div class="field"><label for="am-name">Full name</label><input class="input" id="am-name" name="name" value="${esc(x.name)}" placeholder="e.g. Carlo Mendoza" required></div>
        <div class="field"><label for="am-phone">Phone number</label><input class="input" id="am-phone" name="phone" type="tel" inputmode="tel" value="${esc(fmtPhone(x.phone))}" placeholder="0917 123 4567" required></div>
        <div class="field"><label for="am-sam">Samahan</label><select class="select" id="am-sam" name="samahan" data-change="member-sam">${Object.keys(SAMAHAN).map(s => `<option ${x.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label for="am-dev">Assigned device</label><select class="select" id="am-dev" name="device">${deviceOptions(x.samahan, x.device)}</select></div>
        ${edit ? '' : `<div class="field full"><label for="am-pw">Temporary password</label><input class="input" id="am-pw" name="pw" type="text" value="${genPw()}" required autocomplete="off"><span class="hint">A unique password was generated. It will be sent to the member by SMS. Members change it when they first sign in.</span></div>`}
        <p class="field-error full" id="am-err" role="alert" hidden></p>
      </div>
      <div class="actions ${edit ? 'three' : ''}"><button type="button" class="btn btn-outline" data-action="close-overlay">×&nbsp; Cancel</button>${edit ? `<button type="button" class="btn btn-outline" data-action="acc-delete" data-i="${o.i}" style="color:var(--danger);border-color:var(--danger)">🗑&nbsp; Delete</button>` : ''}<button type="submit" class="btn btn-primary" id="am-save">✓&nbsp; Save member</button></div>
      </form></div>`;
  }
  function deviceOptions(sam, cur) {
    return `<option value="">Not assigned</option>` + DEVICES.filter(d => d.samahan === sam).map(d => `<option value="${d.id}" ${cur === d.id ? 'selected' : ''}>${d.id} · ${esc(d.location.split(',')[0])}</option>`).join('');
  }
  function confirmModal(title, text, confirmLabel, action, data, danger, noConfirm) {
    return `<div class="backdrop modal-backdrop" data-action="close-overlay"></div>
    <div class="modal small" role="alertdialog" aria-modal="true" aria-labelledby="cm-title"><h2 id="cm-title">${esc(title)}</h2><p class="lede">${esc(text)}</p>
      <div class="actions"><button class="btn btn-outline" data-action="close-overlay" ${noConfirm ? 'style="grid-column:1/-1"' : ''}>${noConfirm ? 'OK, got it' : '×&nbsp; Cancel'}</button>${noConfirm ? '' : `<button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="${action}" ${data}>${confirmLabel}</button>`}</div></div>`;
  }
  function saveMember(form) {
    const o = S.overlay, err = $('#am-err');
    const v = { name: form.name.value.trim(), phone: normPhone(form.phone.value), samahan: form.samahan.value, device: form.device.value };
    const fail = (m, el) => { err.textContent = '! ' + m; err.hidden = false; form.querySelectorAll('.invalid').forEach(x => x.classList.remove('invalid')); if (el) { el.classList.add('invalid'); el.focus(); } };
    if (!v.name) return fail('Enter the member’s full name.', form.name);
    if (!validPhone(v.phone)) return fail('Enter an 11-digit mobile number that starts with 09, e.g. 0917 123 4567.', form.phone);
    if (v.phone === S.admin.phone || S.members.some((m, i) => m.phone === v.phone && i !== o.i)) return fail('This phone number is already registered to another account.', form.phone);
    if (o.i == null && form.pw.value.length < 12) return fail('Temporary password must be at least 12 characters.', form.pw);
    const btn = $('#am-save'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Saving…';
    setTimeout(() => {
      if (o.i == null) { S.members.push(Object.assign(v, { active: true, last: 'Never' })); toast(`✓ ${v.name} added. Sign-in details were sent to ${fmtPhone(v.phone)}.`); }
      else { Object.assign(S.members[o.i], v); toast(`✓ Changes to ${v.name} saved.`); }
      saveMembers(); S.overlay = null; render(); restoreFocus();
    }, 700);
  }

  /* ---------------- profile (admin) ---------------- */
  function pageProfile() {
    const u = S.admin;
    return `<div class="page-head"><div><h1>My profile</h1><p>Keep the admin account details up to date.</p></div></div>
    <div class="grid-half" style="gap:24px">
      <section class="card" style="padding:24px"><h2 style="margin-bottom:28px">Account details</h2>
        <form data-submit="profile" novalidate style="display:flex;flex-direction:column;gap:16px">
          <div class="field"><label for="pf-name">Full name</label><input class="input" id="pf-name" name="name" value="${esc(u.name)}" required></div>
          <div class="field"><label for="pf-user">Username</label><input class="input" id="pf-user" name="username" value="${esc(u.username)}" autocomplete="username" required><span class="hint">4–30 characters: letters, numbers, dots or underscores.</span></div>
          <div class="field"><label for="pf-phone">Phone number</label><input class="input" id="pf-phone" name="phone" type="tel" inputmode="tel" value="${esc(fmtPhone(u.phone))}" required><span class="hint">Used for sign-in and password reset codes.</span></div>
          <p style="margin:6px 0 10px;color:var(--text-2)">Role: Admin · ${esc(u.office)}<br><small>The admin account can’t be deleted.</small></p>
          <p class="field-error" id="pf-err" role="alert" hidden></p>
          <button class="btn btn-primary btn-block" type="submit">✓&nbsp; Save changes</button>
          <button class="btn btn-outline btn-block" type="button" data-action="signout-ask">→&nbsp; Sign out</button>
        </form></section>
      <section class="card" style="padding:24px"><h2 style="margin-bottom:28px">Change password</h2>
        <form data-submit="password" novalidate style="display:flex;flex-direction:column;gap:16px">
          <div class="field"><label for="pw-cur">Current password</label><input class="input" id="pw-cur" name="cur" type="password" autocomplete="current-password" placeholder="Your current password"></div>
          <div class="field"><label for="pw-new">New password</label><input class="input" id="pw-new" name="nw" type="password" autocomplete="new-password" placeholder="At least 12 characters"></div>
          <div class="field"><label for="pw-conf">Confirm new password</label><input class="input" id="pw-conf" name="conf" type="password" autocomplete="new-password" placeholder="Re-enter your new password"></div>
          <p class="field-error" id="pw-err" role="alert" hidden></p>
          <button class="btn btn-primary btn-block" type="submit" style="margin-top:34px">✓&nbsp; Update password</button>
        </form></section></div>`;
  }

  /* ---------------- overlays ---------------- */
  function renderOverlay() {
    let host = $('#overlay');
    if (!host) { host = document.createElement('div'); host.id = 'overlay'; document.body.appendChild(host); }
    const o = S.overlay;
    if (!o) { host.innerHTML = ''; document.body.style.overflow = ''; return; }
    document.body.style.overflow = 'hidden';
    let h = '';
    if (o.type === 'device') h = deviceDrawer(o.id);
    else if (o.type === 'member') h = memberModal(o);
    else if (o.type === 'fish') h = fishModal(o);
    else if (o.type === 'fish-delete') { const f = S.fishTypes[o.i]; h = confirmModal(`Delete ${f.name}?`, 'This fish type has no batches yet, so it can be removed completely.', '🗑&nbsp; Delete', 'fish-delete-yes', `data-i="${o.i}"`, true); }
    else if (o.type === 'signout') h = confirmModal('Sign out of AGAP Web?', 'You will need to sign in again to view devices, batches, and reports.', '→&nbsp; Sign out', 'signout');
    else if (o.type === 'toggle') { const a = S.members[o.i], first = a.name.split(' ')[0], run = runningBatches().find(b => b.by === a.name);
      h = a.active ? confirmModal(`Disable ${a.name}?`, `${first} will no longer be able to sign in to the AGAP mobile app. Batch records will be kept.` + (run ? ` ${first} is running batch ${run.id} on ${run.device}; it keeps drying, but ${first} won’t get its alerts in the app.` : ''), '⊘&nbsp; Disable', 'acc-toggle-yes', `data-i="${o.i}"`, true)
        : confirmModal(`Enable ${a.name}?`, `${first} will be able to sign in to the AGAP mobile app again.`, '✓&nbsp; Enable', 'acc-toggle-yes', `data-i="${o.i}"`); }
    else if (o.type === 'reset') { const a = S.members[o.i]; h = confirmModal(`Reset ${a.name.split(' ')[0]}’s password?`, `A temporary password will be sent by SMS to ${fmtPhone(a.phone)}.`, '⟳&nbsp; Send by SMS', 'acc-reset-yes', `data-i="${o.i}"`); }
    else if (o.type === 'delete') { const a = S.members[o.i], run = runningBatches().find(b => b.by === a.name); h = run ? confirmModal(`${a.name} can’t be deleted right now`, `${a.name.split(' ')[0]} is running batch ${run.id} on ${run.device}. Wait for the batch to finish, or disable the member instead.`, '', '', '', false, true) : confirmModal(`Delete ${a.name}?`, 'This permanently removes the member’s app access. Batch records and their operator names will be kept.', '🗑&nbsp; Delete', 'acc-delete-yes', `data-i="${o.i}"`, true); }
    else if (o.type === 'mnav') h = `<div class="backdrop" style="z-index:70" data-action="close-overlay"></div><nav class="mnav" aria-label="Menu"><div class="head"><b>AGAP Web</b><button class="icon-btn" style="background:var(--blue);color:#fff;border:0" data-action="close-overlay" aria-label="Close menu">×</button></div>
      ${[['dashboard', '▦ Dashboard'], ['devices', '▣ Devices'], ['monitoring', '↻ Batch Monitoring'], ['reports', '▤ Reports'], ['fish', '◔ Fish types'], ['members', '♙ Members']].map(([k, l]) => `<a href="#/${k}" data-action="close-overlay-nav" class="${parseHash().parts[0] === k ? 'active' : ''}">${l}</a>`).join('')}
      <div class="bottom"><a href="#/profile" data-action="close-overlay-nav">♙ My profile</a><button class="m" data-action="signout-ask">→ Sign out</button></div></nav>`;
    host.innerHTML = h;
    const f = host.querySelector('input, button.btn-primary, [data-action="close-overlay"].icon-btn');
    if (f) setTimeout(() => f.focus(), 30);
  }
  let returnFocus = null;
  function openOverlay(o) { returnFocus = document.activeElement; S.overlay = o; S.pop = null; closePopovers(); renderOverlay(); }
  function closeOverlay() {
    const wasDevice = S.overlay && S.overlay.type === 'device';
    S.overlay = null; renderOverlay();
    if (wasDevice && /open=/.test(location.hash)) history.replaceState(null, '', '#/devices');
    restoreFocus();
  }
  function restoreFocus() {
    const el = returnFocus; returnFocus = null;
    if (el && document.contains(el)) el.focus();
    else if (el && el.dataset && el.dataset.action) { const same = document.querySelector(`[data-action="${el.dataset.action}"]${el.dataset.i ? `[data-i="${el.dataset.i}"]` : ''}${el.dataset.id ? `[data-id="${el.dataset.id}"]` : ''}`); if (same) same.focus(); }
  }
  function closePopovers() { const p = document.querySelectorAll('.popover'); p.forEach(x => x.remove()); document.querySelectorAll('[data-pop]').forEach(b => b.setAttribute('aria-expanded', 'false')); }

  /* ---------------- tooltip (mouse, tap and keyboard) ---------------- */
  let tipEl, tipTimer;
  function placeTip(x, y) { const w = tipEl.offsetWidth; let left = x + 14; if (left + w > innerWidth - 8) left = Math.max(8, x - w - 14); tipEl.style.left = left + 'px'; tipEl.style.top = Math.max(8, y - 48) + 'px'; }
  function showTip(x, y, raw) { if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); } tipEl.innerHTML = safeTip(raw); tipEl.hidden = false; placeTip(x, y); }
  function hideTip() { if (tipEl) tipEl.hidden = true; }
  const tipAt = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top]; };
  document.addEventListener('mouseover', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(e.clientX, e.clientY, t.getAttribute('data-tip')); else hideTip(); });
  document.addEventListener('mousemove', e => { if (tipEl && !tipEl.hidden && e.target.closest('[data-tip]')) placeTip(e.clientX, e.clientY); });
  document.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) { const [x, y] = tipAt(t); showTip(x, y, t.getAttribute('data-tip')); } else hideTip(); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('touchstart', e => { const t = e.target.closest('[data-tip]'); if (!t) return; const [x, y] = tipAt(t); showTip(x, y, t.getAttribute('data-tip')); clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 3000); }, { passive: true });

  /* ---------------- events ---------------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    // close popovers on outside click
    if (S.pop && !e.target.closest('.popover') && !(el && el.dataset.action === 'pop')) { S.pop = null; closePopovers(); }
    if (!el) return;
    const a = el.dataset.action, d = el.dataset;
    switch (a) {
      case 'togglepw': { const f = $('form[data-submit="login"]'); S.login.id = f.id.value; S.login.pw = f.pw.value; S.login.showPw = !S.login.showPw; render(); $('#lg-pw').focus(); break; }
      case 'pop': { const which = d.pop; S.pop = S.pop === which ? null : which; if (which === 'notif') S.notifRead = true; render(); break; }
      case 'closepop': S.pop = null; closePopovers(); break;
      case 'mnav': openOverlay({ type: 'mnav' }); break;
      case 'signout-ask': S.pop = null; openOverlay({ type: 'signout' }); break;
      case 'signout': S.session = null; S.overlay = null; store.del('agap.session'); S.login.error = ''; S.login.pw = ''; renderOverlay(); go('#/login'); toast('You have signed out.'); break;
      case 'close-overlay': closeOverlay(); break;
      case 'close-overlay-nav': S.overlay = null; renderOverlay(); break;
      case 'open-device': openOverlay({ type: 'device', id: d.id }); break;
      case 'open-batch': go('#/batch/' + d.id); break;
      case 'dev-view': S.dev.view = d.v; render(); break;
      case 'dev-page': S.dev.page += +d.d; render(); break;
      case 'dev-clear': Object.assign(S.dev, { q: '', status: 'all', samahan: 'all', page: 1 }); render(); break;
      case 'dev-refresh': S.dev.loading = true; render(); setTimeout(() => { S.dev.loading = false; render(); toast('✓ Device list refreshed (demo data)'); }, 900); break;
      case 'dev-tile': S.dev.status = d.v; S.dev.page = 1; history.replaceState(null, '', '#/devices'); render(); break;
      case 'mon-refresh': S.mon.loading = true; render(); setTimeout(() => { S.mon.loading = false; render(); toast('✓ Readings refreshed (demo data)'); }, 800); break;
      case 'bh-clear': Object.assign(S.bh, { q: '', range: 'all', samahan: 'all', device: 'all', operator: 'all', src: 'all', fish: 'all', power: 'all', status: 'all', page: 1 }); history.replaceState(null, '', '#/reports'); render(); break;
      case 'bh-sort': if (S.bh.sort === d.k) S.bh.dir *= -1; else { S.bh.sort = d.k; S.bh.dir = (d.k === 'date' || d.k === 'id') ? -1 : 1; } S.bh.page = 1; render(); break;
      case 'bh-page': S.bh.page += +d.d; render(); break;
      case 'bh-export': { const list = historyList(); download('AGAP_batch_history.csv', [['Batch no.', 'Date', 'Start time', 'Samahan', 'Device', 'Operator', 'Started from', 'Fish type', 'Start kg', 'Final kg', 'Duration', 'Avg. temp (°C)', 'Power source', 'Status']].concat(list.map(b => [b.id, b.date, b.time, b.samahan, b.device, b.by, SRC_LABEL[b.src], b.fish, b.start, b.final == null ? '' : b.final, b.dur, b.temp, b.power, b.status]))); toast(`✓ ${list.length} batches exported (CSV).`); break; }
      case 'export-batch': { const b = BATCHES.find(x => x.id === d.id), det = batchDetail(b);
        const rows = [['Batch no.', b.id], ['Date', b.date], ['Start time', b.time], ['Samahan', b.samahan], ['Device', b.device], ['Operator', b.by], ['Started from', SRC_LABEL[b.src]], ['Fish type', b.fish], ['Start kg', b.start], ['Final kg', b.final == null ? '' : b.final], ['Duration', b.dur], ['Avg. temp (°C)', b.temp], ['Power source', b.power], ['Status', b.status], [], ['Time', 'Weight (kg)']].concat(det.readings, [[], ['Operator notes', det.note.replace(/[“”]/g, '')]]);
        download(`AGAP_${b.id}.csv`, rows); toast(`✓ Batch ${b.id} exported.`); break; }
      case 'rep-type': S.rep.type = d.v; render(); break;
      case 'rep-fmt': S.rep.fmt = d.v; render(); break;
      case 'rep-generate': S.rep.showAll = false; startGenerate(); break;
      case 'rep-download': downloadReport(S.lastReport || S.rep, d.fmt); break;
      case 'recent-download': { const x = RECENT_REPORTS[+d.i]; downloadReport(Object.assign({}, S.rep, { type: x.type, range: x.range, samahan: 'all', device: 'all', operator: 'all', src: 'all', fish: 'all', power: 'all' }), x.fmt); break; }
      case 'rep-showall': S.rep.showAll = !S.rep.showAll; render(); break;
      case 'rep-print': window.print(); break;
      case 'fish-metric': S.fish.metric = d.v; render(); break;
      case 'fish-table': S.fish.table = !S.fish.table; render(); break;
      case 'fish-add': openOverlay({ type: 'fish', i: null }); break;
      case 'fish-edit': openOverlay({ type: 'fish', i: +d.i }); break;
      case 'fish-archive': { const f = S.fishTypes[+d.i]; f.active = !f.active; store.set('agap.fish', S.fishTypes); render(); toast(f.active ? `✓ ${f.name} restored.` : `✓ ${f.name} archived. It stays in past reports.`); break; }
      case 'fish-delete': openOverlay({ type: 'fish-delete', i: +d.i }); break;
      case 'fish-delete-yes': { const f = S.fishTypes.splice(+d.i, 1)[0]; store.set('agap.fish', S.fishTypes); S.overlay = null; render(); restoreFocus(); toast(`✓ ${f.name} deleted.`); break; }
      case 'acc-add': openOverlay({ type: 'member', i: null }); break;
      case 'acc-edit': openOverlay({ type: 'member', i: +d.i }); break;
      case 'acc-toggle': openOverlay({ type: 'toggle', i: +d.i }); break;
      case 'acc-reset': openOverlay({ type: 'reset', i: +d.i }); break;
      case 'acc-delete': openOverlay({ type: 'delete', i: +d.i }); break;
      case 'acc-toggle-yes': { const x = S.members[+d.i]; x.active = !x.active; saveMembers(); S.overlay = null; render(); restoreFocus(); toast(x.active ? `✓ ${x.name} can sign in again.` : `✓ ${x.name} has been disabled.`); break; }
      case 'acc-reset-yes': { const x = S.members[+d.i]; S.overlay = null; render(); restoreFocus(); toast(`✓ Temporary password sent by SMS to ${fmtPhone(x.phone)}.`); break; }
      case 'acc-delete-yes': { const x = S.members.splice(+d.i, 1)[0]; saveMembers(); S.overlay = null; render(); restoreFocus(); toast(`✓ ${x.name} has been deleted.`); break; }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (S.overlay) closeOverlay(); else if (S.pop) { S.pop = null; closePopovers(); } }
    if (e.key === 'Tab' && S.overlay) {
      const box = $('#overlay .modal, #overlay .drawer, #overlay .mnav'); if (!box) return;
      const f = Array.from(box.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex="0"]')).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-action]')) { e.preventDefault(); e.target.click(); }
  });

  let inputTimer;
  document.addEventListener('input', e => {
    const k = e.target.dataset.input; if (!k) return;
    const v = e.target.value, id = e.target.id, pos = e.target.selectionStart;
    clearTimeout(inputTimer);
    inputTimer = setTimeout(() => {
      if (k === 'dev-q') { S.dev.q = v; S.dev.page = 1; }
      if (k === 'bh-q') { S.bh.q = v; S.bh.page = 1; }
      if (k === 'mon-q') S.mon.q = v;
      if (k === 'acc-q') S.acc.q = v;
      render();
      const el = document.getElementById(id); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (er) { /* ignore */ } }
    }, 180);
  });

  document.addEventListener('change', e => {
    const t = e.target, k = t.dataset.change; if (!k) return;
    if (k === 'dev-status') { S.dev.status = t.value; S.dev.page = 1; history.replaceState(null, '', '#/devices'); }
    else if (k === 'dev-samahan') { S.dev.samahan = t.value; S.dev.page = 1; }
    else if (k === 'bh') { S.bh[t.dataset.k] = t.value; fixCascade(S.bh, t.dataset.k); S.bh.page = 1; history.replaceState(null, '', '#/reports'); }
    else if (k === 'mon') S.mon[t.dataset.k] = t.value;
    else if (k === 'rep') { S.rep[t.dataset.k] = t.value; fixCascade(S.rep, t.dataset.k); }
    else if (k === 'acc') S.acc[t.dataset.k] = t.value;
    else if (k === 'member-sam') { const dv = $('#am-dev'); if (dv) dv.innerHTML = deviceOptions(t.value, ''); return; }
    else if (k === 'fish-samahan') { S.fish.samahan = t.value; render(); const el = document.getElementById(t.id); if (el) el.focus(); return; }
    render();
  });

  document.addEventListener('submit', e => {
    const f = e.target, k = f.dataset.submit; if (!k) return;
    e.preventDefault();
    if (k === 'login') doLogin(f);
    else if (k === 'forgot') {
      const id = f.id.value.trim();
      if (!id) { const er = $('#fp-err'); er.textContent = '! Enter your username or phone number.'; er.hidden = false; return; }
      S.reset = { ok: id.toLowerCase() === S.admin.username.toLowerCase() || normPhone(id) === S.admin.phone, code: String(100000 + Math.floor(Math.random() * 900000)), tries: 0 };
      go('#/reset');
    }
    else if (k === 'reset') {
      const er = $('#rs-err'), fail = m => { er.textContent = '! ' + m; er.hidden = false; };
      if (!S.reset.ok || f.code.value.trim() !== S.reset.code) { S.reset.tries++; if (S.reset.tries >= 5) { S.reset = null; go('#/forgot'); toast('Too many wrong codes. Request a new code.'); return; } return fail('That code is incorrect or has expired.'); }
      if (f.nw.value.length < 12) return fail('New password must be at least 12 characters.');
      if (f.nw.value !== f.conf.value) return fail('The new passwords don’t match.');
      S.password = f.nw.value; store.set('agap.password', S.password); S.reset = null;
      Object.assign(S.login, { pw: '', error: '', notice: 'Password updated. Sign in with your new password.', lockedUntil: 0, attempts: 0 }); local.set('agap.lock', 0);
      go('#/login');
    }
    else if (k === 'member') saveMember(f);
    else if (k === 'fish') saveFish(f);
    else if (k === 'profile') {
      const name = f.name.value.trim(), username = f.username.value.trim(), phone = normPhone(f.phone.value), er = $('#pf-err');
      const fail = m => { er.textContent = '! ' + m; er.hidden = false; };
      if (!name) return fail('Enter your full name.');
      if (!/^[A-Za-z0-9._]{4,30}$/.test(username)) return fail('Username must be 4–30 characters: letters, numbers, dots or underscores.');
      if (!validPhone(phone)) return fail('Enter an 11-digit mobile number that starts with 09.');
      if (S.members.some(m => m.phone === phone)) return fail('That phone number is already used by a member.');
      Object.assign(S.admin, { name, username, phone }); saveAdmin();
      S.login.id = username;
      render(); toast('✓ Your profile has been updated.');
    }
    else if (k === 'password') {
      const er = $('#pw-err'), fail = m => { er.textContent = '! ' + m; er.hidden = false; };
      if (f.cur.value !== S.password) return fail('Your current password is incorrect.');
      if (f.nw.value.length < 12) return fail('New password must be at least 12 characters.');
      if (f.nw.value !== f.conf.value) return fail('The new passwords don’t match.');
      S.password = f.nw.value; store.set('agap.password', S.password);
      f.reset(); er.hidden = true; toast('✓ Your password has been updated.');
    }
  });

  const IDLE_MS = 15 * 60 * 1000;
  function expireIfIdle() {
    if (S.session && Date.now() - (S.session.last || S.session.at) > IDLE_MS) {
      S.session = null; S.overlay = null; S.pop = null; store.del('agap.session'); renderOverlay(); location.hash = '#/expired';
    }
  }
  let lastTouch = 0;
  ['click', 'keydown', 'scroll', 'touchstart'].forEach(ev => document.addEventListener(ev, () => {
    if (!S.session || Date.now() - lastTouch < 15000) return;
    expireIfIdle(); if (!S.session) return;
    lastTouch = Date.now(); S.session.last = lastTouch; store.set('agap.session', S.session);
  }, { passive: true, capture: true }));
  setInterval(expireIfIdle, 30000);
  expireIfIdle();

  window.addEventListener('hashchange', () => { S.pop = null; if (S.overlay && S.overlay.type !== 'device') S.overlay = null; else if (S.overlay && !/open=/.test(location.hash)) S.overlay = null; render(); });
  render();
})();
