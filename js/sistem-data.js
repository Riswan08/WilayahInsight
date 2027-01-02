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
   CAD < 15% DM → Siaga, selain itu Aman. Status HOP dari ambang hari (SIS_HOP_AMBANG).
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
/* Palet: dari app.js (C) bila ada; cadangan agar modul ini juga bisa dipakai halaman publik (profil.html) */
const SIS_C = typeof C !== 'undefined' ? C : { green: '#33A04A', yellow: '#F4D23A', red: '#E04545' };
const SIS_STATUS = {
  Aman: { cls: 'bg-green', color: SIS_C.green }, Siaga: { cls: 'bg-amber', color: SIS_C.yellow }, Defisit: { cls: 'bg-red', color: SIS_C.red },
};
/* Ambang HOP (hari) mengikuti legenda laporan: Defisit hanya bila HOP 0 hari (stok tidak cukup untuk satu hari pemakaian),
   Kritis 1–7 hari, Siaga 8–14 hari, Aman ≥ 15 hari. HOP dibulatkan ke bawah (stock ÷ rata-rata pemakaian). */
const SIS_HOP_AMBANG = [
  { id: 'Defisit', max: 0, cls: 'bg-red', color: '#B42318', hint: '0 hari' },
  { id: 'Kritis', max: 7, cls: 'bg-orange', color: SIS_C.red, hint: '1–7 hari' },
  { id: 'Siaga', max: 14, cls: 'bg-amber', color: SIS_C.yellow, hint: '8–14 hari' },
  { id: 'Aman', max: Infinity, cls: 'bg-green', color: SIS_C.green, hint: '≥ 15 hari' },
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
const SIS = { data: null, ui: { neracaTgl: null, hopTgl: null, ulp: 'all', view: {}, month: null }, origin: 'awal', live: { neraca: {}, hop: {}, map: {}, status: 'idle', error: '', at: 0, inflight: null } };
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
/* Snapshot gabungan per tanggal: data langsung (Google Sheets) menimpa data impor/awal pada tanggal yang sama */
function sisSnaps(kind) {
  const m = new Map(); SIS.data[kind].forEach(s => m.set(s.tgl, s));
  Object.values(SIS.live[kind] || {}).forEach(mon => (mon.snaps || []).forEach(s => m.set(s.tgl, s)));
  return [...m.values()].sort((a, b) => a.tgl.localeCompare(b.tgl));
}
const sisDates = (kind, ym) => sisSnaps(kind).map(s => s.tgl).filter(d => !ym || d.startsWith(ym));
const sisToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* Bulan yang ditambahkan otomatis hanya bulan tahun buku kerja sumber (sampai bulan berjalan). Setelah tahun berganti,
   bulan tahun baru baru muncul bila ada data resmi (rekap) untuk bulan itu, bukan dari tab Table<bulan> tahun lama. */
const sisMonths = () => { const set = new Set([...sisSnaps('neraca'), ...sisSnaps('hop')].map(s => s.tgl.slice(0, 7))); const now = new Date(); const yr = SIS_GS.neraca.year, last = now.getFullYear() > yr ? 12 : now.getFullYear() === yr ? now.getMonth() + 1 : 0; for (let m = 1; m <= last; m++) set.add(`${yr}-${String(m).padStart(2, '0')}`); return [...set].sort(); };
const sisMonthLabel = ym => ym ? new Date(ym + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : '–';
/* Pemilih tahun modul Sistem (satu-satunya filter tahun di aplikasi). SIS.ui.year = tahun pilihan; null = otomatis mengikuti
   tahun terakhir yang punya data (memilih tahun terakhir juga disimpan sebagai null agar pergantian tahun diikuti).
   Tahun berjalan selalu ditawarkan walau belum ada data (keadaan kosong menjelaskan sumbernya). Halaman publik (profil.html,
   tanpa app.js) selalu memakai tahun terakhir. */
const sisYears = () => { const s = new Set(sisMonths().map(m => Number(m.slice(0, 4)))); s.add(new Date().getFullYear()); return [...s].sort((a, b) => a - b); };
const sisYearPick = () => { const ys = sisMonths().map(m => m.slice(0, 4)); const want = Number(SIS.ui.year) && sisYears().includes(Number(SIS.ui.year)) ? Number(SIS.ui.year) : null; if (typeof yearPick !== 'function') return { y: Number(ys[ys.length - 1]) || new Date().getFullYear(), fallback: false }; const p = yearPick(ys, want); p.go = true; return p; };
function sisSetYear(y) { y = Number(y) || null; const ys = sisMonths().map(m => Number(m.slice(0, 4))); const latest = ys.length ? Math.max(...ys) : null; SIS.ui.year = y && y !== latest ? y : null; SIS.ui.month = null; SIS.ui.neracaTgl = SIS.ui.hopTgl = null; sisSaveUi(); if (typeof navigate === 'function') navigate({ soft: true }); else document.dispatchEvent(new CustomEvent('sistem:update')); }
const sisYearMonths = () => { const y = String(sisYearPick().y); return sisMonths().filter(m => m.startsWith(y)); };
const sisHasYear = () => sisYearMonths().length > 0;
const sisCurMonth = () => { const ms = sisYearMonths().length ? sisYearMonths() : sisMonths(); return SIS.ui.month && ms.includes(SIS.ui.month) ? SIS.ui.month : ms[ms.length - 1]; };
const sisPickDate = (kind, want) => { const ds = sisDates(kind); const y = String(sisYearPick().y); if (want && ds.includes(want) && want.startsWith(y)) return want; const dy = ds.filter(d => d.startsWith(y)); return dy.length ? dy[dy.length - 1] : (typeof yearPick === 'function' ? null : ds[ds.length - 1]); }; // di aplikasi: tahun tanpa tanggal → kosong (tidak meminjam tahun lain)
const sisTglLabel = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
function sisNeracaStatus(r) { // status sumber diutamakan; cadangan aturan bila kosong
  const s = String(r.status || '').trim().toLowerCase();
  if (s.startsWith('aman') || s.startsWith('normal')) return 'Aman'; if (s.startsWith('siaga')) return 'Siaga'; if (s.startsWith('defisit')) return 'Defisit';
  const cad = (sisNum(r.dm) || 0) - (sisNum(r.bp) || 0); if (cad <= 0) return 'Defisit'; if (r.dm && cad < 0.15 * r.dm) return 'Siaga'; return 'Aman';
}
/* exact = tanggal diminta apa adanya (rekap bulanan lintas tahun), tanpa dipaksa ke tahun pemilih Sistem */
function sisNeraca(tgl, exact) {
  const t = exact && tgl ? tgl : sisPickDate('neraca', tgl); const snap = sisSnaps('neraca').find(s => s.tgl === t); if (!snap) return { tgl: null, rows: [] };
  const rows = snap.rows.map(r => { const dp = sisNum(r.dp), dm = sisNum(r.dm), bp = sisNum(r.bp); const cad = dm != null && bp != null ? sisRound(dm - bp) : sisNum(r.cad); return { ...r, dp, dm, bp, cad, status: sisNeracaStatus(r), bebanPct: dm ? bp / dm * 100 : null, catatan: r.catatan || '' }; });
  return { tgl: t, rows, prev: sisDates('neraca').filter(d => d < t).pop() || null };
}
/* Satu aturan "perlu perhatian" untuk modul Sistem, dashboard, dan laporan WA: hanya sistem berstatus
   Siaga/Defisit menurut status neraca (status sumber diutamakan, aturan cadangan dipakai bila kosong).
   Tidak ada ambang cadangan tambahan, sehingga daftar perhatian selalu konsisten dengan hitungan "N normal". */
const sisMargin = r => r && r.dm ? (r.cad || 0) / r.dm * 100 : null;
const sisRiskyRows = rows => (rows || []).filter(r => r.status !== 'Aman').sort((a, b) => (sisMargin(a) ?? 999) - (sisMargin(b) ?? 999));
function sisNeracaSummary(N) {
  const S = { n: N.rows.length, Aman: 0, Siaga: 0, Defisit: 0, dp: 0, dm: 0, bp: 0, cad: 0, ulp: [] };
  const byUlp = new Map();
  N.rows.forEach(r => { S[r.status]++; S.dp += r.dp || 0; S.dm += r.dm || 0; S.bp += r.bp || 0; S.cad += r.cad || 0; const u = byUlp.get(r.ulp) || { ulp: r.ulp, n: 0, dp: 0, dm: 0, bp: 0, cad: 0, Aman: 0, Siaga: 0, Defisit: 0 }; u.n++; u.dp += r.dp || 0; u.dm += r.dm || 0; u.bp += r.bp || 0; u.cad += r.cad || 0; u[r.status]++; byUlp.set(r.ulp, u); });
  S.ulp = [...byUlp.values()]; S.bebanPct = S.dm ? S.bp / S.dm * 100 : 0; return S;
}
function sisHopStatus(h) { if (h == null) return null; return SIS_HOP_AMBANG.find(a => h <= a.max) || SIS_HOP_AMBANG[SIS_HOP_AMBANG.length - 1]; }
function sisHop(tgl, exact) {
  const t = exact && tgl ? tgl : sisPickDate('hop', tgl); const snap = sisSnaps('hop').find(s => s.tgl === t); if (!snap) return { tgl: null, rows: [] };
  const rows = snap.rows.map(r => { const kap = sisNum(r.kap), avg = sisNum(r.avg), stock = sisNum(r.stock); let hop = sisNum(r.hop); if (hop == null && avg && stock != null) hop = Math.floor(stock / avg); const st = sisHopStatus(hop); return { ...r, kap, avg, stock, hop, status: st ? st.id : null, stCls: st ? st.cls : 'bg-purple', stColor: st ? st.color : (SIS_C.muted || '#74819A'), isiPct: kap ? (stock || 0) / kap * 100 : null }; })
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
        <div class="table-wrap" style="max-height:220px;overflow:auto;margin-top:10px"><table><thead><tr>${(isN ? ['Tgl', 'ULP', 'Sistem', 'Status', 'DP', 'DM', 'BP'] : ['Tgl', 'Pembangkit', 'Kap.', 'Rata-rata', 'Stock', 'HOP']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${snaps.flatMap(s => s.rows.slice(0, 40).map(r => `<tr>${(isN ? [s.tgl, r.ulp, r.sistem, r.status || '–', r.dp, r.dm, r.bp] : [s.tgl, r.pembangkit, r.kap, r.avg, r.stock, r.hop]).map(v => `<td>${esc(v == null ? '–' : String(v))}</td>`).join('')}</tr>`)).join('')}</tbody></table></div>`;
      return { html, warn, apply: () => { if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `impor ${isN ? 'neraca daya' : 'HOP BBM'} · ${snaps.length} tanggal`); sisMerge(kind, snaps); if (isN) SIS.ui.neracaTgl = snaps[snaps.length - 1].tgl; else SIS.ui.hopTgl = snaps[snaps.length - 1].tgl; sisSaveUi(); sisSave(`${isN ? 'Neraca daya' : 'HOP BBM'} ${snaps.map(s => sisTglLabel(s.tgl)).join(', ')} dari ${file.name}`); return `${n} baris ${isN ? 'neraca daya' : 'HOP BBM'} tersimpan (${snaps.length} tanggal).`; } };
    },
  });
}


/* ============================================================
   SUMBER LANGSUNG — Google Sheets yang menjadi sumber laporan Looker Studio
   (dibagikan "siapa pun dengan tautan"; dibaca lewat endpoint gviz CSV, CORS diizinkan).
   Neraca daya : "NeracaDaya 2026 MASOHI" → tab Table<bulan> (per mesin, harian; dijumlahkan per SISTEM: DM, BP malam)
                 + tab "DB Rekapan UP3" (rekap resmi hari terakhir: nama sistem, ULP, DP, status; juga untuk
                 PLTMG Masohi & Kairatu yang tidak ada di tabel mesin → dibawa ke tanggal lain sebagai "rekap terakhir").
   HOP BBM     : "Masohi BBM" → tab "<MM>. Masohi <YYYY>" (harian; HOP = kolom "SHO (Hari)").
   ============================================================ */
const SIS_GS = {
  neraca: { id: '1IU5fA1DzdAaZWpqkmtxp44EEivSgskxdxoWJWJG4KwI', year: 2026, rekap: 'DB Rekapan UP3', table: m => `Table${m}`, // year = tahun buku kerja: tab Table<bulan> hanya berlaku untuk tahun ini
    // gid tab (dibaca lewat ekspor CSV = seluruh baris; gviz per nama tab ikut menyembunyikan baris yang sedang difilter operator di sheet)
    gid: { rekap: 263032217, table: { 1: 56683427, 2: 470137540, 3: 1671301393, 4: 505471510, 5: 1222812757, 6: 1811415997, 7: 66437305, 8: 319788910, 9: 1717831835, 10: 579876560, 11: 459745265, 12: 1416507284 } }, url: 'https://docs.google.com/spreadsheets/d/1IU5fA1DzdAaZWpqkmtxp44EEivSgskxdxoWJWJG4KwI/edit' },
  hop: { id: '1LrUqBeOMbQQvljKnm57MwU-RNsOizWddhKUBrxODIb0', tabs: (y, m) => { const mm = String(m).padStart(2, '0'); return [`${mm}. Masohi ${y}`, ` ${mm}. Masohi ${y}`, `${mm}. Masohi BBM ${y}`, `${m}. Masohi ${y}`]; },
    gid: { 2026: { 1: 838015972, 2: 1690632573, 3: 389620381, 4: 532634008, 5: 2036569707, 6: 1002893308, 7: 1223476616, 8: 1774407269, 9: 524783983, 10: 1730886564, 11: 444656457, 12: 1949652872 } }, url: 'https://docs.google.com/spreadsheets/d/1LrUqBeOMbQQvljKnm57MwU-RNsOizWddhKUBrxODIb0/edit' },
};
const SIS_LIVE_KEY = 'wilayah-sistem-live-v2', SIS_LIVE_TTL = 10 * 60 * 1000;
const gsUrl = (id, sheet) => `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}`;
function sisCsv(text) { // CSV RFC4180 (kutip, koma, baris baru di dalam kutip)
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}
const gsExportUrl = (id, gid) => `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;
async function gsRead(url, label) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status} (${label})`);
  const t = await r.text(); if (/^\s*<(!DOCTYPE|html)/i.test(t.slice(0, 300))) throw new Error(`Sheet tidak dapat diakses publik (${label})`);
  return sisCsv(t);
}
/* Ekspor per gid = seluruh baris tab. gviz per nama tab hanya cadangan: ia ikut menyembunyikan baris yang sedang
   difilter di sheet (mis. operator memfilter satu sistem → aplikasi dulu hanya melihat 1 tanggal / 1 sistem). */
const gsFetchGid = (id, gid, label) => gsRead(gsExportUrl(id, gid), label || `gid ${gid}`);
async function gsFetch(id, sheet, gid) {
  if (gid != null) { try { return await gsFetchGid(id, gid, sheet.trim()); } catch (e) { /* lanjut ke gviz per nama tab */ } }
  return gsRead(gsUrl(id, sheet), sheet.trim());
}
/* Rekap resmi (seluruh tahun) dibaca sekali per TTL, dipakai bersama semua bulan */
let sisRekapMemo = { at: 0, p: null };
function sisRekapRows() {
  if (sisRekapMemo.p && Date.now() - sisRekapMemo.at < SIS_LIVE_TTL) return sisRekapMemo.p;
  const p = gsFetch(SIS_GS.neraca.id, SIS_GS.neraca.rekap, SIS_GS.neraca.gid.rekap); sisRekapMemo = { at: Date.now(), p };
  p.catch(() => { if (sisRekapMemo.p === p) sisRekapMemo.p = null; }); return p;
}
const gsNum = v => { if (v == null) return null; let t = String(v).replace(/\s+/g, '').replace(/^-$/, ''); if (!t || /^#/.test(t)) return null; if (/^\(.*\)$/.test(t)) t = '-' + t.slice(1, -1); // lembar sumber berlokal Indonesia: "1.234,5" dan "51,3" = koma desimal; koma lain (mis. "1,234,567") = pemisah ribuan
  t = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : /^-?\d+,\d+$/.test(t) ? t.replace(',', '.') : t.replace(/,/g, ''); const n = Number(t); return isFinite(n) ? n : null; };
const gsHeader = (rows, must) => { for (let i = 0; i < Math.min(rows.length, 8); i++) { const up = rows[i].map(c => String(c).replace(/\s+/g, ' ').trim().toUpperCase()); if (must.every(k => up.some(h => h.includes(k)))) return { i, up }; } return null; };
const gsCol = (up, re) => up.findIndex(h => re.test(h));
const BLN3 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, des: 12, dec: 12 };
function gsDate(v, y, m) { // "01:12" (hari:bulan), "1-Dec-26", "12/20/2026" (bulan/hari/tahun), "2026-12-20"
  const t = String(v == null ? '' : v).trim(); let x;
  if ((x = t.match(/^(\d{1,2}):(\d{1,2})$/))) return `${y}-${x[2].padStart(2, '0')}-${x[1].padStart(2, '0')}`;
  if ((x = t.match(/^(\d{1,2})-([A-Za-z]{3})[a-z]*-(\d{2,4})$/)) && BLN3[x[2].toLowerCase()]) { const yy = x[3].length === 2 ? '20' + x[3] : x[3]; return `${yy}-${String(BLN3[x[2].toLowerCase()]).padStart(2, '0')}-${x[1].padStart(2, '0')}`; }
  if ((x = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${x[1]}-${x[2].padStart(2, '0')}-${x[3].padStart(2, '0')}`;
  if ((x = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { const a = +x[1], b = +x[2]; const mo = a > 12 ? b : a, d = a > 12 ? a : b; return `${x[3]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
  return sisParseDate(t, null);
}
const sisKey = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '');
/* Rekap resmi (DB Rekapan UP3): peta kunci sistem → nama/ULP/DP + snapshot tanggalnya */
function gsParseRekap(rows) {
  const h = gsHeader(rows, ['TANGGAL', 'SISTEM', 'BP']); if (!h) throw new Error('kolom rekap tidak dikenali');
  const c = { tgl: gsCol(h.up, /^TANGGAL/), key: gsCol(h.up, /^PLTD$/), sistem: gsCol(h.up, /^SISTEM/), ulp: gsCol(h.up, /^ULP/), dp: gsCol(h.up, /^DP/), dm: gsCol(h.up, /^DM/), bp: gsCol(h.up, /^BP/), cad: gsCol(h.up, /^CAD/), st: gsCol(h.up, /^STATUS/) };
  const map = {}, byTgl = new Map();
  rows.slice(h.i + 1).forEach(r => { const name = (r[c.sistem] || '').trim(); if (!name) return; const key = sisKey(c.key >= 0 ? r[c.key] : name.replace(/^PLT\w+\s+/i, '')); const tgl = gsDate(r[c.tgl]); if (!tgl) return;
    const row = { ulp: (r[c.ulp] || '').trim().toUpperCase(), sistem: name, status: (r[c.st] || '').trim(), dp: gsNum(r[c.dp]), dm: gsNum(r[c.dm]), bp: gsNum(r[c.bp]), cad: gsNum(r[c.cad]), key, src: 'rekap' };
    if (!map[key] || tgl >= map[key].tgl) map[key] = { sistem: name, ulp: row.ulp, dp: row.dp, tgl, row }; if (!byTgl.has(tgl)) byTgl.set(tgl, []); byTgl.get(tgl).push(row); });
  const last = [...byTgl.keys()].sort().pop() || ''; // tanggal rekap resmi terakhir
  return { map, last, snaps: [...byTgl.entries()].map(([tgl, rws]) => ({ tgl, rows: rws, live: true, src: 'rekap' })) };
}
/* Tabel mesin bulanan → per tanggal per sistem (kW → MW) */
function gsParseNdTable(rows, y, m, rek) {
  const h = gsHeader(rows, ['TANGGAL', 'SISTEM', 'DY. MAMPU']); if (!h) throw new Error('kolom tabel mesin tidak dikenali');
  const c = { tgl: gsCol(h.up, /^TANGGAL/), sistem: gsCol(h.up, /^SISTEM/), lokasi: gsCol(h.up, /^LOKASI/), dp: gsCol(h.up, /^DY\.?\s*PASANG/), dm: gsCol(h.up, /^DY\.?\s*MAMPU/), bpm: gsCol(h.up, /^BP\.?\s*MALAM/), bps: gsCol(h.up, /^BP\.?\s*SIANG/), st: gsCol(h.up, /^STATUS/) };
  const pre = `${y}-${String(m).padStart(2, '0')}`; const days = new Map();
  rows.slice(h.i + 1).forEach(r => { const key = sisKey(r[c.sistem]); if (!key) return; const tgl = gsDate(r[c.tgl], y, m); if (!tgl || !tgl.startsWith(pre) || tgl > sisToday()) return; // baris hari mendatang = template, bukan realisasi
    if (!days.has(tgl)) days.set(tgl, new Map()); const d = days.get(tgl); const a = d.get(key) || { key, dp: 0, dm: 0, bpm: 0, bps: 0, n: 0, op: 0, lokasi: (r[c.lokasi] || '').trim() };
    a.dp += gsNum(r[c.dp]) || 0; a.dm += gsNum(r[c.dm]) || 0; a.bpm += gsNum(r[c.bpm]) || 0; a.bps += gsNum(r[c.bps]) || 0; a.n++; if (/operasi/i.test(r[c.st] || '')) a.op++; d.set(key, a); });
  const snaps = [];
  for (const [tgl, d] of days) {
    [...d.entries()].forEach(([k, a]) => { if (!(a.dm > 0 || a.bpm > 0)) d.delete(k); }); // sistem tanpa angka (mis. PLTMG Masohi hanya placeholder) → pakai rekap
    if (!d.size) continue; // hari kosong (belum diisi)
    const rowsOut = [];
    for (const a of d.values()) { const mp = rek.map[a.key]; rowsOut.push({ ulp: mp ? mp.ulp : '', sistem: mp ? mp.sistem : (a.lokasi ? a.lokasi.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()) : a.key), status: '', dp: mp && mp.dp != null ? mp.dp : sisRound(a.dp / 1000), dm: sisRound(a.dm / 1000), bp: sisRound(a.bpm / 1000), bpSiang: sisRound(a.bps / 1000), mesin: a.n, mesinOp: a.op, key: a.key, src: 'mesin' }); }
    // sistem yang hanya ada di rekap (mis. PLTMG Masohi, Kairatu): bawa dari rekap resmi terakhir, ditandai;
    // sistem yang sudah tidak ada di rekap terakhir (mis. ejaan lama "Pashari") tidak dibawa
    Object.values(rek.map).forEach(mp => { if (!d.has(mp.row.key) && mp.tgl === rek.last) rowsOut.push({ ...mp.row, carry: mp.tgl !== tgl ? mp.tgl : '', status: mp.tgl === tgl ? mp.row.status : '' }); });
    // pada tanggal rekap resmi: nilai & status resmi menang
    const rs = rek.snaps.find(s => s.tgl === tgl); if (rs) rs.rows.forEach(rr => { const i = rowsOut.findIndex(x => x.key === rr.key); if (i >= 0) rowsOut[i] = { ...rowsOut[i], ...rr, src: rowsOut[i].src, carry: '' }; });
    const ulpOrder = ['MASOHI', 'KOBISONTA', 'BULA', 'PIRU', 'KAIRATU']; rowsOut.sort((p, q) => (ulpOrder.indexOf(p.ulp) - ulpOrder.indexOf(q.ulp)) || ((q.dm || 0) - (p.dm || 0)));
    snaps.push({ tgl, rows: rowsOut, live: true, src: 'mesin' });
  }
  rek.snaps.forEach(rs => { if (rs.tgl.startsWith(pre) && !snaps.some(s => s.tgl === rs.tgl)) snaps.push({ ...rs, rows: rs.rows.map(r => ({ ...r })) }); });
  return snaps.sort((a, b) => a.tgl.localeCompare(b.tgl));
}
/* Tab bulanan BBM → per tanggal per pembangkit */
function gsParseHopTab(rows, y) {
  const h = gsHeader(rows, ['TANGGAL', 'NAMA PEMBANGKIT', 'STOCK']); if (!h) throw new Error('kolom tab BBM tidak dikenali');
  const c = { tgl: gsCol(h.up, /^TANGGAL/), nama: gsCol(h.up, /^NAMA PEMBANGKIT/), unit: gsCol(h.up, /^UNIT PELAKSANA/), kap: gsCol(h.up, /^KAPASITAS PENYIMPANAN/), death: gsCol(h.up, /^DEATH STOCK/), avg: gsCol(h.up, /^RATA-?RATA PEMAKAIAN/), stock: gsCol(h.up, /^STOCK \(KILO LITER\)/), hop: gsCol(h.up, /^SHO \(HARI\)/), hopB: gsCol(h.up, /^SHO BRUTO/), maxHop: gsCol(h.up, /^MAX HOP/), kirim: gsCol(h.up, /^DURASI PENGIRIMAN/), ket: gsCol(h.up, /^KETERANGAN/), st: gsCol(h.up, /^STATUS/), terima: gsCol(h.up, /TERIMA HARIAN/) };
  if (c.stock < 0) c.stock = h.up.findIndex(x => /STOCK/.test(x) && !/DEATH/.test(x)); // jangan tertukar dengan kolom Death Stock
  const byTgl = new Map();
  rows.slice(h.i + 1).forEach(r => { const nama = (r[c.nama] || '').trim(); if (!nama) return; const tgl = gsDate(r[c.tgl], y); if (!tgl || tgl > sisToday()) return; // baris hari mendatang = proyeksi, bukan realisasi
    const stock = gsNum(r[c.stock]); const hop = gsNum(r[c.hop]); if (stock == null && hop == null) return; // hari belum diisi
    if (!byTgl.has(tgl)) byTgl.set(tgl, []);
    byTgl.get(tgl).push({ pembangkit: nama, unit: (r[c.unit] || 'UP3 Masohi').trim(), kap: gsNum(r[c.kap]), death: gsNum(r[c.death]), avg: gsNum(r[c.avg]), stock, hop, hopBruto: gsNum(r[c.hopB]), maxHop: gsNum(r[c.maxHop]), kirim: gsNum(r[c.kirim]), terima: gsNum(r[c.terima]), ket: /^#/.test(r[c.ket] || '') ? '' : (r[c.ket] || '').trim(), opStatus: (r[c.st] || '').trim(), src: 'sheet' }); });
  const snaps = [...byTgl.entries()].filter(([, rws]) => rws.some(x => x.stock != null && x.stock > 0)).map(([tgl, rws]) => ({ tgl, rows: rws, live: true, src: 'sheet' })).sort((a, b) => a.tgl.localeCompare(b.tgl));
  // Hari yang belum diisi petugas: semua stock & penerimaan persis sama dengan hari sebelumnya (hanya SHO proyeksi yang turun) → buang dari belakang
  const sig = sn => sn.rows.map(r => `${r.pembangkit}|${r.stock}|${r.terima}`).sort().join(';');
  while (snaps.length > 1 && sig(snaps[snaps.length - 1]) === sig(snaps[snaps.length - 2])) snaps.pop();
  return snaps;
}
function sisLiveLoad() { try { const d = JSON.parse(localStorage.getItem(SIS_LIVE_KEY)); if (d && d.neraca && d.hop) Object.assign(SIS.live, { neraca: d.neraca, hop: d.hop, map: d.map || {}, at: d.at || 0, status: 'cache' }); } catch (e) { /* abaikan */ } }
function sisLiveSave() { try { const trim = o => Object.fromEntries(Object.keys(o).sort().slice(-3).map(k => [k, o[k]])); localStorage.setItem(SIS_LIVE_KEY, JSON.stringify({ neraca: trim(SIS.live.neraca), hop: trim(SIS.live.hop), map: SIS.live.map, at: SIS.live.at })); } catch (e) { /* kuota */ } }
const sisLiveEmit = () => document.dispatchEvent(new CustomEvent('sistem:update'));
const sisLiveFresh = ym => { const a = SIS.live.neraca[ym], b = SIS.live.hop[ym]; return a && b && Date.now() - Math.min(a.at || 0, b.at || 0) < SIS_LIVE_TTL; };
/* Rekap resmi (DB Rekapan UP3) memuat semua tanggal lintas bulan dan tahun. Bulan lain yang belum punya data tabel
   mesin — terutama bulan tahun baru sebelum buku kerja barunya dikonfigurasi — diisi dari rekap saja, sehingga
   tanggal laporan terbaru (mis. 1 Jan 2027) tetap muncul di modul Sistem, dashboard, dan laporan WA. */
function sisRekapSpill(rek, ym) {
  const by = new Map();
  rek.snaps.forEach(s => { if (s.tgl > sisToday()) return; const k = s.tgl.slice(0, 7); if (!by.has(k)) by.set(k, []); by.get(k).push({ ...s, rows: s.rows.map(r => ({ ...r })) }); });
  by.forEach((snaps, k) => { if (k === ym) return; const cur = SIS.live.neraca[k]; if (cur && !cur.rekapOnly) return; SIS.live.neraca[k] = { snaps, at: Date.now(), rekapOnly: true, noTable: +k.slice(0, 4) !== SIS_GS.neraca.year }; });
}
function sisLiveFetch(ym, force) {
  ym = ym || sisCurMonth(); SIS.live.tried = SIS.live.tried || {};
  if (SIS.live.inflight) return SIS.live.inflight;
  if (!force && (sisLiveFresh(ym) || Date.now() - (SIS.live.tried[ym] || 0) < SIS_LIVE_TTL)) return Promise.resolve(); // jangan ulang terus bila sumber gagal
  SIS.live.tried[ym] = Date.now();
  const [y, m] = ym.split('-').map(Number); const errs = [];
  let done; SIS.live.inflight = new Promise(r => { done = r; }); // dipasang SEBELUM emit: render ulang tidak memicu fetch kedua
  SIS.live.status = 'loading'; SIS.live.error = ''; sisLiveEmit();
  (async () => {
    try {
      if (y !== SIS_GS.neraca.year) { // di luar tahun buku kerja: tab Table<bulan> milik tahun lain, jangan dibaca sebagai data tahun ini; pakai rekap resmi saja
        const rek = gsParseRekap(await sisRekapRows()); SIS.live.map = rek.map; const pre = `${y}-${String(m).padStart(2, '0')}`;
        SIS.live.neraca[ym] = { snaps: rek.snaps.filter(s => s.tgl.startsWith(pre) && s.tgl <= sisToday()).map(s => ({ ...s, rows: s.rows.map(r => ({ ...r })) })), at: Date.now(), rekapOnly: true, noTable: true }; sisRekapSpill(rek, ym);
      } else {
        const [rekRows, tblRows] = await Promise.all([sisRekapRows(), gsFetch(SIS_GS.neraca.id, SIS_GS.neraca.table(m), SIS_GS.neraca.gid.table[m])]);
        const rek = gsParseRekap(rekRows); SIS.live.map = rek.map; SIS.live.neraca[ym] = { snaps: gsParseNdTable(tblRows, y, m, rek), at: Date.now() }; sisRekapSpill(rek, ym);
      } }
    catch (e) { errs.push('Neraca daya: ' + e.message); }
    try { let rows = null, last = null; const hg = (SIS_GS.hop.gid[y] || {})[m]; if (hg) { try { rows = await gsFetchGid(SIS_GS.hop.id, hg, `${m}. Masohi ${y}`); } catch (e) { last = e; } }
      if (!rows) for (const t of SIS_GS.hop.tabs(y, m)) { try { rows = await gsFetch(SIS_GS.hop.id, t); break; } catch (e) { last = e; } } if (!rows) throw last || new Error(`tab ${m}. Masohi ${y} belum ada di buku kerja Masohi BBM`);
      SIS.live.hop[ym] = { snaps: gsParseHopTab(rows, y), at: Date.now() }; }
    catch (e) { errs.push('HOP BBM: ' + e.message); }
    SIS.live.at = Date.now(); SIS.live.error = errs.join(' · '); SIS.live.status = errs.length ? (errs.length === 2 ? 'error' : 'partial') : 'ok';
    SIS.live.inflight = null; sisLiveSave(); done(); sisLiveEmit();
  })().catch(e => { SIS.live.status = 'error'; SIS.live.error = e.message; SIS.live.inflight = null; done(); sisLiveEmit(); });
  return SIS.live.inflight;
}
sisLiveLoad();

/* ---------- Rekap bulanan ---------- */
function sisNeracaBulanan(ym) {
  const dates = sisDates('neraca', ym); const perTgl = [], perSis = new Map(); const snaps = sisSnaps('neraca');
  /* Bulan tanpa tabel mesin (mis. tahun di luar buku kerja): semua baris berasal dari rekap resmi per tanggal, bukan bawaan,
     sehingga sah dipakai untuk peringkat per sistem. Pada bulan bertabel mesin, baris rekap hanya pembawa (Masohi/Kairatu) dan dilewati. */
  const rekapOnly = dates.length > 0 && dates.every(t => { const s = snaps.find(x => x.tgl === t); return s && s.rows.length && s.rows.every(r => r.src === 'rekap' && !r.carry); });
  dates.forEach(t => { const N = sisNeraca(t, true), S = sisNeracaSummary(N); const own = N.rows.filter(r => !r.carry); perTgl.push({ tgl: t, bp: S.bp, dm: S.dm, cad: S.cad, n: S.n, Siaga: own.filter(r => r.status === 'Siaga').length, Defisit: own.filter(r => r.status === 'Defisit').length, live: !!(snaps.find(s => s.tgl === t) || {}).live });
    N.rows.forEach(r => { if (r.carry || (r.src === 'rekap' && !rekapOnly)) return; const k = r.key || sisKey(r.sistem); const o = perSis.get(k) || { sistem: r.sistem, ulp: r.ulp, max: null, maxTgl: null, min: null, minTgl: null, sum: 0, n: 0, dm: r.dm, siaga: 0, defisit: 0 }; if (r.bp != null) { if (o.max == null || r.bp > o.max) { o.max = r.bp; o.maxTgl = t; } if (o.min == null || r.bp < o.min) { o.min = r.bp; o.minTgl = t; } o.sum += r.bp; o.n++; } o.dm = r.dm; if (r.status === 'Siaga') o.siaga++; if (r.status === 'Defisit') o.defisit++; perSis.set(k, o); }); });
  const peak = perTgl.reduce((a, b) => (!a || b.bp > a.bp) ? b : a, null);
  const perSistem = [...perSis.values()].map(o => ({ ...o, avg: o.n ? o.sum / o.n : null, pct: o.dm && o.max != null ? o.max / o.dm * 100 : null })).sort((a, b) => (b.max || 0) - (a.max || 0));
  return { ym, perTgl, peak, perSistem, n: dates.length, rekapOnly };
}
function sisHopBulanan(ym) {
  const dates = sisDates('hop', ym); const perTgl = [], per = new Map();
  dates.forEach(t => { const H = sisHop(t, true), S = sisHopSummary(H); perTgl.push({ tgl: t, stock: S.stock, avg: S.avg, hop: S.hopAgregat, kritis: S.Defisit + S.Kritis, Defisit: S.Defisit, Kritis: S.Kritis });
    H.rows.forEach(r => { const o = per.get(r.pembangkit) || { pembangkit: r.pembangkit, min: null, minTgl: null, max: null, maxTgl: null, last: null, lastTgl: null, lastStock: null, kritisHari: 0, n: 0 }; if (r.hop != null) { if (o.min == null || r.hop < o.min) { o.min = r.hop; o.minTgl = t; } if (o.max == null || r.hop > o.max) { o.max = r.hop; o.maxTgl = t; } o.last = r.hop; o.lastTgl = t; o.lastStock = r.stock; o.n++; if (r.status === 'Defisit' || r.status === 'Kritis') o.kritisHari++; } per.set(r.pembangkit, o); }); });
  const low = perTgl.reduce((a, b) => (!a || (b.hop != null && (a.hop == null || b.hop < a.hop))) ? b : a, null);
  return { ym, perTgl, low, perPembangkit: [...per.values()].sort((a, b) => (a.min ?? 999) - (b.min ?? 999)), n: dates.length };
}
