/* ============================================================
   MATA — Impor & Ekspor data (modal unggah + template)
   - openImportModal(cfg): modal "Impor Data" dengan area seret-lepas, tombol
     "Unduh Template" dan "Impor Data" (CSV/XLS/XLSX, maks 10 MB).
   - Anggaran Investasi: template & ekspor XLSX (Rincian Pekerjaan + Ringkasan PRK),
     pembaca berkas impor -> AI_IMPORT (localStorage) yang menggantikan data LKAI
     bawaan; ringkasan per PRK dihitung ulang dari rincian (aiPrkAll).
   - Kinerja: template XLSX dalam format "Laporan Pencapaian Kinerja" yang dibaca
     kembali oleh kinerja-xlsx.js.
   - Anggaran Investasi: unggah SKKI/SKKAI (PDF) -> AI_SKKI (localStorage) per PRK: No SKKI,
     Nilai AI, Proyeksi/Rencana Kontrak. PDF teks dibaca dengan pdf.js, PDF hasil pindaian
     dikenali dengan OCR (tesseract.js); keduanya dimuat dari CDN saat pertama dipakai.
   Membutuhkan SheetJS (XLSX) yang dimuat di app.html.
   ============================================================ */
'use strict';

const IMP_MAX_MB = 10;
const impNorm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const impText = v => v instanceof Date ? fmt.date(v) : String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
/* "124.320.393,00" / "1,117,899,455" / "-" / 77381654 -> bilangan bulat rupiah */
const impNum = v => {
  if (v == null || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : 0;
  let t = String(v).trim();
  if (!t || /^[-–—]+$/.test(t)) return 0;
  t = t.replace(/\s|rp\.?/gi, '');
  t = /,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/[.,]/g, '');
  const n = Number(t); return Number.isFinite(n) ? Math.round(n) : 0;
};
const impTitle = s => String(s || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
function impNeedXlsx() { if (typeof XLSX === 'undefined') throw new Error('Pustaka pembaca Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.'); }

/* ---------- XLSX util ---------- */
function xlsxDownload(name, sheets) {
  impNeedXlsx();
  const wb = XLSX.utils.book_new();
  sheets.forEach(s => {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    if (s.cols) ws['!cols'] = s.cols.map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, String(s.name).slice(0, 31));
  });
  XLSX.writeFile(wb, `${name}-${fmt.date(TODAY).replace(/ /g, '')}.xlsx`);
}
async function xlsxReadSheets(file) {
  impNeedXlsx();
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  return wb.SheetNames.map(n => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: false }) }));
}
/* Cari baris judul kolom: baris yang memuat >= min alias dari peta kolom. Mengembalikan { row, col:{key:idx} } */
function impFindHeader(rows, aliases, required, maxScan = 20) {
  for (let r = 0; r < Math.min(rows.length, maxScan); r++) {
    const cells = (rows[r] || []).map(impNorm);
    const col = {};
    Object.entries(aliases).forEach(([key, list]) => { const i = cells.findIndex(c => c && list.includes(c)); if (i >= 0) col[key] = i; });
    if (required.every(k => col[k] !== undefined)) return { row: r, col };
  }
  return null;
}

/* ---------- Modal Impor Data ---------- */
/* cfg: { title, sub, note, parse: async(file, status) => { html, warn[], apply() -> pesan }, onTemplate(),
          accept, fileRe, hint, goLabel } — accept/fileRe/hint untuk format selain CSV/XLSX (mis. PDF) */
function openImportModal(cfg) {
  let parsed = null;
  openModal(`<div class="modal-head"><div><h3>${esc(cfg.title || 'Impor Data')}</h3>${cfg.sub ? `<div class="sub">${cfg.sub}</div>` : ''}</div><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="dropzone" id="impDrop" tabindex="0" role="button" aria-label="Pilih berkas untuk diunggah">
      <div class="dz-art" aria-hidden="true">${icon('arrowUp')}</div>
      <h4 id="impDzTitle">Unggah File</h4>
      <p id="impDzText">Unggah file Anda dengan meletakkannya di sini atau <b class="c-green">klik</b> untuk mencari file di perangkat Anda.</p>
      <p class="small muted" id="impDzHint">Format yang diizinkan: ${cfg.hint || 'CSV, XLS, XLSX'} (Maks. ${IMP_MAX_MB}MB)</p>
      <input type="file" id="impFile" accept="${cfg.accept || '.csv,.xls,.xlsx,.xlsm,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}" hidden>
    </div>
    <div id="impPrev"></div>
    ${cfg.note ? `<p class="small muted" style="margin:10px 0 0">${cfg.note}</p>` : ''}
    <div class="modal-foot">${cfg.onTemplate ? `<button class="btn btn-outline" type="button" id="impTpl">${icon('download')} Unduh Template</button>` : ''}<button class="btn btn-primary" type="button" id="impGo" disabled>${icon('arrowUp')} ${cfg.goLabel || 'Impor Data'}</button></div>`, root => {
    root.querySelector('.modal').classList.add('modal-import');
    const dz = root.querySelector('#impDrop'), inp = root.querySelector('#impFile'), prev = root.querySelector('#impPrev'), go = root.querySelector('#impGo');
    const fail = msg => { prev.innerHTML = `<div class="imp-err">${icon('alert')}<div style="white-space:pre-wrap">${esc(msg)}</div></div>`; go.disabled = true; parsed = null; };
    const handle = async file => {
      if (!file) return;
      dz.classList.add('has-file');
      root.querySelector('#impDzTitle').textContent = file.name;
      root.querySelector('#impDzText').textContent = `${file.size >= 1048576 ? (file.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(file.size / 1024)) + ' KB'} · klik untuk memilih berkas lain`;
      if (!(cfg.fileRe || /\.(csv|xlsx?|xlsm)$/i).test(file.name)) return fail(`Format berkas tidak didukung. Gunakan ${cfg.hint || 'CSV, XLS, atau XLSX'}.`);
      if (file.size > IMP_MAX_MB * 1048576) return fail(`Ukuran berkas melebihi ${IMP_MAX_MB} MB.`);
      prev.innerHTML = '<div class="empty">Membaca berkas…</div>'; go.disabled = true; parsed = null;
      try {
        parsed = await cfg.parse(file, msg => { prev.innerHTML = `<div class="empty">${esc(msg)}</div>`; });
        prev.innerHTML = parsed.html + ((parsed.warn || []).length ? `<details class="kx-warn"><summary>${parsed.warn.length} catatan pembacaan</summary><ul>${parsed.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : '');
        go.disabled = !parsed.apply;
      } catch (e) { fail(e.message || String(e)); }
    };
    dz.addEventListener('click', e => { if (e.target !== inp) inp.click(); });
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
    inp.addEventListener('change', () => handle(inp.files[0]));
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag'); }));
    dz.addEventListener('drop', e => handle(e.dataTransfer && e.dataTransfer.files[0]));
    const tpl = root.querySelector('#impTpl'); if (tpl) tpl.addEventListener('click', () => { try { cfg.onTemplate(); toast('Template diunduh (XLSX).'); } catch (e) { toast(e.message, true); } });
    go.addEventListener('click', () => { if (!parsed || !parsed.apply) return; let msg; try { msg = parsed.apply(); } catch (e) { return fail(e.message); } if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `${cfg.title || 'Impor'} · ${(inp.files[0] || {}).name || 'berkas'}`); closeModal(); if (msg) toast(msg); });
  });
}
const impKpi = (label, val) => `<div class="imp-kpi"><small>${label}</small><b>${val}</b></div>`;

/* ======================= ANGGARAN INVESTASI ======================= */
const AI_IMPORT_KEY = 'wilayah-ai-import-v1';
/* Data per tahun: tahun dasar 2026 = LKAI bawaan / bagian master "anggaranAi" / kunci impor tanpa akhiran;
   tahun lain = bagian "anggaranAi2027" / kunci "wilayah-ai-import-v1:2027"; tanpa data → kerangka kosong (aiBase().empty) */
/* Tahun aktif = tahun terakhir yang punya data LKAI (tanpa filter global); impor tahun baru otomatis menjadi tahun aktif */
const AI_Y = () => { const ys = typeof yearsOf === 'function' ? yearsOf('anggaranAi', AI_IMPORT_KEY, true, aiOkImport) : []; return ys[ys.length - 1] || Number(AI_LKAI.tahun); };
const aiSec = y => (typeof yearSec === 'function' ? yearSec('anggaranAi', y) : 'anggaranAi');
const aiImportKey = y => (typeof yearLs === 'function' ? yearLs(AI_IMPORT_KEY, y) : AI_IMPORT_KEY);
const aiOkImport = x => !!(x && Array.isArray(x.kontrak) && Array.isArray(x.prk));
const aiImportRead = y => { try { const x = JSON.parse(localStorage.getItem(aiImportKey(y))); return aiOkImport(x) ? x : null; } catch (e) { return null; } };
let AI_IMPORT_Y = AI_Y(); let AI_IMPORT = aiImportRead(AI_IMPORT_Y);
function aiImportEnsure() { const y = AI_Y(); if (y !== AI_IMPORT_Y) { AI_IMPORT_Y = y; AI_IMPORT = aiImportRead(y); } }
document.addEventListener('year:change', aiImportEnsure);
const aiBlank = y => ({ empty: true, sumber: 'Belum ada data', judul: `Laporan Kemajuan Anggaran Investasi (LKAI) ${y}`, unit: AI_LKAI.unit, tahun: y, prk: [], kontrak: [] });
function aiImportSave() { try { if (AI_IMPORT) { const y = Number(AI_IMPORT.tahun) || AI_IMPORT_Y; if (y !== AI_IMPORT_Y) AI_IMPORT_Y = y; localStorage.setItem(aiImportKey(y), JSON.stringify(AI_IMPORT)); } else localStorage.removeItem(aiImportKey(AI_IMPORT_Y)); } catch (e) { toast('Data impor terlalu besar untuk disimpan di browser ini.', true); } if (AI_IMPORT && typeof aiSyncImport === 'function') aiSyncImport(); }
/* Data dasar aktif: hasil impor (bila ada) atau LKAI bawaan */
const aiMasterData = (y = AI_Y()) => { try { const m = typeof MASTER !== 'undefined' ? MASTER.get(aiSec(y)) : null; return aiOkImport(m) ? m : null; } catch (e) { return null; } };
const aiBase = () => { aiImportEnsure(); const y = AI_Y(); return AI_IMPORT || aiMasterData(y) || (Number(AI_LKAI.tahun) === y ? AI_LKAI : aiBlank(y)); };
const aiHas = () => !aiBase().empty;
const aiYears = () => (typeof yearsOf === 'function' ? yearsOf('anggaranAi', AI_IMPORT_KEY, true, aiOkImport) : [Number(AI_LKAI.tahun)]);
const aiYearPick = () => (typeof yearPick === 'function' ? yearPick(aiYears()) : { y: AI_Y(), want: AI_Y(), has: aiHas(), years: aiYears(), fallback: false });
const aiNextYear = () => Number(aiBase().tahun) + 1;

const AI_COLS = ['Status', 'No PRK', 'Fungsi', 'Uraian Pekerjaan', 'Nomor Kontrak', 'Nilai Kontrak', 'Tgl Kontrak', 'Tgl Selesai Kontrak', 'Pelaksana Pekerjaan', 'Terbayar', 'Sisa AI/Lanjutan', 'Progres Fisik', 'Rencana Selesai', 'Rencana Bayar', 'Luncuran/Murni'];
const AI_COLW = [10, 17, 24, 52, 36, 16, 16, 18, 38, 16, 16, 22, 16, 18, 14];
const AI_PRK_COLS = ['No', 'Status', 'No PRK', 'Fungsi', 'Uraian PRK', 'Sumber Anggaran / No SKKI', 'Nilai AI', 'Proyeksi / Rencana Kontrak', 'Terbayar', 'Lanjutan 2027'];
const AI_ALIAS = {
  status: ['status'], prk: ['no prk', 'prk', 'kode prk', 'nomor prk'], fungsi: ['fungsi'],
  uraian: ['uraian pekerjaan', 'uraian', 'pekerjaan', 'nama pekerjaan'], kontrak: ['nomor kontrak', 'no kontrak', 'kontrak', 'no spk'],
  nilai: ['nilai kontrak', 'nilai', 'nilai spk'], tglKontrak: ['tgl kontrak', 'tanggal kontrak'], tglSelesai: ['tgl selesai kontrak', 'tgl selesai', 'tanggal selesai', 'tanggal selesai kontrak'],
  pelaksana: ['pelaksana pekerjaan', 'pelaksana', 'vendor', 'penyedia'], aki: ['terbayar', 'aki', 'terbayar aki', 'nilai aki'], sisa: ['sisa ai lanjutan', 'sisa', 'sisa ai', 'sisa lanjutan'],
  progres: ['progres fisik', 'progres', 'progress', 'progress fisik'], rencSelesai: ['rencana selesai'], rencBayar: ['rencana bayar', 'renbar'], jenis: ['luncuran murni', 'jenis', 'luncuran'],
};
const AI_PRK_ALIAS = {
  no: ['no', 'nomor'], status: ['status'], prk: ['no prk', 'prk', 'kode prk', 'nomor prk'], fungsi: ['fungsi'], uraian: ['uraian prk', 'uraian', 'uraian pekerjaan', 'nama prk'],
  nilaiAI: ['nilai ai', 'anggaran investasi', 'nilai anggaran investasi', 'pagu', 'nilai skki'], terbayar: ['terbayar'], lanjutan2027: ['lanjutan 2027', 'lanjutan', 'luncuran 2027'],
  skki: ['sumber anggaran no skki', 'no skki', 'skki', 'nomor skki', 'sumber anggaran', 'sumber anggaran skki', 'no skkai'], proyeksi: ['proyeksi rencana kontrak', 'proyeksi kontrak', 'rencana kontrak', 'proyeksi'],
};
const aiProgLabel = p => { const o = AI_PROG_OPTS.find(x => x.v === p); return o ? o.label : (p === 'Belum ada data' ? '' : p || ''); };
/* Teks progres bebas -> nilai internal (AI_PROG_OPTS.v) */
function aiProgParse(text) {
  const t = impNorm(text);
  if (!t || t === 'belum ada data') return 'Belum ada data';
  const exact = AI_PROG_OPTS.find(o => impNorm(o.v) === t || impNorm(o.label) === t); if (exact) return exact.v;
  if (/terbayar/.test(t)) return 'Terbayar';
  if (/pemberkasan/.test(t)) return 'Pemberkasan';
  if (/selesai/.test(t)) return 'Selesai';
  if (/meluncur|luncuran 2027/.test(t)) return 'Meluncur 2027';
  const nums = (t.match(/\d+/g) || []).map(Number);
  if (nums.length >= 2) return `Fisik ${nums[0]}–${nums[1]}%`;
  if (nums.length === 1) { const n = nums[0]; return n <= 0 ? 'Fisik 0%' : n <= 25 ? 'Fisik 1–25%' : n <= 50 ? 'Fisik 26–50%' : n <= 75 ? 'Fisik 51–75%' : n < 100 ? 'Fisik 76–99%' : 'Selesai'; }
  return null;
}
const aiProgPct = p => { const o = AI_PROG_OPTS.find(x => x.v === p); return o ? o.pct : null; };
const aiKontrakRow = k => [k.status, k.prk, k.fungsi, k.uraian, k.kontrak || '', k.nilai || 0, k.tglKontrak || '', k.tglSelesai || '', k.pelaksana || '', k.aki || 0, k.sisa || 0, k.pajak ? '' : aiProgLabel(k.progres), k.rencSelesai || '', k.rencBayar || '', k.jenis || ''];

/* Sheet-sheet untuk template (kolom isian) atau ekspor (semua kolom ringkasan) */
function aiSheets(mode) {
  const K = aiKontrakAll(), P = aiPrkAll(), D = aiBase();
  const rincian = { name: 'Rincian Pekerjaan', rows: [AI_COLS, ...K.map(aiKontrakRow)], cols: AI_COLW };
  if (mode === 'export') {
    const pct = (a, b) => b ? Math.round(a / b * 10000) / 100 : 0;
    const ringkas = { name: 'Ringkasan PRK', cols: [5, 10, 17, 26, 44, 36, 16, 16, 12, 18, 14, 18, 16, 16, 12, 14, 16, 10],
      rows: [['No', 'Status', 'No PRK', 'Fungsi', 'Uraian PRK', 'Sumber Anggaran / No SKKI', 'Nilai AI', 'Terkontrak', '% Terkontrak', 'Proyeksi / Rencana Kontrak', 'Sisa AI', 'Sisa AI (Proyeksi / Rencana Kontrak)', 'Nilai AKI', 'Terbayar', '% Terbayar', 'Sisa AKI', 'Lanjutan 2027', 'Jumlah Kontrak'],
        ...P.map(p => [p.no, p.status, p.prk, p.fungsi, p.uraian, p.skki || '', p.nilaiAI, p.terkontrak, pct(p.terkontrak, p.nilaiAI), p.proyeksi || 0, p.sisaAI, p.sisaProyeksi, p.nilaiAKI, p.terbayar, pct(p.terbayar, p.nilaiAKI), p.sisaAKI, p.lanjutan2027, K.filter(k => k.prk === p.prk && !k.pajak).length])] };
    return [ringkas, rincian];
  }
  const ringkas = { name: 'Ringkasan PRK', cols: [5, 10, 17, 26, 44, 36, 16, 18, 16, 16], rows: [AI_PRK_COLS, ...P.map(p => [p.no, p.status, p.prk, p.fungsi, p.uraian, p.skki || '', p.nilaiAI, p.proyeksi || 0, p.terbayar, p.lanjutan2027])] };
  const petunjuk = { name: 'Petunjuk', cols: [110], rows: [
    [`Template impor ${D.judul} · ${D.unit}`],
    ['Sheet "Rincian Pekerjaan": satu baris per pekerjaan/kontrak. Kolom wajib: No PRK, Uraian Pekerjaan, Nilai Kontrak. Baris judul harus tetap ada.'],
    ['  - Status: Lanjutan / Murni.  Luncuran/Murni: Luncuran / Murni.  Baris pajak: isi Uraian dengan "Pajak …" (tanpa nomor kontrak).'],
    ['  - Terbayar = nilai AKI (anggaran kas) yang sudah dibayarkan untuk kontrak itu; Sisa AI/Lanjutan = Nilai Kontrak - Terbayar (boleh dikosongkan, dihitung otomatis).'],
    ['  - Progres Fisik: Progres Fisik 0% / 1%-25% / 26%-50% / 51%-75% / 76%-99%, Pekerjaan Selesai, Proses Pemberkasan, Terbayar, Meluncur 2027. Kosong = belum ada data.'],
    ['  - Angka boleh memakai pemisah ribuan (124.320.393,00). Tanggal boleh teks bebas (8-Mei-25, 22 April 2026).'],
    ['Sheet "Ringkasan PRK": daftar PRK beserta Sumber Anggaran / No SKKI, Nilai AI (pagu / nilai SKKI terbit), Proyeksi / Rencana Kontrak, Terbayar (realisasi bayar PRK) dan Lanjutan 2027. Sheet ini opsional; bila tidak ada, PRK yang sudah tersimpan tetap dipakai.'],
    ['  - No SKKI dan Nilai AI satu PRK juga bisa diperbarui dengan mengunggah berkas SKKI/SKKAI (PDF) lewat tombol "Unggah SKKI (PDF)" di Ringkasan per PRK.'],
    ['Nilai Terkontrak, Nilai AKI, Sisa AI (= Nilai AI - Terkontrak), Sisa AI (Proyeksi) (= Sisa AI - Proyeksi/Rencana Kontrak), dan Sisa AKI per PRK dihitung otomatis dari sheet Rincian Pekerjaan.'],
    ['Impor mengganti seluruh rincian pekerjaan di aplikasi (tersimpan di browser ini). Data asli LKAI bisa dipulihkan lewat tombol "Pulihkan data asli".'],
  ] };
  return [ringkas, rincian, petunjuk];
}
const aiDownloadTemplate = () => xlsxDownload('Template-Anggaran-Investasi-' + aiBase().tahun, aiSheets('template'));
const aiExportXlsx = () => xlsxDownload('Anggaran-Investasi-' + aiBase().tahun, aiSheets('export'));

/* Baca berkas impor -> { html, warn, apply } */
async function aiImportParse(file) {
  const sheets = await xlsxReadSheets(file);
  const warn = [];
  let kon = null, prkSheet = null;
  sheets.forEach(s => {
    const h = impFindHeader(s.rows, AI_ALIAS, ['prk', 'uraian', 'nilai']);
    const hp = impFindHeader(s.rows, AI_PRK_ALIAS, ['prk', 'nilaiAI']);
    if (h && !kon && (h.col.kontrak !== undefined || h.col.pelaksana !== undefined || h.col.progres !== undefined || !hp)) kon = { ...h, sheet: s };
    else if (hp && !prkSheet) prkSheet = { ...hp, sheet: s };
  });
  if (!kon) throw new Error('Baris judul kolom tidak ditemukan. Pastikan ada kolom "No PRK", "Uraian Pekerjaan", dan "Nilai Kontrak" (unduh template untuk contoh).');
  const base = aiBase();
  const fungsiCanon = [...new Set([...base.prk.map(p => p.fungsi), ...base.kontrak.map(k => k.fungsi)])].filter(Boolean);
  const canonFungsi = s => { const t = impNorm(s); if (!t || t === 'pajak') return ''; return fungsiCanon.find(f => impNorm(f) === t) || (t === 'pemasaran' ? 'Pemasaran' : t === 'keandalan' ? 'Keandalan' : t === 'efisiensi' ? 'Efisiensi' : impTitle(s)); };
  const tahun = Number(base.tahun) || new Date().getFullYear();
  const prkYear = p => { const m = String(p).match(/^(20\d{2})/); return m ? Number(m[1]) : null; };
  const get = (row, col, key) => col[key] === undefined ? null : row[col[key]];
  // --- rincian pekerjaan ---
  const kontrak = []; let skipped = 0;
  for (let r = kon.row + 1; r < kon.sheet.rows.length; r++) {
    const row = kon.sheet.rows[r] || [];
    const prk = impText(get(row, kon.col, 'prk')), uraian = impText(get(row, kon.col, 'uraian'));
    if (!prk && !uraian) continue;
    if (/^(total|jumlah|grand total)/i.test(uraian) || /^(total|jumlah)/i.test(prk)) continue;
    if (!prk || !uraian) { skipped++; warn.push(`Sheet "${kon.sheet.name}" baris ${r + 1}: ${!prk ? 'No PRK' : 'Uraian'} kosong, dilewati.`); continue; }
    const stRaw = impText(get(row, kon.col, 'status')), y = prkYear(prk);
    const status = /^lanj/i.test(stRaw) ? 'Lanjutan' : /^murni/i.test(stRaw) ? 'Murni' : (y && y < tahun ? 'Lanjutan' : 'Murni');
    const jRaw = impText(get(row, kon.col, 'jenis'));
    const jenis = /lunc/i.test(jRaw) ? 'Luncuran' : /murni/i.test(jRaw) ? 'Murni' : (status === 'Lanjutan' ? 'Luncuran' : 'Murni');
    const nilai = impNum(get(row, kon.col, 'nilai')), aki = impNum(get(row, kon.col, 'aki'));
    const sisa = kon.col.sisa !== undefined && get(row, kon.col, 'sisa') != null && String(get(row, kon.col, 'sisa')).trim() !== '' ? impNum(get(row, kon.col, 'sisa')) : nilai - aki;
    const pajak = /^pajak/i.test(uraian);
    let progres = pajak ? 'Belum ada data' : aiProgParse(get(row, kon.col, 'progres'));
    if (progres === null) { warn.push(`Baris ${r + 1}: progres "${impText(get(row, kon.col, 'progres'))}" tidak dikenali, dicatat sebagai belum ada data.`); progres = 'Belum ada data'; }
    kontrak.push({ id: kontrak.length + 1, status, prk, fungsi: canonFungsi(get(row, kon.col, 'fungsi')) || (base.prk.find(p => p.prk === prk) || {}).fungsi || '', uraian,
      kontrak: impText(get(row, kon.col, 'kontrak')), nilai, tglKontrak: impText(get(row, kon.col, 'tglKontrak')), tglSelesai: impText(get(row, kon.col, 'tglSelesai')),
      pelaksana: impText(get(row, kon.col, 'pelaksana')), aki, sisa, progres, progresPct: aiProgPct(progres),
      rencSelesai: impText(get(row, kon.col, 'rencSelesai')), rencBayar: impText(get(row, kon.col, 'rencBayar')), jenis, pajak });
  }
  if (!kontrak.length) throw new Error('Tidak ada baris pekerjaan yang terbaca di bawah baris judul.');
  // --- ringkasan PRK (opsional) ---
  let prk;
  if (prkSheet) {
    prk = [];
    for (let r = prkSheet.row + 1; r < prkSheet.sheet.rows.length; r++) {
      const row = prkSheet.sheet.rows[r] || [];
      const code = impText(get(row, prkSheet.col, 'prk')); if (!code || /^total/i.test(code)) continue;
      const old = base.prk.find(p => p.prk === code) || {};
      const stRaw = impText(get(row, prkSheet.col, 'status')), y = prkYear(code);
      prk.push({ no: prk.length + 1, status: /^lanj/i.test(stRaw) ? 'Lanjutan' : /^murni/i.test(stRaw) ? 'Murni' : old.status || (y && y < tahun ? 'Lanjutan' : 'Murni'),
        prk: code, fungsi: canonFungsi(get(row, prkSheet.col, 'fungsi')) || old.fungsi || '', uraian: impText(get(row, prkSheet.col, 'uraian')) || old.uraian || '',
        skki: prkSheet.col.skki !== undefined ? impText(get(row, prkSheet.col, 'skki')) : old.skki || '', proyeksi: prkSheet.col.proyeksi !== undefined ? impNum(get(row, prkSheet.col, 'proyeksi')) : old.proyeksi || 0,
        nilaiAI: impNum(get(row, prkSheet.col, 'nilaiAI')), terbayar: prkSheet.col.terbayar !== undefined ? impNum(get(row, prkSheet.col, 'terbayar')) : old.terbayar || 0,
        lanjutan2027: prkSheet.col.lanjutan2027 !== undefined ? impNum(get(row, prkSheet.col, 'lanjutan2027')) : old.lanjutan2027 || 0 });
    }
    if (!prk.length) { warn.push('Sheet Ringkasan PRK kosong; daftar PRK yang tersimpan tetap dipakai.'); prk = null; }
  }
  if (!prk) prk = base.prk.map(p => ({ no: p.no, status: p.status, prk: p.prk, fungsi: p.fungsi, uraian: p.uraian, skki: p.skki || '', proyeksi: p.proyeksi || 0, nilaiAI: p.nilaiAI, terbayar: p.terbayar, lanjutan2027: p.lanjutan2027 }));
  const newPrk = [...new Set(kontrak.map(k => k.prk))].filter(p => !prk.some(x => x.prk === p));
  if (newPrk.length) warn.push(`${newPrk.length} PRK di rincian belum ada di Ringkasan PRK (${newPrk.slice(0, 5).join(', ')}${newPrk.length > 5 ? ', …' : ''}); ditambahkan dengan Nilai AI 0. Lengkapi lewat sheet Ringkasan PRK.`);
  kontrak.forEach(k => { if (!k.fungsi) { const p = prk.find(x => x.prk === k.prk); k.fungsi = p ? p.fungsi : 'Lainnya'; } });
  const kerja = kontrak.filter(k => !k.pajak), totNilai = kontrak.reduce((s, k) => s + k.nilai, 0), totAki = kontrak.reduce((s, k) => s + k.aki, 0);
  const html = `
    <div class="imp-kpis">${impKpi('Pekerjaan terbaca', `${kerja.length}<span class="muted small"> + ${kontrak.length - kerja.length} pajak</span>`)}${impKpi('Nilai kontrak', fmt.rp(totNilai))}${impKpi('Terbayar (AKI)', fmt.rp(totAki))}${impKpi('PRK', `${prk.length + newPrk.length}${prkSheet ? '' : '<span class="muted small"> (tersimpan)</span>'}`)}</div>
    <div class="table-wrap imp-prev"><table><thead><tr><th>Uraian Pekerjaan</th><th>PRK</th><th class="num">Nilai Kontrak</th><th class="num">Terbayar</th><th>Progres</th></tr></thead><tbody>
      ${kerja.slice(0, 5).map(k => `<tr><td><b>${esc(k.uraian.slice(0, 70))}${k.uraian.length > 70 ? '…' : ''}</b><span class="sub">${esc(k.kontrak || '–')} · ${esc(k.pelaksana || '–')}</span></td><td>${esc(k.prk)}</td><td class="num">${fmt.num(k.nilai)}</td><td class="num">${fmt.num(k.aki)}</td><td>${esc(k.progres)}</td></tr>`).join('')}
      ${kerja.length > 5 ? `<tr><td colspan="5" class="muted small" style="text-align:center">… dan ${kerja.length - 5} pekerjaan lainnya</td></tr>` : ''}</tbody></table></div>
    <p class="small muted" style="margin:10px 0 0">Impor akan <b>mengganti seluruh rincian pekerjaan</b> dan menghitung ulang ringkasan per PRK. ${skipped ? `${skipped} baris dilewati. ` : ''}Perubahan edit/hapus sebelumnya di browser ini akan dibuang.${prkSheet && aiSkkiCount() ? ` Sheet Ringkasan PRK menggantikan ${aiSkkiCount()} unggahan SKKI (PDF) sebelumnya.` : ''}</p>`;
  return { html, warn, apply: () => {
    AI_IMPORT = { sumber: `Impor ${file.name} (${fmt.date(new Date())})`, judul: base.judul, unit: base.unit, tahun, at: new Date().toISOString(), file: file.name, prk, kontrak };
    AI_EDIT = { edits: {}, deleted: [] }; aiEditSave(); aiImportSave(); if (prkSheet) aiSkkiClear();
    navigate({ soft: true });
    return `Rincian pekerjaan diperbarui: ${kerja.length} pekerjaan, ${prk.length + newPrk.length} PRK dari ${file.name}.`;
  } };
}
function aiOpenImport() {
  openImportModal({ title: 'Impor Data Anggaran Investasi', sub: 'Rincian Pekerjaan (kontrak) + Ringkasan PRK · format sesuai template',
    note: `Template berisi seluruh rincian pekerjaan yang sedang tampil, siap diedit lalu diimpor kembali. Kolom wajib: No PRK, Uraian Pekerjaan, Nilai Kontrak.`,
    parse: aiImportParse, onTemplate: aiDownloadTemplate });
}
function aiClearImport() { AI_IMPORT = null; aiImportSave(); }

/* ======================= ANGGARAN INVESTASI: unggah SKKI / SKKAI (PDF) ======================= */
/* AI_SKKI[prk] = { skki, nilaiAI, proyeksi, tanggal, file, at, hasPdf, url } — menimpa No SKKI / Nilai AI / Proyeksi satu PRK; tersimpan di browser dan (superadmin berkunci) di Data Master lewat js/ai-sync.js; url = PDF di server */
const AI_SKKI_KEY = 'wilayah-ai-skki-v1';
let AI_SKKI = (() => { try { const x = JSON.parse(localStorage.getItem(AI_SKKI_KEY)); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch (e) { return {}; } })();
function aiSkkiSave() { try { if (Object.keys(AI_SKKI).length) localStorage.setItem(AI_SKKI_KEY, JSON.stringify(AI_SKKI)); else localStorage.removeItem(AI_SKKI_KEY); } catch (e) { toast('Data SKKI tidak dapat disimpan di browser ini.', true); } if (typeof aiSyncChanged === 'function') aiSyncChanged('Pembaruan SKKI Anggaran Investasi'); }
function aiSkkiClear() { AI_SKKI = {}; aiSkkiSave(); impIdbClear().catch(() => {}); }
/* Berkas PDF SKKI disimpan di IndexedDB (localStorage terlalu kecil), kunci = nomor PRK */
function impIdb() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('IndexedDB tidak tersedia'));
    const r = indexedDB.open('wilayah-insight-files', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('skki')) r.result.createObjectStore('skki'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function impIdbRun(mode, fn) {
  const db = await impIdb();
  return new Promise((res, rej) => { const tx = db.transaction('skki', mode), rq = fn(tx.objectStore('skki')); tx.oncomplete = () => { db.close(); res(rq && rq.result); }; tx.onerror = () => { db.close(); rej(tx.error); }; });
}
const impIdbPut = (key, blob) => impIdbRun('readwrite', st => st.put(blob, key));
const impIdbGet = key => impIdbRun('readonly', st => st.get(key));
const impIdbDel = key => impIdbRun('readwrite', st => st.delete(key));
const impIdbClear = () => impIdbRun('readwrite', st => st.clear());

const aiSkkiCount = () => Object.keys(AI_SKKI).length;

const IMP_PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const IMP_PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const IMP_TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const impScripts = {};
/* Muat pustaka dari CDN sekali saja, saat pertama dibutuhkan */
function impScript(src, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (!impScripts[src]) impScripts[src] = new Promise((res, rej) => {
    const el = document.createElement('script'); el.src = src; el.async = true;
    el.onload = () => window[globalName] ? res(window[globalName]) : rej(new Error('Pustaka tidak termuat: ' + globalName));
    el.onerror = () => { delete impScripts[src]; rej(new Error('Gagal memuat pustaka pembaca PDF dari internet. Periksa koneksi lalu coba lagi.')); };
    document.head.appendChild(el);
  });
  return impScripts[src];
}
/* Susun item teks pdf.js menjadi baris (urut atas-bawah, kiri-kanan) */
function impPdfLines(tc) {
  const items = tc.items.filter(it => it.str && it.str.trim()).map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5] }));
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = []; let cur = null;
  items.forEach(it => { if (!cur || Math.abs(cur.y - it.y) > 3) { cur = { y: it.y, parts: [] }; lines.push(cur); } cur.parts.push(it.s); });
  return lines.map(l => l.parts.join(' ')).join('\n');
}
/* Baca halaman PDF (maks 3): teks asli bila ada, OCR bila halaman hasil pindaian. want(pages) -> true untuk berhenti lebih awal */
async function aiSkkiReadPdf(file, status, want) {
  const pdfjs = await impScript(IMP_PDFJS, 'pdfjsLib');
  pdfjs.GlobalWorkerOptions.workerSrc = IMP_PDFJS_WORKER;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = []; let worker = null, curPage = 0;
  try {
    for (let i = 1; i <= Math.min(doc.numPages, 3); i++) {
      curPage = i; status(`Membaca halaman ${i} dari ${doc.numPages}…`);
      const page = await doc.getPage(i);
      let text = impPdfLines(await page.getTextContent()), ocr = false;
      if (text.replace(/\s/g, '').length < 40) { // halaman pindaian -> OCR
        ocr = true;
        if (!worker) {
          status('Menyiapkan OCR (mengunduh mesin pengenal teks, hanya sekali)…');
          const T = await impScript(IMP_TESSERACT, 'Tesseract');
          worker = await T.createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') status(`OCR halaman ${curPage}… ${Math.round((m.progress || 0) * 100)}%`); } });
        }
        const v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.max(2, Math.min(3, 1700 / v1.width)) });
        const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        status(`OCR halaman ${i}… 0%`);
        text = (await worker.recognize(cv)).data.text || '';
      }
      pages.push({ page: i, text, ocr });
      if (want && want(pages)) break;
    }
  } finally { if (worker) worker.terminate(); }
  return pages;
}
const AI_SKKI_NO_RE = /\d{2,4}\s?[\/|]\s?S\s?K\s?K\s?A?\s?[I1l]\s?[\/|]\s?[A-Z0-9.\s\/|-]{4,40}?[\/|]\s?R\s?\d/i;
/* Nomor SKKI dari nama berkas, mis. "004 SKKI GM MMU AGA MSH 2026 R0.pdf" -> 004/SKKI/GM.MMU/AGA/MSH/2026/R0 */
function aiSkkiFromName(name) {
  const t = String(name).replace(/\.pdf$/i, '').split(/[\s_\-]+/).filter(Boolean);
  const j = t.findIndex(x => /^SKK[A]?I$/i.test(x)); if (j < 1 || !/^\d+$/.test(t[j - 1])) return null;
  const rest = t.slice(j + 1), yi = rest.findIndex(x => /^20\d{2}$/.test(x)); if (yi < 0) return null;
  const mid = rest.slice(0, yi).map(x => x.toUpperCase()), rev = (rest[yi + 1] || '').toUpperCase();
  if (mid.length >= 2 && mid[0] === 'GM') mid.splice(0, 2, `GM.${mid[1]}`);
  return [t[j - 1].padStart(3, '0'), t[j].toUpperCase(), ...mid, rest[yi], /^R\d+$/.test(rev) ? rev : 'R0'].join('/');
}
/* Ambil No SKKI, nilai, PRK, nama pekerjaan, fungsi, tanggal dari teks halaman */
function aiSkkiExtract(pages, file) {
  const all = pages.map(p => p.text).join('\n'), out = { warn: [] };
  const m = all.match(AI_SKKI_NO_RE);
  if (m) out.skki = m[0].replace(/\s+/g, '').replace(/\|/g, '/').toUpperCase().replace(/SKK(A?)[1L]\//, 'SKK$1I/');
  else { const f = aiSkkiFromName(file.name); if (f) { out.skki = f; out.warn.push('Nomor SKKI tidak terbaca di dokumen; diambil dari nama berkas. Periksa kembali.'); } }
  const big = s => { const mm = String(s || '').match(/\d{1,3}(?:[.,]\d{3}){2,}/); return mm ? impNum(mm[0]) : 0; };
  const line = re => { const mm = all.match(re); return mm ? mm[1].trim() : ''; };
  out.nilai = big(line(/Nilai\s+SKK?A?I\s+Terbit[^\n\d]*([^\n]+)/i)) || big(line(/Dibulatkan[^\n\d]*([^\n]+)/i)) || big(line(/Grand\s*Total[^\n\d]*([^\n]+)/i)) || big(line(/\bTotal[^\n\d]*([^\n]+)/i));
  if (!out.nilai) {
    const freq = {}; (all.match(/\d{1,3}(?:[.,]\d{3}){2,}/g) || []).forEach(n => { const v = impNum(n); if (v >= 1e6) freq[v] = (freq[v] || 0) + 1; });
    const best = Object.entries(freq).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    if (best) { out.nilai = Number(best[0]); out.warn.push('Label "Nilai SKKI Terbit" tidak terbaca; dipakai angka yang paling sering muncul di dokumen. Periksa kembali.'); }
  }
  const prks = (all.match(/20\d{2}\s?\.\s?W?MMU\s?\.\s?\d\s?\.\s?\d{3}/gi) || []).map(p => p.replace(/\s/g, '').toUpperCase().replace(/^(\d{4})\.MMU/, '$1.WMMU'));
  if (prks.length) { const f = {}; prks.forEach(p => { f[p] = (f[p] || 0) + 1; }); out.prk = Object.entries(f).sort((a, b) => b[1] - a[1])[0][0]; }
  out.nama = line(/Nama\s+Pekerjaan\s*[:.]?\s*([^\n]{5,})/i).replace(/^[:\s]+/, '');
  out.fungsi = line(/\bFungsi\s*[:.]?\s*([A-Za-z][A-Za-z ]{2,40})/).trim();
  out.tanggal = line(/(?:Ambon|Masohi|Jakarta)\s*,?\s*(\d{1,2}\s+[A-Za-z]+\s+20\d{2})/i) || line(/(\d{1,2}\s+(?:Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s+20\d{2})/i);
  return out;
}
/* Tebak PRK dari nama pekerjaan (irisan kata dengan uraian PRK) */
function aiSkkiGuessPrk(nama, P) {
  const stop = ['uiw', 'mmu', 'up3', 'masohi', 'dan', 'untuk', 'tahun', 'program'];
  const toks = s => new Set(impNorm(s).split(' ').filter(w => w.length > 2 && !stop.includes(w)));
  const a = toks(nama); if (!a.size) return null;
  let best = null, bs = 0;
  P.forEach(p => { const b = toks(p.uraian); let n = 0; a.forEach(w => { if (b.has(w)) n++; }); const sc = n / Math.max(a.size, b.size); if (sc > bs) { bs = sc; best = p.prk; } });
  return bs >= 0.5 ? best : null;
}
const impRp = v => v ? 'Rp ' + fmt.num(v) : '–';
async function aiSkkiParse(file, status, forPrk) {
  const P = aiPrkAll();
  const pages = await aiSkkiReadPdf(file, status, pg => { const x = aiSkkiExtract(pg, file); return !!(x.skki && x.nilai && x.prk); });
  const x = aiSkkiExtract(pages, file);
  if (!x.prk && x.nama) { x.prk = aiSkkiGuessPrk(x.nama, P); if (x.prk) x.warn.push(`Nomor PRK tidak terbaca di dokumen; dipilih ${x.prk} berdasarkan nama pekerjaan. Periksa kembali.`); }
  if (!x.skki && !x.nilai) throw new Error('Nomor SKKI dan nilai tidak terbaca dari PDF ini. Pastikan berkas adalah SKKI/SKKAI yang halaman pertamanya memuat nomor surat dan "Nilai SKKI Terbit".');
  if (!x.prk) x.warn.push('Nomor PRK tidak terbaca; pilih PRK secara manual.');
  if (forPrk && x.prk && x.prk !== forPrk) x.warn.push(`Dokumen menyebut PRK ${x.prk}, berbeda dari PRK ${forPrk} yang dipilih. Pastikan PRK yang diperbarui benar.`);
  const selPrk = forPrk || x.prk;
  const ocr = pages.some(p => p.ocr);
  const opts = P.map(p => `<option value="${esc(p.prk)}"${p.prk === selPrk ? ' selected' : ''}>${esc(p.prk)} · ${esc(p.uraian.slice(0, 60))}</option>`).join('');
  const html = `
    <div class="imp-kpis">${impKpi('No SKKI terbaca', x.skki ? `<span class="sk-no">${esc(x.skki)}</span>` : '<span class="c-red">tidak terbaca</span>')}${impKpi('Nilai SKKI terbit', x.nilai ? fmt.rp(x.nilai) : '<span class="c-red">tidak terbaca</span>')}${impKpi('PRK', x.prk ? esc(x.prk) : '<span class="c-amber">pilih manual</span>')}${impKpi('Sumber', `${pages.length} halaman${ocr ? ' · OCR' : ''}`)}</div>
    ${x.nama ? `<p class="small muted" style="margin:0 0 10px">Nama pekerjaan: <b>${esc(x.nama)}</b>${x.fungsi ? ` · Fungsi ${esc(x.fungsi)}` : ''}</p>` : ''}
    <div class="form sk-form">
      <div class="field"><label for="skPrk">PRK yang diperbarui</label><select id="skPrk"><option value="">pilih PRK</option>${opts}</select></div>
      <div class="field"><label for="skNo">Sumber Anggaran / No SKKI</label><input id="skNo" value="${esc(x.skki || '')}" placeholder="004/SKKI/GM.MMU/AGA/MSH/2026/R0"></div>
      <div class="form-row">
        <div class="field"><label for="skNilai">Nilai AI (Nilai SKKI terbit, Rp)</label><input id="skNilai" inputmode="numeric" value="${x.nilai ? fmt.num(x.nilai) : ''}" placeholder="0"></div>
        <div class="field"><label for="skProy">Proyeksi / Rencana Kontrak (Rp)</label><input id="skProy" inputmode="numeric" value="0" placeholder="0"></div>
      </div>
      <div class="field"><label for="skTgl">Tanggal SKKI</label><input id="skTgl" value="${esc(x.tanggal || '')}" placeholder="30 November 2026"></div>
      <div id="skDiff" class="sk-diff small"></div>
    </div>
    <details class="kx-warn"><summary>Teks yang terbaca dari PDF${ocr ? ' (hasil OCR, bisa ada salah baca)' : ''}</summary><pre class="sk-text">${esc(pages.map(p => `– Halaman ${p.page}${p.ocr ? ' (OCR)' : ''} —\n${p.text.trim()}`).join('\n\n'))}</pre></details>`;
  const read = () => {
    const prk = $('#skPrk').value, cur = P.find(p => p.prk === prk) || null;
    return { prk, cur, skki: $('#skNo').value.trim(), nilai: impNum($('#skNilai').value), proyeksi: impNum($('#skProy').value), tanggal: $('#skTgl').value.trim() };
  };
  const refresh = () => {
    const v = read(), el = $('#skDiff'); if (!el) return;
    if (!v.cur) { el.innerHTML = '<span class="muted">Pilih PRK untuk melihat perubahan.</span>'; return; }
    const sisa = v.nilai - v.cur.terkontrak, sisaP = sisa - v.proyeksi;
    el.innerHTML = `<div><span class="muted">Nilai AI</span> ${impRp(v.cur.nilaiAI)} → <b>${impRp(v.nilai)}</b>${v.nilai !== v.cur.nilaiAI ? ` <span class="${v.nilai > v.cur.nilaiAI ? 'c-green' : 'c-amber'}">(${v.nilai > v.cur.nilaiAI ? '+' : '−'}${fmt.num(Math.abs(v.nilai - v.cur.nilaiAI))})</span>` : ' <span class="muted">(tetap)</span>'}</div>
      <div><span class="muted">No SKKI</span> ${v.cur.skki ? esc(v.cur.skki) : '–'} → <b>${esc(v.skki || '–')}</b></div>
      <div><span class="muted">Terkontrak</span> ${impRp(v.cur.terkontrak)} · <span class="muted">Sisa AI</span> <b class="${sisa < 0 ? 'c-red' : ''}">${fmt.num(sisa)}</b> · <span class="muted">Sisa AI (Proyeksi)</span> <b class="${sisaP < 0 ? 'c-red' : ''}">${fmt.num(sisaP)}</b>${sisa < 0 ? ' <span class="c-red">· nilai SKKI lebih kecil dari total kontrak PRK ini</span>' : ''}</div>`;
  };
  setTimeout(() => { ['#skPrk', '#skNo', '#skNilai', '#skProy'].forEach(id => { const el = $(id); if (el) el.addEventListener('input', refresh); }); const p = $('#skProy'); if (p) { const cur = P.find(q => q.prk === selPrk); if (cur && cur.proyeksi) p.value = fmt.num(cur.proyeksi); } refresh(); }, 0);
  return { html, warn: x.warn, apply: () => {
    const v = read();
    if (!v.prk) throw new Error('Pilih PRK yang akan diperbarui.');
    if (!v.skki) throw new Error('Nomor SKKI wajib diisi.');
    if (!(v.nilai > 0)) throw new Error('Nilai AI harus angka lebih dari 0.');
    AI_SKKI[v.prk] = { skki: v.skki, nilaiAI: v.nilai, proyeksi: v.proyeksi, tanggal: v.tanggal, file: file.name, size: file.size, at: new Date().toISOString(), hasPdf: true };
    aiSkkiSave(); navigate({ soft: true });
    impIdbPut(v.prk, file).catch(() => { AI_SKKI[v.prk].hasPdf = false; aiSkkiSave(); toast('Berkas PDF tidak dapat disimpan di browser ini; data SKKI tetap diperbarui.', true); });
    if (typeof aiAutoMaster === 'function' && aiAutoMaster() && typeof masterUploadBerkas === 'function') masterUploadBerkas(file).then(url => { if (AI_SKKI[v.prk]) { AI_SKKI[v.prk].url = url; aiSkkiSave(); } }).catch(e => toast(`PDF SKKI tidak terunggah ke server (${e.message}); data SKKI tetap terkirim.`, true));
    return `PRK ${v.prk} diperbarui: ${v.skki}, Nilai AI ${fmt.rp(v.nilai)}.`;
  } };
}
function aiOpenSkki(forPrk) {
  openImportModal({ title: 'Unggah SKKI / SKKAI (PDF)', sub: `Surat Kuasa Kerja Anggaran Investasi · memperbarui No SKKI, Nilai AI, dan Proyeksi ${forPrk ? 'PRK ' + esc(forPrk) : 'satu PRK'}`,
    hint: 'PDF', accept: '.pdf,application/pdf', fileRe: /\.pdf$/i, goLabel: 'Perbarui PRK',
    note: 'Nomor SKKI, nilai SKKI terbit, dan nomor PRK dibaca otomatis dari PDF (OCR untuk hasil pindaian). Periksa dan koreksi isian sebelum menekan Perbarui PRK. Ringkasan per PRK (Sisa AI, Sisa AI Proyeksi) dihitung ulang otomatis.',
    parse: (file, status) => aiSkkiParse(file, status, typeof forPrk === 'string' ? forPrk : '') });
}
/* Klik No SKKI di tabel: lihat PDF tersimpan + tombol unggah baru/perbarui */
async function aiSkkiInfo(prk) {
  const p = aiPrkAll().find(x => x.prk === prk); if (!p) return;
  const o = AI_SKKI[prk] || null, canEdit = AUTH.can('data.edit');
  let blob = null; if (o && o.hasPdf) { try { blob = await impIdbGet(prk); } catch (e) { blob = null; } }
  const url = blob ? URL.createObjectURL(blob) : (o && o.url ? o.url : '');
  openModal(`<div class="modal-head"><div><h3>SKKI · ${esc(prk)}</h3><div class="sub">${esc(p.uraian)} · ${esc(p.fungsi)}</div></div><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="imp-kpis">${impKpi('Sumber Anggaran / No SKKI', p.skki ? `<span class="sk-no">${esc(p.skki)}</span>` : '<span class="muted">belum ada</span>')}${impKpi('Nilai AI', impRp(p.nilaiAI))}${impKpi('Tanggal SKKI', p.skkiTgl ? esc(p.skkiTgl) : '–')}${impKpi('Berkas PDF', o ? `<span class="sk-file">${esc(o.file)}</span><span class="muted small"> · ${fmt.date(new Date(o.at))}</span>` : '<span class="muted">data bawaan, belum ada PDF</span>')}</div>
    <div class="sk-diff small" style="margin-bottom:10px"><div><span class="muted">Terkontrak</span> ${impRp(p.terkontrak)} · <span class="muted">Proyeksi</span> ${p.proyeksi ? fmt.num(p.proyeksi) : 0} · <span class="muted">Sisa AI</span> <b class="${p.sisaAI < 0 ? 'c-red' : ''}">${fmt.num(p.sisaAI)}</b> · <span class="muted">Sisa AI (Proyeksi)</span> <b class="${p.sisaProyeksi < 0 ? 'c-red' : ''}">${fmt.num(p.sisaProyeksi)}</b></div></div>
    ${url ? `<iframe class="sk-pdf" src="${url}" title="SKKI ${esc(prk)}"></iframe>` : `<div class="empty">${o ? 'Berkas PDF SKKI tidak tersedia di perangkat ini (hanya datanya); PDF yang diunggah setelah sinkronisasi server aktif akan tampil di semua perangkat.' : 'Belum ada berkas SKKI (PDF) yang diunggah untuk PRK ini.'}</div>`}
    <div class="modal-foot">${url ? `<a class="btn btn-outline" href="${url}" target="_blank" rel="noopener">${icon('file')} Buka di tab baru</a>` : ''}${canEdit ? `<button class="btn btn-primary" type="button" id="skUp">${icon('arrowUp')} ${o || p.skki ? 'Unggah SKKI baru / perbarui' : 'Unggah SKKI (PDF)'}</button>` : '<button class="btn btn-outline" type="button" data-close>Tutup</button>'}</div>`, root => {
    root.querySelector('.modal').classList.add('modal-import');
    const b = root.querySelector('#skUp'); if (b) b.addEventListener('click', () => { closeModal(); aiOpenSkki(prk); });
  });
}

/* ======================= KINERJA: template Excel ======================= */
function kxBuildTemplateSheets() {
  const D = KIN.data, months = KX_MONTHS.map(m => m[0].toUpperCase() + m.slice(1));
  const blocks = ['TARGET', 'REALISASI', 'PENCAPAIAN', 'NILAI 100', 'NILAI 110'];
  const level = (u, k) => !k.parent ? 1 : (u.kpi.find(x => x.no === k.parent) || {}).parent ? 3 : 2;
  return D.units.map(u => {
    const head = ['NO', 'INDIKATOR KINERJA', 'POLARITAS', 'FORMULA', 'SATUAN', 'BOBOT'];
    blocks.forEach(b => { head.push(b); for (let i = 1; i < 12; i++) head.push(''); });
    head.push('KET');
    const mrow = ['', '', '', '', '', '']; blocks.forEach(() => mrow.push(...months)); mrow.push('');
    const pad12 = arr => KX_MONTHS.map((_, i) => (arr && arr[i] != null ? arr[i] : null));
    const rows = [[], ['', 'LAPORAN PENCAPAIAN KINERJA'], ['', `${u.label} · TAHUN ${D.year} (s.d. ${D.months[D.months.length - 1]})`], [], head, mrow, []];
    u.kpi.forEach(k => {
      const lv = level(u, k);
      const name = lv === 1 ? k.name : lv === 2 ? `${k.no.slice(k.parent.length)}. ${k.name}` : `- ${k.name}`;
      const row = [lv === 1 ? Number(k.no) : '', name, k.polarity === 'max' ? 3 : k.polarity === 'min' ? 1 : k.polarity === 'range' ? 2 : '', '', k.satuan || '', k.bobot == null ? '' : k.bobot];
      row.push(...pad12(k.target), ...pad12(k.realisasi), ...pad12(k.pencapaian), ...KX_MONTHS.map(() => null), ...pad12(k.nilai100), '');
      rows.push(row);
    });
    const nkoRow = ['', 'NKO', '', '', '', '']; blocks.forEach(b => nkoRow.push(...(b === 'NILAI 110' ? pad12(u.nko) : KX_MONTHS.map(() => null))));
    rows.push(nkoRow);
    return { name: u.label.toUpperCase().slice(0, 31), rows, cols: [5, 46, 9, 10, 10, 8, ...Array(60).fill(10), 14] };
  });
}
const kxDownloadTemplate = () => xlsxDownload(`Template-Laporan-Kinerja-${KIN.data.year}`, kxBuildTemplateSheets());
async function kxImportParse(file) {
  const parsed = kxParseWorkbook(await file.arrayBuffer(), file.name);
  let last = parsed.lastMonth;
  const months = KX_MONTHS.map(m => m[0].toUpperCase() + m.slice(1));
  const html = `
    <div class="imp-kpis">${impKpi('Unit terbaca', parsed.units.length)}${impKpi('Sheet', parsed.sheets)}${impKpi('Tahun', parsed.year)}${impKpi('NKO UP3 · ' + months[last], (() => { const u = parsed.units.find(x => x.isUP3) || parsed.units[0]; return u.nko[last] == null ? '–' : fmt.dec(u.nko[last], 2); })())}</div>
    <div class="kin-ed-tools" style="margin:10px 0"><label for="kxLast" class="small" style="font-weight:600">Data sampai dengan bulan</label>${selectHtml('kxLast', months.map((m, i) => ({ v: String(i), label: m + ' ' + parsed.year })), String(last), 'select sm')}</div>
    <div class="table-wrap imp-prev"><table><thead><tr><th>Unit</th><th class="num">Indikator</th><th class="num">NKO ${esc(months[last])}</th></tr></thead><tbody>
      ${parsed.units.map(u => `<tr><td><b>${esc(u.label)}</b><span class="sub">sheet "${esc(u.sheet)}"</span></td><td class="num">${u.kpi.length}</td><td class="num"><b>${u.nko[last] == null ? '–' : fmt.dec(u.nko[last], 2)}</b></td></tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin:10px 0 0">Impor akan <b>mengganti seluruh data Kinerja</b> (semua bulan dan unit) dengan isi berkas ini. Data awal bisa dipulihkan lewat Kelola Data.</p>`;
  return { html, warn: parsed.warn, apply: () => {
    const sel = document.getElementById('kxLast'); if (sel) last = Number(sel.value);
    const data = kxToKinData(parsed, last);
    kinReplaceData(data, `Impor ${file.name} (s.d. ${data.months[data.months.length - 1]})`);
    return `Data kinerja diperbarui: ${data.units.length} unit, s.d. ${data.months[data.months.length - 1]} ${data.year}.`;
  } };
}
function kinOpenImport() {
  openImportModal({ title: 'Impor Data Kinerja', sub: 'Laporan Pencapaian Kinerja UP3 & ULP (.xlsx) · satu sheet per unit',
    note: 'Template berisi data kinerja yang tersimpan saat ini dalam format laporan (blok TARGET, REALISASI, PENCAPAIAN, NILAI 110). Lengkapi bulan berikutnya lalu impor kembali.',
    parse: kxImportParse, onTemplate: kxDownloadTemplate });
}
