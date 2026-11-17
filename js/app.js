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
  const durMin = s => { const m = /(\d+) h (\d+) m/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  const normPhone = v => { let d = String(v || '').replace(/[^\d+]/g, ''); if (d.startsWith('+63')) d = '0' + d.slice(3); else if (d.startsWith('63') && d.length === 12) d = '0' + d.slice(2); return d; };
  const validPhone = v => /^09\d{9}$/.test(v);
  const fmtPhone = p => (p && p.length === 11 ? p.slice(0, 4) + ' ' + p.slice(4, 7) + ' ' + p.slice(7) : p || '');
  const statusIcon = s => ({ Running: '↻', Completed: '✓', Stopped: '■' }[s] || '');
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  function download(filename, rows) {
    const csv = rows.map(r => r.map(c => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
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
    login: { attempts: 0, lockedUntil: 0, error: '', loading: false, showPw: false, id: ADMIN.username, pw: DEMO_PASSWORD },
    notifRead: false,
    pop: null,            // 'notif' | 'menu' | null
    overlay: null,        // { type, ... }
    dev: { q: '', status: 'all', samahan: 'all', view: 'cards', page: 1, loading: false },
    bh: { q: '', range: 'all', samahan: 'all', device: 'all', fish: 'all', power: 'all', status: 'all', sort: 'date', dir: -1, page: 1 },
    rep: { type: 'monthly', range: 'Nov 1 – 30, 2026', samahan: 'all', device: 'all', fish: 'all', power: 'all', generating: false, progress: 0 },
    acc: { q: '', samahan: 'all', status: 'all' },
    fish: { metric: 'batches', samahan: 'all', table: false }
  };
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

  const PUBLIC = ['login', 'forgot', 'reset-sent', 'expired'];

  function render() {
    const { parts, query } = parseHash();
    const page = parts[0] || 'dashboard';
    hideTip();
    if (!S.session && !PUBLIC.includes(page)) { location.replace('#/login'); return; }
    if (S.session && PUBLIC.includes(page)) { location.replace('#/dashboard'); return; }
    const app = $('#app');
    if (PUBLIC.includes(page)) { app.innerHTML = renderAuth(page); document.title = 'Sign in · AGAP Web'; focusFirst(); return; }

    // apply query shortcuts (from dashboard tiles / notifications)
    if (page === 'devices' && query.status) { S.dev.status = query.status; S.dev.page = 1; }
    if (page === 'batches') {
      if (query.status) { Object.assign(S.bh, { status: query.status, page: 1 }); }
      if (query.device) { Object.assign(S.bh, { device: query.device, page: 1 }); }
    }
    if (page === 'devices' && query.open) S.overlay = { type: 'device', id: query.open };
    if (page === 'accounts') { location.replace('#/members'); return; }

    let title = 'Dashboard', body = '', nav = 'dashboard';
    switch (page) {
      case 'dashboard': body = pageDashboard(); break;
      case 'devices': title = 'Devices'; nav = 'devices'; body = pageDevices(); break;
      case 'batches': title = 'Batch History'; nav = 'batches'; body = pageBatches(); break;
      case 'batch': title = 'Batch Details'; nav = 'batches'; body = pageBatch(parts[1]); break;
      case 'reports': title = 'Reports'; nav = 'reports'; body = parts[1] === 'preview' ? pageReportPreview(parts[2]) : pageReports(); break;
      case 'members': title = 'Members'; nav = 'members'; body = pageMembers(); break;
      case 'profile': title = 'My profile'; nav = ''; body = pageProfile(); break;
      default: body = pageDashboard();
    }
    document.title = title + ' · AGAP Web';
    app.innerHTML = shell(title, nav, body);
    renderOverlay();
    window.scrollTo(0, 0);
  }

  function focusFirst() { const el = $('#app input:not([type=hidden])'); if (el && window.innerWidth > 900) el.focus(); }

  /* ---------------- shell ---------------- */
  const logo = (size) => `<span class="logo"><img class="logo-img" src="assets/logo.png" alt="AGAP logo" width="44" height="44"><span class="wordmark"${size ? ` style="font-size:${size}px"` : ''}>AGAP</span><span class="web">WEB</span></span>`;

  function navLinks(active) {
    const items = [['dashboard', '#/dashboard', 'Dashboard', 'dashboard'], ['devices', '#/devices', 'Devices', 'devices'], ['batches', '#/batches', 'Batch History', 'history'], ['reports', '#/reports', 'Reports', 'reports']];
    items.push(['members', '#/members', 'Members', 'users']);
    return items.map(([k, h, l, ic]) => `<a href="${h}" class="${active === k ? 'active' : ''}" ${active === k ? 'aria-current="page"' : ''}>${ICONS[ic]}<span>${l}</span></a>`).join('');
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
      <button class="user-btn" data-action="pop" data-pop="menu" aria-label="User menu" aria-expanded="${S.pop === 'menu'}">${ICONS.user}<span class="who"><b>${esc(u.name)}</b><small>Admin</small></span>${ICONS.chevron}</button>
      ${S.pop === 'notif' ? popNotif() : ''}${S.pop === 'menu' ? popMenu() : ''}
    </header>
    <main class="page" id="main">${body}</main>
  </div>
</div>`;
  }

  function popNotif() {
    return `<div class="popover notif" role="dialog" aria-label="Notifications"><h3>Notifications</h3>
      ${NOTIFICATIONS.map(n => `<a class="notif-item" href="#/devices?open=${n.device}" data-action="closepop"><b>${n.icon} ${esc(n.title)}</b><span>${esc(n.meta)}</span></a>`).join('')}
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
        ${L.error ? `<p class="auth-alert" role="alert">! ${esc(L.error)}</p>` : ''}
        <div class="auth-btns">
          <button class="btn btn-primary btn-block" type="submit" ${L.loading || locked ? 'disabled' : ''}>${L.loading ? '<span class="spinner"></span> Signing in…' : '→&nbsp; Sign in'}</button>
          <a class="btn btn-outline btn-block" href="#/forgot">Forgot password</a>
        </div>
      </form>
      <div class="demo-note">Demo admin — <b>Username:</b> ${esc(S.admin.username)} (or ${fmtPhone(S.admin.phone)}) · <b>Password:</b> ${esc(DEMO_PASSWORD)}</div>`;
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
    } else if (page === 'reset-sent') {
      card = `<h1>✓ Check your messages</h1><p class="lede" style="margin-bottom:40px">If the details match the admin account, a reset code was sent by SMS to the registered phone number.</p>
      <div class="auth-btns"><a class="btn btn-primary btn-block" href="#/login">←&nbsp; Back to sign in</a></div>`;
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
    if (L.lockedUntil > Date.now()) return;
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
          L.lockedUntil = Date.now() + 60000; L.attempts = 0; L.error = 'Too many attempts. Try again in 1 minute.';
          setTimeout(() => { if (S.login.lockedUntil <= Date.now()) { S.login.error = ''; if (!S.session) render(); } }, 60100);
        } else L.error = isAdminId ? 'Wrong password. Please try again.' : 'We couldn’t find an admin account with that username or phone number.';
        render(); return;
      }
      L.attempts = 0; L.showPw = false; const t = $('#toast'); if (t) t.hidden = true;
      S.session = { user: S.admin.username, at: Date.now() };
      store.set('agap.session', S.session);
      S.notifRead = false;
      go('#/dashboard');
    }, 900);
  }

  /* ---------------- dashboard ---------------- */
  function weeklyChart() {
    const W = 410, H = 210, L = 34, R = 400, T = 26, B = 160;
    const max = Math.max(5, Math.ceil(Math.max(...WEEKLY_BATCHES.map(w => w[2])) / 5) * 5);
    const y = v => B - v / max * (B - T);
    const ticks = []; for (let v = 0; v <= max; v += 5) ticks.push(v);
    const slot = (R - L) / WEEKLY_BATCHES.length, bw = 44;
    const total = WEEKLY_BATCHES.reduce((a, w) => a + w[2], 0);
    return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Batches per week, November 2026: ${WEEKLY_BATCHES.map(w => w[1] + ' ' + w[2]).join(', ')}">
      ${ticks.map(t => `<line x1="${L}" x2="${R}" y1="${y(t)}" y2="${y(t)}" stroke="${t ? '#e3ecf8' : '#cddef4'}" stroke-width="1"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="12" fill="#4a5b7a">${t}</text>`).join('')}
      ${WEEKLY_BATCHES.map((w, i) => { const cx = L + slot * i + slot / 2, last = i === WEEKLY_BATCHES.length - 1;
        return `<rect x="${cx - bw / 2}" y="${y(w[2])}" width="${bw}" height="${B - y(w[2])}" rx="4" fill="${last ? '#0b5ed7' : '#b9d3f5'}"/>
        <rect x="${cx - slot / 2 + 2}" y="${T - 10}" width="${slot - 4}" height="${B - T + 54}" fill="transparent" data-tip="<b>${w[0]} · ${w[1]}</b><br>${w[2]} batches · ${Math.round(w[2] / total * 100)}% of the month"/>
        <text x="${cx}" y="${y(w[2]) - 7}" text-anchor="middle" font-size="14" font-weight="700" fill="#0a2a66">${w[2]}</text>
        <text x="${cx}" y="${B + 20}" text-anchor="middle" font-size="13" font-weight="700" fill="#0f1f3d">${w[0]}</text>
        <text x="${cx}" y="${B + 38}" text-anchor="middle" font-size="12" fill="#4a5b7a">${w[1]}</text>`; }).join('')}
    </svg>`;
  }
  function pageDashboard() {
    const total = WEEKLY_BATCHES.reduce((a, w) => a + w[2], 0);
    return `
    <div class="page-head"><div><h1>Your drying network, at a glance</h1><p>Monitor association devices and batch activity in ${PROVINCE}. Updated today, 10:42 AM.</p></div>
      <div class="actions"><a class="btn btn-primary" href="#/reports" style="width:224px">▦&nbsp; Generate report</a></div></div>
    <div class="kpis">${DASH_KPIS.map(k => `<a class="kpi ${k.tone ? 'tone-' + k.tone : ''}" href="${k.go}"><span class="k-label">${k.icon} ${k.label}</span><span class="k-value">${k.value}</span><span class="k-sub">${k.sub}</span></a>`).join('')}</div>
    <div class="grid-2">
      <section class="card"><div class="card-head"><div><h2>Device status</h2><p class="sub">Live connectivity</p></div><a class="btn btn-outline" href="#/devices" style="width:210px">→&nbsp; View all devices</a></div>
        ${DEVICES.slice(0, 3).map(d => `<div class="dev-row" style="cursor:pointer" data-action="open-device" data-id="${d.id}"><b>${d.id}</b><span>${esc(d.samahan)}</span>${d.on ? '<span class="pill-on">✓ ON</span>' : '<span class="pill-off">○ OFF</span>'}</div>`).join('')}
      </section>
      <section class="card"><div class="card-head" style="margin-bottom:4px"><div><h2>Batches per week</h2><p class="sub">November 2026 · ${total} batches · avg. ${(total / WEEKLY_BATCHES.length).toFixed(1)} per week</p></div></div>
        ${weeklyChart()}</section>
    </div>
    ${fishCard('dash', 1)}
    <section class="card"><div class="card-head"><h2>Recent batches</h2><a class="btn btn-outline" href="#/batches" style="width:230px">→&nbsp; View batch history</a></div>
      <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Batch / Date</th><th>Samahan</th><th>Device</th><th>Fish type</th><th>Duration</th><th>Status</th></tr></thead><tbody>
      ${BATCHES.slice(0, 5).map(b => `<tr data-action="open-batch" data-id="${b.id}" tabindex="0"><td><b>${b.id} · ${fmtShort(b.date)}</b></td><td>${esc(b.samahan)}</td><td>${b.device}</td><td>${b.fish}</td><td>${b.dur}</td><td class="status ${b.status === 'Running' ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }

  /* ---------------- NEW: fish types dried chart ---------------- */
  function fishData(scale) {
    const rows = {};
    BATCHES.filter(b => S.fish.samahan === 'all' || b.samahan === S.fish.samahan).forEach(b => {
      const r = rows[b.fish] || (rows[b.fish] = { fish: b.fish, batches: 0, kg: 0, dried: 0 });
      r.batches++; r.kg += b.start; if (b.final != null && b.status === 'Completed') r.dried += b.final;
    });
    const list = Object.values(rows).map(r => ({ fish: r.fish, batches: Math.round(r.batches * scale), kg: r.kg * scale, dried: r.dried * scale }));
    const key = S.fish.metric === 'kg' ? 'kg' : 'batches';
    list.sort((a, b) => b[key] - a[key]);
    return { list, key };
  }
  function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

  const FISH_COLORS = { Galunggong: '#2a78d6', Tamban: '#eb6834', Dilis: '#1baf7a' }; // colour follows the fish, never its rank
  function donut(list, key, total, unitLong) {
    const r = 80, C = 2 * Math.PI * r, gap = list.length > 1 ? 3 : 0; let acc = 0;
    const segs = list.map(row => { const len = row[key] / total * C; const seg = `<circle cx="110" cy="110" r="${r}" fill="none" stroke="${FISH_COLORS[row.fish] || '#888'}" stroke-width="34" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${(C - Math.max(0, len - gap)).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 110 110)" data-tip="<b>${row.fish}</b><br>${row.batches} batches · ${fmtInt(row.kg)} kg loaded<br>${Math.round(row[key] / total * 100)}% of ${unitLong}" class="donut-seg"/>`; acc += len; return seg; }).join('');
    return `<svg class="donut" viewBox="0 0 220 220" role="img" aria-label="Fish types dried: ${list.map(x => x.fish + ' ' + Math.round(x[key] / total * 100) + '%').join(', ')}">
      <circle cx="110" cy="110" r="${r}" fill="none" stroke="#eef3fa" stroke-width="34"/>${segs}
      <text x="110" y="106" text-anchor="middle" font-size="30" font-weight="700" fill="#0a2a66">${key === 'kg' ? fmtInt(total) : total}</text>
      <text x="110" y="130" text-anchor="middle" font-size="13" fill="#4a5b7a">${key === 'kg' ? 'kg loaded' : 'batches'}</text></svg>`;
  }
  function fishCard(ctx, scale) {
    const { list, key } = fishData(scale);
    const total = list.reduce((s, r) => s + r[key], 0) || 1;
    const unit = key === 'kg' ? 'kg loaded' : 'batches';
    const val = r => key === 'kg' ? fmtInt(r.kg) + ' kg' : r.batches + (r.batches === 1 ? ' batch' : ' batches');
    const pct = r => Math.round(r[key] / total * 100) + '%';
    const most = list[0], least = list[list.length - 1];
    const scopeTxt = S.fish.samahan === 'all' ? 'All samahan' : S.fish.samahan;
    const sams = Object.keys(SAMAHAN);
    const tag = i => (i === 0 && list.length > 1 ? '<span class="tag most">▲ Most</span>' : '') + (i === list.length - 1 && list.length > 1 ? '<span class="tag least">▼ Least</span>' : '');
    const body = !list.length ? '<div class="empty"><b>No batches yet</b>Fish types will appear once batches are recorded.</div>' : S.fish.table ? `
      <div class="table-wrap fish-table"><table class="tbl lined"><thead><tr><th>Rank</th><th>Fish type</th><th class="num">Batches</th><th class="num">Fish loaded</th><th class="num">Dried output*</th><th class="num">Share</th></tr></thead><tbody>
        ${list.map((r, i) => `<tr><td>${i + 1}</td><td><span class="swatch" style="background:${FISH_COLORS[r.fish]}"></span><b>${r.fish}</b> ${tag(i)}</td><td class="num">${r.batches}</td><td class="num">${fmtInt(r.kg)} kg</td><td class="num">${fmtInt(r.dried)} kg</td><td class="num">${pct(r)}</td></tr>`).join('')}
      </tbody></table><p class="hint" style="margin-top:10px">*Dried output counts completed batches only.</p></div>` : `
      <div class="fish-body">
        ${donut(list, key, total, unit)}
        <ul class="donut-legend">${list.map((r, i) => `<li data-tip="<b>${r.fish}</b><br>${r.batches} batches · ${fmtInt(r.kg)} kg loaded"><span class="swatch" style="background:${FISH_COLORS[r.fish]}"></span><span class="nm">${r.fish}</span><span class="vl">${val(r)}</span><span class="pc">${pct(r)}</span>${tag(i)}</li>`).join('')}</ul>
        <div class="insights">
          <div><div class="lbl">▲ Most processed</div><div class="big">${most.fish}</div><div class="small">${val(most)} · ${pct(most)} of ${unit}</div></div>
          ${list.length > 1 ? `<div><div class="lbl">▼ Least processed</div><div class="big">${least.fish}</div><div class="small">${val(least)} · ${pct(least)} of ${unit}</div></div>
          <div class="small">${most.fish} was dried <b>${(most[key] / (least[key] || 1)).toFixed(1)}×</b> as much as ${least.fish}.</div>` : ''}
        </div>
      </div>`;
    return `<section class="card fish-card" id="fish-${ctx}" data-scale="${scale}">
      <div class="card-head"><div><h2>Fish types dried</h2><p class="sub">Most and least processed fish in the dehydrators · ${esc(scopeTxt)}${ctx === 'dash' ? ' · November 2026' : ''}</p></div>
        <div class="fish-controls no-print">
          <div class="seg" role="group" aria-label="Measure"><button class="${key === 'batches' ? 'on' : ''}" data-action="fish-metric" data-v="batches" aria-pressed="${key === 'batches'}">Batches</button><button class="${key === 'kg' ? 'on' : ''}" data-action="fish-metric" data-v="kg" aria-pressed="${key === 'kg'}">Kilograms</button></div>
          <label class="sr-only" for="fish-sam-${ctx}">Samahan</label>
          <select class="select" id="fish-sam-${ctx}" data-change="fish-samahan"><option value="all">All samahan</option>${sams.map(s => `<option ${S.fish.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <button class="link-btn" data-action="fish-table">${S.fish.table ? '◔ Show chart' : '☷ Show table'}</button>
        </div></div>
      ${body}</section>`;
  }
  function refreshFish() {
    document.querySelectorAll('.fish-card').forEach(c => {
      const ctx = c.id.replace('fish-', ''); const scale = +c.dataset.scale;
      const tmp = document.createElement('div'); tmp.innerHTML = fishCard(ctx, scale); c.replaceWith(tmp.firstElementChild);
    });
  }

  /* ---------------- devices ---------------- */
  function filteredDevices() {
    const q = S.dev.q.toLowerCase();
    return DEVICES.filter(d => (S.dev.status === 'all' || (S.dev.status === 'on') === d.on)
      && (S.dev.samahan === 'all' || d.samahan === S.dev.samahan)
      && (!q || (d.id + ' ' + d.location + ' ' + d.samahan + ' ' + SAMAHAN[d.samahan].full).toLowerCase().includes(q)));
  }
  function devCurrent(d) {
    if (!d.on) return `<span class="cur alert">⚠ No signal since ${d.lastSeen}</span>`;
    if (d.batch) return `<span class="cur">${d.batch.fish} · ${d.batch.pct}% complete</span>`;
    return '<span class="cur idle">○ No batch running</span>';
  }
  function pageDevices() {
    const list = filteredDevices(), per = 6, pages = Math.max(1, Math.ceil(list.length / per));
    if (S.dev.page > pages) S.dev.page = pages;
    const shown = list.slice((S.dev.page - 1) * per, S.dev.page * per);
    let content;
    if (S.dev.loading) content = `<div class="card empty"><span class="spinner dark"></span><b style="margin-top:12px">Refreshing devices…</b>Checking the latest signal from each dehydrator.</div>`;
    else if (!list.length) content = `<div class="card empty"><b>No devices found</b>Try a different search or filter.<br><br><button class="btn btn-outline" data-action="dev-clear">× Clear filters</button></div>`;
    else if (S.dev.view === 'cards') content = `<div class="dev-grid">${shown.map(d => `
      <button class="dev-card ${d.on ? 'is-on' : 'is-off'}" data-action="open-device" data-id="${d.id}">
        <div class="top"><b>${d.id}</b>${d.on ? '<span class="pill-on">✓ ON</span>' : '<span class="pill-off">○ OFF</span>'}</div>
        <div class="assoc">${esc(SAMAHAN[d.samahan].full)}</div><div class="loc">${esc(d.location)}</div>
        <div class="power">${POWER_ICON[d.power]} ${d.power}</div><div class="seen">Last seen: ${d.lastSeen}</div><hr>${devCurrent(d)}</button>`).join('')}</div>`;
    else content = `<div class="card" style="padding:8px 12px"><div class="table-wrap"><table class="tbl lined"><thead><tr><th>Device</th><th>Samahan</th><th>Location</th><th>Status</th><th>Power</th><th>Last seen</th><th>Current batch</th></tr></thead><tbody>
      ${shown.map(d => `<tr class="click" data-action="open-device" data-id="${d.id}" tabindex="0"><td><b>${d.id}</b></td><td>${esc(d.samahan)}</td><td>${esc(d.location.split(', ')[1])}</td><td>${d.on ? '<span class="pill-on">✓ ON</span>' : '<span class="pill-off">○ OFF</span>'}</td><td>${d.power}</td><td>${d.lastSeen.replace(/^just now$/, 'Just now')}</td><td>${d.on && d.batch ? d.batch.fish + ' ' + d.batch.pct + '%' : '—'}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    return `
    <div class="page-head"><div><h1>Devices</h1><p>12 devices across 4 fisherfolk associations</p></div><div class="actions"><button class="btn btn-outline" data-action="dev-refresh" style="width:156px">⟳&nbsp; Refresh</button></div></div>
    <div class="toolbar">
      <div class="search-wrap"><label class="sr-only" for="dev-q">Search device or location</label><input class="input" id="dev-q" data-input="dev-q" placeholder="Search device or location" value="${esc(S.dev.q)}"></div>
      <select class="select pill" data-change="dev-status" aria-label="Filter status"><option value="all">Status: All</option><option value="on" ${S.dev.status === 'on' ? 'selected' : ''}>Status: ON</option><option value="off" ${S.dev.status === 'off' ? 'selected' : ''}>Status: OFF</option></select>
      <select class="select pill" data-change="dev-samahan" aria-label="Filter samahan" style="min-width:216px"><option value="all">All samahan</option>${Object.keys(SAMAHAN).map(s => `<option ${S.dev.samahan === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="views"><button class="btn btn-sm btn-outline ${S.dev.view === 'cards' ? 'active' : ''}" data-action="dev-view" data-v="cards" style="height:48px;width:112px">▦ Cards</button><button class="btn btn-sm btn-outline ${S.dev.view === 'table' ? 'active' : ''}" data-action="dev-view" data-v="table" style="height:48px;width:116px">☷ Table</button></div>
    </div>
    <div id="dev-results">${content}</div>
    <div class="pager"><span class="muted">Showing ${list.length ? ((S.dev.page - 1) * per + 1) + '–' + ((S.dev.page - 1) * per + shown.length) : 0} of ${list.length} devices</span>
      <div class="pg">${S.dev.page > 1 ? '<button class="btn btn-outline" data-action="dev-page" data-d="-1" style="width:174px">←&nbsp; Previous page</button>' : ''}${S.dev.page < pages ? '<button class="btn btn-outline" data-action="dev-page" data-d="1" style="width:174px">→&nbsp; Next page</button>' : ''}</div></div>`;
  }

  function deviceDrawer(id) {
    const d = DEVICES.find(x => x.id === id); if (!d) return '';
    const recent = BATCHES.filter(b => b.device === id).slice(0, 5);
    let mid;
    if (d.on && d.batch) {
      const b = d.batch;
      mid = `<div class="cur-batch"><h3>Current batch · ${b.id}</h3><p class="sub" style="color:var(--text-2)">${b.fish} · ${b.start} kg start weight${b.long ? ' · ' + b.long : ''}</p>
        <div class="readings"><div><small>Temperature</small><b>${b.temp} °C</b></div><div><small>Humidity</small><b>${b.hum}%</b></div><div><small>Time left</small><b>${b.left}</b></div></div>
        <div class="progress" role="progressbar" aria-valuenow="${b.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${b.pct}%"></i></div><p style="color:var(--text-2);margin-top:12px">${b.pct}% complete · Monitoring only</p></div>`;
    } else if (!d.on) {
      mid = `<div class="cur-batch" style="background:var(--red-bg)"><h3>No live batch data</h3><p style="color:var(--text-2)">The device has been offline for ${d.offlineFor || 'a while'}. Last-known readings may be out of date.</p><p style="margin-top:12px;font-weight:700">Contact the association to check connectivity.</p></div>`;
    } else mid = `<div class="cur-batch"><h3>No batch running</h3><p style="color:var(--text-2)">The device is online and ready. Batches are started by the samahan operator.</p></div>`;
    const target = d.batch && BATCHES.some(b => b.id === d.batch.id) ? `#/batch/${d.batch.id}` : `#/batches?device=${d.id}`;
    return `<div class="backdrop" data-action="close-overlay"></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dd-title">
      <div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h2 id="dd-title">${d.id}</h2><p class="meta">${esc(SAMAHAN[d.samahan].full)}</p></div><button class="icon-btn" data-action="close-overlay" aria-label="Close device detail" style="width:56px">×</button></div>
      <p class="stat-line ${d.on ? 'ok' : 'bad'}">${d.on ? '✓ ON · Last seen ' + d.lastSeen : '⚠ OFF · No signal since ' + d.lastSeen}</p>
      <p class="meta">Assigned members: ${esc(S.members.filter(m => m.device === d.id).map(m => m.name).join(', ') || 'None')}</p>
      <p class="meta">${POWER_ICON[d.power]} ${d.power} · ${esc(d.location)}</p>
      ${mid}
      <h3 style="font-size:20px">Most recent batches</h3>
      <ul class="recent-list">${recent.map(b => `<li><a href="#/batch/${b.id}" data-action="close-overlay-nav"><b>${b.id} · ${fmtShort(b.date)}</b></a><span class="status ${b.status === 'Running' ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</span></li>`).join('') || '<li style="color:var(--text-2)">No batches recorded on this device yet.</li>'}</ul>
      <a class="btn btn-primary btn-block" style="margin-top:auto" href="${target}" data-action="close-overlay-nav">→&nbsp; ${d.batch && BATCHES.some(b => b.id === d.batch.id) ? 'View batch' : 'View device batches'}</a>
    </aside>`;
  }

  /* ---------------- batch history ---------------- */
  const RANGES = { all: ['Nov 1 – 30, 2026', '2026-11-01', '2026-11-30'], w1: ['Nov 1 – 7, 2026', '2026-11-01', '2026-11-07'], w2: ['Nov 8 – 14, 2026', '2026-11-08', '2026-11-14'] };
  function filteredBatches() {
    const f = S.bh, q = f.q.toLowerCase(), r = RANGES[f.range];
    const list = BATCHES.filter(b => (!q || [b.id, b.by, b.samahan, b.device, b.fish].join(' ').toLowerCase().includes(q))
      && b.date >= r[1] && b.date <= r[2]
      && (f.samahan === 'all' || b.samahan === f.samahan) && (f.device === 'all' || b.device === f.device)
      && (f.fish === 'all' || b.fish === f.fish) && (f.power === 'all' || b.power === f.power) && (f.status === 'all' || b.status === f.status));
    const k = f.sort, dir = f.dir;
    const val = b => k === 'dur' ? durMin(b.dur) : k === 'final' ? (b.final == null ? -1 : b.final) : k === 'date' ? b.date + b.id : b[k];
    return list.slice().sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  }
  function pageBatches() {
    const f = S.bh, list = filteredBatches(), per = 5, pages = Math.max(1, Math.ceil(list.length / per));
    if (f.page > pages) f.page = pages;
    const shown = list.slice((f.page - 1) * per, f.page * per);
    const cols = [['date', 'Date'], ['samahan', 'Samahan'], ['device', 'Device'], ['fish', 'Fish type'], ['start', 'Start kg'], ['final', 'Final kg'], ['dur', 'Duration'], ['temp', 'Avg. temp.'], ['power', 'Power source'], ['by', 'Started by'], ['status', 'Status']];
    const opt = (v, cur, label) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(label || v)}</option>`;
    const active = f.q || f.range !== 'all' || ['samahan', 'device', 'fish', 'power', 'status'].some(k => f[k] !== 'all');
    return `
    <div class="page-head"><div><h1>Batch History</h1><p>A complete record of drying activity across your associations.</p></div><div class="actions"><a class="btn btn-primary" href="#/reports" style="width:236px">▦&nbsp; Generate report</a></div></div>
    <div class="filters f4">
      <div class="field"><label for="bh-q">Search batches</label><div class="search-wrap"><input class="input" id="bh-q" data-input="bh-q" placeholder="Search batch or operator" value="${esc(f.q)}"></div></div>
      <div class="field"><label for="bh-range">Date range</label><select class="select" id="bh-range" data-change="bh" data-k="range">${Object.entries(RANGES).map(([k, v]) => opt(k, f.range, v[0])).join('')}</select></div>
      <div class="field"><label for="bh-sam">Samahan</label><select class="select" id="bh-sam" data-change="bh" data-k="samahan">${opt('all', f.samahan, 'All samahan')}${Object.keys(SAMAHAN).map(s => opt(s, f.samahan)).join('')}</select></div>
      <div class="field"><label for="bh-dev">Device</label><select class="select" id="bh-dev" data-change="bh" data-k="device">${opt('all', f.device, 'All devices')}${DEVICES.map(d => opt(d.id, f.device)).join('')}</select></div>
    </div>
    <div class="filters-row">
      <select class="select pill" data-change="bh" data-k="fish" aria-label="Fish type">${opt('all', f.fish, 'Fish: All')}${['Galunggong', 'Tamban', 'Dilis'].map(x => opt(x, f.fish, 'Fish: ' + x)).join('')}</select>
      <select class="select pill" data-change="bh" data-k="power" aria-label="Power source" style="min-width:200px">${opt('all', f.power, 'Power: All')}${['Electric', 'Biomass', 'Solar'].map(x => opt(x, f.power, 'Power: ' + x)).join('')}</select>
      <select class="select pill" data-change="bh" data-k="status" aria-label="Status" style="min-width:200px">${opt('all', f.status, 'Status: All')}${['Running', 'Completed', 'Stopped'].map(x => opt(x, f.status, 'Status: ' + x)).join('')}</select>
      <button class="btn btn-outline" data-action="bh-clear" style="width:184px" ${active ? '' : 'disabled'}>×&nbsp; Clear filters</button>
      <span class="count">${list.length} batch${list.length === 1 ? '' : 'es'} found</span>
    </div>
    <section class="card" style="padding:4px 12px">
    ${list.length ? `<div class="table-wrap"><table class="tbl lined"><thead><tr>${cols.map(([k, l]) => `<th class="sortable" data-action="bh-sort" data-k="${k}" aria-sort="${f.sort === k ? (f.dir > 0 ? 'ascending' : 'descending') : 'none'}" style="${['start', 'final', 'temp', 'power'].includes(k) ? 'white-space:normal;width:82px' : ''}">${l}${f.sort === k ? (f.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>
      ${shown.map(b => `<tr class="click" data-action="open-batch" data-id="${b.id}" tabindex="0"><td>${fmtLong(b.date)}</td><td>${esc(b.samahan)}</td><td class="nw"><b>${b.device}</b></td><td>${b.fish}</td><td class="num">${kg(b.start)}</td><td class="num">${kg(b.final)}</td><td class="nw">${b.dur}</td><td class="nw">${b.temp} °C</td><td>${b.power}</td><td>${esc(b.by)}</td><td class="status strong nw ${b.status === 'Running' ? 'running' : ''}">${statusIcon(b.status)} ${b.status}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="empty"><b>No batches match your filters</b>Try a different search, date range or filter.<br><br><button class="btn btn-outline" data-action="bh-clear">× Clear filters</button></div>`}
    </section>
    <div class="pager"><span class="muted">Showing ${list.length ? ((f.page - 1) * per + 1) + '–' + ((f.page - 1) * per + shown.length) : 0} of ${list.length} batches</span>
      <div class="pg"><button class="btn btn-outline" data-action="bh-page" data-d="-1" style="width:164px" ${f.page <= 1 ? 'disabled' : ''}>←&nbsp; Previous</button><span>${f.page} / ${pages}</span><button class="btn btn-outline" data-action="bh-page" data-d="1" style="width:142px" ${f.page >= pages ? 'disabled' : ''}>→&nbsp; Next</button></div></div>`;
  }

  /* ---------------- batch details ---------------- */
  function batchDetail(b) {
    if (BATCH_DETAILS[b.id]) return BATCH_DETAILS[b.id];
    const end = b.final != null ? b.final : b.start * 0.6, steps = 4, times = ['8:00', '9:00', '10:00', '11:00', '12:00'];
    return {
      readings: times.map((t, i) => [t, +(b.start - (b.start - end) * (i / steps)).toFixed(1)]),
      note: b.status === 'Stopped' ? '“Stopped early by the operator. Batch needs review.”' : '“Batch finished normally. Fish dried evenly and final weight was recorded.”',
      noteBy: b.by, noteMeta: b.samahan + ' · ' + fmtNice(b.date),
      timeline: [['✓ Started', '8:00 AM · ' + b.power], ['✓ Drying monitored', 'Readings recorded'], ['ϟ Power source', b.power], [b.status === 'Stopped' ? '■ Stopped' : '✓ Finished', '12:00 PM']]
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
      ${readings.map((r, i) => `<circle cx="${x(i)}" cy="${y(r[1])}" r="5" fill="#0b5ed7" stroke="#fff" stroke-width="2"/><circle cx="${x(i)}" cy="${y(r[1])}" r="16" fill="transparent" data-tip="<b>${r[0]}</b> · ${r[1]} kg"/><text x="${x(i)}" y="${B + 28}" text-anchor="middle" font-size="13" fill="#4a5b7a">${r[0]}</text>`).join('')}
    </svg>`;
  }
  function pageBatch(id) {
    const b = BATCHES.find(x => x.id === id);
    if (!b) return `<a class="btn btn-outline back-link" href="#/batches">←&nbsp; Batch History</a><div class="card empty"><b>Batch not found</b>We couldn’t load batch ${esc(id)}. It may have been removed.</div>`;
    const d = batchDetail(b), last = d.readings[d.readings.length - 1][1];
    const running = b.status === 'Running';
    const final = running ? last : b.final;
    const reduced = Math.round((b.start - final) / b.start * 100);
    const tiles = [['Start weight', kg(b.start), 'kg'], [running ? 'Current weight' : 'Final weight', kg(final), running ? 'kg · latest reading' : 'kg'], ['Weight reduced', reduced, running ? '% so far' : '%'], ['Duration', b.dur, running ? 'elapsed' : 'total drying time'], ['Avg. temperature', b.temp, '°C']];
    return `
    <a class="btn btn-outline back-link no-print" href="#/batches" style="width:208px">←&nbsp; Batch History</a>
    <div class="page-head"><div><h1>Batch ${b.id}</h1><p>${b.fish} · ${esc(b.samahan)} · ${b.device} · ${fmtNice(b.date)}</p></div>
      <div class="actions" style="align-items:center"><span class="status strong">${statusIcon(b.status)} ${b.status}</span><button class="btn btn-primary no-print" data-action="export-batch" data-id="${b.id}" style="width:254px">↓&nbsp; Export this batch</button></div></div>
    <div class="kpis five-sm">${tiles.map(t => `<div class="kpi"><span class="k-label">${t[0]}</span><span class="k-value">${t[1]}</span><span class="k-sub">${t[2]}</span></div>`).join('')}</div>
    <div class="grid-detail">
      <section class="card"><h2>Weight over time</h2><p class="sub" style="margin-bottom:14px">Kilograms · readings every hour</p>${lineChart(d.readings)}</section>
      <section class="card"><h2>Operator’s notes</h2><p class="note-quote">${esc(d.note)}</p><b>${esc(d.noteBy)}</b><p class="sub">${esc(d.noteMeta)}</p></section>
    </div>
    <section class="card"><h2>Batch timeline</h2><div class="timeline">${d.timeline.map(t => `<div><b>${esc(t[0])}</b><span>${esc(t[1])}</span></div>`).join('')}</div></section>`;
  }

  /* ---------------- reports ---------------- */
  const REPORT_TYPES = [['history', '☷ Batch history', 'Custom date range'], ['weekly', '▥ Weekly', 'One week at a time'], ['monthly', '▦ Monthly', 'Month overview'], ['yearly', '▤ Yearly', 'Annual overview']];
  function pageReports() {
    const r = S.rep, opt = (v, cur, label) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(label || v)}</option>`;
    const types = `<h2 class="section-title">1. Choose a report type</h2><div class="type-grid">${REPORT_TYPES.map(t => `<button class="type-card ${r.type === t[0] ? 'active' : ''}" data-action="rep-type" data-v="${t[0]}" aria-pressed="${r.type === t[0]}"><b>${t[1]}</b><span>${t[2]}</span></button>`).join('')}</div>`;
    if (r.generating) return `<div class="page-head"><div><h1>Reports</h1><p>Turn drying records into clear, shareable reports.</p></div></div>${types}
      <div class="gen-box" aria-live="polite"><h2><span class="spinner dark"></span> Generating your report…</h2><p class="sub" style="color:var(--text-2)">Collecting records and preparing charts. You can leave this page open.</p>
      <div class="progress"><i id="gen-bar" style="width:${r.progress}%"></i></div><b id="gen-txt">${r.progress}% · ${r.progress < 40 ? 'Collecting records' : r.progress < 80 ? 'Building charts' : 'Finishing up'}</b></div>`;
    const ranges = { history: ['Nov 1 – 11, 2026', 'Nov 1 – 7, 2026', 'Nov 8 – 11, 2026'], weekly: ['Nov 2 – 8, 2026', 'Oct 26 – Nov 1, 2026'], monthly: ['Nov 1 – 30, 2026', 'Oct 1 – 31, 2026'], yearly: ['Jan 1 – Dec 31, 2026', 'Jan 1 – Dec 31, 2025'] }[r.type];
    if (!ranges.includes(r.range)) r.range = ranges[0];
    return `
    <div class="page-head"><div><h1>Reports</h1><p>Turn drying records into clear, shareable reports.</p></div></div>
    ${types}
    <section class="card"><h2 class="section-title">2. Set your filters</h2>
      <div class="report-filters">
        <div class="field"><label for="rp-range">Date range</label><select class="select" id="rp-range" data-change="rep" data-k="range">${ranges.map(x => opt(x, r.range)).join('')}</select></div>
        <div class="field"><label for="rp-sam">Samahan</label><select class="select" id="rp-sam" data-change="rep" data-k="samahan">${opt('all', r.samahan, 'All samahan')}${Object.keys(SAMAHAN).map(s => opt(s, r.samahan)).join('')}</select></div>
        <div class="field"><label for="rp-dev">Device</label><select class="select" id="rp-dev" data-change="rep" data-k="device">${opt('all', r.device, 'All devices')}${DEVICES.map(d => opt(d.id, r.device)).join('')}</select></div>
        <div class="field"><label for="rp-fish">Fish type</label><select class="select" id="rp-fish" data-change="rep" data-k="fish">${opt('all', r.fish, 'All fish types')}${['Galunggong', 'Tamban', 'Dilis'].map(x => opt(x, r.fish)).join('')}</select></div>
        <div class="field"><label for="rp-pow">Power source</label><select class="select" id="rp-pow" data-change="rep" data-k="power">${opt('all', r.power, 'All power sources')}${['Electric', 'Biomass', 'Solar'].map(x => opt(x, r.power)).join('')}</select></div>
        <button class="btn btn-primary" data-action="rep-generate">▦&nbsp; Generate report</button>
      </div></section>
    <section class="card" style="margin-top:24px"><h2 class="section-title" style="margin-bottom:14px">Recent reports</h2>
      ${RECENT_REPORTS.map((x, i) => `<div class="recent-row"><b>${esc(x.name)}</b><span>${esc(x.meta)}</span><button class="btn btn-outline" data-action="rep-download" data-type="${x.type}" data-name="${esc(x.name)}" style="width:178px">↓&nbsp; Download</button></div>`).join('')}
    </section>`;
  }
  function startGenerate() {
    S.rep.generating = true; S.rep.progress = 0; render();
    const tick = setInterval(() => {
      S.rep.progress = Math.min(100, S.rep.progress + 9);
      const bar = $('#gen-bar'), txt = $('#gen-txt');
      if (!bar) { clearInterval(tick); S.rep.generating = false; return; }
      bar.style.width = S.rep.progress + '%';
      txt.textContent = S.rep.progress + '% · ' + (S.rep.progress < 40 ? 'Collecting records' : S.rep.progress < 80 ? 'Building charts' : 'Finishing up');
      if (S.rep.progress >= 100) { clearInterval(tick); setTimeout(() => { S.rep.generating = false; go('#/reports/preview/' + S.rep.type); toast('✓ Your report is ready.'); }, 250); }
    }, 140);
  }
  function reportRows(type) {
    const R = REPORTS[type] || REPORTS.monthly;
    const rows = [['AGAP Web — ' + R.title], ['Period', R.range], [], ['Summary'], ['Total batches', R.total], ['Fish dried', R.kg], ['Avg. duration', '4 h 00 m'], ['Weight reduction', '60%'], [], ['Fish type', 'Batches', 'Share']];
    const fishTotals = { Galunggong: 28, Tamban: 18, Dilis: 10 };
    Object.entries(fishTotals).forEach(([f, n]) => rows.push([f, Math.round(n * R.scale), Math.round(n / 56 * 100) + '%']));
    rows.push([], ['Samahan', 'Batches', 'Fish dried', 'Avg. duration', 'Reduction']);
    R.assoc.forEach(a => rows.push([a[0], a[1], a[2], a[3], '60%']));
    if (type === 'history' || type === 'monthly') {
      rows.push([], ['Batch', 'Date', 'Samahan', 'Device', 'Fish type', 'Start kg', 'Final kg', 'Duration', 'Avg. temp (°C)', 'Power source', 'Started by', 'Status']);
      BATCHES.forEach(b => rows.push([b.id, b.date, b.samahan, b.device, b.fish, b.start, b.final == null ? '' : b.final, b.dur, b.temp, b.power, b.by, b.status]));
    }
    return rows;
  }
  function pageReportPreview(type) {
    const R = REPORTS[type] || REPORTS.monthly; type = REPORTS[type] ? type : 'monthly';
    const max = Math.max(...R.over.map(o => o[1]));
    const scope = (S.rep.samahan === 'all' ? 'All samahan' : S.rep.samahan) + ' · ' + (S.rep.device === 'all' ? 'All devices' : S.rep.device);
    const share = (rows, cls) => rows.map((s, i) => `<div class="row"><span>${s[0]}</span><b>${s[1]}%</b></div><div class="track"><i class="${i === 2 ? 'd2' : ''}" style="width:${s[1]}%"></i></div>`).join('');
    return `
    <div class="page-head" style="margin-bottom:22px"><div><h1>${R.title}</h1><p>${R.range} · ${esc(scope)}</p></div></div>
    <div class="actions no-print" style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:24px">
      <a class="btn btn-outline" href="#/reports" style="width:188px">←&nbsp; Edit filters</a><span style="flex:1"></span>
      <button class="btn btn-primary" data-action="rep-pdf" style="width:212px">↓&nbsp; Download PDF</button>
      <button class="btn btn-outline" data-action="rep-download" data-type="${type}" data-name="${esc(R.title)}" style="width:244px">↓&nbsp; Excel / CSV</button>
      <button class="btn btn-outline" data-action="rep-print" style="width:170px">⎙&nbsp; Print</button></div>
    <div class="kpis four">
      <div class="kpi static"><span class="k-label">Total batches</span><span class="k-value">${R.total}</span><span class="k-sub">${R.totalSub}</span></div>
      <div class="kpi static"><span class="k-label">Fish dried</span><span class="k-value">${R.kg}</span><span class="k-sub">Final output · completed batches</span></div>
      <div class="kpi static"><span class="k-label">Avg. duration</span><span class="k-value">4 h 00 m</span><span class="k-sub">Completed batches only</span></div>
      <div class="kpi static"><span class="k-label">Weight reduction</span><span class="k-value">60%</span><span class="k-sub">Completed batches only</span></div></div>
    <div class="grid-report">
      <section class="card"><h2>Batches over time</h2><p class="sub">${R.overTitle}</p>
        <div class="dbars" role="img" aria-label="Batches over time">${R.over.map(o => `<div class="col"><span class="b" style="height:${Math.round(o[1] / max * 96)}px" data-tip="<b>${o[0]}</b> · ${o[1]} batches"></span><small>${o[0]}</small></div>`).join('')}</div></section>
      <section class="card"><h2>Fish type share</h2><div class="share">${share([['Galunggong', 50], ['Tamban', 32], ['Dilis', 18]])}</div></section>
      <section class="card"><h2>Power source share</h2><div class="share">${share([['Electric', 50], ['Biomass', 32], ['Solar', 18]])}</div></section>
    </div>
    ${fishCard('report', R.scale)}
    <section class="card"><h2 style="margin-bottom:8px">Association summary</h2><div class="table-wrap"><table class="tbl compact" style="cursor:default"><thead><tr><th>Samahan</th><th>Batches</th><th>Fish dried</th><th>Avg. duration</th><th>Reduction</th></tr></thead><tbody>
      ${R.assoc.map(a => `<tr style="cursor:default"><td><b>${a[0]}</b></td><td>${a[1]}</td><td>${a[2]}</td><td>${a[3]}</td><td>60%</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  /* ---------------- members ---------------- */
  function pageMembers() {
    const a = S.acc, q = a.q.toLowerCase(), qd = q.replace(/\D/g, '');
    const list = S.members.filter(x => (!q || x.name.toLowerCase().includes(q) || (qd && x.phone.includes(qd)) || x.device.toLowerCase().includes(q)) && (a.samahan === 'all' || x.samahan === a.samahan) && (a.status === 'all' || (a.status === 'active') === x.active));
    return `
    <div class="page-head"><div><h1>Members</h1><p>Manage cooperative members who operate the dehydrators with the AGAP mobile app.</p></div><div class="actions"><button class="btn btn-primary" data-action="acc-add" style="width:212px">+&nbsp; Add member</button></div></div>
    <div class="filters" style="grid-template-columns:540fr 282fr 282fr;margin-bottom:32px">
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
        ${edit ? '' : `<div class="field full"><label for="am-pw">Temporary password</label><input class="input" id="am-pw" name="pw" type="text" value="${esc(DEMO_PASSWORD)}" required><span class="hint">Use at least 12 characters. It will be sent to the member by SMS.</span></div>`}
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
      saveMembers(); S.overlay = null; render();
    }, 700);
  }

  /* ---------------- profile (admin) ---------------- */
  function pageProfile() {
    const u = S.admin;
    return `<div class="page-head"><div><h1>My profile</h1><p>Keep the admin account details up to date.</p></div></div>
    <div class="grid-2" style="grid-template-columns:1fr 1fr;gap:24px">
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
    else if (o.type === 'signout') h = confirmModal('Sign out of AGAP Web?', 'You will need to sign in again to view devices, batches, and reports.', '→&nbsp; Sign out', 'signout');
    else if (o.type === 'toggle') { const a = S.members[o.i], first = a.name.split(' ')[0];
      h = a.active ? confirmModal(`Disable ${a.name}?`, `${first} will no longer be able to sign in to the AGAP mobile app. Batch records will be kept.`, '⊘&nbsp; Disable', 'acc-toggle-yes', `data-i="${o.i}"`, true)
        : confirmModal(`Enable ${a.name}?`, `${first} will be able to sign in to the AGAP mobile app again.`, '✓&nbsp; Enable', 'acc-toggle-yes', `data-i="${o.i}"`); }
    else if (o.type === 'reset') { const a = S.members[o.i]; h = confirmModal(`Reset ${a.name.split(' ')[0]}’s password?`, `A temporary password will be sent by SMS to ${fmtPhone(a.phone)}.`, '⟳&nbsp; Send by SMS', 'acc-reset-yes', `data-i="${o.i}"`); }
    else if (o.type === 'delete') { const a = S.members[o.i]; h = confirmModal(`Delete ${a.name}?`, 'This permanently removes the member’s app access. Batch records and their operator names will be kept.', '🗑&nbsp; Delete', 'acc-delete-yes', `data-i="${o.i}"`, true); }
    else if (o.type === 'mnav') h = `<div class="backdrop" style="z-index:70" data-action="close-overlay"></div><nav class="mnav" aria-label="Menu"><div class="head"><b>AGAP Web</b><button class="icon-btn" style="background:var(--blue);color:#fff;border:0" data-action="close-overlay" aria-label="Close menu">×</button></div>
      ${[['dashboard', '▦ Dashboard'], ['devices', '▣ Devices'], ['batches', '☷ Batch History'], ['reports', '▤ Reports']].concat([['members', '♙ Members']]).map(([k, l]) => `<a href="#/${k}" data-action="close-overlay-nav" class="${parseHash().parts[0] === k ? 'active' : ''}">${l}</a>`).join('')}
      <div class="bottom"><a href="#/profile" data-action="close-overlay-nav">♙ My profile</a><button class="m" data-action="signout-ask">→ Sign out</button></div></nav>`;
    host.innerHTML = h;
    const f = host.querySelector('input, button.btn-primary, [data-action="close-overlay"].icon-btn');
    if (f) setTimeout(() => f.focus(), 30);
  }
  function openOverlay(o) { S.overlay = o; S.pop = null; closePopovers(); renderOverlay(); }
  function closeOverlay() {
    const wasDevice = S.overlay && S.overlay.type === 'device';
    S.overlay = null; renderOverlay();
    if (wasDevice && /open=/.test(location.hash)) history.replaceState(null, '', '#/devices');
  }
  function closePopovers() { const p = document.querySelectorAll('.popover'); p.forEach(x => x.remove()); document.querySelectorAll('[data-pop]').forEach(b => b.setAttribute('aria-expanded', 'false')); }

  /* ---------------- tooltip ---------------- */
  let tipEl;
  function showTip(e, html) { if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl); } tipEl.innerHTML = html; tipEl.hidden = false; moveTip(e); }
  function moveTip(e) { if (!tipEl || tipEl.hidden) return; const w = tipEl.offsetWidth; let x = e.clientX + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; tipEl.style.left = x + 'px'; tipEl.style.top = (e.clientY - 44) + 'px'; }
  function hideTip() { if (tipEl) tipEl.hidden = true; }
  document.addEventListener('mouseover', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(e, t.getAttribute('data-tip')); else hideTip(); });
  document.addEventListener('mousemove', moveTip);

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
      case 'dev-refresh': S.dev.loading = true; render(); setTimeout(() => { S.dev.loading = false; render(); toast('✓ Devices refreshed · updated just now'); }, 900); break;
      case 'bh-clear': Object.assign(S.bh, { q: '', range: 'all', samahan: 'all', device: 'all', fish: 'all', power: 'all', status: 'all', page: 1 }); render(); break;
      case 'bh-sort': if (S.bh.sort === d.k) S.bh.dir *= -1; else { S.bh.sort = d.k; S.bh.dir = d.k === 'date' ? -1 : 1; } S.bh.page = 1; render(); break;
      case 'bh-page': S.bh.page += +d.d; render(); break;
      case 'export-batch': { const b = BATCHES.find(x => x.id === d.id), det = batchDetail(b);
        const rows = [['Batch', b.id], ['Date', b.date], ['Samahan', b.samahan], ['Device', b.device], ['Fish type', b.fish], ['Start kg', b.start], ['Final kg', b.final == null ? '' : b.final], ['Duration', b.dur], ['Avg. temp (°C)', b.temp], ['Power source', b.power], ['Started by', b.by], ['Status', b.status], [], ['Time', 'Weight (kg)']].concat(det.readings, [[], ['Operator notes', det.note.replace(/[“”]/g, '')]]);
        download(`AGAP_${b.id}.csv`, rows); toast(`✓ Batch ${b.id} exported.`); break; }
      case 'rep-type': S.rep.type = d.v; render(); break;
      case 'rep-generate': startGenerate(); break;
      case 'rep-download': download(`AGAP_${d.name.replace(/[^\w]+/g, '_')}.csv`, reportRows(d.type)); toast('✓ Your report download is ready.'); break;
      case 'rep-pdf': toast('Choose “Save as PDF” in the print window.'); setTimeout(() => window.print(), 400); break;
      case 'rep-print': window.print(); break;
      case 'fish-metric': S.fish.metric = d.v; refreshFish(); break;
      case 'fish-table': S.fish.table = !S.fish.table; refreshFish(); break;
      case 'acc-add': openOverlay({ type: 'member', i: null }); break;
      case 'acc-edit': openOverlay({ type: 'member', i: +d.i }); break;
      case 'acc-toggle': openOverlay({ type: 'toggle', i: +d.i }); break;
      case 'acc-reset': openOverlay({ type: 'reset', i: +d.i }); break;
      case 'acc-delete': openOverlay({ type: 'delete', i: +d.i }); break;
      case 'acc-toggle-yes': { const x = S.members[+d.i]; x.active = !x.active; saveMembers(); S.overlay = null; render(); toast(x.active ? `✓ ${x.name} can sign in again.` : `✓ ${x.name} has been disabled.`); break; }
      case 'acc-reset-yes': { const x = S.members[+d.i]; S.overlay = null; render(); toast(`✓ Temporary password sent by SMS to ${fmtPhone(x.phone)}.`); break; }
      case 'acc-delete-yes': { const x = S.members.splice(+d.i, 1)[0]; saveMembers(); S.overlay = null; render(); toast(`✓ ${x.name} has been deleted.`); break; }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (S.overlay) closeOverlay(); else if (S.pop) { S.pop = null; closePopovers(); } }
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
      if (k === 'acc-q') S.acc.q = v;
      render();
      const el = document.getElementById(id); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (er) { /* ignore */ } }
    }, 180);
  });

  document.addEventListener('change', e => {
    const t = e.target, k = t.dataset.change; if (!k) return;
    if (k === 'dev-status') { S.dev.status = t.value; S.dev.page = 1; history.replaceState(null, '', '#/devices'); }
    else if (k === 'dev-samahan') { S.dev.samahan = t.value; S.dev.page = 1; }
    else if (k === 'bh') { S.bh[t.dataset.k] = t.value; S.bh.page = 1; history.replaceState(null, '', '#/batches'); }
    else if (k === 'rep') { S.rep[t.dataset.k] = t.value; return; }
    else if (k === 'acc') S.acc[t.dataset.k] = t.value;
    else if (k === 'member-sam') { const dv = $('#am-dev'); if (dv) dv.innerHTML = deviceOptions(t.value, ''); return; }
    else if (k === 'fish-samahan') { S.fish.samahan = t.value; refreshFish(); const el = document.getElementById(t.id); if (el) el.focus(); return; }
    render();
  });

  document.addEventListener('submit', e => {
    const f = e.target, k = f.dataset.submit; if (!k) return;
    e.preventDefault();
    if (k === 'login') doLogin(f);
    else if (k === 'forgot') {
      if (!f.id.value.trim()) { const er = $('#fp-err'); er.textContent = '! Enter your username or phone number.'; er.hidden = false; return; }
      go('#/reset-sent');
    }
    else if (k === 'member') saveMember(f);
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

  window.addEventListener('hashchange', () => { S.pop = null; if (S.overlay && S.overlay.type !== 'device') S.overlay = null; else if (S.overlay && !/open=/.test(location.hash)) S.overlay = null; render(); });
  render();
})();
