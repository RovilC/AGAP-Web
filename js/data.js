/* AGAP Web — dummy data taken from the Figma WEB PAGE designs.
   Rows shown in the designs are kept exactly; the remaining records are filled in
   so that totals match the designs (56 batches, fish share 50/32/18, samahan counts). */

const DEMO_PASSWORD = 'agap2026demo';

const PROVINCE = 'Camarines Norte';
/* Associations are named after real coastal barangays of Camarines Norte */
const SAMAHAN = {
  'Colasi':          { full: 'Colasi Fisherfolk Association',          town: 'Mercedes', operator: 'Juan Dela Cruz' },
  'Bagasbas':        { full: 'Bagasbas Fisherfolk Association',        town: 'Daet',     operator: 'Ana Reyes' },
  'Calangcawan Sur': { full: 'Calangcawan Sur Fisherfolk Association', town: 'Vinzons',  operator: 'Pedro Lim' },
  'Caringo':         { full: 'Caringo Fisherfolk Association',         town: 'Mercedes', operator: 'Luz Garcia' }
};

const POWER_ICON = { Electric: 'ϟ', Biomass: '♨', Solar: '☀' };

const DEVICES = [
  { id: 'AGAP-001', samahan: 'Colasi',      location: 'Colasi, Mercedes',      power: 'Electric', on: true,  lastSeen: 'just now', batch: { id: 'B-1048', fish: 'Galunggong', pct: 68, start: 30, temp: 65, hum: 32, left: '1 h 30 m' } },
  { id: 'AGAP-002', samahan: 'Bagasbas', location: 'Bagasbas, Daet', power: 'Biomass',  on: true,  lastSeen: 'just now', batch: { id: 'B-1049', fish: 'Tamban', pct: 42, start: 25, temp: 63, hum: 38, left: '2 h 20 m' } },
  { id: 'AGAP-003', samahan: 'Calangcawan Sur',    location: 'Calangcawan Sur, Vinzons',       power: 'Solar',    on: false, lastSeen: '9:36 AM', offlineFor: '1 h 06 m', batch: null },
  { id: 'AGAP-004', samahan: 'Colasi',      location: 'Colasi, Mercedes',      power: 'Electric', on: true,  lastSeen: 'just now', batch: { id: 'B-1050', fish: 'Galunggong', pct: 68, start: 30, temp: 65, hum: 33, left: '1 h 30 m' } },
  { id: 'AGAP-005', samahan: 'Caringo',     location: 'Caringo, Mercedes', power: 'Biomass',  on: true,  lastSeen: 'just now', batch: { id: 'B-1051', fish: 'Tamban', pct: 42, start: 22, temp: 62, hum: 39, left: '2 h 20 m' } },
  { id: 'AGAP-006', samahan: 'Bagasbas', location: 'Bagasbas, Daet',       power: 'Solar',    on: false, lastSeen: '7:50 AM', offlineFor: '2 h 52 m', batch: null },
  { id: 'AGAP-007', samahan: 'Caringo',     location: 'Caringo, Mercedes',        power: 'Electric', on: true,  lastSeen: 'just now', batch: { id: 'B-1052', fish: 'Galunggong', pct: 81, start: 30, temp: 64, hum: 30, left: '0 h 50 m', long: '6 h 20 m elapsed' } },
  { id: 'AGAP-008', samahan: 'Calangcawan Sur',    location: 'Calangcawan Sur, Vinzons',       power: 'Solar',    on: true,  lastSeen: 'just now', batch: { id: 'B-1053', fish: 'Dilis', pct: 55, start: 20, temp: 58, hum: 41, left: '1 h 45 m' } },
  { id: 'AGAP-009', samahan: 'Colasi',      location: 'Colasi, Mercedes',      power: 'Biomass',  on: true,  lastSeen: 'just now', batch: null },
  { id: 'AGAP-010', samahan: 'Bagasbas', location: 'Bagasbas, Daet', power: 'Electric', on: true,  lastSeen: 'just now', batch: null },
  { id: 'AGAP-011', samahan: 'Calangcawan Sur',    location: 'Calangcawan Sur, Vinzons',       power: 'Biomass',  on: false, lastSeen: '8:10 AM', offlineFor: '2 h 32 m', batch: null },
  { id: 'AGAP-012', samahan: 'Caringo',     location: 'Caringo, Mercedes',        power: 'Solar',    on: false, lastSeen: 'yesterday', offlineFor: '1 day', batch: null }
];

/* Rows exactly as shown in the designs (Batch History page 1 and page 2, Dashboard recent batches). */
const FIXED_BATCHES = [
  { id: 'B-1048', date: '2026-11-11', samahan: 'Colasi',      device: 'AGAP-001', fish: 'Galunggong', start: 30.0, final: null, dur: '3 h 20 m', temp: 65, power: 'Electric', by: 'Juan Dela Cruz', status: 'Running' },
  { id: 'B-1047', date: '2026-11-11', samahan: 'Bagasbas', device: 'AGAP-002', fish: 'Tamban',     start: 25.0, final: 10.0, dur: '4 h 10 m', temp: 64, power: 'Biomass',  by: 'Ana Reyes',      status: 'Completed' },
  { id: 'B-1046', date: '2026-11-10', samahan: 'Calangcawan Sur',    device: 'AGAP-003', fish: 'Dilis',      start: 20.0, final: 8.0,  dur: '3 h 40 m', temp: 62, power: 'Solar',    by: 'Pedro Lim',      status: 'Completed' },
  { id: 'B-1045', date: '2026-11-10', samahan: 'Colasi',      device: 'AGAP-004', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '4 h 05 m', temp: 65, power: 'Electric', by: 'Juan Dela Cruz', status: 'Completed' },
  { id: 'B-1044', date: '2026-11-09', samahan: 'Caringo',     device: 'AGAP-005', fish: 'Tamban',     start: 22.0, final: 15.0, dur: '2 h 15 m', temp: 61, power: 'Biomass',  by: 'Luz Garcia',     status: 'Stopped' },
  { id: 'B-1043', date: '2026-11-08', samahan: 'Colasi',      device: 'AGAP-001', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '3 h 20 m', temp: 65, power: 'Electric', by: 'Juan Dela Cruz', status: 'Completed' },
  { id: 'B-1042', date: '2026-11-08', samahan: 'Bagasbas', device: 'AGAP-002', fish: 'Tamban',     start: 25.0, final: 10.0, dur: '4 h 10 m', temp: 64, power: 'Biomass',  by: 'Ana Reyes',      status: 'Completed' },
  { id: 'B-1041', date: '2026-11-07', samahan: 'Calangcawan Sur',    device: 'AGAP-003', fish: 'Dilis',      start: 20.0, final: 8.0,  dur: '3 h 40 m', temp: 62, power: 'Solar',    by: 'Pedro Lim',      status: 'Completed' },
  { id: 'B-1040', date: '2026-11-07', samahan: 'Colasi',      device: 'AGAP-004', fish: 'Galunggong', start: 30.0, final: 12.0, dur: '4 h 05 m', temp: 65, power: 'Electric', by: 'Juan Dela Cruz', status: 'Completed' },
  { id: 'B-1039', date: '2026-11-06', samahan: 'Caringo',     device: 'AGAP-005', fish: 'Tamban',     start: 22.0, final: 15.0, dur: '2 h 15 m', temp: 61, power: 'Biomass',  by: 'Luz Garcia',     status: 'Stopped' }
];

/* Fill the remaining 46 records (Nov 1–6) so totals match the report designs:
   56 batches · Galunggong 28 / Tamban 18 / Dilis 10 · Colasi 16 / Bagasbas 14 / Calangcawan Sur 13 / Caringo 13 */
const BATCHES = (function build() {
  const list = FIXED_BATCHES.slice();
  const fishPool = [].concat(Array(24).fill('Galunggong'), Array(14).fill('Tamban'), Array(8).fill('Dilis'));
  const samPool = [].concat(Array(12).fill('Colasi'), Array(12).fill('Bagasbas'), Array(11).fill('Calangcawan Sur'), Array(11).fill('Caringo'));
  // deterministic shuffle so the data never changes between visits
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuffle(fishPool); shuffle(samPool);
  const devBySam = { 'Colasi': ['AGAP-001', 'AGAP-004', 'AGAP-009'], 'Bagasbas': ['AGAP-002', 'AGAP-006', 'AGAP-010'], 'Calangcawan Sur': ['AGAP-003', 'AGAP-008', 'AGAP-011'], 'Caringo': ['AGAP-005', 'AGAP-007', 'AGAP-012'] };
  const startKg = { Galunggong: [30, 28, 32], Tamban: [25, 22, 24], Dilis: [20, 18, 21] };
  const durs = ['3 h 45 m', '4 h 00 m', '4 h 10 m', '3 h 55 m', '4 h 20 m', '3 h 30 m', '4 h 05 m'];
  const days = ['2026-11-06', '2026-11-05', '2026-11-04', '2026-11-03', '2026-11-02', '2026-11-01'];
  const perDay = [9, 8, 8, 7, 7, 7]; // Nov 6 … Nov 1 → 46 records
  let n = 1038, k = 0;
  days.forEach((d, di) => {
    for (let c = 0; c < perDay[di]; c++) {
      if (k >= 46) return;
      const fish = fishPool[k], sam = samPool[k];
      const devs = devBySam[sam]; const device = devs[k % devs.length];
      const dev = DEVICES.find(x => x.id === device);
      const start = startKg[fish][k % 3];
      list.push({ id: 'B-' + n, date: d, samahan: sam, device, fish, start, final: +(start * 0.4).toFixed(1), dur: durs[k % durs.length], temp: 60 + (k % 6), power: dev.power, by: SAMAHAN[sam].operator, status: 'Completed' });
      n--; k++;
    }
  });
  return list;
})();

/* Batch detail extras taken from the designs */
const BATCH_DETAILS = {
  'B-1048': { readings: [[ '7:22', 30 ], [ '8:22', 26 ], [ '9:22', 22 ], [ '10:22', 19 ], [ '10:42', 18 ]], note: '“Drying is in progress. Fish trays were checked before starting.”', noteBy: 'Juan Dela Cruz', noteMeta: 'Colasi · Nov 11, 7:20 AM',
    timeline: [['✓ Started', '7:22 AM · Electric'], ['↻ Drying', '10:42 AM · 68% complete'], ['◷ Estimated time left', '1 h 30 m']] },
  'B-1047': { readings: [['8:00', 25], ['9:00', 20.5], ['10:00', 16], ['11:00', 12.5], ['12:05', 10]], note: '“Batch finished normally. Fish dried evenly and final weight was recorded.”', noteBy: 'Ana Reyes', noteMeta: 'Bagasbas · Nov 11, 2026',
    timeline: [['✓ Started', '8:00 AM · Biomass'], ['✓ Drying monitored', 'Readings recorded'], ['ϟ Power source', 'Biomass'], ['✓ Finished', '12:10 PM']] },
  'B-1046': { readings: [['8:00', 20], ['9:00', 16], ['10:00', 12.5], ['11:00', 9.5], ['11:40', 8]], note: '“Batch finished normally. Fish dried evenly and final weight was recorded.”', noteBy: 'Pedro Lim', noteMeta: 'Calangcawan Sur · Nov 10, 2026',
    timeline: [['✓ Started', '8:00 AM · Solar'], ['✓ Drying monitored', 'Readings recorded'], ['ϟ Power source', 'Solar'], ['✓ Finished', '11:40 AM']] },
  'B-1045': { readings: [['8:00', 30], ['9:00', 25], ['10:00', 21], ['11:00', 16], ['12:05', 12]], note: '“Switched to biomass during the power interruption. Drying resumed normally. Fish dried evenly.”', noteBy: 'Juan Dela Cruz', noteMeta: 'Colasi · Nov 10, 12:10 PM',
    timeline: [['✓ Started', '8:00 AM · Electric'], ['⚠ Power lost', '9:36 AM'], ['↻ Switched to biomass', '9:40 AM'], ['✓ Finished', '12:05 PM']] },
  'B-1044': { readings: [['8:00', 22], ['9:00', 19], ['10:00', 16], ['10:15', 15]], note: '“Stopped early by the operator. Fish is not fully dried. Batch needs review.”', noteBy: 'Luz Garcia', noteMeta: 'Caringo · Nov 09, 2026',
    timeline: [['✓ Started', '8:00 AM · Biomass'], ['✓ Drying monitored', 'Readings recorded'], ['ϟ Power source', 'Biomass'], ['■ Stopped', '10:15 AM']] }
};

/* The web portal has one admin account. It can't be deleted; only its name, username, phone and password can change. */
const ADMIN = { name: 'Maria Santos', username: 'admin', phone: '09171234501', office: 'Provincial Agriculture Office, Camarines Norte' };

/* Cooperative members — they sign in to the AGAP mobile app with their phone number */
const MEMBERS = [
  { name: 'Juan Dela Cruz',    phone: '09181234502', samahan: 'Colasi',          device: 'AGAP-001', active: true,  last: 'Today 7:20 AM' },
  { name: 'Rosa Villanueva',   phone: '09191234503', samahan: 'Colasi',          device: 'AGAP-004', active: true,  last: 'Today 7:05 AM' },
  { name: 'Ana Reyes',         phone: '09201234504', samahan: 'Bagasbas',        device: 'AGAP-002', active: true,  last: 'Today 9:15 AM' },
  { name: 'Mark Ballesteros',  phone: '09271234505', samahan: 'Bagasbas',        device: 'AGAP-006', active: true,  last: 'Nov 10 4:12 PM' },
  { name: 'Pedro Lim',         phone: '09281234506', samahan: 'Calangcawan Sur', device: 'AGAP-003', active: true,  last: 'Today 6:48 AM' },
  { name: 'Jose Ramos',        phone: '09351234507', samahan: 'Calangcawan Sur', device: 'AGAP-011', active: false, last: 'Nov 8 2:40 PM' },
  { name: 'Luz Garcia',        phone: '09451234508', samahan: 'Caringo',         device: 'AGAP-005', active: true,  last: 'Today 8:02 AM' },
  { name: 'Carmen Obusan',     phone: '09561234509', samahan: 'Caringo',         device: 'AGAP-007', active: true,  last: 'Today 4:30 AM' }
];

const NOTIFICATIONS = [
  { icon: '⚠', title: 'AGAP-003 has no signal', meta: 'Calangcawan Sur · Last seen 9:36 AM', device: 'AGAP-003' },
  { icon: '↻', title: 'AGAP-007 batch running longer', meta: 'Caringo · 6 h 20 m elapsed', device: 'AGAP-007' }
];

const DASH_KPIS = [
  { icon: '▣', label: 'Total devices', value: '12', sub: 'across 4 samahan', go: '#/devices' },
  { icon: '✓', label: 'Devices ON', tone: 'green', value: '8', sub: 'Connected', go: '#/devices?status=on' },
  { icon: '○', label: 'Devices OFF', tone: 'red', value: '4', sub: 'Disconnected', go: '#/devices?status=off' },
  { icon: '↻', label: 'Batches running', tone: 'blue', value: '6', sub: 'right now', go: '#/batches?status=Running' },
  { icon: '✓', label: 'Batches done', value: '48', sub: 'this month', go: '#/batches?status=Completed' }
];

const WEEKLY_BATCHES = [['W1', 'Nov 1–7', 9], ['W2', 'Nov 8–14', 14], ['W3', 'Nov 15–21', 11], ['W4', 'Nov 22–30', 14]];

/* Report previews (from the Reports / * preview frames) */
const REPORTS = {
  monthly: { title: 'Monthly drying report', range: 'November 1–11, 2026', total: '56', totalSub: '48 done · 6 running · 2 stopped', kg: '576 kg',
    overTitle: 'Week of Nov 1–11', over: [['1', 4], ['2', 7], ['3', 5], ['4', 8], ['5', 4], ['6', 6], ['7', 5], ['8', 7], ['9', 4], ['10', 3], ['11', 3]],
    assoc: [['Colasi', 16, '192 kg', '4 h 05 m'], ['Bagasbas', 14, '168 kg', '3 h 55 m'], ['Calangcawan Sur + Caringo', 26, '216 kg', '4 h 00 m']], scale: 1 },
  weekly: { title: 'Weekly drying report', range: 'November 2–8, 2026', total: '18', totalSub: '16 completed · 2 stopped', kg: '192 kg',
    overTitle: 'November 2–8, 2026', over: [['2', 7], ['3', 5], ['4', 8], ['5', 4], ['6', 6], ['7', 5], ['8', 7]],
    assoc: [['Colasi', 6, '72 kg', '4 h 05 m'], ['Bagasbas', 5, '60 kg', '3 h 55 m'], ['Calangcawan Sur + Caringo', 7, '60 kg', '4 h 00 m']], scale: 18 / 56 },
  yearly: { title: 'Yearly drying report', range: 'January 1–November 11, 2026', total: '536', totalSub: '516 done · 6 running · 14 stopped', kg: '6,192 kg',
    overTitle: 'January–November 2026', over: [['J', 44], ['F', 41], ['M', 50], ['A', 46], ['M', 52], ['J', 47], ['J', 49], ['A', 51], ['S', 48], ['O', 52], ['N', 56]],
    assoc: [['Colasi', 160, '1,920 kg', '4 h 05 m'], ['Bagasbas', 140, '1,680 kg', '3 h 55 m'], ['Calangcawan Sur + Caringo', 236, '2,592 kg', '4 h 00 m']], scale: 536 / 56 },
  history: { title: 'Batch history report', range: 'November 1–11, 2026', total: '56', totalSub: '48 done · 6 running · 2 stopped', kg: '576 kg',
    overTitle: 'Week of Nov 1–11', over: [['1', 4], ['2', 7], ['3', 5], ['4', 8], ['5', 4], ['6', 6], ['7', 5], ['8', 7], ['9', 4], ['10', 3], ['11', 3]],
    assoc: [['Colasi', 16, '192 kg', '4 h 05 m'], ['Bagasbas', 14, '168 kg', '3 h 55 m'], ['Calangcawan Sur + Caringo', 26, '216 kg', '4 h 00 m']], scale: 1 }
};

const RECENT_REPORTS = [
  { name: 'October 2026 · Monthly', meta: 'Generated Nov 1 · Maria Santos', type: 'monthly' },
  { name: 'Nov 2–8, 2026 · Weekly', meta: 'Generated Nov 9 · Ana Reyes', type: 'weekly' }
];
