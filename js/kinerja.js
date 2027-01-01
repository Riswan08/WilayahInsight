/* ============================================================
   MATA — Data Kinerja (NKO UP3 & ULP Masohi 2026)
   Data awal: js/kinerja-data.js (KIN_SNAPSHOT, salinan penuh dari
   https://riswan08.github.io/KInerjaUP3Masohi-026/). Tidak ada sinkron
   runtime: data diperbarui langsung di aplikasi (editor bulanan) dan
   disimpan di localStorage (wilayah-kinerja-data-v1). Hasil editan bisa
   diunduh sebagai js/kinerja-data.js baru agar permanen di repo.
   ============================================================ */
'use strict';

const KIN_SOURCE_URL = 'https://riswan08.github.io/KInerjaUP3Masohi-026/';
/* Titik koordinat & foto kantor tiap unit (untuk peta infografis NKO). Foto: img/kantor/<key>.jpg */
const KIN_UNIT_GEO = {
  up3:       { lat: -3.3069445837113105, lng: 128.94673460551638, foto: 'img/kantor/up3.jpg',       alamat: 'Masohi, Maluku Tengah', labelDir: 'top' },
  masohi:    { lat: -3.3066314088852238, lng: 128.9462155377861,  foto: 'img/kantor/masohi.jpg',    alamat: 'Masohi, Maluku Tengah', labelDir: 'bottom' },
  kairatu:   { lat: -3.3729179581088435, lng: 128.37791421686194, foto: 'img/kantor/kairatu.jpg',   alamat: 'Kairatu, Seram Bagian Barat', labelDir: 'bottom' },
  piru:      { lat: -3.0769512028163177, lng: 128.2050633263875,  foto: 'img/kantor/piru.jpg',      alamat: 'Piru, Seram Bagian Barat', labelDir: 'top' },
  kobisonta: { lat: -2.9903046555624435, lng: 129.92382588220687, foto: 'img/kantor/kobisonta.jpg', alamat: 'Kobisonta, Maluku Tengah', labelDir: 'top' },
  bula:      { lat: -3.1046819077887733, lng: 130.4895439047105,  foto: 'img/kantor/bula.jpg',      alamat: 'Bula, Seram Bagian Timur', labelDir: 'bottom' },
};
const KIN_DATA_KEY = 'wilayah-kinerja-data-v1';
const KIN_UI_KEY = 'wilayah-kinerja-ui-v1';
const KIN_MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const KIN = Object.assign({
  unit: 'up3', month: null, // pilihan pengguna (disimpan)
}, (() => { try { return JSON.parse(localStorage.getItem(KIN_UI_KEY)) || {}; } catch (e) { return {}; } })(), {
  data: null, origin: 'snapshot', error: null,
});
function kinSaveUi() { try { localStorage.setItem(KIN_UI_KEY, JSON.stringify({ unit: KIN.unit, month: KIN.month })); } catch (e) { /* ignore */ } }

const kinClone = o => JSON.parse(JSON.stringify(o));

/* ---------- Muat data: editan lokal (jika ada) atau snapshot ---------- */
(function kinBoot() {
  const snap = typeof KIN_SNAPSHOT !== 'undefined' ? KIN_SNAPSHOT : null;
  let local = null;
  try { local = JSON.parse(localStorage.getItem(KIN_DATA_KEY)); } catch (e) { local = null; }
  if (local && local.units && local.months) { KIN.data = local; KIN.origin = 'local'; }
  else { const m = kinMasterData(); if (m) { KIN.data = kinClone(m); KIN.origin = 'master'; } else KIN.data = kinClone(snap); }
  localStorage.removeItem('wilayah-kinerja-cache-v1'); // sisa mode sinkron lama
})();
/* Data master (js/master-data.js) bila bentuknya dikenali */
function kinMasterData() { try { const m = typeof MASTER !== 'undefined' ? MASTER.get('kinerja') : null; return m && m.units && m.months ? m : null; } catch (e) { return null; } }
/* Dipanggil saat master berubah: browser tanpa editan lokal mengikuti master (force = buang editan lokal) */
function kinApplyMaster(force) {
  if (!force && KIN.origin === 'local') return false;
  const m = kinMasterData();
  const next = m ? kinClone(m) : kinClone(KIN_SNAPSHOT), origin = m ? 'master' : 'snapshot';
  if (!force && origin === KIN.origin && JSON.stringify(next) === JSON.stringify(KIN.data)) return false;
  KIN.data = next; KIN.origin = origin; KIN.month = null; kinSaveUi();
  document.dispatchEvent(new CustomEvent('kinerja:update', { detail: { changed: true } }));
  return true;
}
function kinSaveData(note) {
  KIN.data.updatedAt = new Date().toISOString();
  if (note) KIN.data.lastNote = note;
  localStorage.setItem(KIN_DATA_KEY, JSON.stringify(KIN.data));
  KIN.origin = 'local';
  document.dispatchEvent(new CustomEvent('kinerja:update', { detail: { changed: true } }));
}
function kinResetData() { localStorage.removeItem(KIN_DATA_KEY); const m = kinMasterData(); KIN.data = kinClone(m || KIN_SNAPSHOT); KIN.origin = m ? 'master' : 'snapshot'; KIN.month = null; kinSaveUi(); document.dispatchEvent(new CustomEvent('kinerja:update', { detail: { changed: true } })); }

/* ---------- Pembacaan data ---------- */
const kinUnits = () => KIN.data.units;
function kinUnit(key) { return kinUnits().find(u => u.key === (key || KIN.unit)) || kinUnits()[0]; }
/* Filter tahun global: data kinerja satu tahun (KIN.data.year); tahun lain → catatan fallback di kepala halaman */
const kinYears = () => KIN.data && KIN.data.year ? [Number(KIN.data.year)] : [];
const kinYearPick = () => typeof yearPick === 'function' ? yearPick(kinYears()) : { y: KIN.data.year, fallback: false };
function kinMonthIdx() { const n = KIN.data.months.length; const m = KIN.month == null ? n - 1 : Number(KIN.month); return Math.min(Math.max(0, m), n - 1); }
const kinMonthName = (i = kinMonthIdx()) => KIN.data.months[i] || '';
const kinHasVal = v => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
/* Sub-indikator: punya angka pencapaian pada bulan tsb (kelompok & indikator kualitatif dilewati) */
const kinSubs = (u, m) => u.kpi.filter(k => !k.isGroup && kinHasVal(k.pencapaian[m]));
/* KPI utama: nomor tanpa akhiran huruf (1, 2 non-kelompok; 3..13 kelompok) */
const kinMains = u => u.kpi.filter(k => /^\d+$/.test(k.no));
const kinChildren = (u, g) => u.kpi.some(k => k.parent !== undefined)
  ? u.kpi.filter(k => k.parent === g.no)
  : u.kpi.filter(k => k.no !== g.no && k.no.startsWith(g.no) && !/^\d/.test(k.no.slice(g.no.length)));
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
const kinSourceLabel = () => KIN.origin === 'local' ? `Data lokal · diperbarui ${fmt.date(KIN.data.updatedAt)}` : KIN.origin === 'master' ? `Data master · ${fmt.date(((typeof MASTER !== 'undefined' && MASTER.info.kinerja) || {}).at || KIN.data.updatedAt || Date.now())}` : `Data awal · ${fmt.date(KIN.data.fetchedAt)}`;

/* ---------- Rumus ---------- */
const kinNumBobot = k => (typeof k.bobot === 'number' ? k.bobot : (kinHasVal(k.bobot) ? Number(k.bobot) : null));
const kinRound = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
/* Arah indikator: 'max' (realisasi lebih besar lebih baik) / 'min' (lebih kecil lebih baik), ditebak dari riwayat */
function kinPolarity(k) {
  if (k.polarity === 'max' || k.polarity === 'min') return k.polarity;
  if (k.polarity === 'range') return 'max'; // rentang: dihitung terhadap batas bawah
  let vmax = 0, vmin = 0;
  k.target.forEach((t, i) => {
    const r = kinRange(t), x = k.realisasi[i], p = k.pencapaian[i];
    if (!r || !kinHasVal(x) || !kinHasVal(p) || Number(x) === r.lo) return;
    const better = p >= 100; // pencapaian >= 100 berarti realisasi "lebih baik" dari target
    if ((Number(x) > r.lo) === better) vmax++; else vmin++;
  });
  if (vmax === vmin) { const s = (k.satuan + ' ' + k.name).toLowerCase(); return /susut|saidi|saifi|ens|gangguan|kerusakan|response time|mttr|negatif|nac|menit|kali\/plg/.test(s) ? 'min' : 'max'; }
  return vmax > vmin ? 'max' : 'min';
}
/* Pencapaian otomatis dari target & realisasi (dibatasi 0..110) */
function kinCalcPencapaian(k, target, realisasi) {
  const r = kinRange(target); if (!r || !kinHasVal(realisasi)) return null;
  const x = Number(realisasi), pol = kinPolarity(k);
  let p;
  if (pol === 'min') p = x <= 0 ? 110 : r.hi / x * 100;
  else p = r.lo === 0 ? (x >= 0 ? 110 : 0) : x / r.lo * 100;
  return kinRound(Math.min(110, Math.max(0, p)), 2);
}
/* Hitung ulang nilai (bobot x pencapaian), nilai kelompok dan NKO untuk satu unit.
   Hanya bulan yang disebut (default: semua) yang dihitung ulang; bulan historis dari
   sumber dibiarkan apa adanya agar angkanya tetap identik dengan dashboard sumber. */
function kinRecalcUnit(u, months) {
  const n = KIN.data.months.length;
  u.kpi.forEach(k => { ['target', 'realisasi', 'pencapaian', 'nilai100'].forEach(f => { k[f] = (k[f] || []).slice(0, n); while (k[f].length < n) k[f].push(null); }); });
  u.nko = (u.nko || []).slice(0, n); while (u.nko.length < n) u.nko.push(null);
  const list = months == null ? KIN.data.months.map((_, i) => i) : months;
  list.forEach(m => {
    u.kpi.filter(k => !k.isGroup).forEach(k => {
      const b = kinNumBobot(k);
      if (b == null) return; // bobot kualitatif (mis. "Max-3"): nilai diisi manual
      k.nilai100[m] = kinHasVal(k.pencapaian[m]) ? kinRound(b * Math.min(110, Math.max(0, Number(k.pencapaian[m]))) / 100, 2) : null;
    });
    u.kpi.filter(k => k.isGroup).forEach(g => {
      const vals = kinChildren(u, g).map(c => c.nilai100[m]).filter(kinHasVal);
      let v = vals.length ? vals.reduce((s, x) => s + Number(x), 0) : null;
      const gb = kinNumBobot(g); if (v != null && gb != null) v = Math.min(v, gb * 1.1); // nilai kelompok maksimal 110% bobotnya
      g.nilai100[m] = v == null ? null : kinRound(v, 2);
    });
    const tot = kinMains(u).map(k => k.nilai100[m]).filter(kinHasVal);
    u.nko[m] = tot.length ? kinRound(tot.reduce((s, v) => s + Number(v), 0), 2) : null;
  });
}
function kinAddMonth() {
  const months = KIN.data.months, last = months[months.length - 1];
  const idx = KIN_MONTHS_ID.indexOf(last);
  if (idx === 11) return { ok: false, error: `Tahun ${KIN.data.year} sudah lengkap sampai Desember.` };
  const next = idx >= 0 ? KIN_MONTHS_ID[idx + 1] : `Bulan ${months.length + 1}`;
  months.push(next);
  KIN.data.mainKPIs.forEach(k => k.nilai100.push(null));
  kinUnits().forEach(u => kinRecalcUnit(u, [months.length - 1]));
  kinSaveData(`Tambah bulan ${next}`);
  return { ok: true, month: next, index: months.length - 1 };
}
function kinRemoveLastMonth() {
  if (KIN.data.months.length <= 1) return { ok: false, error: 'Minimal satu bulan harus tersisa.' };
  const name = KIN.data.months.pop();
  KIN.data.mainKPIs.forEach(k => k.nilai100.pop());
  kinUnits().forEach(u => kinRecalcUnit(u, []));
  if (KIN.month != null && KIN.month >= KIN.data.months.length) { KIN.month = null; kinSaveUi(); }
  kinSaveData(`Hapus bulan ${name}`);
  return { ok: true, month: name };
}
/* Terapkan isian editor: rows = [{no, target, realisasi, pencapaian, nilai100}] untuk unit & bulan tertentu */
function kinApplyEdits(unitKey, m, rows) {
  const u = kinUnit(unitKey);
  rows.forEach(r => {
    const k = u.kpi.find(x => x.no === r.no); if (!k || k.isGroup) return;
    k.target[m] = r.target; k.realisasi[m] = r.realisasi; k.pencapaian[m] = r.pencapaian;
    if (kinNumBobot(k) == null) k.nilai100[m] = r.nilai100;
  });
  kinRecalcUnit(u, [m]);
  kinSaveData(`${u.label} · ${KIN.data.months[m]}`);
}
/* Ganti seluruh data dengan hasil baca Excel (semua bulan & unit) */
function kinReplaceData(data, note) {
  KIN.data = data; KIN.month = null; kinSaveUi();
  if (!kinUnits().some(u => u.key === KIN.unit)) KIN.unit = kinUnits()[0].key;
  kinSaveData(note || 'Unggah Excel');
}
/* Berkas js/kinerja-data.js baru (agar editan permanen di repo / semua perangkat) */
function kinExportJs() {
  const d = kinClone(KIN.data);
  const head = `/* Data Kinerja UP3 & ULP Masohi ${d.year} — diekspor dari editor MATA pada ${new Date().toISOString()}.\n   Data awal berasal dari ${KIN_SOURCE_URL}\n   Ganti file js/kinerja-data.js dengan berkas ini agar pembaruan dipakai semua perangkat. */\n'use strict';\nconst KIN_SNAPSHOT = `;
  return head + JSON.stringify(d) + ";\n/* Dipakai juga oleh REST API (netlify/functions/kinerja.js) */\nif (typeof module !== 'undefined' && module.exports) module.exports = { KIN_SNAPSHOT };\n";
}
function kinImportJs(text) {
  const i = text.indexOf('{'), j = text.lastIndexOf('}');
  if (i < 0 || j < 0) throw new Error('Berkas tidak berisi data JSON/JS yang dikenal.');
  const d = JSON.parse(text.slice(i, j + 1));
  if (!d.units || !d.months || !d.units.every(u => u.kpi && u.nko)) throw new Error('Struktur data tidak sesuai (butuh months, units[].kpi, units[].nko).');
  KIN.data = d; KIN.month = null; kinSaveUi();
  kinUnits().forEach(u => kinRecalcUnit(u, []));
  kinSaveData('Impor berkas');
  return d;
}
