/* ============================================================
   Wilayah Insight — Adapter data LIVE Lisdes (UPPK Maluku)
   Sumber: Dashboard Monitoring Progres & MDU Lisdes 2026
           https://gen-lang-client-0062614285.web.app/
   Data dipublikasikan admin ke Cloud Firestore:
     - sharedData/current          -> {locations[], startDate, cutoffDate, updatedAt, updatedByName}
     - sharedMaterialData/current  -> {materialLocations[], allocationData, gdData, updatedAt}
   Jalur utama  : Firebase Web SDK (onSnapshot) -> push realtime.
   Jalur cadangan: REST Firestore (polling 30 dtk) bila SDK gagal dimuat.
   Konfigurasi (Project ID + Web API key) diisi pengguna di halaman
   Lisdes dan disimpan hanya di browser ini; tidak ada kunci di kode.
   ============================================================ */
'use strict';

const LIS_KEY = 'wilayah-lisdes-live-v1';
const LIS_APP_URL = 'https://gen-lang-client-0062614285.web.app/';
const LIS_DEFAULT_PROJECT = 'gen-lang-client-0062614285'; // dari alamat publik aplikasi sumber
const LIS_SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';

const LIS = Object.assign({ enabled: false, projectId: LIS_DEFAULT_PROJECT, apiKey: '' }, (() => { try { return JSON.parse(localStorage.getItem(LIS_KEY)) || {}; } catch (e) { return {}; } })(), {
  data: null, material: null, lastSync: null, error: null, mode: null, loading: false, unsub: [], timer: null,
});
LIS.enabled = true; // tidak ada lagi mode demo: Lisdes selalu memakai sumber live
function lisSave() { try { localStorage.setItem(LIS_KEY, JSON.stringify({ enabled: LIS.enabled, projectId: LIS.projectId, apiKey: LIS.apiKey })); } catch (e) { /* ignore */ } }
const lisConfigured = () => !!(LIS.projectId && LIS.apiKey);
const lisReady = () => LIS.enabled && lisConfigured();
const lisHasData = () => !!(LIS.data && Array.isArray(LIS.data.locations));
const lisRest = () => `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(LIS.projectId)}/databases/(default)/documents`;

/* ---------- Cache snapshot terakhir (agar tampil instan) ---------- */
const LIS_CACHE = 'wilayah-lisdes-cache-v1';
function lisCacheSave() { try { localStorage.setItem(LIS_CACHE, JSON.stringify({ data: LIS.data, material: LIS.material, lastSync: LIS.lastSync })); } catch (e) { /* kuota penuh: abaikan */ } }
function lisCacheLoad() { try { const c = JSON.parse(localStorage.getItem(LIS_CACHE)); if (c && c.data) { LIS.data = c.data; LIS.material = c.material; LIS.lastSync = c.lastSync; } } catch (e) { /* ignore */ } }

/* ---------- Decoder nilai Firestore REST ---------- */
function fsDecode(v) {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsDecode);
  if ('mapValue' in v) return fsDecodeFields(v.mapValue.fields);
  return null;
}
function fsDecodeFields(fields) { const o = {}; Object.entries(fields || {}).forEach(([k, v]) => { o[k] = fsDecode(v); }); return o; }

function lisEmit(changed = true) { lisCacheSave(); document.dispatchEvent(new CustomEvent('lisdes:update', { detail: { changed } })); }
function lisFail(msg) { LIS.error = msg; document.dispatchEvent(new CustomEvent('lisdes:error', { detail: msg })); }
const tsToMs = t => { if (!t) return null; if (typeof t === 'string') return Date.parse(t); if (t.seconds != null) return t.seconds * 1000; if (typeof t.toMillis === 'function') return t.toMillis(); return null; };

/* ---------- Jalur utama: Firebase SDK onSnapshot ---------- */
async function lisConnectSdk() {
  const [{ initializeApp, getApps, deleteApp }, { getFirestore, doc, onSnapshot }] = await Promise.all([
    import(LIS_SDK + 'firebase-app.js'), import(LIS_SDK + 'firebase-firestore.js'),
  ]);
  const old = getApps().find(a => a.name === 'lisdes'); if (old) await deleteApp(old);
  const app = initializeApp({ apiKey: LIS.apiKey, projectId: LIS.projectId }, 'lisdes');
  const db = getFirestore(app);
  LIS.mode = 'sdk';
  LIS.unsub.push(onSnapshot(doc(db, 'sharedData', 'current'), snap => {
    if (!snap.exists()) { lisFail('Admin sumber belum mempublikasikan data progres.'); return; }
    const d = snap.data(); d.updatedAtMs = tsToMs(d.updatedAt); LIS.data = d; LIS.lastSync = Date.now(); LIS.error = null; lisEmit(true);
  }, err => lisFail(`Firestore: ${err.code || err.message}`)));
  LIS.unsub.push(onSnapshot(doc(db, 'sharedMaterialData', 'current'), snap => {
    if (!snap.exists()) return;
    const d = snap.data(); d.updatedAtMs = tsToMs(d.updatedAt); LIS.material = d; LIS.lastSync = Date.now(); lisEmit(true);
  }, err => lisFail(`Firestore (MDU): ${err.code || err.message}`)));
}

/* ---------- Jalur cadangan: REST polling ---------- */
async function lisFetchRest(docPath) {
  const r = await fetch(`${lisRest()}/${docPath}?key=${encodeURIComponent(LIS.apiKey)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Firestore REST ${r.status}${r.status === 403 ? ' (API key / aturan baca ditolak)' : ''}`);
  const j = await r.json(); const d = fsDecodeFields(j.fields); d.updatedAtMs = tsToMs(d.updatedAt) || Date.parse(j.updateTime); return d;
}
async function lisPollRest() {
  if (!lisReady()) return;
  try {
    const [d, m] = await Promise.all([lisFetchRest('sharedData/current'), lisFetchRest('sharedMaterialData/current').catch(() => LIS.material)]);
    const changed = !LIS.data || d.updatedAtMs !== LIS.data.updatedAtMs || (m && (!LIS.material || m.updatedAtMs !== LIS.material.updatedAtMs));
    LIS.data = d; LIS.material = m; LIS.lastSync = Date.now(); LIS.error = null; lisEmit(changed);
  } catch (e) { lisFail(e.message); }
  LIS.timer = setTimeout(lisPollRest, 30000);
}

/* ---------- Kontrol ---------- */
async function lisConnect() {
  if (!lisReady() || LIS.loading || LIS.unsub.length || LIS.timer) return;
  LIS.loading = true; lisCacheLoad();
  try { await lisConnectSdk(); }
  catch (e) { LIS.mode = 'rest'; lisPollRest(); }
  finally { LIS.loading = false; }
}
function lisDisconnect() { LIS.unsub.forEach(u => { try { u(); } catch (e) { /* ignore */ } }); LIS.unsub = []; clearTimeout(LIS.timer); LIS.timer = null; LIS.mode = null; }
function lisSetEnabled(on) { LIS.enabled = !!on; lisSave(); if (on) lisConnect(); else { lisDisconnect(); LIS.error = null; } }
function lisSetConfig(projectId, apiKey) { lisDisconnect(); LIS.projectId = projectId.trim(); LIS.apiKey = apiKey.trim(); LIS.data = null; LIS.material = null; LIS.error = null; lisSave(); if (LIS.enabled) lisConnect(); }
async function lisRefresh() { if (LIS.mode === 'rest') { clearTimeout(LIS.timer); LIS.timer = null; await lisPollRest(); } else { lisDisconnect(); await lisConnect(); } }

/* ---------- Ringkasan terhitung dari data sumber ---------- */
const lisNum = v => (typeof v === 'number' && isFinite(v)) ? v : Number(v) || 0;
const lisTitle = s => String(s || '').trim().replace(/^UP3\s+/i, '').toUpperCase();
function lisSummary() {
  const locs = lisHasData() ? LIS.data.locations : [];
  const n = locs.length;
  const by = (f) => { const m = {}; locs.forEach(l => { const k = f(l) || '—'; (m[k] = m[k] || []).push(l); }); return m; };
  const avg = arr => arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0;
  const sumF = (key, field) => locs.reduce((s, l) => s + lisNum(l[key] && l[key][field]), 0);
  const fisik = [
    { key: 'penanamanTiangTM', nama: 'Tiang TM (20 kV)', unit: 'btg' }, { key: 'penanamanTiangTR', nama: 'Tiang TR (220 V)', unit: 'btg' },
    { key: 'penarikanKonduktorTM', nama: 'Konduktor JTM', unit: 'kms' }, { key: 'penarikanKonduktorTR', nama: 'Konduktor JTR', unit: 'kms' },
    { key: 'garduDistribusi', nama: 'Gardu Distribusi', unit: 'unit' },
  ].map(f => ({ ...f, rencana: sumF(f.key, 'rencanaTotal'), realisasi: sumF(f.key, 'realisasiTotal') }));
  const status = { 'Selesai': 0, 'On Progress': 0, 'Belum Mulai': 0 }; locs.forEach(l => { status[l.status] = (status[l.status] || 0) + 1; });
  const perUp3 = Object.entries(by(l => lisTitle(l.up3))).map(([up3, ls]) => ({ up3, n: ls.length, rencana: avg(ls.map(l => lisNum(l.rencanaProgres))), realisasi: avg(ls.map(l => lisNum(l.progresKeseluruhan))), selesai: ls.filter(l => l.status === 'Selesai').length })).sort((a, b) => a.up3.localeCompare(b.up3));
  const perTahap = Object.entries(by(l => l.tahap)).map(([tahap, ls]) => ({ tahap, n: ls.length, realisasi: avg(ls.map(l => lisNum(l.progresKeseluruhan))) })).sort((a, b) => a.tahap.localeCompare(b.tahap));
  return {
    n, status, fisik, perUp3, perTahap,
    rencana: avg(locs.map(l => lisNum(l.rencanaProgres))), realisasi: avg(locs.map(l => lisNum(l.progresKeseluruhan))),
    personil: locs.reduce((s, l) => s + lisNum(l.personilVendor) + lisNum(l.personilWarga), 0),
    startDate: LIS.data && LIS.data.startDate, cutoffDate: LIS.data && LIS.data.cutoffDate, updatedAt: LIS.data && LIS.data.updatedAtMs, updatedBy: LIS.data && LIS.data.updatedByName,
  };
}
function lisMduSummary() {
  const m = LIS.material; if (!m || !Array.isArray(m.materialLocations)) return null;
  const items = m.materialLocations.flatMap(l => (l.items || []).map(i => ({ ...i, up3: lisTitle(l.up3), lokasi: l.namaLokasiRaw })));
  const grp = (f) => { const o = {}; items.forEach(i => { const k = f(i) || 'Lainnya'; const g = o[k] = o[k] || { nama: k, items: 0, volume: 0, diambil: 0, belum: 0, satuan: i.satuan || '' }; g.items++; g.volume += lisNum(i.volume); g.diambil += lisNum(i.sudahDiambilVendor); g.belum += lisNum(i.belumDiambilVendor); }); return Object.values(o); };
  const kr = {}; items.forEach(i => { const s = (i.progresKR && i.progresKR.status) || 'Belum ada KR'; kr[s] = (kr[s] || 0) + 1; });
  const gudang = {}; items.forEach(i => { const g = lisTitle(i.progresKR && i.progresKR.gudang) || 'BELUM DITENTUKAN'; gudang[g] = (gudang[g] || 0) + 1; });
  const perJenis = grp(i => i.jenisMaterial).sort((a, b) => b.items - a.items);
  const totalVol = items.reduce((s, i) => s + lisNum(i.volume), 0), totalDiambil = items.reduce((s, i) => s + lisNum(i.sudahDiambilVendor), 0);
  return { items: items.length, lokasi: m.materialLocations.length, perJenis, kr, gudang, totalVol, totalDiambil, pctDiambil: totalVol ? totalDiambil / totalVol * 100 : 0, updatedAt: m.updatedAtMs };
}

/* ---------- Sambung otomatis bila mode live aktif ---------- */
if (lisReady()) lisConnect();
