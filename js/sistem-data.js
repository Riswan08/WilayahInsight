/* ============================================================
   MATA — Modul SISTEM (Neraca Daya & HOP BBM) UP3 Masohi
   Sumber: laporan Looker Studio "Monitoring Beban Puncak Sistem UP3 Masohi"
           https://lookerstudio.google.com/reporting/cdaeba7d-f5bd-4e72-b5fd-789d82b78cee
   Looker Studio tidak punya API data publik dan pemilik laporan menonaktifkan
   penyematan (embed), sehingga MATA menyimpan datanya sendiri:
     - data awal: tabel laporan per 17 Des 2026 (neraca daya) & 20 Des 2026 (HOP BBM)
     - pembaruan: impor CSV/XLSX hasil "Export" tabel di Looker Studio (menu ⋮ tabel)
       atau template XLSX dari MATA; tersimpan di browser (localStorage) per tanggal.
   Rumus: CAD = DM − BP. Status neraca dari sumber; bila kosong: CAD < 0 → Defisit,
   CAD < 10% DM → Siaga, selain itu Aman. Status HOP dari ambang hari (SIS_HOP_AMBANG).
   ============================================================ */
'use strict';

const SIS_SOURCE_URL = 'https://lookerstudio.google.com/reporting/cdaeba7d-f5bd-4e72-b5fd-789d82b78cee';
const SIS_PAGE = { neraca: 'p_ndx1ez840d', hop: 'p_w67wmh460d' }; // id halaman laporan Looker Studio
/* Kode "tampilan tersimpan" Looker Studio (Bagikan → Dapatkan link laporan → "Tautkan ke tampilan laporan saat ini"
   → https://lookerstudio.google.com/s/<kode>). Menyimpan pilihan filter (mis. Tanggal) agar bingkai langsung terfilter.
   Nilai awal di bawah; editor dapat menimpanya dari halaman Sistem (tersimpan di browser). */
const SIS_VIEW = { neraca: 'hEGryiFXzg8', hop: 'iHOqQjQxp28' }; // neraca: TANGGAL 19 Des 2026 · hop: Tanggal 20 Des 2026
const sisViewCode = v => { const m = String(v || '').trim().match(/(?:\/s\/|[?&]s=)([A-Za-z0-9_-]{6,})|^([A-Za-z0-9_-]{6,})$/); return m ? (m[1] || m[2]) : ''; };
const sisViewOf = view => { const o = (SIS.ui.view || {})[view]; return o === undefined ? SIS_VIEW[view] : o; };
const SIS_KEY = 'wilayah-sistem-data-v1', SIS_UI_KEY = 'wilayah-sistem-ui-v1';
const SIS_STATUS = {
  Aman: { cls: 'bg-green', color: C.green }, Siaga: { cls: 'bg-amber', color: C.yellow }, Defisit: { cls: 'bg-red', color: C.red },
};
/* Ambang HOP (hari) — meniru legenda laporan: Defisit / Kritis / Siaga / Aman */
const SIS_HOP_AMBANG = [
  { id: 'Defisit', max: 2, cls: 'bg-red', color: '#B42318', hint: '≤ 2 hari' },
  { id: 'Kritis', max: 7, cls: 'bg-orange', color: C.red, hint: '3–7 hari' },
  { id: 'Siaga', max: 14, cls: 'bg-amber', color: C.yellow, hint: '8–14 hari' },
  { id: 'Aman', max: Infinity, cls: 'bg-green', color: C.green, hint: '≥ 15 hari' },
];

/* ---------- Data awal (transkripsi tabel laporan) ---------- */
const SIS_SEED = {
  neraca: [{ tgl: '2026-12-17', rows: [
    ['MASOHI', 'PLTMG Masohi - Tehoru', 'Aman', 20.00, 20.00, 8.53], ['MASOHI', 'PLTD Laimu (Feder Timur)', 'Aman', 4.84, 4.92, 2.40],
    ['MASOHI', 'PLTD Pasanea', 'Aman', 1.73, 0.71, 0.34], ['MASOHI', 'PLTD Werinama', 'Aman', 1.20, 0.59, 0.20],
    ['KOBISONTA', 'PLTD Olong', 'Aman', 11.30, 10.90, 5.54], ['KOBISONTA', 'PLTD Pashari', 'Aman', 5.80, 6.00, 2.20],
    ['KOBISONTA', 'PLTD Kobisonta/ Maluku Tengah', 'Aman', 3.49, 2.76, 1.07], ['KOBISONTA', 'PLTD Wahai', 'Aman', 2.71, 1.62, 0.65],
    ['BULA', 'PLTD Bula/Seram Bag.Timur', 'Aman', 5.48, 6.15, 3.09], ['BULA', 'PLTD Kiandarat', 'Aman', 2.67, 1.46, 0.66],
    ['BULA', 'PLTD Ondor', 'Aman', 3.80, 1.11, 0.73], ['BULA', 'PLTD Kesui', 'Aman', 1.35, 0.78, 0.20],
    ['BULA', 'PLTD Geser', 'Aman', 0.80, 0.58, 0.21], ['BULA', 'PLTD Kilmury', 'Aman', 0.85, 0.58, 0.11],
    ['BULA', 'PLTD Amarsekaru', 'Aman', 1.28, 0.46, 0.15], ['BULA', 'PLTD Teor', 'Aman', 0.65, 0.31, 0.09],
    ['BULA', 'PLTD Seram Laut', 'Aman', 0.35, 0.30, 0.08], ['BULA', 'PLTD P. Panjang', 'Aman', 0.49, 0.20, 0.06],
    ['BULA', 'PLTD Kwamor', 'Aman', 0.27, 0.20, 0.04], ['BULA', 'PLTD Effa', 'Aman', 0.20, 0.17, 0.04],
    ['BULA', 'PLTD Keffing', 'Aman', 0.23, 0.14, 0.03],
    ['PIRU', 'PLTD Piru', 'Aman', 13.25, 5.80, 4.38], ['PIRU', 'PLTD Luhu', 'Aman', 4.38, 1.76, 1.19],
    ['PIRU', 'PLTD Taniwel', 'Aman', 4.78, 1.63, 1.04], ['PIRU', 'PLTD Buano', 'Aman', 1.36, 0.88, 0.25],
    ['KAIRATU', 'PLTD Kairatu/Seram Bag. Barat', 'Siaga', 5.06, 4.90, 4.38],
  ].map(r => ({ ulp: r[0], sistem: r[1], status: r[2], dp: r[3], dm: r[4], bp: r[5] })) }],
  hop: [{ tgl: '2026-12-20', rows: [
    ['Tehoru', 115, null, 0.0, null], ['Geser', 60, 1.2, 4.5, 1], ['Werinama', 95, 1.1, 7.7, 3], ['Bula', 130, 17.6, 71.6, 4],
    ['Olong (Opin)', 436, 40, 197.6, 5], ['Amarsekaru', 30, 1.1, 8.0, 6], ['Kiandarat', 95, 3, 28.8, 7], ['Piru', 200, 23, 205.9, 8],
    ['Pasahari', 250, 16, 159.6, 10], ['Kobisonta', 265, 8, 103.6, 12], ['Laimu', 245, 8, 113.8, 13], ['Taniwel', 100, 5, 78.8, 14],
    ['Buano', 50, 1.8, 28.8, 14], ['Ondor', 165, 4.5, 73.5, 15], ['Luhu', 125, 7, 123.3, 17], ['Wahai', 110, 4, 75.9, 18],
    ['Pasanea', 50, 2.5, 58.6, 22], ['Effa', 45, 0.25, 12.5, 42], ['Pulau Panjang', 45, 0.4, 20.7, 48], ['Kilmury', 50, 0.4, 23.9, 50],
    ['Seram Laut', 45, 0.5, 29.6, 57], ['Kwamor', 30, 0.3, 21.4, 65], ['Kesui', 200, 1.2, 83.6, 65], ['Keffing', 30, 0.3, 24.6, 78],
    ['Teor', 45, 0.4, 37.8, 89],
  ].map(r => ({ pembangkit: r[0], unit: 'UP3 Masohi', kap: r[1], avg: r[2], stock: r[3], hop: r[4] })) }],
};

/* ---------- Penyimpanan ---------- */
const SIS = { data: null, ui: { neracaTgl: null, hopTgl: null, ulp: 'all', view: {} }, origin: 'awal' };
function sisLoad() {
  try { const d = JSON.parse(localStorage.getItem(SIS_KEY)); if (d && d.neraca && d.hop) { SIS.data = d; SIS.origin = 'impor'; } } catch (e) { /* abaikan */ }
  if (!SIS.data) SIS.data = JSON.parse(JSON.stringify(SIS_SEED));
  try { Object.assign(SIS.ui, JSON.parse(localStorage.getItem(SIS_UI_KEY)) || {}); } catch (e) { /* abaikan */ }
}
function sisSave(note) { SIS.data.lastNote = note || SIS.data.lastNote || ''; SIS.data.savedAt = Date.now(); try { localStorage.setItem(SIS_KEY, JSON.stringify(SIS.data)); } catch (e) { /* kuota penuh */ } SIS.origin = 'impor'; document.dispatchEvent(new CustomEvent('sistem:update')); }
function sisSaveUi() { try { localStorage.setItem(SIS_UI_KEY, JSON.stringify(SIS.ui)); } catch (e) { /* abaikan */ } }
function sisReset() { localStorage.removeItem(SIS_KEY); SIS.data = JSON.parse(JSON.stringify(SIS_SEED)); SIS.origin = 'awal'; SIS.ui.neracaTgl = SIS.ui.hopTgl = null; sisSaveUi(); document.dispatchEvent(new CustomEvent('sistem:update')); }
sisLoad();

/* ---------- Turunan ---------- */
const sisNum = v => (typeof v === 'number' && isFinite(v)) ? v : null;
const sisRound = (v, d = 2) => v == null ? null : Math.round(v * 10 ** d) / 10 ** d;
const sisDates = kind => SIS.data[kind].map(s => s.tgl).sort();
const sisPickDate = (kind, want) => { const ds = sisDates(kind); return ds.includes(want) ? want : ds[ds.length - 1]; };
const sisTglLabel = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
function sisNeracaStatus(r) { // status sumber diutamakan; cadangan aturan bila kosong
  const s = String(r.status || '').trim().toLowerCase();
  if (s.startsWith('aman') || s.startsWith('normal')) return 'Aman'; if (s.startsWith('siaga')) return 'Siaga'; if (s.startsWith('defisit')) return 'Defisit';
  const cad = (sisNum(r.dm) || 0) - (sisNum(r.bp) || 0); if (cad < 0) return 'Defisit'; if (r.dm && cad < 0.1 * r.dm) return 'Siaga'; return 'Aman';
}
function sisNeraca(tgl) {
  const t = sisPickDate('neraca', tgl); const snap = SIS.data.neraca.find(s => s.tgl === t); if (!snap) return { tgl: null, rows: [] };
  const rows = snap.rows.map(r => { const dp = sisNum(r.dp), dm = sisNum(r.dm), bp = sisNum(r.bp); const cad = dm != null && bp != null ? sisRound(dm - bp) : sisNum(r.cad); return { ...r, dp, dm, bp, cad, status: sisNeracaStatus(r), bebanPct: dm ? bp / dm * 100 : null, catatan: r.catatan || '' }; });
  return { tgl: t, rows, prev: sisDates('neraca').filter(d => d < t).pop() || null };
}
function sisNeracaSummary(N) {
  const S = { n: N.rows.length, Aman: 0, Siaga: 0, Defisit: 0, dp: 0, dm: 0, bp: 0, cad: 0, ulp: [] };
  const byUlp = new Map();
  N.rows.forEach(r => { S[r.status]++; S.dp += r.dp || 0; S.dm += r.dm || 0; S.bp += r.bp || 0; S.cad += r.cad || 0; const u = byUlp.get(r.ulp) || { ulp: r.ulp, n: 0, dp: 0, dm: 0, bp: 0, cad: 0, Aman: 0, Siaga: 0, Defisit: 0 }; u.n++; u.dp += r.dp || 0; u.dm += r.dm || 0; u.bp += r.bp || 0; u.cad += r.cad || 0; u[r.status]++; byUlp.set(r.ulp, u); });
  S.ulp = [...byUlp.values()]; S.bebanPct = S.dm ? S.bp / S.dm * 100 : 0; return S;
}
function sisHopStatus(h) { if (h == null) return null; return SIS_HOP_AMBANG.find(a => h <= a.max) || SIS_HOP_AMBANG[SIS_HOP_AMBANG.length - 1]; }
function sisHop(tgl) {
  const t = sisPickDate('hop', tgl); const snap = SIS.data.hop.find(s => s.tgl === t); if (!snap) return { tgl: null, rows: [] };
  const rows = snap.rows.map(r => { const kap = sisNum(r.kap), avg = sisNum(r.avg), stock = sisNum(r.stock); let hop = sisNum(r.hop); if (hop == null && avg && stock != null) hop = Math.floor(stock / avg); const st = sisHopStatus(hop); return { ...r, kap, avg, stock, hop, status: st ? st.id : null, stCls: st ? st.cls : 'bg-purple', stColor: st ? st.color : C.muted, isiPct: kap ? (stock || 0) / kap * 100 : null }; })
    .sort((a, b) => (a.hop == null) - (b.hop == null) || (a.hop - b.hop));
  return { tgl: t, rows, prev: sisDates('hop').filter(d => d < t).pop() || null };
}
function sisHopSummary(H) {
  const S = { n: H.rows.length, kap: 0, stock: 0, avg: 0, Defisit: 0, Kritis: 0, Siaga: 0, Aman: 0, tanpa: 0, min: null };
  H.rows.forEach(r => { S.kap += r.kap || 0; S.stock += r.stock || 0; S.avg += r.avg || 0; if (r.status) S[r.status]++; else S.tanpa++; if (r.hop != null && (S.min == null || r.hop < S.min.hop)) S.min = r; });
  S.hopAgregat = S.avg ? S.stock / S.avg : null; S.isiPct = S.kap ? S.stock / S.kap * 100 : 0; return S;
}
/* Padanan sistem (neraca) ↔ pembangkit (HOP) berdasarkan kata nama */
const SIS_NAME_ALIAS = { pashari: 'pasahari', effa: 'effa', opin: 'olong' }; // ejaan berbeda antar tabel laporan
const sisWords = s => String(s || '').toLowerCase().replace(/[a-z]+/g, w => SIS_NAME_ALIAS[w] || w).replace(/\b(pltd|pltmg|plts|pltu|feder|bag\.?|seram|maluku|tengah|timur|barat|opin)\b/g, ' ').replace(/[^a-z]+/g, ' ').split(' ').filter(w => w.length >= 4 || w === 'p');
function sisMatchHop(sistem, hopRows) {
  const ws = sisWords(sistem); let best = null, score = 0;
  hopRows.forEach(h => { const hw = sisWords(h.pembangkit); const sc = ws.filter(w => hw.includes(w)).length; if (sc > score) { score = sc; best = h; } });
  return best;
}

/* ---------- Impor (CSV/XLSX ekspor Looker Studio atau template MATA) ---------- */
const SIS_ALIAS = {
  neraca: { tgl: ['tanggal', 'tgl', 'date'], ulp: ['ulp', 'unit'], sistem: ['sistem', 'system', 'nama sistem', 'pembangkit'], status: ['status', 'kondisi'], dp: ['dp', 'dp mw', 'daya pasang', 'daya terpasang'], dm: ['dm', 'dm mw', 'daya mampu'], bp: ['bp', 'bp mw', 'beban puncak'], cad: ['cad', 'cad mw', 'cadangan'], catatan: ['catatan', 'keterangan'] },
  hop: { tgl: ['tanggal', 'tgl', 'date'], pembangkit: ['nama pembangkit', 'pembangkit', 'sistem', 'nama'], unit: ['unit pelaksana', 'unit', 'ulp'], kap: ['kapasitas penyimpanan kilo liter', 'kapasitas penyimpanan', 'kapasitas', 'kapasitas kl'], avg: ['rata rata pemakaian kilo liter hari', 'rata rata pemakaian', 'pemakaian', 'rata rata'], stock: ['stock kilo liter', 'stock', 'stok', 'stok kl'], hop: ['hop hari', 'hop'] },
};
const sisDec = v => { if (v == null || v === '') return null; if (typeof v === 'number') return isFinite(v) ? v : null; let t = String(v).trim(); if (!t || /^[-–—]+$/.test(t)) return null; t = t.replace(/\s/g, ''); t = /^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); const n = Number(t); return isFinite(n) ? n : null; };
function sisParseDate(v, fallback) {
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  const t = String(v == null ? '' : v).trim(); if (!t) return fallback;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const BL = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  m = t.toLowerCase().match(/(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{4})/); if (m && BL[m[2]]) return `${m[3]}-${String(BL[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return fallback;
}
async function sisReadRows(file) { // -> array baris (array sel)
  if (/\.csv$/i.test(file.name)) { const txt = await file.text(); const sep = (txt.match(/;/g) || []).length > (txt.match(/,/g) || []).length ? ';' : ','; return txt.split(/\r?\n/).filter(l => l.trim()).map(l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(c => c.trim()); }); }
  const sheets = await xlsxReadSheets(file); return sheets.flatMap(s => s.rows);
}
function sisParseTable(kind, rows, defTgl) {
  const al = SIS_ALIAS[kind]; const req = kind === 'neraca' ? ['sistem', 'dm', 'bp'] : ['pembangkit', 'stock'];
  const hdr = impFindHeader(rows, al, req, 30); if (!hdr) throw new Error(`Kolom wajib tidak ditemukan (${kind === 'neraca' ? 'SISTEM, DM, BP' : 'Nama Pembangkit, Stock'}). Ekspor tabel dari Looker Studio (menu ⋮ → Ekspor → CSV) atau pakai template MATA.`);
  const get = (row, k) => hdr.col[k] === undefined ? null : row[hdr.col[k]];
  const byTgl = new Map(); let lastUlp = '';
  for (let i = hdr.row + 1; i < rows.length; i++) {
    const row = rows[i] || []; if (!row.some(c => c != null && String(c).trim() !== '')) continue;
    const name = impText(get(row, kind === 'neraca' ? 'sistem' : 'pembangkit')); if (!name || /^total/i.test(name)) continue;
    const tgl = sisParseDate(get(row, 'tgl'), defTgl); if (!byTgl.has(tgl)) byTgl.set(tgl, []);
    if (kind === 'neraca') { const ulp = impText(get(row, 'ulp')) || lastUlp; lastUlp = ulp; byTgl.get(tgl).push({ ulp: ulp.toUpperCase(), sistem: name, status: impText(get(row, 'status')), dp: sisDec(get(row, 'dp')), dm: sisDec(get(row, 'dm')), bp: sisDec(get(row, 'bp')), cad: sisDec(get(row, 'cad')), catatan: impText(get(row, 'catatan')) }); }
    else byTgl.get(tgl).push({ pembangkit: name.replace(/^\d+\.\s*/, ''), unit: impText(get(row, 'unit')) || 'UP3 Masohi', kap: sisDec(get(row, 'kap')), avg: sisDec(get(row, 'avg')), stock: sisDec(get(row, 'stock')), hop: sisDec(get(row, 'hop')) });
  }
  return [...byTgl.entries()].map(([tgl, rws]) => ({ tgl, rows: rws })).sort((a, b) => a.tgl.localeCompare(b.tgl));
}
function sisMerge(kind, snaps) { snaps.forEach(s => { const i = SIS.data[kind].findIndex(x => x.tgl === s.tgl); if (i >= 0) SIS.data[kind][i] = s; else SIS.data[kind].push(s); }); SIS.data[kind].sort((a, b) => a.tgl.localeCompare(b.tgl)); }
function sisTemplate(kind) {
  const today = new Date().toISOString().slice(0, 10);
  if (kind === 'neraca') { const N = sisNeraca(); xlsxDownload('Template-Neraca-Daya', [{ name: 'Neraca Daya', cols: [12, 12, 34, 10, 10, 10, 10, 10, 30], rows: [['Tanggal', 'ULP', 'Sistem', 'Status', 'DP (MW)', 'DM (MW)', 'BP (MW)', 'CAD (MW)', 'Catatan'], ...N.rows.map(r => [today, r.ulp, r.sistem, r.status, r.dp, r.dm, r.bp, r.cad, r.catatan || ''])] }]); }
  else { const H = sisHop(); xlsxDownload('Template-HOP-BBM', [{ name: 'HOP BBM', cols: [12, 22, 14, 16, 18, 14, 10], rows: [['Tanggal', 'Nama Pembangkit', 'Unit Pelaksana', 'Kapasitas Penyimpanan (Kilo Liter)', 'Rata-rata Pemakaian (Kilo Liter / Hari)', 'Stock (Kilo Liter)', 'HOP (Hari)'], ...H.rows.map(r => [today, r.pembangkit, r.unit, r.kap, r.avg, r.stock, r.hop])] }]); }
}
function sisOpenImport(kind) {
  const isN = kind === 'neraca';
  openImportModal({
    title: isN ? 'Impor Neraca Daya Sistem' : 'Impor HOP BBM', sub: `CSV/XLSX hasil Ekspor tabel Looker Studio (menu ⋮ pada tabel → Ekspor) atau template MATA · satu baris per ${isN ? 'sistem' : 'pembangkit'}`,
    note: `Kolom tanggal opsional: bila kosong, dipakai tanggal yang dipilih pada halaman. Data tersimpan di browser ini per tanggal; tanggal yang sama akan ditimpa.${isN ? ' CAD dihitung ulang = DM − BP.' : ' HOP memakai kolom sumber; bila kosong dihitung = Stock ÷ rata-rata pemakaian.'}`,
    onTemplate: () => sisTemplate(kind),
    parse: async (file, status) => {
      status('Membaca berkas…'); const rows = await sisReadRows(file);
      const defTgl = (isN ? SIS.ui.neracaTgl : SIS.ui.hopTgl) || new Date().toISOString().slice(0, 10);
      const snaps = sisParseTable(kind, rows, defTgl); const n = snaps.reduce((a, s) => a + s.rows.length, 0); if (!n) throw new Error('Tidak ada baris data yang terbaca.');
      const warn = []; snaps.forEach(s => s.rows.forEach(r => { if (isN && (r.dm == null || r.bp == null)) warn.push(`${s.tgl} · ${r.sistem}: DM/BP kosong`); if (!isN && r.stock == null) warn.push(`${s.tgl} · ${r.pembangkit}: stock kosong`); }));
      const html = `<div class="imp-kpis">${impKpi('Tanggal', snaps.map(s => sisTglLabel(s.tgl)).join(', '))}${impKpi(isN ? 'Sistem' : 'Pembangkit', n)}${impKpi('Berkas', esc(file.name))}${impKpi('Tindakan', snaps.some(s => SIS.data[kind].some(x => x.tgl === s.tgl)) ? 'Timpa tanggal sama' : 'Tambah tanggal baru')}</div>
        <div class="table-wrap" style="max-height:220px;overflow:auto;margin-top:10px"><table><thead><tr>${(isN ? ['Tgl', 'ULP', 'Sistem', 'Status', 'DP', 'DM', 'BP'] : ['Tgl', 'Pembangkit', 'Kap.', 'Rata-rata', 'Stock', 'HOP']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${snaps.flatMap(s => s.rows.slice(0, 40).map(r => `<tr>${(isN ? [s.tgl, r.ulp, r.sistem, r.status || '—', r.dp, r.dm, r.bp] : [s.tgl, r.pembangkit, r.kap, r.avg, r.stock, r.hop]).map(v => `<td>${esc(v == null ? '—' : String(v))}</td>`).join('')}</tr>`)).join('')}</tbody></table></div>`;
      return { html, warn, apply: () => { sisMerge(kind, snaps); if (isN) SIS.ui.neracaTgl = snaps[snaps.length - 1].tgl; else SIS.ui.hopTgl = snaps[snaps.length - 1].tgl; sisSaveUi(); sisSave(`${isN ? 'Neraca daya' : 'HOP BBM'} ${snaps.map(s => sisTglLabel(s.tgl)).join(', ')} dari ${file.name}`); return `${n} baris ${isN ? 'neraca daya' : 'HOP BBM'} tersimpan (${snaps.length} tanggal).`; } };
    },
  });
}
