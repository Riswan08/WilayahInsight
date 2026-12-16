/* ============================================================
   Wilayah Insight — Impor & Ekspor data (modal unggah + template)
   - openImportModal(cfg): modal "Impor Data" dengan area seret-lepas, tombol
     "Unduh Template" dan "Impor Data" (CSV/XLS/XLSX, maks 10 MB).
   - Anggaran Investasi: template & ekspor XLSX (Rincian Pekerjaan + Ringkasan PRK),
     pembaca berkas impor -> AI_IMPORT (localStorage) yang menggantikan data LKAI
     bawaan; ringkasan per PRK dihitung ulang dari rincian (aiPrkAll).
   - Kinerja: template XLSX dalam format "Laporan Pencapaian Kinerja" yang dibaca
     kembali oleh kinerja-xlsx.js.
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
/* cfg: { title, sub, note, parse: async(file) => { html, warn[], apply() -> pesan }, onTemplate() } */
function openImportModal(cfg) {
  let parsed = null;
  openModal(`<div class="modal-head"><div><h3>${esc(cfg.title || 'Impor Data')}</h3>${cfg.sub ? `<div class="sub">${cfg.sub}</div>` : ''}</div><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="dropzone" id="impDrop" tabindex="0" role="button" aria-label="Pilih berkas untuk diunggah">
      <div class="dz-art" aria-hidden="true">${icon('arrowUp')}</div>
      <h4 id="impDzTitle">Unggah File</h4>
      <p id="impDzText">Unggah file Anda dengan meletakkannya di sini atau <b class="c-green">klik</b> untuk mencari file di perangkat Anda.</p>
      <p class="small muted" id="impDzHint">Format yang diizinkan: CSV, XLS, XLSX (Maks. ${IMP_MAX_MB}MB)</p>
      <input type="file" id="impFile" accept=".csv,.xls,.xlsx,.xlsm,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
    </div>
    <div id="impPrev"></div>
    ${cfg.note ? `<p class="small muted" style="margin:10px 0 0">${cfg.note}</p>` : ''}
    <div class="modal-foot"><button class="btn btn-outline" type="button" id="impTpl">${icon('download')} Unduh Template</button><button class="btn btn-primary" type="button" id="impGo" disabled>${icon('arrowUp')} Impor Data</button></div>`, root => {
    root.querySelector('.modal').classList.add('modal-import');
    const dz = root.querySelector('#impDrop'), inp = root.querySelector('#impFile'), prev = root.querySelector('#impPrev'), go = root.querySelector('#impGo');
    const fail = msg => { prev.innerHTML = `<div class="imp-err">${icon('alert')}<div style="white-space:pre-wrap">${esc(msg)}</div></div>`; go.disabled = true; parsed = null; };
    const handle = async file => {
      if (!file) return;
      dz.classList.add('has-file');
      root.querySelector('#impDzTitle').textContent = file.name;
      root.querySelector('#impDzText').textContent = `${file.size >= 1048576 ? (file.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(file.size / 1024)) + ' KB'} · klik untuk memilih berkas lain`;
      if (!/\.(csv|xlsx?|xlsm)$/i.test(file.name)) return fail('Format berkas tidak didukung. Gunakan CSV, XLS, atau XLSX.');
      if (file.size > IMP_MAX_MB * 1048576) return fail(`Ukuran berkas melebihi ${IMP_MAX_MB} MB.`);
      prev.innerHTML = '<div class="empty">Membaca berkas…</div>'; go.disabled = true; parsed = null;
      try {
        parsed = await cfg.parse(file);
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
    root.querySelector('#impTpl').addEventListener('click', () => { try { cfg.onTemplate(); toast('Template diunduh (XLSX).'); } catch (e) { toast(e.message, true); } });
    go.addEventListener('click', () => { if (!parsed || !parsed.apply) return; let msg; try { msg = parsed.apply(); } catch (e) { return fail(e.message); } closeModal(); if (msg) toast(msg); });
  });
}
const impKpi = (label, val) => `<div class="imp-kpi"><small>${label}</small><b>${val}</b></div>`;

/* ======================= ANGGARAN INVESTASI ======================= */
const AI_IMPORT_KEY = 'wilayah-ai-import-v1';
let AI_IMPORT = (() => { try { const x = JSON.parse(localStorage.getItem(AI_IMPORT_KEY)); return x && Array.isArray(x.kontrak) && Array.isArray(x.prk) ? x : null; } catch (e) { return null; } })();
function aiImportSave() { try { if (AI_IMPORT) localStorage.setItem(AI_IMPORT_KEY, JSON.stringify(AI_IMPORT)); else localStorage.removeItem(AI_IMPORT_KEY); } catch (e) { toast('Data impor terlalu besar untuk disimpan di browser ini.', true); } }
/* Data dasar aktif: hasil impor (bila ada) atau LKAI bawaan */
const aiBase = () => AI_IMPORT || AI_LKAI;

const AI_COLS = ['Status', 'No PRK', 'Fungsi', 'Uraian Pekerjaan', 'Nomor Kontrak', 'Nilai Kontrak', 'Tgl Kontrak', 'Tgl Selesai Kontrak', 'Pelaksana Pekerjaan', 'Terbayar', 'Sisa AI/Lanjutan', 'Progres Fisik', 'Rencana Selesai', 'Rencana Bayar', 'Luncuran/Murni'];
const AI_COLW = [10, 17, 24, 52, 36, 16, 16, 18, 38, 16, 16, 22, 16, 18, 14];
const AI_PRK_COLS = ['No', 'Status', 'No PRK', 'Fungsi', 'Uraian PRK', 'Nilai AI', 'Terbayar', 'Lanjutan 2027'];
const AI_ALIAS = {
  status: ['status'], prk: ['no prk', 'prk', 'kode prk', 'nomor prk'], fungsi: ['fungsi'],
  uraian: ['uraian pekerjaan', 'uraian', 'pekerjaan', 'nama pekerjaan'], kontrak: ['nomor kontrak', 'no kontrak', 'kontrak', 'no spk'],
  nilai: ['nilai kontrak', 'nilai', 'nilai spk'], tglKontrak: ['tgl kontrak', 'tanggal kontrak'], tglSelesai: ['tgl selesai kontrak', 'tgl selesai', 'tanggal selesai', 'tanggal selesai kontrak'],
  pelaksana: ['pelaksana pekerjaan', 'pelaksana', 'vendor', 'penyedia'], aki: ['terbayar', 'aki', 'terbayar aki', 'nilai aki'], sisa: ['sisa ai lanjutan', 'sisa', 'sisa ai', 'sisa lanjutan'],
  progres: ['progres fisik', 'progres', 'progress', 'progress fisik'], rencSelesai: ['rencana selesai'], rencBayar: ['rencana bayar', 'renbar'], jenis: ['luncuran murni', 'jenis', 'luncuran'],
};
const AI_PRK_ALIAS = {
  no: ['no', 'nomor'], status: ['status'], prk: ['no prk', 'prk', 'kode prk', 'nomor prk'], fungsi: ['fungsi'], uraian: ['uraian prk', 'uraian', 'uraian pekerjaan', 'nama prk'],
  nilaiAI: ['nilai ai', 'anggaran investasi', 'nilai anggaran investasi', 'pagu'], terbayar: ['terbayar'], lanjutan2027: ['lanjutan 2027', 'lanjutan', 'luncuran 2027'],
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
    const ringkas = { name: 'Ringkasan PRK', cols: [5, 10, 17, 26, 44, 16, 16, 12, 14, 16, 16, 12, 14, 16, 10],
      rows: [['No', 'Status', 'No PRK', 'Fungsi', 'Uraian PRK', 'Nilai AI', 'Terkontrak', '% Terkontrak', 'Sisa AI', 'Nilai AKI', 'Terbayar', '% Terbayar', 'Sisa AKI', 'Lanjutan 2027', 'Jumlah Kontrak'],
        ...P.map(p => [p.no, p.status, p.prk, p.fungsi, p.uraian, p.nilaiAI, p.terkontrak, pct(p.terkontrak, p.nilaiAI), p.sisaAI, p.nilaiAKI, p.terbayar, pct(p.terbayar, p.nilaiAKI), p.sisaAKI, p.lanjutan2027, K.filter(k => k.prk === p.prk && !k.pajak).length])] };
    return [ringkas, rincian];
  }
  const ringkas = { name: 'Ringkasan PRK', cols: [5, 10, 17, 26, 44, 16, 16, 16], rows: [AI_PRK_COLS, ...P.map(p => [p.no, p.status, p.prk, p.fungsi, p.uraian, p.nilaiAI, p.terbayar, p.lanjutan2027])] };
  const petunjuk = { name: 'Petunjuk', cols: [110], rows: [
    [`Template impor ${D.judul} · ${D.unit}`],
    ['Sheet "Rincian Pekerjaan": satu baris per pekerjaan/kontrak. Kolom wajib: No PRK, Uraian Pekerjaan, Nilai Kontrak. Baris judul harus tetap ada.'],
    ['  - Status: Lanjutan / Murni.  Luncuran/Murni: Luncuran / Murni.  Baris pajak: isi Uraian dengan "Pajak …" (tanpa nomor kontrak).'],
    ['  - Terbayar = nilai AKI (anggaran kas) yang sudah dibayarkan untuk kontrak itu; Sisa AI/Lanjutan = Nilai Kontrak - Terbayar (boleh dikosongkan, dihitung otomatis).'],
    ['  - Progres Fisik: Progres Fisik 0% / 1%-25% / 26%-50% / 51%-75% / 76%-99%, Pekerjaan Selesai, Proses Pemberkasan, Terbayar, Meluncur 2027. Kosong = belum ada data.'],
    ['  - Angka boleh memakai pemisah ribuan (124.320.393,00). Tanggal boleh teks bebas (8-Mei-25, 22 April 2026).'],
    ['Sheet "Ringkasan PRK": daftar PRK beserta Nilai AI (pagu), Terbayar (realisasi bayar PRK) dan Lanjutan 2027. Sheet ini opsional; bila tidak ada, PRK yang sudah tersimpan tetap dipakai.'],
    ['Nilai Terkontrak, Nilai AKI, Sisa AI, dan Sisa AKI per PRK dihitung otomatis dari sheet Rincian Pekerjaan.'],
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
        nilaiAI: impNum(get(row, prkSheet.col, 'nilaiAI')), terbayar: prkSheet.col.terbayar !== undefined ? impNum(get(row, prkSheet.col, 'terbayar')) : old.terbayar || 0,
        lanjutan2027: prkSheet.col.lanjutan2027 !== undefined ? impNum(get(row, prkSheet.col, 'lanjutan2027')) : old.lanjutan2027 || 0 });
    }
    if (!prk.length) { warn.push('Sheet Ringkasan PRK kosong; daftar PRK yang tersimpan tetap dipakai.'); prk = null; }
  }
  if (!prk) prk = base.prk.map(p => ({ no: p.no, status: p.status, prk: p.prk, fungsi: p.fungsi, uraian: p.uraian, nilaiAI: p.nilaiAI, terbayar: p.terbayar, lanjutan2027: p.lanjutan2027 }));
  const newPrk = [...new Set(kontrak.map(k => k.prk))].filter(p => !prk.some(x => x.prk === p));
  if (newPrk.length) warn.push(`${newPrk.length} PRK di rincian belum ada di Ringkasan PRK (${newPrk.slice(0, 5).join(', ')}${newPrk.length > 5 ? ', …' : ''}); ditambahkan dengan Nilai AI 0. Lengkapi lewat sheet Ringkasan PRK.`);
  kontrak.forEach(k => { if (!k.fungsi) { const p = prk.find(x => x.prk === k.prk); k.fungsi = p ? p.fungsi : 'Lainnya'; } });
  const kerja = kontrak.filter(k => !k.pajak), totNilai = kontrak.reduce((s, k) => s + k.nilai, 0), totAki = kontrak.reduce((s, k) => s + k.aki, 0);
  const html = `
    <div class="imp-kpis">${impKpi('Pekerjaan terbaca', `${kerja.length}<span class="muted small"> + ${kontrak.length - kerja.length} pajak</span>`)}${impKpi('Nilai kontrak', fmt.rp(totNilai))}${impKpi('Terbayar (AKI)', fmt.rp(totAki))}${impKpi('PRK', `${prk.length + newPrk.length}${prkSheet ? '' : '<span class="muted small"> (tersimpan)</span>'}`)}</div>
    <div class="table-wrap imp-prev"><table><thead><tr><th>Uraian Pekerjaan</th><th>PRK</th><th class="num">Nilai Kontrak</th><th class="num">Terbayar</th><th>Progres</th></tr></thead><tbody>
      ${kerja.slice(0, 5).map(k => `<tr><td><b>${esc(k.uraian.slice(0, 70))}${k.uraian.length > 70 ? '…' : ''}</b><span class="sub">${esc(k.kontrak || '—')} · ${esc(k.pelaksana || '—')}</span></td><td>${esc(k.prk)}</td><td class="num">${fmt.num(k.nilai)}</td><td class="num">${fmt.num(k.aki)}</td><td>${esc(k.progres)}</td></tr>`).join('')}
      ${kerja.length > 5 ? `<tr><td colspan="5" class="muted small" style="text-align:center">… dan ${kerja.length - 5} pekerjaan lainnya</td></tr>` : ''}</tbody></table></div>
    <p class="small muted" style="margin:10px 0 0">Impor akan <b>mengganti seluruh rincian pekerjaan</b> dan menghitung ulang ringkasan per PRK. ${skipped ? `${skipped} baris dilewati. ` : ''}Perubahan edit/hapus sebelumnya di browser ini akan dibuang.</p>`;
  return { html, warn, apply: () => {
    AI_IMPORT = { sumber: `Impor ${file.name} (${fmt.date(new Date())})`, judul: base.judul, unit: base.unit, tahun, at: new Date().toISOString(), file: file.name, prk, kontrak };
    AI_EDIT = { edits: {}, deleted: [] }; aiEditSave(); aiImportSave();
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
    <div class="imp-kpis">${impKpi('Unit terbaca', parsed.units.length)}${impKpi('Sheet', parsed.sheets)}${impKpi('Tahun', parsed.year)}${impKpi('NKO UP3 · ' + months[last], (() => { const u = parsed.units.find(x => x.isUP3) || parsed.units[0]; return u.nko[last] == null ? '—' : fmt.dec(u.nko[last], 2); })())}</div>
    <div class="kin-ed-tools" style="margin:10px 0"><label for="kxLast" class="small" style="font-weight:600">Data sampai dengan bulan</label>${selectHtml('kxLast', months.map((m, i) => ({ v: String(i), label: m + ' ' + parsed.year })), String(last), 'select sm')}</div>
    <div class="table-wrap imp-prev"><table><thead><tr><th>Unit</th><th class="num">Indikator</th><th class="num">NKO ${esc(months[last])}</th></tr></thead><tbody>
      ${parsed.units.map(u => `<tr><td><b>${esc(u.label)}</b><span class="sub">sheet "${esc(u.sheet)}"</span></td><td class="num">${u.kpi.length}</td><td class="num"><b>${u.nko[last] == null ? '—' : fmt.dec(u.nko[last], 2)}</b></td></tr>`).join('')}</tbody></table></div>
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
