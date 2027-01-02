/* ============================================================
   MATA — Menu "Data Master" (superadmin / hak master.edit)
   Mengedit data bersama yang disimpan di Netlify Blobs lewat /api/master (js/master-data.js):
     • Profil pengusahaan: organisasi & foto, pegawai, wilayah, jaringan & aset, niaga dokumen, neraca per unit
     • Modul bulanan: Kinerja (KIN.data) dan Anggaran Investasi (impor aktif) disimpan ke master agar semua
       perangkat memakai data yang sama; sumber live (Sistem, Niaga, Padam, Lisdes/MDU) tidak lewat master
     • Riwayat: setiap simpan membuat cadangan; versi lama bisa dipulihkan
   Membutuhkan kunci tulis (MASTER_KEY di Netlify) yang disimpan di browser superadmin.
   ============================================================ */
'use strict';
let mstTab = 'status';
const MST = { draft: null, dirty: false, busy: false, status: null, statusAt: 0, hist: null, histName: 'profil', histAt: 0 };
const MST_TABS = [
  { v: 'status', label: 'Status & kunci' }, { v: 'organisasi', label: 'Organisasi & SDM' }, { v: 'wilayah', label: 'Wilayah kerja' },
  { v: 'jaringan', label: 'Jaringan & aset' }, { v: 'niaga', label: 'Niaga & neraca' }, { v: 'modul', label: 'Modul bulanan' }, { v: 'riwayat', label: 'Riwayat' },
];
const MST_PROFIL_KEYS = ['posisiData', 'sdmPosisi', 'org', 'wilayah', 'niaga', 'neraca', 'indukNer', 'jaringan', 'aset'];
const MST_SECTION_LABEL = { profil: 'Profil pengusahaan', kinerja: 'Kinerja', anggaranAi: 'Anggaran Investasi', risiko: 'Manajemen Risiko' };
const mstLabel = n => { if (MST_SECTION_LABEL[n]) return MST_SECTION_LABEL[n]; const m = n.match(/^(kinerja|anggaranAi|risiko)(\d{4})$/); return m ? `${MST_SECTION_LABEL[m[1]]} ${m[2]}` : n; };
/* Skema editor profil per tab: fields = isian tunggal; object = satu baris kolom; table = daftar baris */
const MST_SCHEMA = {
  organisasi: [
    { type: 'fields', label: 'Posisi data SDM', fields: [{ path: 'sdmPosisi', label: 'Posisi data SDM (mis. Juni 2026)' }] },
    { type: 'object', label: 'Manager UP3', path: 'org.manager', cols: [{ k: 'nama', label: 'Nama' }, { k: 'jabatan', label: 'Jabatan' }, { k: 'foto', label: 'Foto', kind: 'foto' }] },
    { type: 'table', label: 'Asman & Team Leader kantor induk', path: 'org.induk', cols: [{ k: 'nama', label: 'Nama' }, { k: 'jabatan', label: 'Jabatan (mis. Asman REN)' }, { k: 'ket', label: 'Bidang' }, { k: 'foto', label: 'Foto', kind: 'foto' }], blank: { nama: '', jabatan: '', ket: '', foto: '' } },
    { type: 'table', label: 'Manager ULP', path: 'org.mulp', cols: [{ k: 'nama', label: 'Nama' }, { k: 'jabatan', label: 'Jabatan (mis. MULP Bula)' }, { k: 'key', label: 'Kode ULP', kind: 'select', opts: ['masohi', 'kairatu', 'piru', 'kobisonta', 'bula'] }, { k: 'foto', label: 'Foto', kind: 'foto' }], blank: { nama: '', jabatan: 'MULP ', key: 'masohi', foto: '' } },
    { type: 'table', label: 'Jumlah pegawai per unit', path: 'org.pegawai', cols: [{ k: 'unit', label: 'Unit' }, { k: 'n', label: 'Pegawai (orang)', kind: 'num' }], blank: { unit: '', n: 0 } },
  ],
  wilayah: [
    { type: 'fields', label: 'Ringkasan wilayah', fields: [{ path: 'wilayah.kabupaten', label: 'Kabupaten', kind: 'num' }, { path: 'wilayah.ulp', label: 'ULP', kind: 'num' }, { path: 'wilayah.kp', label: 'Kantor pelayanan (KP)', kind: 'num' }, { path: 'wilayah.desa', label: 'Jumlah desa', kind: 'num' }, { path: 'wilayah.desaPln', label: 'Desa berlistrik PLN', kind: 'num' }, { path: 'wilayah.rasioElektrifikasi', label: 'Rasio elektrifikasi PLN (%)', kind: 'num' }] },
    { type: 'table', label: 'Desa per kabupaten', path: 'wilayah.perKab', cols: [{ k: 'kab', label: 'Kabupaten' }, { k: 'desa', label: 'Desa', kind: 'num' }, { k: 'pln', label: 'Berlistrik PLN', kind: 'num' }, { k: 'belum', label: 'Belum', kind: 'num' }, { k: 'ltshe', label: 'LTSHE', kind: 'num' }], blank: { kab: '', desa: 0, pln: 0, belum: 0, ltshe: 0 } },
    { type: 'table', label: 'Desa belum berlistrik PLN', path: 'wilayah.desaBelum', cols: [{ k: 'kab', label: 'Kabupaten' }, { k: 'kec', label: 'Kecamatan' }, { k: 'desa', label: 'Desa' }, { k: 'st', label: 'Status', kind: 'select', opts: ['Belum berlistrik', 'LTSHE'] }], blank: { kab: '', kec: '', desa: '', st: 'Belum berlistrik' } },
  ],
  jaringan: [
    { type: 'fields', label: 'Posisi data pengusahaan', fields: [{ path: 'posisiData', label: 'Posisi data dokumen (mis. Mei 2026)' }] },
    { type: 'object', label: 'Jaringan distribusi UP3 (total)', path: 'jaringan', cols: [{ k: 'jtm', label: 'JTM (kms)', kind: 'num' }, { k: 'sutm', label: 'SUTM (kms)', kind: 'num' }, { k: 'sktm', label: 'SKTM (kms)', kind: 'num' }, { k: 'jtr', label: 'JTR (kms)', kind: 'num' }, { k: 'gardu', label: 'Gardu (unit)', kind: 'num' }, { k: 'kva', label: 'Daya gardu (kVA)', kind: 'num' }, { k: 'gh', label: 'Gardu hubung', kind: 'num' }] },
    { type: 'table', label: 'Aset jaringan per ULP', path: 'aset', cols: [{ k: 'ulp', label: 'ULP' }, { k: 'kp', label: 'KP', kind: 'num' }, { k: 'jtm', label: 'JTM (kms)', kind: 'num' }, { k: 'jtr', label: 'JTR (kms)', kind: 'num' }, { k: 'gardu', label: 'Gardu', kind: 'num' }, { k: 'kva', label: 'kVA', kind: 'num' }], blank: { ulp: '', kp: 0, jtm: 0, jtr: 0, gardu: 0, kva: 0 } },
  ],
  niaga: [
    { type: 'object', label: 'Niaga & pelanggan (dokumen; dipakai bila Google Sheets tidak terbaca, prabayar & BPP selalu dari sini)', path: 'niaga', cols: [{ k: 'posisi', label: 'Posisi (mis. Mei 2026)' }, { k: 'pelanggan', label: 'Pelanggan', kind: 'num' }, { k: 'prabayar', label: 'Prabayar', kind: 'num' }, { k: 'pascabayar', label: 'Pascabayar', kind: 'num' }, { k: 'dayaVA', label: 'Daya (VA)', kind: 'num' }, { k: 'penjualanKwh', label: 'Penjualan (kWh/bln)', kind: 'num' }, { k: 'pendapatanRp', label: 'Pendapatan (Rp/bln)', kind: 'num' }, { k: 'bppRpKwh', label: 'BPP (Rp/kWh)', kind: 'num' }, { k: 'tr', label: 'Pelanggan TR', kind: 'num' }, { k: 'tm', label: 'TM', kind: 'num' }, { k: 'tt', label: 'TT', kind: 'num' }] },
    { type: 'table', label: 'Neraca pelanggan per unit (ULP induk & kantor pelayanan)', path: 'neraca', cols: [{ k: 'n', label: 'Unit (mis. KP Waipia)' }, { k: 't', label: 'Jenis', kind: 'select', opts: ['ULP', 'KP'] }, { k: 'induk', label: 'ULP induk (untuk KP)' }, { k: 'p', label: 'Pelanggan', kind: 'num' }, { k: 'd', label: 'Daya (VA)', kind: 'num' }, { k: 'k', label: 'Penjualan (kWh/bln)', kind: 'num' }], blank: { n: '', t: 'KP', induk: '', p: 0, d: 0, k: 0 } },
  ],
};

/* ---------- Draft profil ---------- */
const mstClone = o => JSON.parse(JSON.stringify(o));
function mstDraft() {
  if (MST.draft) return MST.draft;
  const d = {}; MST_PROFIL_KEYS.forEach(k => { if (PROFIL[k] != null) d[k] = mstClone(PROFIL[k]); });
  d.neraca = (d.neraca || []).map(r => ({ ...r, induk: r.t === 'KP' ? ((d.indukNer || {})[r.n] || '') : '' }));
  MST.draft = d; MST.dirty = false; return d;
}
function mstDraftOut() {
  const d = mstClone(MST.draft);
  d.indukNer = {}; d.neraca = (d.neraca || []).map(r => { const { induk, ...rest } = r; if (rest.t === 'KP' && induk) d.indukNer[rest.n] = induk; return rest; });
  return d;
}
const mstGet = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
function mstSet(o, path, v) { const ks = path.split('.'); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null) a[k] = /^\d+$/.test(k) ? [] : {}; a = a[k]; }); a[ks[ks.length - 1]] = v; }
const mstNum = v => { const n = Number(String(v).replace(/\s/g, '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

/* ---------- Render ---------- */
const mstInput = (path, v, col) => {
  if (col.kind === 'select') return `<select data-path="${esc(path)}">${col.opts.map(o => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  if (col.kind === 'foto') return `<div class="mst-foto">${v ? `<img src="${esc(v)}" alt="" width="40" height="40" loading="lazy">` : '<span class="mst-nofoto">–</span>'}<label class="btn btn-outline btn-xs">${icon('arrowUp')} Unggah<input type="file" accept="image/jpeg,image/png,image/webp" data-foto="${esc(path)}" hidden></label>${v ? `<button class="act-btn" type="button" data-foto-clear="${esc(path)}" title="Hapus foto">${icon('x')}</button>` : ''}</div>`;
  if (col.kind === 'num') return `<input type="text" inputmode="decimal" data-path="${esc(path)}" data-kind="num" value="${esc(v == null ? '' : String(v))}">`;
  return `<input type="text" data-path="${esc(path)}" value="${esc(v == null ? '' : v)}">`;
};
function mstGroupHtml(g) {
  const d = mstDraft();
  if (g.type === 'fields') return `<section class="card"><h3 class="mst-h">${esc(g.label)}</h3><div class="mst-fields">${g.fields.map(f => `<div class="field"><label>${esc(f.label)}</label>${mstInput(f.path, mstGet(d, f.path), f)}</div>`).join('')}</div></section>`;
  if (g.type === 'object') { const o = mstGet(d, g.path) || {}; return `<section class="card"><h3 class="mst-h">${esc(g.label)}</h3><div class="mst-fields">${g.cols.map(c => `<div class="field"><label>${esc(c.label)}</label>${mstInput(g.path + '.' + c.k, o[c.k], c)}</div>`).join('')}</div></section>`; }
  const rows = mstGet(d, g.path) || [];
  return `<section class="card"><div class="mst-cardhead"><h3 class="mst-h">${esc(g.label)} <span class="muted small">· ${rows.length} baris</span></h3><button class="btn btn-outline btn-sm" type="button" data-add="${esc(g.path)}">${icon('plus')} Tambah baris</button></div>
    <div class="table-wrap mst-tbl"><table><thead><tr><th style="width:32px">#</th>${g.cols.map(c => `<th>${esc(c.label)}</th>`).join('')}<th style="width:72px"></th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td class="muted">${i + 1}</td>${g.cols.map(c => `<td>${mstInput(`${g.path}.${i}.${c.k}`, r[c.k], c)}</td>`).join('')}<td class="num"><span class="act-btns">${i > 0 ? `<button class="act-btn" type="button" data-move="${esc(g.path)}" data-i="${i}" data-dir="-1" title="Naik">${icon('arrowUp')}</button>` : ''}<button class="act-btn danger" type="button" data-del="${esc(g.path)}" data-i="${i}" title="Hapus baris">${icon('trash')}</button></span></td></tr>`).join('') || `<tr><td colspan="${g.cols.length + 2}" class="empty">Belum ada baris.</td></tr>`}
    </tbody></table></div></section>`;
}
const mstWhen = iso => iso ? new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–';
const mstKb = b => b >= 1048576 ? fmt.dec(b / 1048576, 2) + ' MB' : fmt.dec(b / 1024, 1) + ' KB';
const mstApiNote = () => MASTER.available === false
  ? `<div class="note"><span class="ico">${icon('alert')}</span><div><b>API master tidak tersedia di server ini</b>Data Master hanya aktif di situs Netlify (fungsi <code>/api/master</code>). Di server pengembangan lokal aplikasi memakai data bawaan.</div></div>`
  : MASTER.configured === false ? `<div class="note"><span class="ico">${icon('alert')}</span><div><b>Kunci tulis belum diatur di Netlify</b>Tambahkan variabel lingkungan <code>MASTER_KEY</code> di Netlify (Site configuration → Environment variables), lalu deploy ulang. Tanpa itu master hanya bisa dibaca.</div></div>` : '';

function mstStatusHtml() {
  const S = MST.status, info = MASTER.info || {}, names = Object.keys(info);
  const last = Object.values(info).map(s => s.at).sort().pop();
  return `
    <div class="grid grid-4">
      ${kpiCard({ icon: 'layers', color: MASTER.available === false ? 'red' : MASTER.status === 'ok' ? 'green' : 'amber', label: 'API master', value: `<span class="small-val">${MASTER.available === false ? 'Tidak tersedia' : MASTER.status === 'ok' ? 'Tersambung' : MASTER.status === 'cache' ? 'Cache' : MASTER.status === 'loading' ? 'Memuat…' : 'Gagal'}</span>`, foot: MASTER.error ? esc(MASTER.error) : 'Netlify Blobs · /api/master' })}
      ${kpiCard({ icon: 'crown', color: MASTER.configured ? 'purple' : 'amber', label: 'Kunci tulis', value: `<span class="small-val">${MASTER.configured == null ? '–' : MASTER.configured ? (MASTER.writeKey() ? 'Tersimpan di browser ini' : 'Belum dimasukkan') : 'Belum diatur di Netlify'}</span>`, foot: 'MASTER_KEY (variabel lingkungan Netlify)' })}
      ${kpiCard({ icon: 'box', color: 'blue', label: 'Bagian di master', value: names.length, foot: names.length ? names.map(mstLabel).join(' · ') : 'belum ada · aplikasi memakai data bawaan' })}
      ${kpiCard({ icon: 'clock', color: 'green', label: 'Pembaruan terakhir', value: `<span class="small-val">${esc(mstWhen(last))}</span>`, foot: last ? esc((info[names.sort((a, b) => (info[b].at > info[a].at ? 1 : -1))[0]] || {}).by || '') : 'belum pernah' })}
    </div>
    ${mstApiNote()}
    <div class="grid grid-5-7">
      <section class="card">
        ${cardHead('Kunci tulis master', 'Dimasukkan sekali di browser ini; dikirim sebagai header X-Master-Key saat menyimpan. Hanya superadmin yang perlu mengisinya.')}
        <form id="mstKeyForm" class="mst-fields" autocomplete="off">
          <div class="field"><label for="mstKey">Kunci (MASTER_KEY)</label><input id="mstKey" type="password" value="${esc(MASTER.writeKey())}" placeholder="tempel kunci dari Netlify" autocomplete="new-password"></div>
          <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-primary" type="submit">${icon('check')} Simpan di browser</button><button class="btn btn-outline" type="button" id="mstKeyTest">${icon('refresh')} Uji kunci</button><button class="btn btn-ghost" type="button" id="mstKeyClear">Hapus</button></div>
        </form>
        <p class="small muted" style="margin:10px 0 0">Kunci tidak pernah ditulis ke kode atau ke master; mengganti nilai MASTER_KEY di Netlify (lalu deploy ulang) mencabut semua kunci lama.</p>
      </section>
      <section class="card">
        ${cardHead('Bagian data di master', 'Setiap simpan membuat cadangan; bagian yang dihapus kembali ke data bawaan aplikasi.', `<label class="btn btn-outline btn-sm">${icon('arrowUp')} Impor JSON<input type="file" accept="application/json,.json" id="mstImportJson" hidden></label>`)}
        <div class="table-wrap"><table><thead><tr><th>Bagian</th><th>Diperbarui</th><th>Oleh / catatan</th><th class="num">Ukuran</th><th class="num">Aksi</th></tr></thead><tbody>
          ${names.length ? names.map(n => `<tr><td><b>${esc(mstLabel(n))}</b><span class="sub">${esc(n)}</span></td><td class="nowrap">${esc(mstWhen(info[n].at))}</td><td>${esc(info[n].by || '–')}${info[n].note ? `<span class="sub">${esc(info[n].note)}</span>` : ''}</td><td class="num">${mstKb(info[n].bytes || 0)}</td><td class="num"><span class="act-btns"><button class="act-btn" type="button" data-dl="${esc(n)}" title="Unduh JSON">${icon('download')}</button><button class="act-btn danger" type="button" data-rm="${esc(n)}" title="Hapus dari master">${icon('trash')}</button></span></td></tr>`).join('') : '<tr><td colspan="5" class="empty">Belum ada bagian tersimpan. Isi tab Organisasi, Wilayah, Jaringan, atau Niaga lalu simpan; atau simpan data Kinerja/Anggaran dari tab Modul bulanan.</td></tr>'}
        </tbody></table></div>
        ${S && S.log && S.log.length ? `<h4 class="mst-h" style="margin-top:16px">Catatan perubahan terakhir</h4><ul class="mst-log">${S.log.slice(0, 12).map(l => `<li><span class="nowrap muted">${esc(mstWhen(l.at))}</span> <b>${esc(mstLabel(l.section))}</b> · ${esc(l.kind || 'simpan')}${l.by ? ` · ${esc(l.by)}` : ''}${l.note ? ` · <i>${esc(l.note)}</i>` : ''}</li>`).join('')}</ul>` : ''}
      </section>
    </div>`;
}
function mstProfilTabHtml(tab) {
  const info = (MASTER.info || {}).profil;
  return `<div class="mst-bar"><div><b>Profil pengusahaan</b> <span class="muted small">· ${info ? `master diperbarui ${esc(mstWhen(info.at))}${info.by ? ` oleh ${esc(info.by)}` : ''}` : 'belum ada di master (memakai data bawaan js/profil-data.js)'}${MST.dirty ? ' · <span class="c-amber">ada perubahan belum disimpan</span>' : ''}</span></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><input class="input" id="mstNote" placeholder="Catatan perubahan (mis. Pemutakhiran Desember 2026)" style="min-width:260px"><button class="btn btn-outline" type="button" id="mstDiscard">${icon('undo')} Batalkan</button><button class="btn btn-primary" type="button" id="mstSave" ${MASTER.available === false ? 'disabled' : ''}>${icon('check')} Simpan ke master</button></div></div>
    ${MST_SCHEMA[tab].map(mstGroupHtml).join('')}`;
}
function mstModulHtml() {
  const info = MASTER.info || {};
  const K = typeof KIN !== 'undefined' && KIN.data ? KIN : null, kinSecY = typeof kinSec === 'function' ? kinSec(KIN.year) : 'kinerja', kinMaster = MASTER.has(kinSecY), aiSecY = typeof aiSec === 'function' ? aiSec(AI_Y()) : 'anggaranAi', aiMaster = MASTER.has(aiSecY), risSecY = typeof risSec === 'function' ? risSec(RIS.year) : 'risiko';
  const kinOrigin = K ? (K.origin === 'local' ? 'editan lokal browser ini' : K.origin === 'master' ? 'data master' : 'data bawaan (js/kinerja-data.js)') : '–';
  const ai = typeof AI_IMPORT !== 'undefined' ? AI_IMPORT : null;
  return `
    <div class="grid grid-2">
      <section class="card">
        ${cardHead('Kinerja', 'Sumber: editor & impor Excel di menu Kinerja (tersimpan di browser). Simpan ke master agar semua perangkat memakai data yang sama.')}
        <div class="kv"><span>Data aktif di browser ini</span><b>${esc(kinOrigin)}</b></div>
        <div class="kv"><span>Cakupan</span><b>${K && K.data ? `${esc(String(K.data.year || ''))} · ${K.data.months.length} bulan (s.d. ${esc(K.data.months[K.data.months.length - 1] || '–')}) · ${K.data.units.length} unit` : '–'}</b></div>
        <div class="kv"><span>Di master</span><b>${kinMaster ? `ada · ${esc(mstWhen(info[kinSecY].at))}${info[kinSecY].by ? ` · ${esc(info[kinSecY].by)}` : ''}` : 'belum ada'}</b></div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-primary" type="button" data-mod="kin-save" ${!K || MASTER.available === false ? 'disabled' : ''}>${icon('check')} Simpan data aktif ke master</button><a class="btn btn-outline" href="#/kinerja">${icon('activity')} Buka Kinerja</a>${kinMaster ? `<button class="btn btn-ghost" type="button" data-mod="kin-use">${icon('refresh')} Pakai master di browser ini</button><button class="btn btn-ghost" type="button" data-rm="kinerja">${icon('trash')} Hapus dari master</button>` : ''}</div>
        <p class="small muted" style="margin:10px 0 0">Alur bulanan: tambah bulan & isi nilai di menu Kinerja (atau impor Excel), periksa, lalu simpan ke master di sini. "Pakai master" membuang editan lokal browser ini.</p>
      </section>
      <section class="card">
        ${cardHead('Anggaran Investasi', 'Sumber: impor Excel (Rincian Pekerjaan + Ringkasan PRK) di menu Anggaran. Simpan impor aktif ke master.')}
        <div class="kv"><span>Impor aktif di browser ini</span><b>${ai ? `${esc(ai.file || ai.sumber)} · ${ai.kontrak.length} pekerjaan · ${ai.prk.length} PRK` : 'tidak ada (memakai ' + (aiMaster ? 'data master' : 'LKAI bawaan') + ')'}</b></div>
        <div class="kv"><span>Di master</span><b>${aiMaster ? `ada · ${esc(mstWhen(info[aiSecY].at))}${info[aiSecY].by ? ` · ${esc(info[aiSecY].by)}` : ''}` : 'belum ada'}</b></div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-primary" type="button" data-mod="ai-save" ${!ai || MASTER.available === false ? 'disabled' : ''}>${icon('check')} Simpan impor aktif ke master</button><a class="btn btn-outline" href="#/anggaran?view=ai">${icon('wallet')} Buka Anggaran</a>${aiMaster ? `<button class="btn btn-ghost" type="button" data-mod="ai-use">${icon('refresh')} Pakai master di browser ini</button><button class="btn btn-ghost" type="button" data-rm="anggaranAi">${icon('trash')} Hapus dari master</button>` : ''}</div>
        <div class="kv"><span>Edit/hapus pekerjaan & SKKI di master</span><b>${MASTER.has('anggaranAiEdit') ? `ada · ${esc(mstWhen(info.anggaranAiEdit.at))}${info.anggaranAiEdit.by ? ` · ${esc(info.anggaranAiEdit.by)}` : ''}` : 'belum ada'}${typeof aiSyncDirty === 'function' && aiSyncDirty() ? ' · <span class="c-amber">ada perubahan lokal belum terkirim</span>' : ''}</b></div>
        ${typeof aiSyncDirty === 'function' && aiSyncDirty() ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-outline btn-sm" type="button" data-mod="ai-push" ${MASTER.available === false ? 'disabled' : ''}>${icon('arrowUp')} Kirim perubahan lokal ke master</button></div>` : ''}
        <p class="small muted" style="margin:10px 0 0">Superadmin dengan kunci tulis: setiap edit/hapus pekerjaan, unggahan SKKI (data + PDF), dan impor Excel otomatis terkirim ke master dan tampil di semua perangkat. Tanpa kunci, perubahan hanya tersimpan di browser ini.</p>
      </section>
    </div>
    <section class="card">
      ${cardHead('Manajemen Risiko', 'Sumber: Risk Register, konteks, dan pemantauan bulanan KRI/perlakuan di menu Manajemen Risiko (tersimpan di browser).')}
      <div class="kv"><span>Data aktif di browser ini</span><b>${typeof RIS !== 'undefined' ? esc(RIS.origin === 'local' ? 'editan lokal browser ini' : RIS.origin === 'master' ? 'data master' : 'data bawaan (js/risiko-data.js)') : '–'}</b></div>
      <div class="kv"><span>Cakupan</span><b>${typeof RIS !== 'undefined' && RIS.data ? `${esc(String(RIS.data.year))} · ${RIS.data.risks.length} risiko · ${Object.keys(RIS.data.bulanan || {}).length} bulan pemantauan` : '–'}</b></div>
      <div class="kv"><span>Di master</span><b>${MASTER.has(risSecY) ? `ada · ${esc(mstWhen(info[risSecY].at))}${info[risSecY].by ? ` · ${esc(info[risSecY].by)}` : ''}` : 'belum ada'}</b></div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-primary" type="button" data-mod="ris-save" ${typeof RIS === 'undefined' || MASTER.available === false ? 'disabled' : ''}>${icon('check')} Simpan data aktif ke master</button><a class="btn btn-outline" href="#/risiko">${icon('shield')} Buka Manajemen Risiko</a>${MASTER.has('risiko') ? `<button class="btn btn-ghost" type="button" data-mod="ris-use">${icon('refresh')} Pakai master di browser ini</button><button class="btn btn-ghost" type="button" data-rm="risiko">${icon('trash')} Hapus dari master</button>` : ''}</div>
    </section>
    <section class="card">
      ${cardHead('Modul dengan sumber live (tidak lewat master)', 'Diperbarui langsung di sumbernya; MATA membacanya saat halaman dibuka.')}
      <div class="table-wrap"><table><thead><tr><th>Modul</th><th>Sumber</th><th>Cara memperbarui</th></tr></thead><tbody>
        <tr><td><b>Sistem</b></td><td>Google Sheets Neraca Daya & HOP BBM</td><td>Isi tab bulan berjalan di sheet; aplikasi menarik per gid</td></tr>
        <tr><td><b>Niaga & Pelanggan</b></td><td>Google Sheets Laporan 309 (tab RAW 309 DOWNLOAD)</td><td>Tempel laporan 309 bulan baru di tab RAW</td></tr>
        <tr><td><b>Pantau Padam</b></td><td>API UP3 Masohi (proxy Netlify, PP_USER/PP_PASS)</td><td>Otomatis dari sistem sumber</td></tr>
        <tr><td><b>Lisdes & Material MDU</b></td><td>Firestore UPPK Maluku & Lisdes Monitor</td><td>Otomatis; kunci API diatur di menu Lisdes</td></tr>
        <tr><td><b>Pengguna & Role</b></td><td>Browser (localStorage)</td><td>Menu Pengguna & Role</td></tr>
      </tbody></table></div>
    </section>`;
}
function mstRiwayatHtml() {
  const names = [...new Set(['profil', 'kinerja', 'anggaranAi', 'risiko', ...Object.keys(MASTER.info || {})])].sort((a, b) => mstLabel(a).localeCompare(mstLabel(b)));
  const H = MST.hist;
  return `<section class="card">
    ${cardHead('Riwayat versi', 'Setiap simpan menyimpan versi sebelumnya (maks 24 per bagian). Pulihkan mengembalikan versi itu sebagai data aktif.', `<select class="input" id="mstHistName">${names.map(n => `<option value="${esc(n)}"${n === MST.histName ? ' selected' : ''}>${esc(mstLabel(n))}</option>`).join('')}</select><button class="btn btn-outline btn-sm" type="button" id="mstHistReload">${icon('refresh')} Muat</button>`)}
    ${H == null ? '<div class="empty">Memuat riwayat…</div>' : H.error ? `<div class="empty">${esc(H.error)}</div>` : !H.riwayat.length ? '<div class="empty">Belum ada versi sebelumnya untuk bagian ini.</div>' : `<div class="table-wrap"><table><thead><tr><th>Versi (dibuat)</th><th>Oleh / catatan</th><th class="num">Ukuran</th><th class="num">Aksi</th></tr></thead><tbody>${H.riwayat.map(r => `<tr><td class="nowrap">${esc(mstWhen(r.at))}</td><td>${esc(r.by || '–')}${r.note ? `<span class="sub">${esc(r.note)}</span>` : ''}</td><td class="num">${mstKb(r.bytes || 0)}</td><td class="num"><button class="btn btn-outline btn-xs" type="button" data-restore="${esc(r.ts)}">${icon('undo')} Pulihkan</button></td></tr>`).join('')}</tbody></table></div>`}
  </section>`;
}

/* ---------- Halaman ---------- */
function pageMaster(root) {
  const tabs = chips('mstTab', MST_TABS, mstTab);
  const body = mstTab === 'status' ? mstStatusHtml() : mstTab === 'modul' ? mstModulHtml() : mstTab === 'riwayat' ? mstRiwayatHtml() : mstProfilTabHtml(mstTab);
  root.innerHTML = `${pageHead('Data Master', 'Basis data bersama untuk profil pengusahaan, pegawai, aset jaringan, dan pembaruan bulanan modul · tersimpan di Netlify, dibaca semua perangkat.', tabs)}${body}`;
  root.querySelector('[data-chips="mstTab"]').addEventListener('chipchange', e => { mstTab = e.detail; navigate({ soft: true }); });
  const rerender = () => navigate({ soft: true });
  const guard = async (btn, fn, okMsg) => { if (MST.busy) return; MST.busy = true; if (btn) { btn.disabled = true; btn.classList.add('loading'); } try { const r = await fn(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); rerender(); } catch (e) { toast(e.message || String(e), true); if (btn) { btn.disabled = false; btn.classList.remove('loading'); } } finally { MST.busy = false; } };

  if (mstTab === 'status') {
    if (!MST.status || Date.now() - MST.statusAt > 30000) { MST.statusAt = Date.now(); masterStatus().then(s => { MST.status = s; MASTER.configured = !!s.configured; if (mstTab === 'status') rerender(); }).catch(() => { MST.status = { log: [] }; }); }
    root.querySelector('#mstKeyForm').addEventListener('submit', e => { e.preventDefault(); MASTER.setWriteKey(root.querySelector('#mstKey').value.trim()); toast('Kunci disimpan di browser ini.'); rerender(); });
    root.querySelector('#mstKeyClear').addEventListener('click', () => { MASTER.setWriteKey(''); toast('Kunci dihapus dari browser ini.'); rerender(); });
    root.querySelector('#mstKeyTest').addEventListener('click', e => guard(e.currentTarget, async () => { MASTER.setWriteKey(root.querySelector('#mstKey').value.trim()); if (!MASTER.writeKey()) throw new Error('Isi kunci dulu.'); await masterRequest('POST', '/' + 'uji-kunci/pulihkan', { ts: '-' }).catch(err => { if (/Kunci master salah|belum diatur/.test(err.message)) throw err; }); }, 'Kunci diterima server.'));
    root.querySelector('#mstImportJson').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return; if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `JSON master · ${f.name}`);
      try { const j = JSON.parse(await f.text()); const name = j && j.name && j.data ? j.name : prompt('Nama bagian untuk JSON ini (profil, kinerja, anggaranAi):', 'profil'); if (!name) return; const data = j && j.name && j.data ? j.data : j; if (!confirm(`Simpan isi ${f.name} sebagai bagian "${name}" di master?`)) return; await guard(null, () => masterSave(name, data, `Impor ${f.name}`), `Bagian ${mstLabel(name)} disimpan ke master.`); } catch (err) { toast('JSON tidak valid: ' + err.message, true); }
      e.target.value = '';
    });
  }
  if (mstTab === 'riwayat') {
    if (MST.hist == null || Date.now() - MST.histAt > 1000) { MST.histAt = Date.now(); masterHistory(MST.histName).then(h => { MST.hist = h; if (mstTab === 'riwayat') rerender(); }).catch(err => { MST.hist = { error: err.message }; if (mstTab === 'riwayat') rerender(); }); }
    root.querySelector('#mstHistName').addEventListener('change', e => { MST.histName = e.target.value; MST.hist = null; rerender(); });
    root.querySelector('#mstHistReload').addEventListener('click', () => { MST.hist = null; rerender(); });
    root.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', () => { if (!confirm(`Pulihkan ${mstLabel(MST.histName)} ke versi ini? Versi aktif sekarang ikut dicadangkan.`)) return; guard(b, async () => { await masterRestore(MST.histName, b.dataset.restore); MST.hist = null; MST.draft = null; if (MST.histName === 'kinerja' && typeof kinApplyMaster === 'function') kinApplyMaster(true); if (MST.histName === 'risiko' && typeof risApplyMaster === 'function') risApplyMaster(true); }, 'Versi dipulihkan.'); }));
  }
  if (mstTab === 'modul') {
    root.querySelectorAll('[data-mod]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.mod;
      if (a === 'ris-save') guard(b, () => masterSave(risSec(RIS.year), RIS.data, `Risiko ${RIS.data.year} · ${Object.keys(RIS.data.bulanan || {}).length} bulan pemantauan`).then(() => { localStorage.removeItem(risLsKey(RIS.year)); risApplyMaster(true); }), 'Profil risiko disimpan ke master dan dipakai di browser ini.');
      if (a === 'ris-use') { localStorage.removeItem(risLsKey(RIS.year)); risApplyMaster(true); toast('Memakai profil risiko dari master.'); navigate({ soft: true }); }
      if (a === 'kin-save') guard(b, () => masterSave(kinSec(KIN.year), KIN.data, `Kinerja ${KIN.data.year} s.d. ${KIN.data.months[KIN.data.months.length - 1]}`).then(() => { localStorage.removeItem(kinLsKey(KIN.year)); kinApplyMaster(true); }), 'Data kinerja disimpan ke master dan dipakai di browser ini.');
      if (a === 'kin-use') { if (!confirm('Buang editan kinerja lokal di browser ini dan pakai data master?')) return; localStorage.removeItem(kinLsKey(KIN.year)); kinApplyMaster(true); toast('Browser ini memakai data kinerja master.'); rerender(); }
      if (a === 'ai-save') guard(b, () => masterSave(aiSec(AI_IMPORT.tahun || AI_Y()), AI_IMPORT, `Anggaran Investasi ${AI_IMPORT.tahun || ''} ${AI_IMPORT.file || ''}`).then(() => { aiClearImport(); }), 'Impor anggaran disimpan ke master dan dipakai di browser ini.');
      if (a === 'ai-use') { if (!confirm('Buang impor dan perubahan anggaran lokal di browser ini dan pakai data master?')) return; aiClearImport(); if (typeof aiApplyMaster === 'function') aiApplyMaster(true); toast('Browser ini memakai data anggaran master.'); rerender(); }
      if (a === 'ai-push') guard(b, () => { if (!MASTER.writeKey()) throw new Error('Isi kunci master dulu (tab Status → Kunci tulis).'); if (typeof aiSyncPush !== 'function') throw new Error('Modul sinkron anggaran belum dimuat.'); AI_SYNC.pushedAt = AI_SYNC.pushedAt || 0; return aiSyncPush().then(ok => { if (!ok) throw new Error('Pengiriman gagal; coba lagi.'); }); }, 'Perubahan anggaran lokal terkirim ke master.');
    }));
  }
  root.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { const n = b.dataset.rm; if (!confirm(`Hapus bagian "${mstLabel(n)}" dari master? Aplikasi kembali memakai data bawaan; versi terakhir tetap ada di Riwayat.`)) return; guard(b, async () => { await masterDelete(n); if (n === 'profil') { MST.draft = null; location.reload(); } if (n === 'kinerja' && typeof kinApplyMaster === 'function') kinApplyMaster(true); if (n === 'risiko' && typeof risApplyMaster === 'function') risApplyMaster(true); }, `Bagian ${mstLabel(n)} dihapus dari master.`); }));
  root.querySelectorAll('[data-dl]').forEach(b => b.addEventListener('click', () => { const n = b.dataset.dl; const blob = new Blob([JSON.stringify({ name: n, exportedAt: new Date().toISOString(), info: MASTER.info[n], data: MASTER.get(n) }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `master-${n}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }));

  if (MST_SCHEMA[mstTab]) {
    const d = mstDraft();
    root.querySelectorAll('[data-path]').forEach(el => el.addEventListener('input', () => { mstSet(d, el.dataset.path, el.dataset.kind === 'num' ? mstNum(el.value) : el.value); MST.dirty = true; }));
    root.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => { const g = MST_SCHEMA[mstTab].find(x => x.path === b.dataset.add); const arr = mstGet(d, g.path) || []; arr.push(mstClone(g.blank)); mstSet(d, g.path, arr); MST.dirty = true; rerender(); }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { const arr = mstGet(d, b.dataset.del); arr.splice(+b.dataset.i, 1); MST.dirty = true; rerender(); }));
    root.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => { const arr = mstGet(d, b.dataset.move), i = +b.dataset.i, j = i + (+b.dataset.dir); if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; MST.dirty = true; rerender(); }));
    root.querySelectorAll('[data-foto]').forEach(inp => inp.addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const btn = inp.closest('label'); await guard(btn, async () => { const url = await masterUploadFoto(f); mstSet(d, inp.dataset.foto, url); MST.dirty = true; }, 'Foto diunggah. Jangan lupa Simpan ke master.'); }));
    root.querySelectorAll('[data-foto-clear]').forEach(b => b.addEventListener('click', () => { mstSet(d, b.dataset.fotoClear, ''); MST.dirty = true; rerender(); }));
    root.querySelector('#mstDiscard').addEventListener('click', () => { if (MST.dirty && !confirm('Buang semua perubahan yang belum disimpan?')) return; MST.draft = null; rerender(); });
    root.querySelector('#mstSave').addEventListener('click', e => guard(e.currentTarget, async () => { const note = root.querySelector('#mstNote').value.trim(); await masterSave('profil', mstDraftOut(), note); MST.draft = null; MST.dirty = false; }, 'Profil pengusahaan disimpan ke master. Halaman Profil & landing memakainya saat dibuka.'));
  }
  const off = () => navigate({ soft: true });
  const onUpd = e => { if (e.detail && e.detail.changed && !MST.dirty) off(); };
  document.addEventListener('master:update', onUpd);
  return { teardown: () => document.removeEventListener('master:update', onUpd), export: () => ({ name: 'Data-Master-Bagian', headers: ['Bagian', 'Diperbarui', 'Oleh', 'Catatan', 'Ukuran (byte)'], rows: Object.entries(MASTER.info || {}).map(([n, i]) => [mstLabel(n), i.at, i.by || '', i.note || '', i.bytes || 0]) }) };
}
