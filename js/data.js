/* AGAP Web — dummy data for the demo.
   Batch rows from the original Figma designs (B-1039 … B-1048) are kept; the rest of
   October and November 2026 is generated with a fixed seed so it never changes. */

const DEMO_PASSWORD = 'agap2026demo';
const PROVINCE = 'Camarines Norte';
const TODAY = '2026-11-23';          // the demo's "today"
const NOW_LABEL = '10:42 AM';

/* Associations are named after real coastal barangays of Camarines Norte */
const SAMAHAN = {
  'Colasi':          { full: 'Colasi Fisherfolk Association',          town: 'Mercedes' },
  'Bagasbas':        { full: 'Bagasbas Fisherfolk Association',        town: 'Daet' },
  'Calangcawan Sur': { full: 'Calangcawan Sur Fisherfolk Association', town: 'Vinzons' },
  'Caringo':         { full: 'Caringo Fisherfolk Association',         town: 'Mercedes' },
  'Pambuhan':        { full: 'Pambuhan Fisherfolk Association',        town: 'Mercedes' }
};

const POWER_ICON = { Electric: 'ϟ', Biomass: '♨', Solar: '☀' };

/* Fish types the admin can extend on the Fish types page.
   Colours follow the validated categorical order and stay with the fish, never its rank. */
const FISH_PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
const FISH_TYPES = [
  { name: 'Galunggong', english: 'Round scad', active: true, color: '#2a78d6' },
  { name: 'Tamban',     english: 'Sardine',    active: true, color: '#eb6834' },
  { name: 'Dilis',      english: 'Anchovy',    active: true, color: '#1baf7a' }
];

/* run = the batch drying right now on that device (today) */
const DEVICES = [
  { id: 'AGAP-001', samahan: 'Colasi',          location: 'Colasi, Mercedes',         power: 'Electric', on: true,  lastSeen: 'just now', run: { fish: 'Galunggong', pct: 68, start: 30, temp: 65, hum: 32, left: '1 h 30 m', started: '7:22 AM', elapsed: '3 h 20 m' } },
  { id: 'AGAP-002', samahan: 'Bagasbas',        location: 'Bagasbas, Daet',           power: 'Biomass',  on: true,  lastSeen: 'just now', run: { fish: 'Tamban', pct: 42, start: 25, temp: 63, hum: 38, left: '2 h 20 m', started: '8:30 AM', elapsed: '2 h 12 m' } },
  { id: 'AGAP-003', samahan: 'Calangcawan Sur', location: 'Calangcawan Sur, Vinzons', power: 'Solar',    on: false, lastSeen: '9:36 AM', offlineFor: '1 h 06 m', run: null },
  { id: 'AGAP-004', samahan: 'Colasi',          location: 'Colasi, Mercedes',         power: 'Electric', on: true,  lastSeen: 'just now', run: { fish: 'Galunggong', pct: 68, start: 30, temp: 65, hum: 33, left: '1 h 30 m', started: '7:25 AM', elapsed: '3 h 17 m' } },
  { id: 'AGAP-005', samahan: 'Caringo',         location: 'Caringo, Mercedes',        power: 'Biomass',  on: true,  lastSeen: 'just now', run: { fish: 'Tamban', pct: 42, start: 22, temp: 62, hum: 39, left: '2 h 20 m', started: '8:35 AM', elapsed: '2 h 07 m' } },
  { id: 'AGAP-006', samahan: 'Bagasbas',        location: 'Bagasbas, Daet',           power: 'Solar',    on: false, lastSeen: '7:50 AM', offlineFor: '2 h 52 m', run: null },
  { id: 'AGAP-007', samahan: 'Caringo',         location: 'Caringo, Mercedes',        power: 'Electric', on: true,  lastSeen: 'just now', run: { fish: 'Galunggong', pct: 81, start: 30, temp: 64, hum: 30, left: '0 h 50 m', started: '4:22 AM', elapsed: '6 h 20 m', long: true } },
  { id: 'AGAP-008', samahan: 'Calangcawan Sur', location: 'Calangcawan Sur, Vinzons', power: 'Solar',    on: true,  lastSeen: 'just now', run: { fish: 'Dilis', pct: 55, start: 20, temp: 58, hum: 41, left: '1 h 45 m', started: '8:05 AM', elapsed: '2 h 37 m' } },
  { id: 'AGAP-009', samahan: 'Colasi',          location: 'Colasi, Mercedes',         power: 'Biomass',  on: true,  lastSeen: 'just now', run: null },
  { id: 'AGAP-010', samahan: 'Bagasbas',        location: 'Bagasbas, Daet',           power: 'Electric', on: true,  lastSeen: 'just now', run: null },
  { id: 'AGAP-011', samahan: 'Calangcawan Sur', location: 'Calangcawan Sur, Vinzons', power: 'Biomass',  on: false, lastSeen: '8:10 AM', offlineFor: '2 h 32 m', run: null },
  { id: 'AGAP-012', samahan: 'Caringo',         location: 'Caringo, Mercedes',        power: 'Solar',    on: false, lastSeen: 'yesterday', offlineFor: '1 day', run: null },
  { id: 'AGAP-013', samahan: 'Pambuhan',        location: 'Pambuhan, Mercedes',       power: 'Electric', on: true,  lastSeen: 'just now', run: { fish: 'Tamban', pct: 25, start: 24, temp: 64, hum: 44, left: '3 h 05 m', started: '9:15 AM', elapsed: '1 h 27 m' } },
  { id: 'AGAP-014', samahan: 'Pambuhan',        location: 'Pambuhan, Mercedes',       power: 'Biomass',  on: true,  lastSeen: 'just now', run: { fish: 'Galunggong', pct: 12, start: 28, temp: 60, hum: 47, left: '3 h 40 m', started: '10:02 AM', elapsed: '0 h 40 m' } },
  { id: 'AGAP-015', samahan: 'Pambuhan',        location: 'Pambuhan, Mercedes',       power: 'Solar',    on: true,  lastSeen: 'just now', run: null },
  { id: 'AGAP-016', samahan: 'Colasi',          location: 'Colasi, Mercedes',         power: 'Solar',    on: false, lastSeen: 'Nov 21', offlineFor: '2 days', run: null }
];

/* Cooperative members — they sign in to the AGAP mobile app with their phone number */
const MEMBERS = [
  { name: 'Juan Dela Cruz',     phone: '09181234502', samahan: 'Colasi',          device: 'AGAP-001', active: true,  last: 'Today 7:20 AM' },
  { name: 'Rosa Villanueva',    phone: '09191234503', samahan: 'Colasi',          device: 'AGAP-004', active: true,  last: 'Today 7:05 AM' },
  { name: 'Ramon Abad',         phone: '09171239910', samahan: 'Colasi',          device: 'AGAP-009', active: true,  last: 'Nov 22 3:10 PM' },
  { name: 'Ana Reyes',          phone: '09201234504', samahan: 'Bagasbas',        device: 'AGAP-002', active: true,  last: 'Today 9:15 AM' },
  { name: 'Mark Ballesteros',   phone: '09271234505', samahan: 'Bagasbas',        device: 'AGAP-006', active: true,  last: 'Nov 21 4:12 PM' },
  { name: 'Liza Bautista',      phone: '09391234511', samahan: 'Bagasbas',        device: 'AGAP-010', active: true,  last: 'Nov 22 8:40 AM' },
  { name: 'Pedro Lim',          phone: '09281234506', samahan: 'Calangcawan Sur', device: 'AGAP-003', active: true,  last: 'Today 6:48 AM' },
  { name: 'Jose Ramos',         phone: '09351234507', samahan: 'Calangcawan Sur', device: 'AGAP-011', active: false, last: 'Nov 8 2:40 PM' },
  { name: 'Teresa Dizon',       phone: '09471234512', samahan: 'Calangcawan Sur', device: 'AGAP-008', active: true,  last: 'Today 8:01 AM' },
  { name: 'Luz Garcia',         phone: '09451234508', samahan: 'Caringo',         device: 'AGAP-005', active: true,  last: 'Today 8:32 AM' },
  { name: 'Carmen Obusan',      phone: '09561234509', samahan: 'Caringo',         device: 'AGAP-007', active: true,  last: 'Today 4:20 AM' },
  { name: 'Nestor Pajarillo',   phone: '09661234513', samahan: 'Pambuhan',        device: 'AGAP-013', active: true,  last: 'Today 9:12 AM' },
  { name: 'Grace Bernal',       phone: '09771234514', samahan: 'Pambuhan',        device: 'AGAP-014', active: true,  last: 'Today 10:00 AM' },
  { name: 'Ernesto Villafuerte',phone: '09981234515', samahan: 'Pambuhan',        device: 'AGAP-015', active: true,  last: 'Nov 20 5:55 PM' },
  { name: 'Danilo Ebreo',       phone: '09081234516', samahan: 'Caringo',         device: 'AGAP-012', active: true,  last: 'Nov 22 6:15 AM' },
  { name: 'Josefina Rico',      phone: '09151234517', samahan: 'Colasi',          device: 'AGAP-016', active: true,  last: 'Nov 20 4:40 PM' }
];

/* Who runs each device (used as the operator on batch records) */
const OPERATOR_BY_DEVICE = MEMBERS.reduce((m, x) => { if (x.device) m[x.device] = x.name; return m; }, {});

/* Original design rows (kept). B-1048 has since finished. */
const FIXED_BATCHES = [
  { id: 'B-1048', date: '2026-11-11', time: '7:22 AM', device: 'AGAP-001', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '4 h 05 m', temp: 65, status: 'Completed' },
  { id: 'B-1047', date: '2026-11-11', time: '8:00 AM', device: 'AGAP-002', fish: 'Tamban',     start: 25.0, final: 10.0, dur: '4 h 10 m', temp: 64, status: 'Completed' },
  { id: 'B-1046', date: '2026-11-10', time: '8:00 AM', device: 'AGAP-003', fish: 'Dilis',      start: 20.0, final: 8.0,  dur: '3 h 40 m', temp: 62, status: 'Completed' },
  { id: 'B-1045', date: '2026-11-10', time: '8:00 AM', device: 'AGAP-004', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '4 h 05 m', temp: 65, status: 'Completed' },
  { id: 'B-1044', date: '2026-11-09', time: '8:00 AM', device: 'AGAP-005', fish: 'Tamban',     start: 22.0, final: 15.0, dur: '2 h 15 m', temp: 61, status: 'Stopped' },
  { id: 'B-1043', date: '2026-11-08', time: '7:40 AM', device: 'AGAP-001', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '3 h 20 m', temp: 65, status: 'Completed' },
  { id: 'B-1042', date: '2026-11-08', time: '8:10 AM', device: 'AGAP-002', fish: 'Tamban',     start: 25.0, final: 10.0, dur: '4 h 10 m', temp: 64, status: 'Completed' },
  { id: 'B-1041', date: '2026-11-07', time: '8:00 AM', device: 'AGAP-003', fish: 'Dilis',      start: 20.0, final: 8.0,  dur: '3 h 40 m', temp: 62, status: 'Completed' },
  { id: 'B-1040', date: '2026-11-07', time: '8:20 AM', device: 'AGAP-004', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '4 h 05 m', temp: 65, status: 'Completed' },
  { id: 'B-1039', date: '2026-11-06', time: '8:00 AM', device: 'AGAP-005', fish: 'Tamban',     start: 22.0, final: 15.0, dur: '2 h 15 m', temp: 61, status: 'Stopped' }
];

const BATCHES = (function build() {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const fishOf = () => { const r = rnd(); return r < 0.5 ? 'Galunggong' : r < 0.82 ? 'Tamban' : 'Dilis'; };
  const startKg = { Galunggong: [30, 28, 32, 26], Tamban: [25, 22, 24, 20], Dilis: [20, 18, 21, 16] };
  const times = ['6:30 AM', '7:00 AM', '7:20 AM', '7:45 AM', '8:00 AM', '8:15 AM', '8:40 AM', '9:00 AM', '1:00 PM'];
  // devices that can dry fish on a given day (Pambuhan joined Oct 12, AGAP-016 Nov 15–20, AGAP-011's operator was disabled Nov 8)
  const devicesOn = d => DEVICES.filter(x => (x.samahan !== 'Pambuhan' || d >= '2026-10-12') && (x.id !== 'AGAP-016' || (d >= '2026-11-15' && d < '2026-11-21')) && (x.id !== 'AGAP-011' || d < '2026-11-08') && (d !== TODAY || x.on)).map(x => x.id);
  const fixedDays = new Set(FIXED_BATCHES.map(b => b.date));
  const days = [];
  for (let d = new Date('2026-10-01T00:00:00'); ; d.setDate(d.getDate() + 1)) {
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (iso > TODAY) break; days.push(iso);
  }
  const gen = [];
  days.forEach(d => {
    if (fixedDays.has(d) && d !== '2026-11-06') return;          // Nov 7–11 keep only the design rows
    let n = d < '2026-11-01' ? 1 + Math.floor(rnd() * 3) : d === '2026-11-06' ? 4 : d === TODAY ? 2 : 2 + Math.floor(rnd() * 3);
    const devs = devicesOn(d).slice();
    for (let i = 0; i < n && devs.length; i++) {
      const device = devs.splice(Math.floor(rnd() * devs.length), 1)[0];
      if (d === TODAY && DEVICES.find(x => x.id === device).run) { i--; continue; }
      const fish = fishOf(), start = pick(startKg[fish]);
      const stopped = rnd() < 0.06;
      const mins = stopped ? 120 + Math.floor(rnd() * 40) : 205 + Math.floor(rnd() * 60);
      gen.push({ date: d, time: d === TODAY ? pick(['4:30 AM', '5:00 AM']) : pick(times), device, fish, start,
        final: +(start * (stopped ? 0.66 : 0.37 + rnd() * 0.08)).toFixed(1),
        dur: Math.floor(mins / 60) + ' h ' + String(mins % 60).padStart(2, '0') + ' m', temp: 58 + Math.floor(rnd() * 8),
        status: stopped ? 'Stopped' : 'Completed' });
    }
  });
  // running batches = what the devices are drying right now
  DEVICES.filter(x => x.run).forEach(x => gen.push({ date: TODAY, time: x.run.started, device: x.id, fish: x.run.fish, start: x.run.start, final: null, dur: x.run.elapsed, temp: x.run.temp, status: 'Running', live: x.run }));
  // number everything in date order around the fixed IDs (B-1039 … B-1048)
  const tkey = b => { const m = /(\d+):(\d+) (AM|PM)/.exec(b.time); let h = +m[1] % 12 + (m[3] === 'PM' ? 12 : 0); return b.date + String(h).padStart(2, '0') + m[2]; };
  const before = gen.filter(b => b.date <= '2026-11-06').sort((a, b) => tkey(a) < tkey(b) ? -1 : 1);
  const after = gen.filter(b => b.date > '2026-11-11').sort((a, b) => tkey(a) < tkey(b) ? -1 : 1);
  before.forEach((b, i) => { b.id = 'B-' + String(1039 - before.length + i).padStart(4, '0'); });
  after.forEach((b, i) => { b.id = 'B-' + (1049 + i); });
  const all = before.concat(FIXED_BATCHES.map(b => Object.assign({}, b)), after);
  all.forEach(b => { const dev = DEVICES.find(x => x.id === b.device); b.samahan = dev.samahan; b.power = dev.power; b.by = OPERATOR_BY_DEVICE[b.device]; });
  /* Where the batch was started. Batches started on the machine's touchscreen (Raspberry Pi) have no
     member account, so the device stands in for the operator. About 1 in 4 past batches, plus 2 running now. */
  let seed2 = 23;
  const rnd2 = () => (seed2 = (seed2 * 9301 + 49297) % 233280) / 233280;
  const fixedIds = new Set(FIXED_BATCHES.map(b => b.id));
  const MACHINE_RUNNING = ['AGAP-004', 'AGAP-013'];
  all.forEach(b => {
    const machine = b.status === 'Running' ? MACHINE_RUNNING.includes(b.device) : (!fixedIds.has(b.id) && rnd2() < 0.335);
    b.src = machine ? 'machine' : 'app';
    b.member = machine ? null : b.by;
    if (machine) b.by = b.device + ' (touchscreen)';
  });
  all.sort((a, b) => tkey(a) < tkey(b) ? 1 : tkey(a) > tkey(b) ? -1 : (a.id < b.id ? 1 : -1));
  DEVICES.forEach(x => { if (x.run) x.run.id = all.find(b => b.device === x.id && b.status === 'Running').id; });
  return all;
})();

/* Batch detail extras for the original design batches */
const BATCH_DETAILS = {
  'B-1045': { readings: [['8:00', 30], ['9:00', 25], ['10:00', 21], ['11:00', 16], ['12:05', 12]], note: '“Switched to biomass during the power interruption. Drying resumed normally. Fish dried evenly.”',
    timeline: [['✓ Started', '8:00 AM · Electric'], ['⚠ Power lost', '9:36 AM'], ['↻ Switched to biomass', '9:40 AM'], ['✓ Finished', '12:05 PM']] },
  'B-1044': { note: '“Stopped early by the operator. Fish is not fully dried. Batch needs review.”' }
};

const ADMIN = { name: 'Maria Santos', username: 'admin', phone: '09171234501', office: 'Provincial Agriculture Office, Camarines Norte' };

const RECENT_REPORTS = [
  { name: 'October 2026 · Monthly', meta: 'Generated Nov 1 · Maria Santos', type: 'monthly', range: 'oct', fmt: 'pdf' },
  { name: 'Nov 9–15, 2026 · Weekly', meta: 'Generated Nov 16 · Maria Santos', type: 'weekly', range: 'wk2', fmt: 'csv' }
];
