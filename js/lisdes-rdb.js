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
const RDB_VER = '2.1.1'; // versi berkas data sumber (cache-bust mengikuti aplikasi sumber)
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
  { id: 'konstruksi', label: 'Konstruksi', cls: 'bg-orange', color: C.orange },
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
  RDB.loading = Promise.all(['rdb', 'dusun', 'perizinan'].map(one)).then(() => {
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
const rdbLatest = () => { const p = rdbPeriods(); return p[p.length - 1] || null; };
const rdbPrev = () => { const p = rdbPeriods(); return p[p.length - 2] || null; };
function rdbDesaStatus(d, key) {
  const ov = (rdbState().desaOverrides || {})[d.kode]; const ovp = ov && ov.periods; if (ovp && ovp[key]) return ovp[key];
  const idx = RDB.baseIndex[key]; if (idx !== undefined) return d.hist[idx] || '-';
  const ps = rdbPeriods(); let i = ps.length - 1; while (i >= 0 && ps[i].key !== key) i--;
  for (let j = i - 1; j >= 0; j--) { const k = ps[j].key; if (ovp && ovp[k]) return ovp[k]; const b = RDB.baseIndex[k]; if (b !== undefined) { const s = d.hist[b]; if (s && s !== '-') return s; } }
  return '-';
}
function rdbDesaList() {
  if (!RDB.base) return []; const ps = rdbPeriods(), last = ps[ps.length - 1].key, OV = rdbState().desaOverrides || {};
  return window.LISDES_DESA.map(d => { const ov = OV[d.kode] || {}; return { ...d, latest: rdbDesaStatus(d, last), catatan: ov.catatan || '', progres: ov.progres !== undefined ? ov.progres : (d.progres || null), lat: ov.lat ?? null, lng: ov.lng ?? null }; });
}
function rdbSince(d) { // periode awal status terakhir berlaku
  const ps = rdbPeriods(); let cur = rdbDesaStatus(d, ps[ps.length - 1].key), since = ps[ps.length - 1];
  for (let i = ps.length - 2; i >= 0; i--) { const s = rdbDesaStatus(d, ps[i].key); if (s === '-') continue; if (s !== cur) break; since = ps[i]; }
  return since;
}
function rdbSummary(key) {
  if (!RDB.base) return null; const ps = rdbPeriods(); key = key || ps[ps.length - 1].key;
  const c = { P: 0, N: 0, L: 0, B: 0, '-': 0 }; for (const d of window.LISDES_DESA) c[rdbDesaStatus(d, key)]++;
  const total = window.LISDES_DESA.length; return { key, total, ...c, berlistrik: c.P + c.N + c.L, rdbPln: c.P / total * 100, rdbAll: (c.P + c.N + c.L) / total * 100 };
}
const rdbTrend = () => rdbPeriods().map(p => ({ ...p, ...rdbSummary(p.key) }));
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
  return window.LISDES_DUSUN.map(d => { const o = ST[d.id] || {}; return { ...d, tahap: o.tahap || 'usulan', catatan: o.catatan || '', pic: o.pic || '', targetEnergize: o.targetEnergize || null, updatedAt: o.updatedAt || null }; });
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
