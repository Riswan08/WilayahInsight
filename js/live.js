/* ============================================================
   Wilayah Insight — Adapter data LIVE Pantau Padam (UP3 Masohi)
   Sumber: https://116-212-73-111.sslip.io  (REST, Bearer token)
   - POST /api/auth/login {username,password} -> {token,user}
   - GET  /api/gangguan?tanggal=YYYY-MM-DD    -> {data:[...]}
   - GET  /api/gangguan/rentang?dari=&sampai= -> {data:[...]}  (rentang tanggal)
   - GET  /api/master                         -> {ulp,sistem,penyulang,keypoint}
   Jika fetch lintas-origin ditolak (CORS), adapter otomatis
   beralih ke proxy same-origin /pp-api/ yang disediakan server.py.
   Mode PROXY SERVER: bila /pp-api/status menjawab {configured:true}
   (Netlify Function netlify/functions/pp.js atau server.py dengan
   PP_USER/PP_PASS), kredensial sumber dipegang server sehingga semua
   perangkat langsung terhubung tanpa memasukkan akun sumber.
   ============================================================ */
'use strict';

const LIVE_KEY = 'wilayah-live-v1';
const LIVE_DIRECT = 'https://116-212-73-111.sslip.io';
const LIVE_PROXY = '/pp-api';
const LIVE_APP_URL = LIVE_DIRECT + '/';

const LIVE = Object.assign({
  enabled: false, token: null, user: null, base: LIVE_DIRECT + '/api',
  tanggal: null,            // tanggal akhir pantauan (YYYY-MM-DD); null = hari ini
  dari: null,               // tanggal awal pantauan; null = sama dengan tanggal (satu hari)
}, (() => { try { return JSON.parse(localStorage.getItem(LIVE_KEY)) || {}; } catch (e) { return {}; } })(), {
  // runtime (tidak disimpan)
  list: [], range: [], master: null, lastSync: null, error: null, loading: false, sig: '',
  proxy: false, proxyUser: null, probed: false, // proxy server (kredensial di server) — ditentukan saat boot lewat /pp-api/status
});
LIVE.enabled = true; // tidak ada lagi mode demo: Pantau Padam selalu memakai sumber live
const liveAuthed = () => LIVE.proxy || !!LIVE.token;
/* Cek apakah proxy server dengan kredensial tersedia (Netlify Function / server.py). */
async function liveProbeProxy() {
  try {
    const res = await fetch(LIVE_PROXY + '/status', { cache: 'no-store', headers: { Accept: 'application/json' } });
    const ct = res.headers.get('content-type') || '';
    const body = ct.includes('json') ? await res.json() : null;
    if (res.ok && body && body.ok && body.configured) { LIVE.proxy = true; LIVE.proxyUser = body.user || null; LIVE.base = LIVE_PROXY; LIVE.error = null; }
  } catch (e) { /* tidak ada proxy: pakai login manual */ }
  LIVE.probed = true;
  document.dispatchEvent(new CustomEvent('live:probe', { detail: { proxy: LIVE.proxy } }));
  return LIVE.proxy;
}
function liveSave() { try { localStorage.setItem(LIVE_KEY, JSON.stringify({ enabled: LIVE.enabled, token: LIVE.token, user: LIVE.user, base: LIVE.base, tanggal: LIVE.tanggal, dari: LIVE.dari })); } catch (e) { /* ignore */ } }

const isoDate = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const liveToday = () => isoDate(new Date());
const liveTanggal = () => LIVE.tanggal || liveToday();
const shiftDate = (iso, days) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + days); return isoDate(d); };
const dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
const liveDari = () => { const d = LIVE.dari || liveTanggal(); return d > liveTanggal() ? liveTanggal() : d; };
const liveIsRange = () => liveDari() !== liveTanggal();
const liveDays = () => Array.from({ length: dayDiff(liveDari(), liveTanggal()) + 1 }, (_, i) => shiftDate(liveDari(), i));
/* Atur rentang pantauan (dari–sampai). dari === sampai berarti satu hari. */
function liveSetRange(dari, sampai) {
  if (!dari || !sampai) return false;
  if (dari > sampai) [dari, sampai] = [sampai, dari];
  const today = liveToday(); if (sampai > today) sampai = today; if (dari > today) dari = today;
  if (dayDiff(dari, sampai) > 366) { LIVE.error = 'Rentang maksimal 1 tahun.'; document.dispatchEvent(new CustomEvent('live:error', { detail: LIVE.error })); return false; }
  LIVE.tanggal = sampai === today ? null : sampai; LIVE.dari = dari === sampai ? null : dari;
  LIVE.sig = ''; LIVE.lastSync = null; LIVE.error = null; liveSave();
  return true;
}
const parseJam = (tgl, jam) => { if (!tgl || !jam) return null; const t = new Date(`${tgl}T${String(jam).slice(0, 5)}:00`); return isNaN(t) ? null : t.getTime(); };

/* ---------- HTTP ---------- */
async function liveRequest(path, opt = {}, _retry = true) {
  const headers = { ...(opt.headers || {}) };
  if (LIVE.token && !LIVE.proxy) headers.Authorization = `Bearer ${LIVE.token}`;
  let res;
  try {
    res = await fetch(LIVE.base + path, { ...opt, headers, cache: 'no-store' });
  } catch (e) {
    // Gagal jaringan / CORS -> coba lewat proxy same-origin (server.py) sekali
    if (_retry && LIVE.base !== LIVE_PROXY) { LIVE.base = LIVE_PROXY; liveSave(); return liveRequest(path, opt, false); }
    if (LIVE.base === LIVE_PROXY && !LIVE.proxy) { LIVE.base = LIVE_DIRECT + '/api'; liveSave(); } // proxy tidak tersedia, kembali ke akses langsung lain kali
    throw new Error('Tidak dapat menghubungi server Pantau Padam. Periksa koneksi, atau jalankan aplikasi lewat `python server.py` agar permintaan diteruskan oleh proxy.');
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) {
    if (LIVE.proxy) throw new Error(body.error || 'Kredensial Pantau Padam di server (PP_USER/PP_PASS) ditolak sumber.');
    if (LIVE.token) { LIVE.token = null; LIVE.user = null; liveSave(); } throw new Error(body.error || 'Sesi berakhir, silakan masuk kembali.');
  }
  if (res.status === 503 && LIVE.proxy) throw new Error(body.error || 'Proxy Pantau Padam belum dikonfigurasi.');
  if (!res.ok) throw new Error(body.error || `Kesalahan server (${res.status})`);
  return body;
}
async function liveLogin(username, password) {
  const r = await liveRequest('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
  LIVE.token = r.token; LIVE.user = r.user || { username }; LIVE.enabled = true; LIVE.error = null; liveSave();
  return LIVE.user;
}
function liveLogout() { LIVE.token = null; LIVE.user = null; LIVE.list = []; LIVE.range = []; LIVE.master = null; LIVE.lastSync = null; LIVE.sig = ''; liveSave(); }
function liveSetEnabled(on) { LIVE.enabled = !!on; liveSave(); if (!on) { LIVE.list = []; LIVE.range = []; LIVE.sig = ''; } }

/* ---------- Pemetaan record ke bentuk internal ---------- */
function mapLiveRecord(r) {
  const mulai = parseJam(r.tanggal, r.jam_mulai) || Date.now();
  const selesai = r.jam_selesai ? parseJam(r.tanggal_selesai || r.tanggal, r.jam_selesai) : null;
  const durasi = Math.max(1, Math.floor(((selesai || Date.now()) - mulai) / 60000));
  const jenis = !selesai ? 'Berlangsung' : durasi > 5 ? 'Permanen' : 'Temporer';
  const label = r.is_bo ? `Black Out · ${r.sistem || ''}`.trim() : r.is_ufr ? `UFR · ${r.penyulang || r.sistem || ''}`.trim() : (r.penyulang || r.sistem || '—');
  const lok = r.lokasi || {};
  return {
    id: 'PP-' + r.id, live: true, raw: r,
    penyulang: label, sistem: r.sistem || '', unit: r.ulp_nama || r.ulp || '—',
    penyebab: r.penyebab || 'Tidak diketahui', mulai, selesai, jenis,
    pelanggan: null, status: selesai ? 'Pulih' : 'Penanganan',
    petugas: r.dicatat_oleh || '-', lokasi: lok.ket || r.keterangan || (lok.lat ? `${lok.lat}, ${lok.lng}` : '-'),
    lat: lok.lat ? Number(lok.lat) : null, lng: lok.lng ? Number(lok.lng) : null,
    verifikasi: r.verifikasi_status || null,
  };
}

/* ---------- Sinkronisasi ---------- */
async function liveSync() {
  if (!LIVE.enabled || !liveAuthed() || LIVE.loading) return false;
  LIVE.loading = true;
  try {
    const tgl = liveTanggal(), dari = liveDari();
    const [hari, rentang, master] = await Promise.all([
      dari === tgl ? liveRequest(`/gangguan?tanggal=${tgl}`) : liveRequest(`/gangguan/rentang?dari=${dari}&sampai=${tgl}`),
      liveRequest(`/gangguan/rentang?dari=${shiftDate(tgl, -6)}&sampai=${tgl}`),
      LIVE.master ? Promise.resolve(LIVE.master) : liveRequest('/master').catch(() => null),
    ]);
    LIVE.list = (hari.data || hari || []).map(mapLiveRecord).sort((a, b) => (a.selesai ? 1 : 0) - (b.selesai ? 1 : 0) || b.mulai - a.mulai);
    LIVE.range = (rentang.data || rentang || []).map(mapLiveRecord);
    LIVE.master = master; LIVE.lastSync = Date.now(); LIVE.error = null;
    const sig = JSON.stringify(LIVE.list.map(o => [o.id, o.selesai, o.status]));
    const changed = sig !== LIVE.sig; LIVE.sig = sig;
    document.dispatchEvent(new CustomEvent('live:update', { detail: { changed } }));
    return changed;
  } catch (e) {
    LIVE.error = e.message;
    document.dispatchEvent(new CustomEvent('live:error', { detail: e.message }));
    return false;
  } finally { LIVE.loading = false; }
}
const liveReady = () => LIVE.enabled && liveAuthed();
const liveActive = () => LIVE.list.filter(o => !o.selesai);

/* ---------- Polling global: 20 dtk di halaman Pantau Padam, 60 dtk di halaman lain ---------- */
(function livePoller() {
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    const ms = location.hash === '#/padam' ? 20000 : 60000;
    timer = setTimeout(async () => { if (liveReady() && document.visibilityState !== 'hidden') await liveSync(); schedule(); }, ms);
  };
  window.addEventListener('hashchange', schedule);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && liveReady()) liveSync(); });
  schedule();
  // cek proxy server dulu; bila ada, langsung sinkron tanpa login manual
  liveProbeProxy().then(() => { if (liveReady()) liveSync(); });
})();
