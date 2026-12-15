/* ============================================================
   Wilayah Insight — Pembaca Excel "Laporan Pencapaian Kinerja" (UP3 & ULP)
   Format sumber (satu sheet per unit):
     baris 5 : judul blok  NO | INDIKATOR KINERJA | POLARITAS | FORMULA | SATUAN | BOBOT |
               TARGET(12) | REALISASI(12) | PENCAPAIAN(12) | NILAI 100(12) | NILAI 110(12) | KET...
     baris 6 : nama bulan tiap kolom blok (posisi 1..12 = Januari..Desember; UP3 memakai
               "SEMESTER 1/2" di posisi Juni/Desember blok TARGET)
     baris 8+: indikator. Kolom A berisi nomor untuk indikator utama; sub-indikator diawali
               "a. ", "b. ", …; sub-sub diawali "-". Polaritas 3 = makin besar makin baik,
               1 = makin kecil makin baik, 2 = rentang. Bobot "Max-3" = pengurang (kualitatif).
     Baris TOTAL / NKO / PERFORMANCE INDICATORS mengakhiri daftar.
   Nilai yang dipakai aplikasi: field `nilai100` diisi dari blok NILAI 110 (skala 110,
   sama dengan dashboard sumber); NKO = jumlah NILAI 110 indikator utama.
   Membutuhkan SheetJS (XLSX) yang dimuat di app.html.
   ============================================================ */
'use strict';

const KX_MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const KX_UNIT_ORDER = ['up3', 'masohi', 'kairatu', 'piru', 'kobisonta', 'bula'];

const kxNum = v => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return null;
  const t = String(v).trim();
  if (/^#/.test(t)) return null; // #REF!, #DIV/0!, …
  const n = Number(t.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
/* Target boleh berupa rentang teks "95-100" */
const kxTarget = v => {
  if (v === null || v === undefined || v === '') return null;
  const n = kxNum(v); if (n !== null) return n;
  const t = String(v).trim().replace(/\s/g, '');
  return /^-?\d+(?:[.,]\d+)?[-–]-?\d+(?:[.,]\d+)?$/.test(t) ? t.replace(',', '.') : null;
};
const kxStr = v => (v === null || v === undefined) ? '' : String(v).replace(/\s+/g, ' ').trim();
const kxSlug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/* Satu sheet -> unit */
function kxParseSheet(name, rows) {
  const warn = [];
  // 1) baris judul blok: cari baris yang memuat INDIKATOR, REALISASI, PENCAPAIAN
  let hdr = -1;
  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const cells = (rows[r] || []).map(kxStr).map(s => s.toUpperCase());
    if (cells.some(c => c.startsWith('INDIKATOR')) && cells.some(c => c === 'REALISASI') && cells.some(c => c === 'PENCAPAIAN')) { hdr = r; break; }
  }
  if (hdr < 0) throw new Error(`Sheet "${name}": baris judul (INDIKATOR / REALISASI / PENCAPAIAN) tidak ditemukan.`);
  const H = rows[hdr] || [];
  const col = {}; // blok -> kolom awal
  H.forEach((v, c) => { const t = kxStr(v).toUpperCase(); if (t && col[t] === undefined) col[t] = c; });
  const need = ['TARGET', 'REALISASI', 'PENCAPAIAN', 'NILAI 110'];
  need.forEach(k => { if (col[k] === undefined) throw new Error(`Sheet "${name}": blok "${k}" tidak ditemukan di baris judul.`); });
  const cNo = H.findIndex(v => kxStr(v).toUpperCase() === 'NO'), cName = H.findIndex(v => kxStr(v).toUpperCase().startsWith('INDIKATOR'));
  const cPol = H.findIndex(v => kxStr(v).toUpperCase().startsWith('POLARIT')), cSat = H.findIndex(v => kxStr(v).toUpperCase() === 'SATUAN'), cBob = H.findIndex(v => kxStr(v).toUpperCase() === 'BOBOT');
  if (cName < 0 || cBob < 0) throw new Error(`Sheet "${name}": kolom INDIKATOR/BOBOT tidak ditemukan.`);
  // 2) baris bulan: pastikan 12 kolom tiap blok memang Jan..Des (toleransi "SEMESTER")
  const M = rows[hdr + 1] || [];
  ['REALISASI', 'PENCAPAIAN', 'NILAI 110'].forEach(k => {
    const got = KX_MONTHS.map((_, i) => kxStr(M[col[k] + i]).toLowerCase());
    const bad = got.filter((g, i) => g && !g.startsWith(KX_MONTHS[i].slice(0, 3)) && !g.startsWith('semester')).length;
    if (bad) warn.push(`Sheet "${name}": urutan bulan blok ${k} tidak baku (${bad} kolom), dibaca menurut posisi kolom.`);
  });
  // 3) baris indikator
  const kpi = []; let curMain = null, curSub = null;
  for (let r = hdr + 2; r < rows.length; r++) {
    const row = rows[r] || [];
    const nameRaw = kxStr(row[cName]); if (!nameRaw) continue;
    const up = nameRaw.toUpperCase();
    if (/^(TOTAL|NKO|PERFORMANCE INDICATORS|NILAI KINERJA)/.test(up)) break;
    if (up === 'KEY PERFORMANCE INDICATOR') continue;
    const noRaw = kxStr(row[cNo]);
    let no, parent = null, level, label = nameRaw;
    const mSub = nameRaw.match(/^([a-z])\s*[.)]\s*(.+)$/i), mDash = nameRaw.match(/^[-–•]\s*(.+)$/);
    if (noRaw && /^\d+$/.test(noRaw)) { no = noRaw; curMain = no; curSub = null; level = 1; }
    else if (mSub && curMain) { no = curMain + mSub[1].toLowerCase(); parent = curMain; curSub = no; level = 2; label = mSub[2].trim(); }
    else if (mDash && (curSub || curMain)) { parent = curSub || curMain; const sibs = kpi.filter(k => k.parent === parent).length; no = parent + (sibs + 1); level = 3; label = mDash[1].trim(); }
    else { warn.push(`Sheet "${name}" baris ${r + 1}: "${nameRaw.slice(0, 40)}" tidak dikenali sebagai indikator, dilewati.`); continue; }
    const bobRaw = row[cBob], satRaw = cSat >= 0 ? kxStr(row[cSat]) : '';
    const bobotNum = kxNum(bobRaw);
    const bobot = bobotNum !== null ? bobotNum : (kxStr(bobRaw) || (/max-?\d/i.test(satRaw) ? satRaw : null));
    const polRaw = cPol >= 0 ? kxNum(row[cPol]) : null;
    const polarity = polRaw === 3 ? 'max' : polRaw === 1 ? 'min' : polRaw === 2 ? 'range' : null;
    const take = (k, f) => KX_MONTHS.map((_, i) => f(row[col[k] + i]));
    kpi.push({ no, name: label, satuan: /max-?\d/i.test(satRaw) ? '' : satRaw, bobot, isGroup: false, level, parent, polarity, _row: r + 1,
      target: take('TARGET', kxTarget), realisasi: take('REALISASI', kxNum), pencapaian: take('PENCAPAIAN', kxNum), nilai100: take('NILAI 110', kxNum) });
  }
  if (!kpi.length) throw new Error(`Sheet "${name}": tidak ada baris indikator.`);
  kpi.forEach(k => { k.isGroup = kpi.some(c => c.parent === k.no); });
  // 4) unit
  const title = kxStr((rows[2] || [])[1]) || kxStr((rows[1] || [])[1]) || name;
  const up = name.toUpperCase().trim();
  const isUP3 = /UP3/.test(up);
  const key = isUP3 ? 'up3' : kxSlug(up.replace(/^ULP\s+/, ''));
  const label = isUP3 ? 'UP3 ' + kxStr(up.replace(/UP3/i, '')).replace(/\w\S*/g, w => w[0] + w.slice(1).toLowerCase()) : 'ULP ' + up.replace(/^ULP\s+/, '').replace(/\w\S*/g, w => w[0] + w.slice(1).toLowerCase());
  const nko = KX_MONTHS.map((_, m) => { const v = kpi.filter(k => k.level === 1).map(k => k.nilai100[m]).filter(x => x !== null); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) * 100) / 100 : null; });
  // bulan terisi: jumlah leaf dengan realisasi numerik >= 70% dari bulan terbanyak
  const leaf = kpi.filter(k => !k.isGroup && typeof k.bobot === 'number');
  const cnt = KX_MONTHS.map((_, m) => leaf.filter(k => k.realisasi[m] !== null).length);
  const peak = Math.max(...cnt); let last = -1; cnt.forEach((c, m) => { if (peak && c >= peak * 0.7) last = m; });
  return { key, label, subtitle: isUP3 ? 'Unit Pelaksana Pelayanan Pelanggan' : 'Unit Layanan Pelanggan', isUP3, sheet: name, title, nko, kpi, lastMonth: last, warn };
}

/* Workbook (ArrayBuffer) -> { year, months, units, lastMonth, warn, sheets } */
function kxParseWorkbook(buf, fileName = '') {
  if (typeof XLSX === 'undefined') throw new Error('Pustaka pembaca Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  const units = [], warn = [], skipped = [];
  wb.SheetNames.forEach(sn => {
    const ws = wb.Sheets[sn];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
    try { const u = kxParseSheet(sn, rows); units.push(u); warn.push(...u.warn); }
    catch (e) { skipped.push(`${sn}: ${e.message.replace(/^Sheet "[^"]*": /, '')}`); }
  });
  if (!units.length) throw new Error('Tidak ada sheet yang bisa dibaca sebagai laporan kinerja.\n' + skipped.join('\n'));
  if (skipped.length) warn.push(...skipped.map(s => 'Sheet dilewati — ' + s));
  units.sort((a, b) => { const ia = KX_UNIT_ORDER.indexOf(a.key), ib = KX_UNIT_ORDER.indexOf(b.key); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  // tahun & bulan laporan
  const yearM = (fileName + ' ' + units.map(u => u.title).join(' ')).match(/20\d{2}/);
  const year = yearM ? Number(yearM[0]) : new Date().getFullYear();
  const fnM = fileName.toLowerCase().match(/s\.?\s*d\.?\s*(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)/);
  let lastMonth = Math.max(...units.map(u => u.lastMonth));
  if (fnM) lastMonth = KX_MONTHS.indexOf(fnM[1]);
  if (lastMonth < 0) lastMonth = 11;
  return { year, lastMonth, units, warn, sheets: wb.SheetNames.length };
}

/* Potong ke bulan terakhir dan bentuk data KIN (ganti seluruh data) */
function kxToKinData(parsed, lastMonth) {
  const n = lastMonth + 1;
  const months = KX_MONTHS.slice(0, n).map(m => m[0].toUpperCase() + m.slice(1));
  const units = parsed.units.map(u => ({
    key: u.key, label: u.label, subtitle: u.subtitle, isUP3: u.isUP3,
    nko: u.nko.slice(0, n),
    kpi: u.kpi.map(k => ({ no: k.no, name: k.name, satuan: k.satuan, bobot: k.bobot, isGroup: k.isGroup, parent: k.parent, polarity: k.polarity,
      target: k.target.slice(0, n), realisasi: k.realisasi.slice(0, n), pencapaian: k.pencapaian.slice(0, n), nilai100: k.nilai100.slice(0, n) })),
  }));
  const up3 = units.find(u => u.isUP3) || units[0];
  const mainKPIs = up3.kpi.filter(k => k.parent === null).map(k => ({ name: k.name, bobot: k.bobot, nilai100: k.nilai100.slice() }));
  return { source: 'excel', fetchedAt: new Date().toISOString(), year: parsed.year, months, mainKPIs, units };
}
