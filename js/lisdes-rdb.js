/* ============================================================
   MATA — Adapter "Lisdes Monitor" UP3 Masohi
   Sumber: https://lisdes-monitor.netlify.app  (Rasio Desa Berlistrik,
           dusun belum berlistrik, perizinan Lisdes Grid 2026, arsip)
   - Data dasar (482 desa × periode, 45 dusun, perizinan) adalah berkas JS
     publik aplikasi sumber -> dimuat sebagai <script> lintas-origin
     (berkas statis Netlify tidak mengirim header CORS, jadi fetch() ditolak).
   - Pembaruan (override status desa, periode tambahan, roadmap dusun,
     perizinan) ada di server sumber: GET /api/state (CORS terbuka) yang
     butuh token login akun Lisdes Monitor. Pengguna mengetik akunnya di
     halaman Lisdes; kredensial hanya dikirim ke aplikasi sumber, token
     disimpan di browser ini. Polling 60 dtk + saat tab kembali fokus.
   - Akun bersama (server): superadmin memasukkan akun Lisdes Monitor satu kali
     (butuh kunci master) -> disimpan fungsi Netlify /lisdes-api (netlify/functions/
     lisdes.mjs) dan pembaruan diteruskan ke SEMUA perangkat tanpa login lagi.
     Login per browser di atas tetap tersedia bila akun bersama belum diatur.
   - Tanpa login: MATA tetap menampilkan data dasar publik dan nomor revisi
     server (dari /api/health) agar terlihat ada pembaruan yang belum dimuat.
   - Aplikasi sumber tidak bisa di-iframe (X-Frame-Options: SAMEORIGIN).
   ============================================================ */
'use strict';

const RDB_URL = 'https://lisdes-monitor.netlify.app';
const RDB_VER = '2.6.6'; // versi berkas data sumber (cache-bust mengikuti aplikasi sumber)
const RDB_SKEY = 'wilayah-lisdes-rdb-session-v1', RDB_CKEY = 'wilayah-lisdes-rdb-cache-v1';
const RDB_SRV = '/lisdes-api'; // akun bersama di server MATA (hanya di Netlify)
const RDB_STATUS = {
  P: { label: 'Berlistrik PLN', short: 'PLN', cls: 'bg-green', color: C.green },
  N: { label: 'Berlistrik Non-PLN', short: 'Non-PLN', cls: 'bg-amber', color: C.amber },
  L: { label: 'Berlistrik LTSHE', short: 'LTSHE', cls: 'bg-blue', color: C.blue },
  B: { label: 'Belum Berlistrik', short: 'Belum', cls: 'bg-red', color: C.red },
  '-': { label: 'Tidak ada data', short: 'n/a', cls: 'bg-purple', color: C.muted },
};
const RDB_DUSUN_TAHAP = [
  { id: 'usulan', label: 'Usulan / Roadmap', cls: 'bg-purple', color: C.purple },
  { id: 'survei', label: 'Survei', cls: 'bg-blue', color: C.blue },
  { id: 'perizinan', label: 'Perizinan', cls: 'bg-amber', color: C.amber },
  { id: 'kontrak', label: 'Kontrak / KR', cls: 'bg-navy', color: '#163A7A' },
  { id: 'konstruksi', label: 'Konstruksi', cls: 'bg-orange', color: C.orange },
  { id: 'slo', label: 'SLO', cls: 'bg-teal', color: '#0E9F8E' },
  { id: 'energize', label: 'Energize / Berlistrik', cls: 'bg-green', color: C.green },
];
const RDB_TAHAP_STATUS = { selesai: 'Selesai', proses: 'Proses', kendala: 'Kendala', belum: 'Belum mulai' };
const RDB_ROLE = { tamu: 'Tamu', manajemen: 'Manajemen', admin: 'Admin' };

const RDB = { base: false, loading: null, state: null, rev: 0, lastSync: null, error: null, health: null, session: null, timer: null, baseIndex: {}, busy: false, server: null /* null=belum dicek · false=API tak tersedia · {configured,user,at,by} */ };
(() => { try { RDB.session = JSON.parse(localStorage.getItem(RDB_SKEY)); } catch (e) { RDB.session = null; } })();
(() => { try { const c = JSON.parse(localStorage.getItem(RDB_CKEY)); if (c && c.state) { RDB.state = c.state; RDB.rev = c.rev || 0; RDB.lastSync = c.lastSync || null; } } catch (e) { /* abaikan */ } })();

let _rdbPeriods = null;
function rdbEmit() { _rdbPeriods = null; document.dispatchEvent(new CustomEvent('lisdesrdb:update')); }
const rdbToken = () => (RDB.session && RDB.session.exp > Date.now()) ? RDB.session.token : null;
const rdbServerOn = () => !!(RDB.server && RDB.server.configured);        // akun bersama aktif di server
const rdbAuthed = () => rdbServerOn() || !!rdbToken();
const rdbUser = () => rdbServerOn() ? RDB.server.user : ((rdbToken() && RDB.session.user) || null);
const rdbIsSuper = () => { try { const s = typeof AUTH !== 'undefined' ? AUTH.session() : null; return !!(s && s.role === 'superadmin'); } catch (e) { return false; } };
/* Superadmin dengan kunci master di server Netlify boleh mengatur akun bersama */
const rdbCanServer = () => rdbIsSuper() && RDB.server !== false && RDB.server !== null && typeof MASTER !== 'undefined' && MASTER.available !== false && !!MASTER.writeKey();
const rdbSuperNoKey = () => rdbIsSuper() && RDB.server !== false && RDB.server !== null && typeof MASTER !== 'undefined' && MASTER.available !== false && !MASTER.writeKey();
const rdbUserLabel = () => { const u = rdbUser(); return u ? `${u.nama || u.username}${u.role ? ` · ${RDB_ROLE[u.role] || u.role}` : ''}` : ''; };
function rdbSaveSession() { try { if (RDB.session) localStorage.setItem(RDB_SKEY, JSON.stringify(RDB.session)); else localStorage.removeItem(RDB_SKEY); } catch (e) { /* abaikan */ } }
function rdbSaveCache() { try { localStorage.setItem(RDB_CKEY, JSON.stringify({ state: RDB.state, rev: RDB.rev, lastSync: RDB.lastSync })); } catch (e) { /* kuota penuh: abaikan */ } }
function rdbClearSession() { RDB.session = null; rdbSaveSession(); rdbStopPolling(); }

/* ---------- Data dasar (script lintas-origin) ---------- */
function rdbLoadBase() {
  if (RDB.base) return Promise.resolve(true);
  if (RDB.loading) return RDB.loading;
  const one = f => new Promise((res, rej) => { const s = document.createElement('script'); s.src = `${RDB_URL}/js/data/${f}.js?v=${RDB_VER}`; s.async = true; s.onload = () => res(f); s.onerror = () => rej(new Error(`berkas ${f}.js`)); document.head.appendChild(s); });
  RDB.loading = Promise.all(['rdb', 'dusun', 'perizinan', 'konstruksi'].map(one)).then(() => {
    if (!Array.isArray(window.LISDES_PERIODS) || !Array.isArray(window.LISDES_DESA)) throw new Error('format data tidak dikenal');
    RDB.baseIndex = {}; window.LISDES_PERIODS.forEach((p, i) => { RDB.baseIndex[p.key] = i; });
    RDB.base = true; RDB.error = null; rdbEmit(); return true;
  }).catch(e => { RDB.error = `Data dasar Lisdes Monitor tidak dapat dimuat (${e.message}). Periksa koneksi internet.`; rdbEmit(); return false; })
    .finally(() => { RDB.loading = null; });
  return RDB.loading;
}

/* ---------- API server sumber ---------- */
async function rdbApi(path, opt = {}) { // path '/api/..' -> aplikasi sumber (token browser); '/lisdes-api/..' -> server MATA
  const srv = path.startsWith(RDB_SRV);
  const h = Object.assign({ Accept: 'application/json' }, opt.headers || {}); const t = srv ? null : rdbToken(); if (t) h.Authorization = 'Bearer ' + t;
  let body = opt.body; if (body && typeof body !== 'string') { h['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  const r = await fetch(srv ? path : RDB_URL + path, { method: opt.method || 'GET', headers: h, body, cache: 'no-store' });
  if (r.status === 304) return { unchanged: true, rev: Number(r.headers.get('X-Rev') || 0) };
  let d = null; try { d = await r.json(); } catch (e) { /* tanpa isi */ }
  if (!r.ok) { const err = new Error((d && d.error) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
  return d;
}
async function rdbHealth() { try { RDB.health = await rdbApi('/api/health'); } catch (e) { RDB.health = null; } rdbEmit(); return RDB.health; }
async function rdbServerStatus() { // cek akun bersama; di server statis (lokal) API tidak ada -> false
  try { const r = await fetch(RDB_SRV + '/status', { cache: 'no-store', headers: { Accept: 'application/json' } }); const ct = r.headers.get('content-type') || ''; if (!ct.includes('application/json')) throw new Error('n/a'); const d = await r.json(); RDB.server = d.ok ? d : false; }
  catch (e) { RDB.server = false; }
  rdbEmit(); return RDB.server;
}
const rdbMasterKey = () => { const k = typeof MASTER !== 'undefined' ? MASTER.writeKey() : ''; if (!k) throw new Error('Kunci master belum diisi (Data Master → Kunci tulis).'); return k; };
async function rdbServerLogin(username, password) { // satu kali oleh superadmin: akun disimpan di server untuk semua perangkat
  const key = rdbMasterKey(); const by = typeof masterBy === 'function' ? masterBy() : '';
  const d = await rdbApi(RDB_SRV + '/masuk', { method: 'POST', headers: { 'X-Master-Key': key }, body: { username: String(username || '').trim().toLowerCase(), password: password || '', by } });
  RDB.server = d; RDB.error = null; RDB.rev = 0;
  await rdbPull(true); rdbStartPolling(); return rdbUser();
}
async function rdbServerLogout() {
  const key = rdbMasterKey();
  await rdbApi(RDB_SRV + '/akun', { method: 'DELETE', headers: { 'X-Master-Key': key } });
  RDB.server = { ok: true, configured: false }; if (!rdbToken()) rdbStopPolling();
  RDB.state = null; RDB.rev = 0; RDB.lastSync = null; RDB.error = null; try { localStorage.removeItem(RDB_CKEY); } catch (e) { /* abaikan */ }
  rdbEmit();
}
async function rdbLogin(username, password) {
  const r = await rdbApi('/api/login', { method: 'POST', body: { username: String(username || '').trim().toLowerCase(), password: password || '' } });
  RDB.session = { token: r.token, exp: r.exp, user: r.user || { username } }; rdbSaveSession(); RDB.error = null;
  await rdbPull(true); rdbStartPolling(); return rdbUser();
}
function rdbLogout() { rdbClearSession(); RDB.state = null; RDB.rev = 0; RDB.lastSync = null; RDB.error = null; try { localStorage.removeItem(RDB_CKEY); } catch (e) { /* abaikan */ } rdbEmit(); }
async function rdbPull(force) {
  if (!rdbAuthed() || RDB.busy) return false; RDB.busy = true;
  const srv = rdbServerOn();
  try {
    const q = !force && RDB.rev ? '?rev=' + RDB.rev : '';
    const r = await rdbApi(srv ? RDB_SRV + '/state' + q : '/api/state' + q);
    RDB.lastSync = Date.now(); RDB.error = null;
    if (r.unchanged) { rdbSaveCache(); return false; } // tidak ada perubahan: jangan render ulang halaman
    if (r.state) { RDB.state = r.state; RDB.rev = r.rev || 0; } else RDB.rev = r.rev || 0;
    rdbSaveCache(); rdbEmit(); return true;
  } catch (e) {
    if (e.status === 401 && !srv) { rdbClearSession(); RDB.error = 'Sesi Lisdes Monitor berakhir. Masuk lagi untuk memuat pembaruan.'; }
    else if (srv && e.status === 404) { RDB.server = { ok: true, configured: false }; RDB.error = null; } // akun bersama dihapus dari perangkat lain
    else RDB.error = `Lisdes Monitor: ${e.message}`;
    rdbEmit(); return false;
  } finally { RDB.busy = false; }
}
function rdbStartPolling() {
  if (RDB.timer) return;
  RDB.timer = setInterval(() => { if (document.visibilityState === 'visible' && rdbAuthed()) rdbPull(); }, 60000);
}
function rdbStopPolling() { clearInterval(RDB.timer); RDB.timer = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && rdbAuthed()) rdbPull(); });
window.addEventListener('focus', () => { if (rdbAuthed()) rdbPull(); });

/* ---------- Turunan data (meniru Store aplikasi sumber) ---------- */
const rdbState = () => RDB.state || { desaOverrides: {}, periodsExtra: [], dusun: {}, perizinan: null };
function rdbPeriods() {
  if (!RDB.base) return [];
  if (!_rdbPeriods) { const base = window.LISDES_PERIODS.map(p => ({ ...p })); const extra = (rdbState().periodsExtra || []).filter(e => !base.some(b => b.key === e.key)); _rdbPeriods = base.concat(extra).sort((a, b) => a.key.localeCompare(b.key)); }
  return _rdbPeriods.slice();
}
/* Filter tahun global (app.js yearPick): periode "terbaru" = periode terakhir tahun terpilih; tahun tanpa periode →
   tahun terakhir yang punya periode (fallback). Halaman publik tanpa filter → periode terakhir keseluruhan. */
const rdbYearPick = () => { const ys = rdbPeriods().map(p => p.key.slice(0, 4)); return typeof yearPick === 'function' ? yearPick(ys) : { y: Number(ys[ys.length - 1]) || new Date().getFullYear(), fallback: false }; };
const rdbYearPeriods = () => { const y = String(rdbYearPick().y); return rdbPeriods().filter(p => p.key.startsWith(y)); };
const rdbHasYear = () => rdbYearPeriods().length > 0;
const rdbLatest = () => { const p = rdbYearPeriods(), all = rdbPeriods(); return p[p.length - 1] || all[all.length - 1] || null; };
const rdbPrev = () => { const ps = rdbPeriods(), L = rdbLatest(); const i = L ? ps.findIndex(p => p.key === L.key) : -1; return i > 0 ? ps[i - 1] : null; };
function rdbDesaStatus(d, key) {
  const ov = (rdbState().desaOverrides || {})[d.kode]; const ovp = ov && ov.periods; if (ovp && ovp[key]) return ovp[key];
  const idx = RDB.baseIndex[key]; if (idx !== undefined) return d.hist[idx] || '-';
  const ps = rdbPeriods(); let i = ps.length - 1; while (i >= 0 && ps[i].key !== key) i--;
  for (let j = i - 1; j >= 0; j--) { const k = ps[j].key; if (ovp && ovp[k]) return ovp[k]; const b = RDB.baseIndex[k]; if (b !== undefined) { const s = d.hist[b]; if (s && s !== '-') return s; } }
  return '-';
}
function rdbDesaList() {
  if (!RDB.base) return []; const last = rdbLatest().key, OV = rdbState().desaOverrides || {};
  return window.LISDES_DESA.map(d => { const ov = OV[d.kode] || {}; return { ...d, latest: rdbDesaStatus(d, last), catatan: ov.catatan || '', progres: ov.progres !== undefined ? ov.progres : (d.progres || null), lat: ov.lat ?? null, lng: ov.lng ?? null }; });
}
function rdbSince(d) { // periode awal status terakhir berlaku
  const ps = rdbPeriods(), L = rdbLatest(); const li = Math.max(0, ps.findIndex(p => p.key === L.key)); let cur = rdbDesaStatus(d, ps[li].key), since = ps[li];
  for (let i = li - 1; i >= 0; i--) { const s = rdbDesaStatus(d, ps[i].key); if (s === '-') continue; if (s !== cur) break; since = ps[i]; }
  return since;
}
function rdbSummary(key) {
  if (!RDB.base) return null; key = key || rdbLatest().key;
  const c = { P: 0, N: 0, L: 0, B: 0, '-': 0 }; for (const d of window.LISDES_DESA) c[rdbDesaStatus(d, key)]++;
  const total = window.LISDES_DESA.length; return { key, total, ...c, berlistrik: c.P + c.N + c.L, rdbPln: c.P / total * 100, rdbAll: (c.P + c.N + c.L) / total * 100 };
}
const rdbTrend = ps => (ps || rdbPeriods()).map(p => ({ ...p, ...rdbSummary(p.key) }));
function rdbSummaryBy(field, key) {
  if (!RDB.base) return []; key = key || rdbLatest().key; const m = new Map();
  for (const d of window.LISDES_DESA) { const k = d[field]; if (!m.has(k)) m.set(k, { name: k, total: 0, P: 0, N: 0, L: 0, B: 0, '-': 0 }); const o = m.get(k); o.total++; o[rdbDesaStatus(d, key)]++; }
  return [...m.values()].map(o => ({ ...o, rdbPln: o.P / o.total * 100 })).sort((a, b) => a.name.localeCompare(b.name));
}
function rdbTransitions() { // desa yang statusnya berubah antar periode, terbaru dulu
  if (!RDB.base) return []; const ps = rdbPeriods(), out = [];
  for (const d of window.LISDES_DESA) { let prev = null; for (const p of ps) { const s = rdbDesaStatus(d, p.key); if (s === '-') continue; if (prev && s !== prev) out.push({ kode: d.kode, nama: d.nama, kec: d.kec, kab: d.kab, period: p, from: prev, to: s }); prev = s; } }
  return out.sort((a, b) => b.period.key.localeCompare(a.period.key));
}
function rdbDusunList() {
  if (!RDB.base || !Array.isArray(window.LISDES_DUSUN)) return []; const ST = rdbState().dusun || {};
  return window.LISDES_DUSUN.map(d => { const o = ST[d.id] || {}; return { ...d, tahap: o.tahap || d.tahap || 'usulan', catatan: o.catatan || '', pic: o.pic || '', targetEnergize: o.targetEnergize || null, updatedAt: o.updatedAt || null }; });
}
const rdbPerizinan = () => (rdbState().perizinan || window.LISDES_PERIZINAN || []);
const rdbDaysUntil = iso => { const t = Date.parse(iso); if (!isFinite(t)) return null; const now = new Date(); now.setHours(0, 0, 0, 0); return Math.round((t - now) / 86400000); };
function rdbLokasiProgress(l) {
  const jalur = l.jalur || []; const total = jalur.reduce((a, j) => a + j.tahapan.length, 0), done = jalur.reduce((a, j) => a + j.tahapan.filter(t => t.status === 'selesai').length, 0);
  const kendala = jalur.some(j => j.tahapan.some(t => t.status === 'kendala'));
  const overdue = jalur.reduce((a, j) => a + j.tahapan.filter(t => t.status !== 'selesai' && t.target && (rdbDaysUntil(t.target) ?? 1) < 0).length, 0);
  const cur = []; jalur.forEach(j => { const t = j.tahapan.find(x => x.status !== 'selesai'); if (t) cur.push({ jalur: j.singkat || j.nama, tahap: t.nama, status: t.status }); });
  return { total, done, pct: total ? done / total * 100 : 0, kendala, overdue, current: cur };
}
/* Titik peta: semua dusun berkoordinat; desa target PLN memakai koordinat override admin, bila tidak ada
   memakai koordinat dusun di desa yang sama (meniru map.js aplikasi sumber). */
const rdbGeoOk = (lat, lng) => lat != null && lng != null && isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
function rdbMapPoints() {
  const dus = rdbDusunList().filter(d => rdbGeoOk(d.lat, d.lng));
  const target = rdbDesaList().filter(d => d.latest !== 'P');
  const desa = target.map(d => {
    if (rdbGeoOk(d.lat, d.lng)) return { ...d, src: 'admin' };
    const m = dus.find(x => x.kodeDesa === d.kode && String(x.dusun).toLowerCase() === String(d.nama).toLowerCase()) || dus.find(x => x.kodeDesa === d.kode);
    return m ? { ...d, lat: m.lat, lng: m.lng, src: 'dusun ' + m.dusun } : null;
  }).filter(Boolean);
  return { dusun: dus, desa, desaTanpaKoordinat: target.length - desa.length };
}
const rdbSyncText = () => rdbAuthed()
  ? (RDB.lastSync ? `sinkron ${fmt.time(RDB.lastSync)} · rev ${RDB.rev}` : 'memuat pembaruan…')
  : `data dasar publik${RDB.health && RDB.health.rev ? ` · server rev ${RDB.health.rev} (masuk untuk memuat pembaruan)` : ''}`;

/* ---------- Mulai ---------- */
function rdbInit() {
  rdbLoadBase(); rdbHealth();
  if (rdbToken()) { rdbPull(true); rdbStartPolling(); } // sesi browser lama tetap jalan sambil status server dicek
  rdbServerStatus().then(() => { if (rdbServerOn()) { RDB.rev = 0; rdbPull(true); rdbStartPolling(); } });
}
rdbInit();
/* ============================================================
   Progres Konstruksi (Lisdes APBN 2026) — port logika store.js aplikasi
   Lisdes Monitor: data dasar window.LISDES_KONSTRUKSI (berkas publik) +
   pembaruan Admin di state.konstruksi { laporan, edits, extra, hidden }.
   Angka (progres fisik, ringkasan, Kurva S) dihitung dengan rumus yang sama
   sehingga MATA menampilkan nilai identik dengan halaman #/konstruksi sumber.
   ============================================================ */
const RDB_KITEMS = [{ id: 'tiang', label: 'Tiang', satuan: 'btg', dec: 0 }, { id: 'jtm', label: 'JTM', satuan: 'kms', dec: 2 }, { id: 'jtr', label: 'JTR', satuan: 'kms', dec: 2 }, { id: 'gardu', label: 'Gardu', satuan: 'unit', dec: 0 }, { id: 'slo', label: 'SLO', satuan: 'unit', dec: 0 }];
const RDB_KSTATUS = {
  selesai: { label: 'Selesai', short: 'Selesai', grup: 'selesai', cls: 'bg-green', color: C.green },
  fisik: { label: 'Selesai Fisik (SLO proses)', short: 'Selesai Fisik', grup: 'fisik', cls: 'bg-blue', color: C.blue },
  progres: { label: 'On Progress', short: 'On Progress', grup: 'progres', cls: 'bg-orange', color: C.orange },
  persiapan: { label: 'Persiapan Material', short: 'Persiapan', grup: 'progres', cls: 'bg-amber', color: C.amber },
  belum: { label: 'Belum Mulai', short: 'Belum Mulai', grup: 'belum', cls: 'bg-purple', color: C.muted },
};
const RDB_KGRUP = [{ id: 'selesai', label: 'Selesai', color: C.green }, { id: 'fisik', label: 'Selesai fisik', color: C.blue }, { id: 'progres', label: 'Progress', color: C.orange }, { id: 'belum', label: 'Belum mulai', color: C.muted }];
const kDAY = 86400000;
const kDate = s => { if (s instanceof Date) return isNaN(s) ? null : s; const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return isNaN(d) ? null : d; };
const kISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const kValidT = t => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) && !!kDate(t) && kISO(kDate(t)) === t;
const kClone = x => JSON.parse(JSON.stringify(x));
function rdbKState() { const k = rdbState().konstruksi; const o = k && typeof k === 'object' ? k : {}; return { laporan: o.laporan && typeof o.laporan === 'object' ? o.laporan : {}, edits: o.edits && typeof o.edits === 'object' ? o.edits : {}, extra: Array.isArray(o.extra) ? o.extra : [], hidden: Array.isArray(o.hidden) ? o.hidden : [] }; }
const rdbKSeed = () => (window.LISDES_KONSTRUKSI && Array.isArray(window.LISDES_KONSTRUKSI.lokasi)) ? window.LISDES_KONSTRUKSI.lokasi : [];
function kNorm(l) {
  const item = {}; for (const it of RDB_KITEMS) { const v = (l.item || {})[it.id] || {}; item[it.id] = { rencana: Math.max(0, Number(v.rencana) || 0), realisasi: Math.max(0, Number(v.realisasi) || 0), selesai: !!v.selesai }; }
  const riwayat = (Array.isArray(l.riwayat) ? l.riwayat : []).filter(p => p && kValidT(p.t)).map(p => ({ ...p, fisik: p.fisik === null || p.fisik === undefined ? null : Math.max(0, Math.min(100, Number(p.fisik) || 0)) })).sort((a, b) => a.t.localeCompare(b.t));
  return { ...l, dusun: l.dusun || '', desa: l.desa || '', kec: l.kec || '', kab: l.kab || '', pic: l.pic || '', item, riwayat, log: Array.isArray(l.log) ? l.log : [], status: RDB_KSTATUS[l.status] ? l.status : 'belum' };
}
const rdbKonstruksiOk = () => RDB.base && !!window.LISDES_KONSTRUKSI;
function rdbKonstruksiLaporan() { return Object.assign({}, (window.LISDES_KONSTRUKSI || {}).laporan || {}, rdbKState().laporan); }
function rdbKonstruksiList() {
  if (!rdbKonstruksiOk()) return [];
  const k = rdbKState(); const hidden = new Set(k.hidden); const seedT = String((((window.LISDES_KONSTRUKSI || {}).laporan || {}).tanggal) || '').slice(0, 10);
  const seed = rdbKSeed().filter(l => !hidden.has(l.id)).map(l => { const base = kClone(l); const ed = k.edits[l.id] || {}; const pts = (Array.isArray(ed.riwayat) ? ed.riwayat : []).filter(Boolean); const legacy = !!ed.item && !Array.isArray(ed.riwayat);
    const seedPt = kValidT(seedT) && !pts.some(p => p.t === seedT) ? [{ t: seedT, item: kNorm(legacy ? { ...base, ...ed } : base).item, status: base.status, sumber: 'laporan', seed: true }] : [];
    return kNorm({ ...base, ...ed, riwayat: seedPt.concat(pts), seed: true }); });
  return seed.concat(k.extra.map(l => kNorm({ ...l, seed: false }))).sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999) || a.dusun.localeCompare(b.dusun));
}
function rdbKonstruksiItemPct(v) { if (!v) return null; if (v.selesai) return 100; if (!(v.rencana > 0)) return null; return Math.max(0, Math.min(100, v.realisasi / v.rencana * 100)); }
function rdbKonstruksiProgress(l) {
  const withPlan = RDB_KITEMS.filter(it => l.item[it.id].rencana > 0); const pcts = withPlan.map(it => rdbKonstruksiItemPct(l.item[it.id]));
  const fisik = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : (l.status === 'selesai' ? 100 : 0);
  const du = l.target ? rdbDaysUntil(l.target) : null; const slo = l.item.slo; const sloDone = !(slo.rencana > 0) || rdbKonstruksiItemPct(slo) >= 100;
  const belumSelesai = withPlan.filter(it => rdbKonstruksiItemPct(l.item[it.id]) < 100).map(it => it.label);
  return { fisik, itemTotal: withPlan.length, itemDone: pcts.filter(p => p >= 100).length, allDone: withPlan.length > 0 && belumSelesai.length === 0, belumSelesai, sloDone, sloInScope: slo.rencana > 0, overdue: l.status !== 'selesai' && du !== null && du < 0, daysLeft: du };
}
function rdbKonstruksiSummary(list) {
  list = list || rdbKonstruksiList(); const n = list.length; const g = { selesai: 0, fisik: 0, progres: 0, belum: 0 }; const byStatus = { selesai: 0, fisik: 0, progres: 0, persiapan: 0, belum: 0 };
  list.forEach(l => { g[RDB_KSTATUS[l.status].grup]++; byStatus[l.status]++; });
  const mat = {}; for (const it of RDB_KITEMS) { let r = 0, a = 0, done = 0, lok = 0; list.forEach(l => { const v = l.item[it.id]; r += v.rencana; a += v.realisasi; if (v.rencana > 0) { lok++; if (rdbKonstruksiItemPct(v) >= 100) done++; } }); mat[it.id] = { rencana: Math.round(r * 100) / 100, realisasi: Math.round(a * 100) / 100, lokasi: lok, lokasiSelesai: done, pct: r > 0 ? Math.min(100, a / r * 100) : (lok ? done / lok * 100 : 0) }; }
  const tahap = {}; list.forEach(l => { if (l.tahap !== null && l.tahap !== undefined && l.tahap !== '') tahap[l.tahap] = (tahap[l.tahap] || 0) + 1; });
  const fisik = n ? list.reduce((a, l) => a + rdbKonstruksiProgress(l).fisik, 0) / n : 0; const overdue = list.filter(l => rdbKonstruksiProgress(l).overdue).length; const pct = k => n ? Math.round(g[k] / n * 100) : 0;
  return { n, selesai: g.selesai, selesaiFisik: g.fisik, progres: g.progres, belum: g.belum, byStatus, mat, tahap, tahapLengkap: n > 0 && list.every(l => l.tahap !== null && l.tahap !== undefined && l.tahap !== ''), fisik, overdue, pctSelesai: pct('selesai'), pctFisik: pct('fisik'), pctProgres: pct('progres'), pctBelum: pct('belum'), sloTerbit: list.filter(l => rdbKonstruksiProgress(l).sloInScope && rdbKonstruksiProgress(l).sloDone).length, sloBelum: list.filter(l => rdbKonstruksiProgress(l).sloInScope && !rdbKonstruksiProgress(l).sloDone).length };
}
function rdbKonstruksiPointPct(p) { if (!p) return null; if (p.item) { const item = {}; for (const it of RDB_KITEMS) { const v = p.item[it.id] || {}; item[it.id] = { rencana: Math.max(0, Number(v.rencana) || 0), realisasi: Math.max(0, Number(v.realisasi) || 0), selesai: !!v.selesai }; } return rdbKonstruksiProgress({ item, status: RDB_KSTATUS[p.status] ? p.status : 'progres', target: null }).fisik; } return p.fisik === null || p.fisik === undefined ? null : Number(p.fisik); }
function kBaseline(x, type) { x = Math.max(0, Math.min(1, x)); switch (type) { case 'linear': return x; case 'depan': return 1 - Math.pow(1 - x, 2); case 'belakang': return Math.pow(x, 2.2); default: return x * x * x * (x * (x * 6 - 15) + 10); } }
function kBaselinePts(text, mulaiMs, targetMs) {
  const pts = []; for (const raw of String(text || '').split(/\n/)) { const s = raw.trim(); if (!s) continue; let m = s.match(/^M-?\s*(\d+)\s*[:=,;\s]\s*(\d+(?:[.,]\d+)?)\s*%?$/i); let ms = null, pct = null;
    if (m) { ms = mulaiMs + Number(m[1]) * 7 * kDAY; pct = Number(m[2].replace(',', '.')); } else { m = s.match(/^(\d{4}-\d{2}-\d{2})\s*[:=,;\s]\s*(\d+(?:[.,]\d+)?)\s*%?$/); if (m) { const d = kDate(m[1]); if (d) { ms = d.getTime(); pct = Number(m[2].replace(',', '.')); } } }
    if (ms !== null && Number.isFinite(pct) && ms >= mulaiMs - 1 && ms <= targetMs + 1) pts.push({ ms, pct: Math.max(0, Math.min(100, pct)) }); }
  if (!pts.length) return null; pts.sort((a, b) => a.ms - b.ms); if (!pts.some(p => p.ms <= mulaiMs)) pts.unshift({ ms: mulaiMs, pct: 0 }); if (!pts.some(p => p.ms >= targetMs)) pts.push({ ms: targetMs, pct: 100 }); return pts;
}
function kActualAt(l, dateMs, mulaiMs, hold) {
  const pts = l.riwayat.map(p => ({ ms: (kDate(p.t) || new Date(0)).getTime(), pct: rdbKonstruksiPointPct(p) })).filter(p => p.pct !== null && p.pct !== undefined && !Number.isNaN(p.pct)); if (!pts.length) return null;
  if (!pts.some(p => p.ms <= mulaiMs)) pts.unshift({ ms: mulaiMs, pct: 0 }); pts.sort((a, b) => a.ms - b.ms); const last = pts[pts.length - 1];
  if (dateMs > last.ms) return hold ? last.pct : null; if (dateMs <= pts[0].ms) return pts[0].pct;
  for (let i = 1; i < pts.length; i++) { if (dateMs <= pts[i].ms) { const a = pts[i - 1], b = pts[i]; if (b.ms === a.ms) return b.pct; return a.pct + (b.pct - a.pct) * (dateMs - a.ms) / (b.ms - a.ms); } } return last.pct;
}
/* Kurva S: baseline rencana kumulatif vs realisasi per minggu (M-0 = laporan.mulai). list = null → seluruh lokasi (rata-rata) */
function rdbKonstruksiKurva(list) {
  const lap = rdbKonstruksiLaporan(); const all = list || rdbKonstruksiList(); const mulai = kDate(lap.mulai) || kDate('2026-08-05'); const mulaiMs = mulai.getTime();
  const targets = all.map(l => kDate(l.target)).filter(Boolean).map(d => d.getTime()); const targetMs = targets.length ? Math.max(...targets) : mulaiMs + 20 * 7 * kDAY;
  const targetW = Math.max(1, (targetMs - mulaiMs) / (7 * kDAY)); const n = Math.ceil(targetW - 1e-9); const globalPts = kBaselinePts(lap.baselineTitik, mulaiMs, targetMs);
  const interp = (pts, ms) => { if (ms <= pts[0].ms) return pts[0].pct; for (let i = 1; i < pts.length; i++) if (ms <= pts[i].ms) { const a = pts[i - 1], b = pts[i]; return b.ms === a.ms ? b.pct : a.pct + (b.pct - a.pct) * (ms - a.ms) / (b.ms - a.ms); } return 100; };
  const formula = ms => kBaseline((ms - mulaiMs) / Math.max(1, targetMs - mulaiMs), lap.kurva) * 100;
  const perLok = all.map(l => kBaselinePts(l.baselineTitik, mulaiMs, targetMs) || globalPts); const anyManual = perLok.some(Boolean);
  const planAt = ms => { if (!all.length) return globalPts ? interp(globalPts, ms) : formula(ms); const vals = perLok.map(p => p ? interp(p, ms) : (globalPts ? interp(globalPts, ms) : formula(ms))); return vals.reduce((a, b) => a + b, 0) / vals.length; };
  const manual = anyManual || !!globalPts; const lastPts = all.flatMap(l => l.riwayat.map(p => (kDate(p.t) || new Date(0)).getTime())); const dataMs = lastPts.length ? Math.max(...lastPts) : null; const h1 = new Date(); h1.setHours(0, 0, 0, 0); h1.setDate(h1.getDate() - 1); const cutoffMs = all.length ? Math.max(mulaiMs, h1.getTime()) : null; // cut-off = H-1 (kemarin) waktu nyata; realisasi titik terakhir ditahan sampai H-1
  const avgAt = ms => { const vals = all.map(l => kActualAt(l, ms, mulaiMs, true)).filter(v => v !== null); return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; };
  const weeks = []; for (let w = 0; w <= n; w++) { const d = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate() + 7 * w); const ms = d.getTime(); const rencana = planAt(ms); let real = null; if (all.length && cutoffMs !== null && ms <= cutoffMs + 1) real = avgAt(ms); weeks.push({ w, ms, date: d, label: 'M-' + w, rencana, realisasi: real }); }
  let cutoff = null; if (cutoffMs !== null) { const wC = Math.min(n, Math.max(0, Math.round((cutoffMs - mulaiMs) / kDAY) / 7)); cutoff = { ms: cutoffMs, date: new Date(cutoffMs), w: wC, label: 'M-' + Math.floor(wC), realisasi: avgAt(cutoffMs) || 0, rencana: planAt(cutoffMs), dataMs, dataDate: dataMs !== null ? new Date(dataMs) : null }; }
  return { weeks, n, targetW, mulai, target: new Date(targetMs), cutoff, kurva: lap.kurva || 's', manual: !!manual, manualLokasi: all.length === 1 && !!perLok[0] && perLok[0] !== globalPts, lokasi: all.length };
}
/* Titik peta lokasi konstruksi: koordinat dusun (dusunId) atau koordinat khusus lokasi */
function rdbKonstruksiPoints(list) {
  const D = new Map(rdbDusunList().map(d => [d.id, d]));
  return (list || rdbKonstruksiList()).map(l => { const d = l.dusunId ? D.get(l.dusunId) : null; const lat = l.lat != null ? l.lat : d && d.lat, lng = l.lng != null ? l.lng : d && d.lng; return rdbGeoOk(lat, lng) ? { l, lat: +lat, lng: +lng, d } : null; }).filter(Boolean);
}
