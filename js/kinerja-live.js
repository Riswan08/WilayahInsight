/* ============================================================
   Wilayah Insight — Adapter data Kinerja (NKO UP3 & ULP Masohi 2026)
   Sumber: https://riswan08.github.io/KInerjaUP3Masohi-026/
   Situs sumber statis; datanya tertanam sebagai literal JavaScript di
   satu <script> inline (kpiData, mainKPIs, nkoValues, ulpData, months).
   - Snapshot bawaan: js/kinerja-data.js (KIN_SNAPSHOT, dibuat tools/sync_kinerja.py)
   - Sinkron runtime: unduh HTML sumber (GitHub Pages mengizinkan CORS),
     potong literal dengan pencocokan kurung, ubah ke JSON TANPA eval.
   ============================================================ */
'use strict';

const KIN_SOURCE_URL = 'https://riswan08.github.io/KInerjaUP3Masohi-026/';
const KIN_CACHE_KEY = 'wilayah-kinerja-cache-v1';
const KIN_UI_KEY = 'wilayah-kinerja-ui-v1';

const KIN = Object.assign({
  unit: 'up3', month: null, // pilihan pengguna (disimpan)
}, (() => { try { return JSON.parse(localStorage.getItem(KIN_UI_KEY)) || {}; } catch (e) { return {}; } })(), {
  data: null, origin: 'snapshot', lastSync: null, error: null, loading: false,
});
function kinSaveUi() { try { localStorage.setItem(KIN_UI_KEY, JSON.stringify({ unit: KIN.unit, month: KIN.month })); } catch (e) { /* ignore */ } }

/* ---------- Muat data awal: cache (jika lebih baru) atau snapshot ---------- */
(function kinBoot() {
  KIN.data = typeof KIN_SNAPSHOT !== 'undefined' ? KIN_SNAPSHOT : null;
  try {
    const c = JSON.parse(localStorage.getItem(KIN_CACHE_KEY));
    if (c && c.units && (!KIN.data || c.fetchedAt > KIN.data.fetchedAt)) { KIN.data = c; KIN.origin = 'cache'; }
  } catch (e) { /* ignore */ }
})();

/* ---------- Pengurai literal JS -> JSON (tanpa eksekusi kode) ---------- */
function kinCutLiteral(src, name) {
  const m = new RegExp('(?:const|let|var)\\s+' + name + '\\s*=\\s*').exec(src);
  if (!m) throw new Error(`deklarasi ${name} tidak ditemukan`);
  const i = m.index + m[0].length;
  if (!'[{'.includes(src[i])) throw new Error(`${name} bukan literal`);
  let depth = 0, quote = null;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (quote) { if (ch === '\\') { j++; continue; } if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); if (j < 0) break; }
    else if (ch === '/' && src[j + 1] === '*') { j = src.indexOf('*/', j) + 1; }
    else if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') { if (--depth === 0) return src.slice(i, j + 1); }
  }
  throw new Error(`literal ${name} tidak tertutup`);
}
const KIN_TOKEN = /(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z_$][\w$]*)|([\[\]{}:,])/gy;
function kinJsToJson(text) {
  const out = []; const ctx = []; // ctx: true = di dalam objek & sedang menanti kunci
  let pos = 0, m;
  KIN_TOKEN.lastIndex = 0;
  while (pos < text.length && (m = KIN_TOKEN.exec(text))) {
    pos = KIN_TOKEN.lastIndex;
    if (m[1]) continue;
    if (m[5]) {
      const t = m[5];
      if ((t === ']' || t === '}') && out[out.length - 1] === ',') out.pop();
      if (t === '{') ctx.push(true); else if (t === '[') ctx.push(false);
      else if (t === ']' || t === '}') ctx.pop();
      else if (t === ':') ctx[ctx.length - 1] = false;
      else if (t === ',' && ctx.length && ctx[ctx.length - 1] === false && kinInObject(out)) ctx[ctx.length - 1] = true;
      out.push(t);
    } else if (m[2]) {
      let body = m[2].slice(1, -1);
      if (m[2][0] === "'") body = body.replace(/\\'/g, "'").replace(/"/g, '\\"');
      out.push('"' + body + '"');
    } else if (m[3]) out.push(m[3]);
    else if (m[4]) {
      const w = m[4];
      if (w === 'null' || w === 'true' || w === 'false') out.push(w);
      else if (w === 'undefined' || w === 'NaN') out.push('null');
      else if (ctx.length && ctx[ctx.length - 1]) out.push('"' + w + '"');
      else throw new Error(`identifier ${w} tidak didukung`);
    }
  }
  if (pos !== text.length) throw new Error('sisa teks tidak terurai');
  return JSON.parse(out.join(''));
}
function kinInObject(out) {
  let depth = 0;
  for (let i = out.length - 1; i >= 0; i--) { const t = out[i]; if (t === ']' || t === '}') depth++; else if (t === '[' || t === '{') { if (depth === 0) return t === '{'; depth--; } }
  return false;
}
const kinNormKpi = k => ({
  no: String(k.no ?? ''), name: k.name || '', satuan: k.satuan ?? k.sat ?? '', bobot: k.bobot ?? k.bob ?? null,
  isGroup: !!(k.isGroup ?? k.grp), target: k.target || [], realisasi: k.realisasi || [], pencapaian: k.pencapaian || [], nilai100: k.nilai100 || [],
});
function kinParseSource(html) {
  const lit = {}; ['months', 'nkoValues', 'kpiData', 'mainKPIs', 'ulpData'].forEach(n => { lit[n] = kinJsToJson(kinCutLiteral(html, n)); });
  const units = [{ key: 'up3', label: 'UP3 Masohi', subtitle: 'Unit Pelaksana Pelayanan Pelanggan', nko: lit.nkoValues, kpi: lit.kpiData.map(kinNormKpi), isUP3: true }];
  Object.entries(lit.ulpData).forEach(([key, u]) => { if (key !== 'up3' && u && Array.isArray(u.kpi)) units.push({ key, label: u.label || key, subtitle: u.subtitle || '', nko: u.nko || [], kpi: u.kpi.map(kinNormKpi), isUP3: false }); });
  if (!units[0].kpi.length || !lit.months.length) throw new Error('struktur data sumber tidak dikenali');
  return { source: KIN_SOURCE_URL, fetchedAt: new Date().toISOString(), year: 2026, months: lit.months, mainKPIs: lit.mainKPIs, units };
}

/* ---------- Sinkronisasi dari situs sumber ---------- */
async function kinSync(silent = false) {
  if (KIN.loading) return false;
  KIN.loading = true;
  try {
    const res = await fetch(KIN_SOURCE_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Sumber membalas ${res.status}`);
    const data = kinParseSource(await res.text());
    const changed = JSON.stringify(data.units.map(u => u.nko)) !== JSON.stringify(KIN.data.units.map(u => u.nko)) || data.months.length !== KIN.data.months.length;
    KIN.data = data; KIN.origin = 'live'; KIN.lastSync = Date.now(); KIN.error = null;
    try { localStorage.setItem(KIN_CACHE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    document.dispatchEvent(new CustomEvent('kinerja:update', { detail: { changed } }));
    return changed;
  } catch (e) {
    KIN.error = e.message;
    if (!silent) document.dispatchEvent(new CustomEvent('kinerja:error', { detail: e.message }));
    return false;
  } finally { KIN.loading = false; }
}

/* ---------- Pembacaan data ---------- */
const kinUnits = () => KIN.data.units;
function kinUnit(key) { return kinUnits().find(u => u.key === (key || KIN.unit)) || kinUnits()[0]; }
function kinMonthIdx() { const n = KIN.data.months.length; const m = KIN.month == null ? n - 1 : Number(KIN.month); return Math.min(Math.max(0, m), n - 1); }
const kinMonthName = (i = kinMonthIdx()) => KIN.data.months[i] || '';
const kinHasVal = v => v !== null && v !== undefined && !Number.isNaN(Number(v));
/* Sub-indikator: punya angka pencapaian pada bulan tsb (kelompok & indikator kualitatif dilewati) */
const kinSubs = (u, m) => u.kpi.filter(k => !k.isGroup && kinHasVal(k.pencapaian[m]));
/* KPI utama: nomor tanpa akhiran huruf (1, 2 non-kelompok; 3..13 kelompok) */
const kinMains = u => u.kpi.filter(k => /^\d+$/.test(k.no));
function kinStatus(p) {
  if (!kinHasVal(p)) return { label: 'Belum ada data', color: C.muted, cls: 'bg-blue', zone: 'none' };
  if (p >= 100) return { label: 'Tercapai', color: C.green, cls: 'bg-green', zone: 'green' };
  if (p >= 95) return { label: 'Perlu Perhatian', color: C.amber, cls: 'bg-amber', zone: 'amber' };
  return { label: 'Di Bawah Target', color: C.red, cls: 'bg-red', zone: 'red' };
}
/* Target berbentuk rentang teks ("95-100") -> {lo, hi}; angka -> {lo: v, hi: v} */
function kinRange(t) {
  if (kinHasVal(t) && typeof t !== 'string') return { lo: Number(t), hi: Number(t) };
  if (typeof t === 'string') { const m = t.replace(/,/g, '.').match(/^\s*(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)\s*$/); if (m) return { lo: Number(m[1]), hi: Number(m[2]) }; const n = Number(t); if (!Number.isNaN(n) && t.trim() !== '') return { lo: n, hi: n }; }
  return null;
}
/* Format angka realisasi/target menurut besarnya (dipakai untuk semua satuan) */
function kinVal(v, satuan = '') {
  if (typeof v === 'string') { const r = kinRange(v); return r ? (r.lo === r.hi ? kinVal(r.lo, satuan) : `${kinVal(r.lo)}–${kinVal(r.hi)}${satuan === '%' ? '%' : ''}`) : v; }
  if (!kinHasVal(v)) return '—';
  const a = Math.abs(v);
  const s = a >= 10000 ? fmt.num(v) : a >= 100 ? fmt.dec(v, 1) : fmt.dec(v, 2);
  return satuan === '%' ? s + '%' : s;
}
function kinSummary(u = kinUnit(), m = kinMonthIdx()) {
  const subs = kinSubs(u, m);
  const tercapai = subs.filter(k => k.pencapaian[m] >= 100).length;
  const avg = subs.length ? subs.reduce((s, k) => s + k.pencapaian[m], 0) / subs.length : 0;
  const sorted = subs.slice().sort((a, b) => a.pencapaian[m] - b.pencapaian[m]);
  const avgSeries = KIN.data.months.map((_, i) => { const s = kinSubs(u, i); return s.length ? s.reduce((t, k) => t + k.pencapaian[i], 0) / s.length : null; });
  return { nko: u.nko[m], prev: m > 0 ? u.nko[m - 1] : null, subs, tercapai, total: subs.length, avg, avgSeries, worst: sorted[0] || null, best: sorted[sorted.length - 1] || null, below: subs.filter(k => k.pencapaian[m] < 100) };
}
function kinRanking(m = kinMonthIdx()) { return kinUnits().map(u => ({ key: u.key, label: u.label, isUP3: u.isUP3, nko: u.nko[m] })).filter(u => kinHasVal(u.nko)).sort((a, b) => b.nko - a.nko); }
const kinSourceLabel = () => KIN.origin === 'live' ? `Live · disinkron ${fmt.time(KIN.lastSync)}` : KIN.origin === 'cache' ? `Cache · ${fmt.date(KIN.data.fetchedAt)}` : `Snapshot · ${fmt.date(KIN.data.fetchedAt)}`;

/* Sinkron senyap saat aplikasi dibuka, lalu tiap 10 menit saat tab terlihat */
(function kinPoller() {
  const run = () => { if (document.visibilityState !== 'hidden') kinSync(true); };
  setTimeout(run, 1500);
  setInterval(run, 10 * 60 * 1000);
})();
