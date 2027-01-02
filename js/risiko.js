/* ============================================================
   MATA — Modul Manajemen Risiko (js/risiko.js)
   Profil risiko UP3 Masohi (risk register, konteks, peta risiko, kriteria) + pemantauan bulanan KRI & perlakuan.
   • Data: RIS.data = salinan RISIKO_SNAPSHOT (js/risiko-data.js) → ditimpa Data Master bagian 'risiko' → ditimpa
     suntingan lokal (localStorage 'wilayah-risiko-v1'). Pola sama dengan modul Kinerja.
   • KRI bulanan: "batas yang dicapai" diambil dari realisasi sub-indikator Kinerja (kri.kpi = nomor KPI) pada bulan
     terpilih; lampu mengikuti pencapaian Kinerja (≥100 hijau, ≥95 kuning, <95 merah). Nilai & tindak lanjut bisa
     ditimpa manual per bulan (bulanan[YYYY-MM].kri[id]).
   • Perlakuan bulanan: butir perlakuan tiap risiko (perlakuanItems) dengan catatan, status BP/BS/PS, tindak lanjut.
   • Dokumen cetak (cetak-risiko.html): risDocHtml('profil' | 'kri' | 'perlakuan') meniru format resmi
     (PROFIL RISIKO UP3 MASOHI TAHUN 2026 dan PEMANTAUAN KRI PERIODE …). Fungsi dokumen hanya memakai helper lokal
     (rE, rBr, rNum) supaya bisa dipakai tanpa app.js.
   Dipakai: app.html (pages.js → pageRisiko) dan cetak-risiko.html.
   ============================================================ */
'use strict';
const RIS_KEY = 'wilayah-risiko-v1', RIS_UI_KEY = 'wilayah-risiko-ui-v1';
const RIS_MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const RIS = { data: null, origin: 'snapshot', month: null, mapMode: 'inheren', edit: false, filter: 'all', q: '', year: null };
let risView = 'ringkasan';
const risClone = o => JSON.parse(JSON.stringify(o));
const rE = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rBr = s => rE(s).replace(/\n/g, '<br>');
const rHas = v => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
const rNum = (v, d) => { if (!rHas(v)) return '–'; const n = Number(v); const dd = d != null ? d : (n % 1 === 0 ? 0 : 2); return n.toLocaleString('id-ID', { minimumFractionDigits: dd, maximumFractionDigits: dd }); };
const rDash = s => (s == null || String(s).trim() === '' ? '-' : rBr(s));
const risTglLong = iso => { const d = iso ? new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')) : new Date(); return Number.isNaN(d.getTime()) ? String(iso || '') : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); };

/* ---------- data: boot, master, simpan ---------- */
function risNormalize(D) {
  D.year = D.year || RISIKO_SNAPSHOT.year; D.bulanan = D.bulanan || {}; D.konteks = D.konteks || {}; D.kriteria = D.kriteria || risClone(RISIKO_SNAPSHOT.kriteria);
  D.ttd = D.ttd || risClone(RISIKO_SNAPSHOT.ttd); D.company = D.company || RISIKO_SNAPSHOT.company; D.unitLong = D.unitLong || RISIKO_SNAPSHOT.unitLong; D.kota = D.kota || RISIKO_SNAPSHOT.kota;
  D.risks = (D.risks || []).map((k, i) => Object.assign({ kode: String(i + 1).padStart(3, '0'), jenis: 'Risiko', inheren: {}, residu: {}, target: {}, kri: {}, perlakuanItems: [] }, k));
  return D;
}
/* ---------- Data per tahun (filter tahun global, app.js) ----------
   Tahun dasar 2026: kunci RIS_KEY, bagian master "risiko", data bawaan RISIKO_SNAPSHOT. Tahun lain: "RIS_KEY:2027", bagian "risiko2027";
   tanpa data → RIS.data = null (halaman menampilkan keadaan kosong: salin profil tahun lalu / mulai kosong / impor JSON). */
const risOkData = d => !!(d && Array.isArray(d.risks));
const risSec = y => (typeof yearSec === 'function' ? yearSec('risiko', y) : 'risiko');
const risLsKey = y => (typeof yearLs === 'function' ? yearLs(RIS_KEY, y) : RIS_KEY);
function risMasterData(y = RIS.year) { try { const m = typeof MASTER !== 'undefined' ? MASTER.get(risSec(y)) : null; return risOkData(m) ? m : null; } catch (e) { return null; } }
function risLoadYear(y) { // { data, origin } tahun y tanpa mengubah state
  let local = null; try { local = JSON.parse(localStorage.getItem(risLsKey(y))); } catch (e) { local = null; }
  if (risOkData(local)) return { data: local, origin: 'local' };
  const m = risMasterData(y); if (m) return { data: risClone(m), origin: 'master' };
  if (Number(RISIKO_SNAPSHOT.year) === Number(y)) return { data: risClone(RISIKO_SNAPSHOT), origin: 'snapshot' };
  return { data: null, origin: 'none' };
}
const risYears = () => (typeof yearsOf === 'function' ? yearsOf('risiko', RIS_KEY, true, risOkData) : [Number(RISIKO_SNAPSHOT.year)]);
/* Tahun aktif = tahun terakhir yang punya profil (tanpa filter global); berlaku juga di halaman cetak */
function RIS_Y() { const ys = risYears(); return ys[ys.length - 1] || Number(RISIKO_SNAPSHOT.year); }
function risEnsureYear(force) { const y = RIS_Y(); if (!force && RIS.year === y) return false; const r = risLoadYear(y); RIS.year = y; RIS.data = r.data ? risNormalize(r.data) : null; RIS.origin = r.origin; RIS.month = null; return true; }
const risHas = () => risOkData(RIS.data);
const risYearPick = () => (typeof yearPick === 'function' ? yearPick(risYears()) : { y: RIS.year, want: RIS.year, has: risHas(), years: risYears(), fallback: false });
/* Buat profil risiko tahun aktif: salinan profil tahun sebelumnya (risiko, kriteria, konteks; pemantauan bulanan dikosongkan) atau kosong */
function risCreateYear(mode, yNew) {
  const y = Number(yNew) || RIS.year, prevY = risYears().filter(x => x < y).pop();
  const src = mode === 'copy' && prevY ? risLoadYear(prevY).data : null;
  const D = src ? risClone(src) : Object.assign(risClone(RISIKO_SNAPSHOT), { risks: [] });
  D.year = y; D.bulanan = {}; D.updatedAt = Date.now(); D.revisi = src ? `Salinan profil ${prevY}` : 'Baru';
  RIS.year = y; RIS.month = null; RIS.data = risNormalize(D); RIS.origin = 'local';
  return risSave(src ? `Profil risiko ${y} dibuat dari salinan ${prevY}` : `Profil risiko ${y} dibuat kosong`);
}
(function risBoot() {
  try { const ui = JSON.parse(localStorage.getItem(RIS_UI_KEY)); if (ui) { RIS.month = ui.month || null; RIS.mapMode = ui.mapMode || 'inheren'; } } catch (e) { /* abaikan */ }
  risEnsureYear(true);
  document.addEventListener('year:change', () => { if (risEnsureYear()) risEmit(true); });
})();
function risEmit(changed) { try { document.dispatchEvent(new CustomEvent('risiko:update', { detail: { changed: !!changed } })); } catch (e) { /* abaikan */ } }
function risSaveUi() { try { localStorage.setItem(RIS_UI_KEY, JSON.stringify({ month: RIS.month, mapMode: RIS.mapMode })); } catch (e) { /* abaikan */ } }
function risApplyMaster(force) {
  if (!force && RIS.origin === 'local') return false;
  const m = risMasterData(); if (!m) { if (force) { const r = risLoadYear(RIS.year); RIS.data = r.data ? risNormalize(r.data) : null; RIS.origin = r.origin; risEmit(true); } return false; }
  RIS.data = risNormalize(risClone(m)); RIS.origin = 'master'; risEmit(true); return true;
}
/* Superadmin: setiap simpan langsung ditulis ke Data Master (basis data bersama), bukan hanya ke browser ini */
const risIsSuper = () => { try { const s = typeof AUTH !== 'undefined' ? AUTH.session() : null; return !!(s && s.role === 'superadmin'); } catch (e) { return false; } };
const risAutoMaster = () => risIsSuper() && typeof MASTER !== 'undefined' && typeof masterSave === 'function' && MASTER.available !== false && !!MASTER.writeKey();
let risMasterBusy = false;
function risSave(note) {
  RIS.data.updatedAt = Date.now(); RIS.data.lastNote = note || ''; RIS.origin = 'local';
  try { localStorage.setItem(risLsKey(RIS.year), JSON.stringify(RIS.data)); } catch (e) { if (typeof toast === 'function') toast('Penyimpanan lokal penuh; data tidak tersimpan.', true); }
  risEmit(true);
  if (risAutoMaster()) return risPushMaster(note);
  if (risIsSuper() && typeof MASTER !== 'undefined' && MASTER.available !== false && !MASTER.writeKey() && typeof toast === 'function') toast('Tersimpan di browser ini saja: kunci master belum diisi (menu Data Master → Kunci tulis).', true);
  return Promise.resolve(false);
}
function risPushMaster(note) {
  if (risMasterBusy) return Promise.resolve(false);
  risMasterBusy = true; const snap = risClone(RIS.data);
  return masterSave(risSec(RIS.year), snap, note || `Risiko ${snap.year}`).then(() => {
    risMasterBusy = false;
    if ((RIS.data.updatedAt || 0) > (snap.updatedAt || 0)) return risPushMaster(RIS.data.lastNote); // ada simpanan baru selama menunggu
    localStorage.removeItem(risLsKey(RIS.year)); RIS.origin = 'master'; risEmit(false);
    if (typeof toast === 'function') toast('Tersimpan ke Data Master · semua perangkat memakai data ini.');
    return true;
  }).catch(e => { risMasterBusy = false; if (typeof toast === 'function') toast(`Tersimpan lokal; gagal menulis ke Data Master: ${e.message}`, true); return false; });
}
function risResetData() { localStorage.removeItem(risLsKey(RIS.year)); const r = risLoadYear(RIS.year); RIS.data = r.data ? risNormalize(r.data) : null; RIS.origin = r.origin; risEmit(true); }
const risSourceLabel = () => RIS.origin === 'local' ? `Data lokal · diperbarui ${new Date(RIS.data.updatedAt || Date.now()).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}` : RIS.origin === 'master' ? `Data master · ${new Date(((typeof MASTER !== 'undefined' && MASTER.info && MASTER.info.risiko) || {}).at || RIS.data.updatedAt || Date.now()).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}` : `Data awal · Profil Risiko ${RIS.data.year} (${risTglLong(RIS.data.tanggal)})`;

/* ---------- tingkat risiko (matriks 5x5) ---------- */
const risLik = k => RISIKO_MATRIX.kemungkinan.find(x => x.label.toLowerCase() === String(k || '').trim().toLowerCase()) || null;
const risImp = d => RISIKO_MATRIX.dampak.find(x => x.label.toLowerCase() === String(d || '').trim().toLowerCase()) || null;
function risLevel(t) {
  const L = risLik(t && t.k), D = risImp(t && t.d); if (!L || !D) return null;
  const level = RISIKO_MATRIX.grid[L.k][D.k - 1]; const meta = RISIKO_MATRIX.level[level];
  return { level, cell: `${L.k}${D.k}`, code: `${level} (${L.k}${D.k})`, color: meta.color, text: meta.text, rank: meta.rank, L, D };
}
const RIS_LEVELS = ['Ekstrem', 'Sangat Tinggi', 'Tinggi', 'Moderat', 'Rendah'];
function risLevelCounts(field) { const c = { Ekstrem: 0, 'Sangat Tinggi': 0, Tinggi: 0, Moderat: 0, Rendah: 0 }; RIS.data.risks.forEach(k => { const l = risLevel(k[field]); if (l) c[l.level]++; }); return c; }
const risLevelChip = (t, small) => { const l = risLevel(t); return l ? `<span class="ris-lvl${small ? ' sm' : ''}" style="background:${l.color};color:${l.text}" title="Kemungkinan ${rE(l.L.label)} · Dampak ${rE(l.D.label)}">${rE(l.level)} <small>(${l.cell})</small></span>` : '<span class="ris-lvl sm muted">–</span>'; };
const risRiskNo = k => String(parseInt(k.kode, 10) || k.kode || '');

/* ---------- bulan & tautan ke Kinerja ---------- */
function risKin() { try { if (typeof KIN === 'undefined') return null; if (typeof kinEnsureYear === 'function') kinEnsureYear(); if (!KIN.data || !KIN.data.units) return null; const u = KIN.data.units.find(x => x.isUP3) || KIN.data.units[0]; return u ? { months: KIN.data.months, year: KIN.data.year, unit: u } : null; } catch (e) { return null; } }
function risMonths() {
  const K = risKin(); const y = K ? K.year : RIS.data.year; const now = new Date(); const names = K ? K.months : RIS_MONTHS_ID.slice(0, Number(y) === now.getFullYear() ? now.getMonth() + 1 : 12); // tahun berjalan tanpa data Kinerja: hanya s.d. bulan ini
  const list = names.map((nm, i) => ({ key: `${y}-${String(i + 1).padStart(2, '0')}`, label: `${nm} ${y}`, nm, i }));
  Object.keys(RIS.data.bulanan).sort().forEach(key => { if (!list.some(m => m.key === key)) { const mi = Number(key.slice(5, 7)) - 1; list.push({ key, label: `${RIS_MONTHS_ID[mi] || key} ${key.slice(0, 4)}`, nm: RIS_MONTHS_ID[mi] || key, i: null }); } });
  return list;
}
/* Daftar bulan tahun aktif (data sudah per tahun; bulanan lintas tahun dari data lama tetap ditampilkan bila ada) */
function risYearMonths() { const y = String(RIS.year); const all = risMonths(); const ms = all.filter(m => m.key.startsWith(y)); return ms.length ? ms : all; }
function risMonth() { const ms = risYearMonths(); return ms.find(m => m.key === RIS.month) || ms[ms.length - 1]; }
const risMonthData = key => RIS.data.bulanan[key] || { kri: {}, perlakuan: {} };
function risMonthEnsure(key) { const B = RIS.data.bulanan; if (!B[key]) B[key] = { kri: {}, perlakuan: {} }; B[key].kri = B[key].kri || {}; B[key].perlakuan = B[key].perlakuan || {}; return B[key]; }
function risKpi(k) { const K = risKin(); if (!K || !k.kri || !k.kri.kpi) return null; return K.unit.kpi.find(x => String(x.no) === String(k.kri.kpi) && !x.isGroup) || null; }
function risKpiOptions() { const K = risKin(); if (!K) return []; return K.unit.kpi.filter(x => !x.isGroup && /^\d+[a-z]?$/.test(String(x.no))).map(x => ({ v: String(x.no), label: `${x.no} · ${x.name}${x.satuan ? ` (${x.satuan})` : ''}` })); }
function risKriEval(k, mon) {
  const m = mon || risMonth(); const kpi = risKpi(k); const mi = m.i; const md = (risMonthData(m.key).kri || {})[k.id] || {};
  const hasIdx = kpi && mi != null && mi < kpi.realisasi.length;
  const auto = hasIdx && rHas(kpi.realisasi[mi]) ? Number(kpi.realisasi[mi]) : null;
  const manual = md.capai !== undefined && md.capai !== null && md.capai !== '';
  const capai = manual ? Number(md.capai) : auto;
  const pen = hasIdx && rHas(kpi.pencapaian[mi]) ? Number(kpi.pencapaian[mi]) : null;
  const zone = pen == null ? 'none' : pen >= 100 ? 'green' : pen >= 95 ? 'amber' : 'red';
  const autoTL = zone === 'green' ? 'Tidak' : zone === 'none' ? '' : 'Ya';
  const perluTL = md.perluTL || autoTL || 'Tidak';
  const jenis = md.jenis != null && md.jenis !== '' ? md.jenis : (perluTL === 'Ya' ? (zone === 'red' ? 'Responsif' : 'Preventif') : 'N/A');
  const uraian = md.uraian != null && md.uraian !== '' ? md.uraian : (perluTL === 'Ya' ? (k.kri.tindakLanjut && k.kri.tindakLanjut !== 'N/A' ? k.kri.tindakLanjut : 'ADA') : 'N/A');
  return { kpi, mi, auto, manual, capai, pen, zone, target: hasIdx ? kpi.target[mi] : null, satuan: kpi ? kpi.satuan : '', perluTL, jenis, uraian, override: md };
}
function risPerlakuanRows(k, key) {
  const md = risMonthData(key); const rows = md.perlakuan && md.perlakuan[k.id];
  if (rows && rows.length) return rows.map(r => Object.assign({ catatan: '', status: 'BS', perluTL: 'Tidak', tl: '' }, r));
  return (k.perlakuanItems || []).map(u => ({ uraian: u, catatan: '', status: 'BS', perluTL: 'Tidak', tl: '' }));
}
const RIS_ZONE = { green: { label: 'Hijau · aman', cls: 'g' }, amber: { label: 'Kuning · peringatan dini', cls: 'a' }, red: { label: 'Merah · di luar ambang', cls: 'r' }, none: { label: 'Belum ada data', cls: 'n' } };
const risLamp = z => `<span class="ris-lamp ${RIS_ZONE[z].cls}" title="${RIS_ZONE[z].label}"></span>`;
function risMonthStats(mon) {
  const m = mon || risMonth(); const kri = { green: 0, amber: 0, red: 0, none: 0, ya: 0 }, st = { BP: 0, BS: 0, PS: 0, total: 0, ya: 0 };
  RIS.data.risks.forEach(k => { const e = risKriEval(k, m); kri[e.zone]++; if (e.perluTL === 'Ya') kri.ya++; risPerlakuanRows(k, m.key).forEach(r => { st[r.status] = (st[r.status] || 0) + 1; st.total++; if (r.perluTL === 'Ya') st.ya++; }); });
  return { kri, st };
}

/* ---------- peta risiko (dipakai di aplikasi & dokumen) ---------- */
function risMapHtml(field, opts = {}) {
  const cells = {}; RIS.data.risks.forEach(k => { const l = risLevel(k[field]); if (l) (cells[l.cell] = cells[l.cell] || []).push(k); });
  const K = RISIKO_MATRIX.kemungkinan, D = RISIKO_MATRIX.dampak, small = !!opts.small;
  return `<table class="ris-map${small ? ' sm' : ''}" aria-label="Peta risiko ${rE(field)}">
    <tbody>${K.map((L, i) => `<tr>${i === 0 ? `<th class="ris-map-y" rowspan="5"><span>TINGKAT KEMUNGKINAN</span></th>` : ''}<th class="ris-map-l"><b>${rE(L.label)}</b><i>${L.k}</i></th>${D.map(dd => { const level = RISIKO_MATRIX.grid[L.k][dd.k - 1], meta = RISIKO_MATRIX.level[level], ks = cells[`${L.k}${dd.k}`] || []; return `<td style="background:${meta.color}" title="${rE(level)} (${L.k}.${dd.k})"><span class="ris-map-code">${L.k}.${dd.k}</span>${ks.length ? `<span class="ris-map-dots">${ks.map(k => `<b title="${rE(k.id)} · ${rE(k.deskripsi)}">${rE(risRiskNo(k))}</b>`).join('')}</span>` : ''}</td>`; }).join('')}</tr>`).join('')}
    <tr><td></td><td></td>${D.map(dd => `<th class="ris-map-x"><i>${dd.k}</i><b>${rE(dd.label)}</b></th>`).join('')}</tr>
    <tr><td></td><td></td><th class="ris-map-xt" colspan="5">TINGKAT DAMPAK</th></tr></tbody></table>`;
}
const risLegendHtml = () => `<div class="ris-legend">${RIS_LEVELS.map(l => `<span><i style="background:${RISIKO_MATRIX.level[l].color}"></i>${rE(l)}</span>`).join('')}</div>`;

/* ---------- ringkasan bersama (Dashboard MATA & Profil Pengusahaan) ---------- */
const RIS_ZONE_ORDER = { red: 0, amber: 1, none: 2, green: 3 };
function risRingkas(mon) {
  const D = RIS.data, m = mon || risMonth(), S = risMonthStats(m), cI = risLevelCounts('inheren'), cR = risLevelCounts('residu'), cT = risLevelCounts('target');
  const hi = c => c.Ekstrem + c['Sangat Tinggi'] + c.Tinggi;
  const rows = D.risks.map(k => { const e = risKriEval(k, m), rs = risPerlakuanRows(k, m.key); return { k, e, no: risRiskNo(k), lvlI: risLevel(k.inheren), lvlR: risLevel(k.residu), lvlT: risLevel(k.target), ps: rs.filter(r => r.status === 'PS').length, nPerl: rs.length }; });
  const perhatian = [...rows].sort((a, b) => (RIS_ZONE_ORDER[a.e.zone] - RIS_ZONE_ORDER[b.e.zone]) || ((b.lvlR ? b.lvlR.rank : 0) - (a.lvlR ? a.lvlR.rank : 0)));
  return { D, m, S, cI, cR, cT, hiI: hi(cI), hiR: hi(cR), hiT: hi(cT), stPlus: cR['Sangat Tinggi'] + cR.Ekstrem, rows, perhatian };
}
const risDistHtml = (label, c) => `<div class="ris-dist"><b>${rE(label)}</b><div class="ris-dist-bar">${RIS_LEVELS.map(l => c[l] ? `<i style="flex:${c[l]};background:${RISIKO_MATRIX.level[l].color}" title="${rE(l)}: ${c[l]}"></i>` : '').join('')}</div><span>${RIS_LEVELS.filter(l => c[l]).map(l => `${c[l]} ${rE(l)}`).join(' · ') || '–'}</span></div>`;
const risKriTxt = e => e.capai == null ? 'belum ada data' : `${rNum(e.capai)}${e.satuan ? ' ' + rE(e.satuan) : ''}${e.target != null && e.target !== '' ? ` · target ${rNum(e.target)}` : ''}${e.pen != null ? ` · ${rNum(e.pen, 1)}%` : ''}`;
/* Kartu ringkasan untuk Dashboard MATA (butuh helper app.js: cardHead, icon, esc) */
function risDashHtml() {
  risEnsureYear();
  if (!risHas()) return `<section class="card">${typeof cardHead === 'function' ? cardHead('Manajemen Risiko', `Profil risiko tahun ${RIS.year}`, `<a class="btn btn-ghost btn-sm" href="#/risiko?view=ringkasan">Lihat Risiko</a>`) : ''}${typeof yearEmptyInline === 'function' ? yearEmptyInline('manajemen risiko', risYearPick(), 'Buat profil tahun ini di modul Manajemen Risiko.') : ''}</section>`;
  const R = risRingkas(), { D, m, S } = R;
  const zoneCls = S.kri.red ? 'c-red' : S.kri.amber ? 'c-amber' : 'c-green';
  return `<div class="grid grid-8-4">
      <section class="card">
        ${cardHead(`Manajemen Risiko · KRI ${esc(m.label)}`, `Profil Risiko ${esc(D.unit)} ${D.year} · ${D.risks.length} risiko · batas yang dicapai ditarik dari realisasi Kinerja`, `<a class="btn btn-ghost btn-sm" href="#/risiko">Lihat Semua</a>`)}
        <div class="status-tiles" style="margin-top:0">
          <div class="status-tile"><span class="pct c-muted">${R.hiI} inheren Tinggi+</span><b>${D.risks.length}</b><small>Risiko teridentifikasi</small></div>
          <div class="status-tile"><span class="pct ${R.stPlus ? 'c-red' : R.hiR ? 'c-amber' : 'c-green'}">${R.stPlus} sangat tinggi+</span><b>${R.hiR}<span class="small muted">/${D.risks.length}</span></b><small>Residu Tinggi ke atas</small></div>
          <div class="status-tile"><span class="pct ${zoneCls}">${S.kri.amber} kuning · ${S.kri.red} merah</span><b>${S.kri.green}<span class="small muted">/${D.risks.length}</span></b><small>KRI hijau · ${esc(m.nm)}</small></div>
          <div class="status-tile"><span class="pct ${S.st.BP ? 'c-red' : 'c-green'}">${S.st.BS} sebagian · ${S.st.BP} belum</span><b>${S.st.PS}<span class="small muted">/${S.st.total}</span></b><small>Perlakuan tuntas</small></div>
        </div>
        <div class="small muted" style="margin:14px 0 8px"><b>${S.kri.red + S.kri.amber ? `${S.kri.red + S.kri.amber} KRI di luar/menuju ambang` : 'Semua KRI yang terukur aman'}</b> · lampu dari pencapaian Kinerja (≥100% hijau, ≥95% kuning)</div>
        <div class="ranked">${R.perhatian.slice(0, 5).map(r => `<div class="ranked-item"><span class="ranked-thumb" style="background:${r.lvlR ? r.lvlR.color : 'var(--bg-2, #EDF1F7)'};color:${r.lvlR ? r.lvlR.text : 'inherit'};font-weight:800;font-size:12px">${esc(r.no)}</span><div class="ranked-text"><b>${risLamp(r.e.zone)}${esc(r.k.deskripsi)}</b><span>${esc(r.k.kri.nama || '–')} · ${risKriTxt(r.e)}${r.e.perluTL === 'Ya' ? ' · <b class="c-red">perlu TL</b>' : ''}</span></div><span class="ranked-val">${risLevelChip(r.k.residu, true)}</span></div>`).join('')}</div>
      </section>
      <section class="card">
        ${cardHead('Peta Risiko Residu', 'Angka di sel = nomor urut risiko · setelah kontrol eksisting')}
        <div class="ris-map-wrap">${risMapHtml('residu', { small: true })}</div>${risLegendHtml()}
        <div style="margin-top:14px">${risDistHtml('Inheren', R.cI)}${risDistHtml('Residu', R.cR)}${risDistHtml('Target', R.cT)}</div>
      </section>
    </div>`;
}
function risikoListener() {
  const onUpd = () => { if (typeof navigate === 'function') navigate({ soft: true }); };
  document.addEventListener('risiko:update', onUpd);
  return () => document.removeEventListener('risiko:update', onUpd);
}

/* ============================================================
   DOKUMEN CETAK — meniru format resmi
   ============================================================ */
const RIS_PLN_LOGO = `<img class="pln" src="img/brand/pln-logo.png" alt="Logo PLN" width="346" height="494">`; // logo resmi PT PLN (Persero)
const risDocCo = () => `<div class="doc-co">${rE(RIS.data.company)}</div>`;
function risTtdHtml(kind, tanggalHtml) {
  const t = RIS.data.ttd || {}, s = t.setuju || {}, u = t.susun || {};
  const jab = kind === 'profil' ? [s.jabatanProfil || s.jabatan, u.jabatanProfil || u.jabatan] : [s.jabatan, u.jabatan];
  return `${tanggalHtml ? `<div class="doc-tgl">${tanggalHtml}</div>` : ''}<table class="ttd"><tr><td><div class="ttd-h">${kind === 'profil' ? 'Disetujui oleh :' : 'Disetujui Oleh,'}</div><div>${rE(jab[0])}</div><div class="ttd-sp"></div><div class="ttd-nm">${rE(s.nama)}</div></td><td><div class="ttd-h">${kind === 'profil' ? 'Disusun oleh :' : 'Disusun Oleh,'}</div><div>${rE(jab[1])}</div><div class="ttd-sp"></div><div class="ttd-nm">${rE(u.nama)}</div></td></tr></table>`;
}
const risDocTitle = (t, sub) => `<div class="doc-title"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
const risOl = (arr, type) => `<ol class="doc-ol ${type || 'a'}">${(arr || []).map(x => `<li>${rBr(x)}</li>`).join('')}</ol>`;

function risDocCover() {
  const D = RIS.data;
  return `<section class="pg cover"><div class="cover-box">${RIS_PLN_LOGO}<div class="cover-t1">PROFIL RISIKO</div><div class="cover-t2">${rE(D.unitLong).toUpperCase()}<br>TAHUN ${D.year}</div><div class="cover-foot"><b>${rE(D.kota)}</b><br>${rE(D.company)}<br>Tahun ${D.year}</div></div></section>`;
}
function risDocKonteks() {
  const D = RIS.data, K = D.konteks, y = D.year;
  const tbl = (head, rows) => `<table class="doc-tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  return `<section class="pg">${risDocCo()}${risDocTitle('KONTEKS PROFIL RISIKO', `${rE(D.unitLong).toUpperCase()}<br>TAHUN ${y}`)}
    <div class="doc-h">A. KONDISI INTERNAL &amp; EKSTERNAL TAHUN ${y - 1}</div>
    <div class="doc-sub">1. Konteks Internal</div>${risOl(K.internalPrev)}<div class="doc-sub">2. Konteks Eksternal</div>${risOl(K.eksternalPrev)}
    <div class="doc-h">B. KONDISI INTERNAL &amp; EKSTERNAL TAHUN ${y}</div>
    <div class="doc-sub">1. Konteks Internal</div>${risOl(K.internal)}<div class="doc-sub">2. Konteks Eksternal</div>${risOl(K.eksternal)}
    <div class="doc-h">C. SASARAN STRATEGIS TAHUN ${y}</div><div class="doc-p">Sasaran strategis tahun ${y} adalah :</div>${risOl(K.sasaranStrategis, 'n')}
    <div class="doc-h">D. RINCIAN SASARAN TAHUN ${y}</div>
    ${tbl(['NO', 'RINCIAN SASARAN', 'TARGET'], (K.rincianSasaran || []).map((r, i) => `<tr><td class="c">${i + 1}</td><td>${rBr(r.uraian)}</td><td class="c">${rBr(r.target)}</td></tr>`))}
    <div class="doc-h">E1 PEMANGKU KEPENTINGAN (STAKEHOLDER) UTAMA</div>
    ${tbl(['NO', 'STAKEHOLDER UTAMA', 'KAITAN KEPENTINGAN'], (K.stakeholder || []).map((r, i) => `<tr><td class="c">${i + 1}</td><td>${rBr(r.nama)}</td><td>${rBr(r.kaitan)}</td></tr>`))}
    <div class="doc-h">E2 KEBUTUHAN DAN HARAPAN PEMANGKU KEPENTINGAN (STAKEHOLDER) UTAMA</div>
    ${tbl(['NO', 'STAKEHOLDER UTAMA', 'KEPENTINGAN / KEBUTUHAN', 'HARAPAN'], (K.kebutuhan || []).map((r, i) => `<tr><td class="c">${i + 1}</td><td>${rBr(r.nama)}</td><td>${rBr(r.kepentingan)}</td><td>${rBr(r.harapan)}</td></tr>`))}
    <div class="doc-h">F DOKUMEN REFERENSI</div>${risOl(K.referensi, 'n')}
    ${risTtdHtml('profil', `${rE(D.kota)}, ${risTglLong(D.tanggal)}`)}</section>`;
}
function risDocRingkasan() {
  const D = RIS.data, c = risLevelCounts('inheren'), total = D.risks.length;
  const box = (l, n) => `<div class="rk-box" style="background:${RISIKO_MATRIX.level[l].color};color:${RISIKO_MATRIX.level[l].text}"><span>Risiko ${l}</span><b>${n || '-'}</b></div>`;
  const row = k => `<tr><td class="c">${rE(k.id)}</td><td><div class="rk-desc">${rBr(k.deskripsi)}</div><table class="rk-lvl"><tr><td>Tingkat Risiko Residu</td><td>${rE((risLevel(k.residu) || {}).level || '-')}</td></tr><tr><td>Tingkat Risiko Target</td><td>${rE((risLevel(k.target) || {}).level || '-')}</td></tr></table></td><td>${rBr(k.ringkasan || `Risiko yang menyebabkan tidak tercapainya sub sasaran ${k.subSasaran || ''}\nDampak Risiko :\n${k.dampak || ''}`)}</td><td>${rBr(k.perlakuan)}</td></tr>`;
  return `<section class="pg">${risDocCo()}${risDocTitle('RINGKASAN EKSEKUTIF<br>PROFIL RISIKO', `${rE(D.unitLong).toUpperCase()} TAHUN ${D.year}`)}
    <div class="doc-h plain">RINGKASAN PROFIL RISIKO</div>
    <div class="doc-p">1. Tanggal Penyampaian : ${risTglLong(D.tanggal)}<br>2. Disampaikan oleh : ${rE(D.disampaikanOleh)}<br>3. Berdasarkan konteks pada halaman sebelumnya, telah teridentifikasi risiko sejumlah*:</div>
    <div class="rk-boxes">${RIS_LEVELS.map(l => box(l, c[l])).join('')}<div class="rk-box tot"><span>Total Risiko</span><b>${total}</b></div></div>
    <div class="doc-p">4. Konteks/Isu yang penting:</div>${risOl(D.konteks.isuPenting)}
    <div class="doc-h plain">RISIKO-RISIKO UTAMA</div><div class="doc-p">Risiko-risiko utama yang teridentifikasi antara lain:</div>
    <table class="doc-tbl rk"><thead><tr><th style="width:13%">No/ID Risk</th><th style="width:30%">Deskripsi dan Tingkat Risiko</th><th style="width:30%">Uraian mengenai Risiko</th><th>Rencana Perlakuan Risiko</th></tr></thead><tbody>${D.risks.map(row).join('')}</tbody></table>
    <div class="doc-h plain">REKOMENDASI:</div>${risOl(D.konteks.rekomendasi && D.konteks.rekomendasi.length ? D.konteks.rekomendasi : ['-'], 'n')}
    <div class="doc-note">* Tingkat Risiko Inheren</div></section>`;
}
function risDocPeta() {
  const D = RIS.data;
  return `<section class="pg">${risDocCo()}${risDocTitle('PETA RISIKO', `PROFIL RISIKO ${rE(D.unitLong).toUpperCase()}<br>TAHUN ${D.year}`)}
    <div class="doc-p r">Menampilkan: <b>Tingkat Risiko Inheren</b></div>${risMapHtml('inheren')}
    <div class="map-mini"><div><div class="doc-sub">Tingkat Risiko Residu</div>${risMapHtml('residu', { small: true })}</div><div><div class="doc-sub">Tingkat Risiko Target</div>${risMapHtml('target', { small: true })}</div></div>
    <div class="doc-h plain">DAFTAR RISIKO</div>
    <table class="doc-tbl"><thead><tr><th>No Urut</th><th>ID Risk</th><th>Deskripsi Risiko</th><th>Tingkat Risiko Inheren</th><th>Tingkat Risiko Residu</th><th>Tingkat Risiko Target</th></tr><tr class="num"><td></td><td>4</td><td>8</td><td>14</td><td>20</td><td>33</td></tr></thead>
    <tbody>${D.risks.map(k => `<tr><td class="c">${rE(risRiskNo(k))}</td><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td>${['inheren', 'residu', 'target'].map(f => { const l = risLevel(k[f]); return `<td class="c" style="${l ? `background:${l.color};color:${l.text}` : ''}">${l ? rE(l.code) : '-'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></section>`;
}
const RIS_DOC_HEAD = (title, groups, numbers) => `<thead><tr>${groups.map(g => `<th colspan="${g.n}" class="grp ${g.cls || ''}">${g.t}</th>`).join('')}</tr><tr>${title.map(h => `<th>${h}</th>`).join('')}</tr><tr class="num">${numbers.map(n => `<td>${n}</td>`).join('')}</tr></thead>`;
function risDocIdentifikasi() {
  const D = RIS.data;
  return `<section class="pg land">${risDocCo()}<div class="doc-lt">PROFIL RISIKO ${rE(D.unitLong).toUpperCase()}<br>IDENTIFIKASI RISIKO</div>
    <table class="doc-tbl wide">${RIS_DOC_HEAD(['Sasaran/ Usulan Kegiatan/ Keputusan', 'No/ ID Risk', 'Deskripsi Risiko', 'Pemilik Risiko', 'Taksonomi Risiko', 'Penyebab Risiko', 'Dampak Risiko'], [{ n: 1, t: 'Sasaran/Sumber Risiko', cls: 'g-src' }, { n: 6, t: 'Identifikasi Risiko', cls: 'g-id' }], [1, 4, 5, 7, 8, 10, 11])}
    <tbody>${D.risks.map(k => `<tr><td>${rBr(k.sasaran)}</td><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td>${rBr(k.pemilik)}</td><td>${rBr(k.taksonomi)}</td><td>${rBr(k.penyebab)}</td><td>${rBr(k.dampak)}</td></tr>`).join('')}</tbody></table></section>`;
}
function risDocAnalisis() {
  const D = RIS.data;
  return `<section class="pg land">${risDocCo()}<div class="doc-lt">PROFIL RISIKO ${rE(D.unitLong).toUpperCase()}<br>ANALISIS RISIKO</div>
    <table class="doc-tbl wide">${RIS_DOC_HEAD(['No/ ID Risk', 'Deskripsi Risiko', 'Tingkat Kemungkinan', 'Tingkat Dampak', 'Tingkat Risiko Inheren', 'Pertimbangan Penentuan Tingkat Risiko Inheren', 'Program / Alat Kendali Saat Ini', 'Efektivitas Pengendalian'], [{ n: 2, t: 'Identifikasi Risiko', cls: 'g-id' }, { n: 4, t: 'Tingkat Risiko Inheren', cls: 'g-an' }, { n: 2, t: 'Kontrol Eksisting', cls: 'g-an' }], [4, 5, 12, 13, 14, 15, 16, 17])}
    <tbody>${D.risks.map(k => { const l = risLevel(k.inheren); return `<tr><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td>${rE(k.inheren.k)}</td><td>${rE(k.inheren.d)}</td><td class="c"${l ? ` style="background:${l.color};color:${l.text}"` : ''}>${l ? rE(l.level) : '-'}</td><td>${rBr(k.inheren.pertimbangan)}</td><td>${rBr(k.kontrol)}</td><td>${rE(k.efektivitas)}</td></tr>`; }).join('')}</tbody></table></section>`;
}
function risDocEvaluasi() {
  const D = RIS.data;
  return `<section class="pg land">${risDocCo()}<div class="doc-lt">PROFIL RISIKO ${rE(D.unitLong).toUpperCase()}<br>EVALUASI RISIKO</div>
    <table class="doc-tbl wide">${RIS_DOC_HEAD(['No/ ID Risk', 'Deskripsi Risiko', 'Tingkat Kemungkinan', 'Tingkat Dampak', 'Tingkat Risiko Residu', 'Pertimbangan Penentuan Tingkat Risiko Residual', 'Peluang Bermanfaat', 'Keputusan / Opsi', 'Strategi Perlakuan Risiko'], [{ n: 2, t: 'Identifikasi Risiko', cls: 'g-id' }, { n: 4, t: 'Tingkat Risiko Residu', cls: 'g-an' }, { n: 3, t: 'Evaluasi Risiko', cls: 'g-ev' }], [4, 5, 18, 19, 20, 21, 22, 23, 24])}
    <tbody>${D.risks.map(k => { const l = risLevel(k.residu); return `<tr><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td>${rE(k.residu.k)}</td><td>${rE(k.residu.d)}</td><td class="c"${l ? ` style="background:${l.color};color:${l.text}"` : ''}>${l ? rE(l.level) : '-'}</td><td>${rBr(k.residu.pertimbangan)}</td><td>${rBr(k.peluang)}</td><td>${rE(k.keputusan)}</td><td>${rBr(k.strategi)}</td></tr>`; }).join('')}</tbody></table></section>`;
}
function risDocPerlakuan() {
  const D = RIS.data;
  return `<section class="pg land">${risDocCo()}<div class="doc-lt">PROFIL RISIKO ${rE(D.unitLong).toUpperCase()}<br>RENCANA PERLAKUAN DAN PEMANTAUAN RISIKO</div>
    <table class="doc-tbl wide">${RIS_DOC_HEAD(['No/ ID Risk', 'Deskripsi Risiko', 'Keputusan / Opsi', 'Strategi Perlakuan Risiko', 'Rencana Perlakuan Risiko', 'PIC', 'Kebutuhan Sumber Daya', 'Target Waktu', 'Media Pemantauan', 'Frekuensi Pemantauan'], [{ n: 2, t: 'Identifikasi Risiko', cls: 'g-id' }, { n: 2, t: 'Evaluasi Risiko', cls: 'g-ev' }, { n: 6, t: 'Rencana Perlakuan dan Pemantauan Risiko', cls: 'g-pl' }], [4, 5, 23, 24, 25, 26, 27, 28, 29, 30])}
    <tbody>${D.risks.map(k => `<tr><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td>${rE(k.keputusan)}</td><td>${rBr(k.strategi)}</td><td>${rBr(k.perlakuan)}</td><td>${rBr(k.pic)}</td><td>${rBr(k.sumberDaya)}</td><td>${rBr(k.targetWaktu)}</td><td>${rBr(k.media)}</td><td>${rE(k.frekuensi)}</td></tr>`).join('')}</tbody></table></section>`;
}
function risDocTarget() {
  const D = RIS.data;
  return `<section class="pg land">${risDocCo()}<div class="doc-lt">PROFIL RISIKO ${rE(D.unitLong).toUpperCase()}<br>TINGKAT RISIKO TARGET DAN INDIKATOR RISIKO</div>
    <table class="doc-tbl wide">${RIS_DOC_HEAD(['No/ ID Risk', 'Deskripsi Risiko', 'Rencana Perlakuan Risiko', 'Tingkat Kemungkinan', 'Tingkat Dampak', 'Tingkat Risiko Target', 'Pertimbangan Tingkat Risiko Target', 'Indikator Risiko Utama (KRI)', 'Target', 'Batas Bawah (Lower Threshold)', 'Batas Atas (Upper Threshold)'], [{ n: 3, t: 'Identifikasi & Perlakuan', cls: 'g-id' }, { n: 4, t: 'Tingkat Risiko Target', cls: 'g-tg' }, { n: 4, t: 'Indikator Risiko', cls: 'g-kr' }], [1, 2, 3, 26, 27, 28, 29, 35, 36, 37, 38])}
    <tbody>${D.risks.map(k => { const l = risLevel(k.target); return `<tr><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td>${rBr(k.perlakuan)}</td><td>${rE(k.target.k)}</td><td>${rE(k.target.d)}</td><td class="c"${l ? ` style="background:${l.color};color:${l.text}"` : ''}>${l ? rE(l.level) : '-'}</td><td>${rBr(k.target.pertimbangan)}</td><td>${rBr(k.kri.nama)}</td><td class="c">${rE(k.kri.target)}</td><td class="c">${rE(k.kri.bawah)}</td><td class="c">${rE(k.kri.atas)}</td></tr>`; }).join('')}</tbody></table></section>`;
}
function risDocKriteria() {
  const D = RIS.data, Kr = D.kriteria;
  const dampakRows = (Kr.dampak || []).map((g, gi) => `<tr class="grp-row"><td class="c">${gi + 1}</td><td colspan="6"><b>${rE(g.kategori)} :</b></td></tr>${g.rows.map(r => r.cells.every(c => c === r.cells[0]) && r.cells[0] === 'TIDAK DITOLELIR' ? `<tr><td></td><td>${rE(r.param)}</td><td colspan="5" class="c"><b>TIDAK DITOLELIR</b></td></tr>` : `<tr><td></td><td>${rE(r.param)}</td>${r.cells.map(c => `<td>${rBr(c)}</td>`).join('')}</tr>`).join('')}`).join('');
  return `<section class="pg">${risDocCo()}${risDocTitle('KRITERIA KEMUNGKINAN KEJADIAN RISIKO (LIKELIHOOD)', `UNTUK ANALISIS RISIKO PADA PROFIL RISIKO<br>${rE(D.unitLong).toUpperCase()} TAHUN ${D.year}`)}
    <table class="doc-tbl"><thead><tr><th colspan="2">Parameter Tingkat / Kemungkinan</th><th>Probabilitas</th><th>Deskripsi Kualitatif</th></tr></thead><tbody>${(Kr.kemungkinan || []).map(r => `<tr><td class="c"><b>${rE(r.kode)}</b></td><td>${rE(r.label)}</td><td class="c">${rE(r.prob)}</td><td>${rE(r.desc)}</td></tr>`).join('')}</tbody></table>
    <div class="doc-h plain" style="margin-top:18px">KRITERIA PENGUKURAN KEEFEKTIFAN INTERNAL KONTROL</div>
    <table class="doc-tbl"><thead><tr><th>Poin</th><th>Deskripsi</th><th>Keefektifan</th><th>Kode</th><th>Skor</th></tr></thead><tbody>${(Kr.kontrol || []).map(r => `<tr><td class="c">${rE(r.poin)}</td><td>${rBr(r.desc)}</td><td class="c">${rE(r.label)}</td><td class="c">${rE(r.kode)}</td><td class="c">${rE(r.skor)}</td></tr>`).join('')}</tbody></table></section>
    <section class="pg land">${risDocCo()}${risDocTitle('KRITERIA DAMPAK RISIKO (CONSEQUENCE)', `UNTUK ANALISIS RISIKO PADA PROFIL RISIKO<br>${rE(D.unitLong).toUpperCase()} TAHUN ${D.year}`)}
    <table class="doc-tbl wide krit"><thead><tr><th>NO</th><th>KATEGORI/ PARAMETER DAMPAK</th><th>TIDAK SIGNIFIKAN</th><th>MINOR</th><th>MEDIUM</th><th>SIGNIFIKAN</th><th>SANGAT SIGNIFIKAN</th></tr></thead><tbody>${dampakRows}</tbody></table></section>`;
}
function risDocKri(mon) {
  const D = RIS.data, m = mon || risMonth();
  return `<section class="pg land">${risDocCo()}<div class="doc-lt">PEMANTAUAN PERLAKUAN RISIKO PERIODE BULAN ${rE(m.nm).toUpperCase()} TAHUN ${rE(m.key.slice(0, 4))}<br>PROFIL</div>
    <table class="doc-tbl wide kri"><thead><tr><th rowspan="2">No/ ID Risk</th><th rowspan="2">Deskripsi Risiko</th><th rowspan="2">Indikator Risiko Utama (KRI)</th><th rowspan="2">Target</th><th colspan="2">THRESHOLD</th><th rowspan="2">PARAMETER</th><th rowspan="2">BATAS YANG DICAPAI</th><th rowspan="2">PERLU TINDAK LANJUT?</th><th colspan="2">TINDAK LANJUT TERHADAP SISTEM PERINGATAN</th></tr><tr><th>Batas Bawah (Lower Threshold)</th><th>Batas Atas (Upper Threshold)</th><th>Preventif / Responsif</th><th>Uraian Tindak Lanjut</th></tr><tr class="num">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => `<td>${n}</td>`).join('')}</tr></thead>
    <tbody>${D.risks.map(k => { const e = risKriEval(k, m); return `<tr><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td class="c">${rBr(k.kri.nama)}</td><td class="c">${rE(k.kri.target)}</td><td class="c">${rE(k.kri.bawah)}</td><td class="c">${rE(k.kri.atas)}</td><td class="c">${rE(k.kri.parameter)}</td><td class="c">${e.capai == null ? '-' : rNum(e.capai)}</td><td class="c">${rE(e.perluTL)}</td><td class="c">${rBr(e.jenis)}</td><td class="c">${rBr(e.uraian)}</td></tr>`; }).join('')}</tbody></table>
    ${risTtdHtml('bulanan')}</section>`;
}
function risDocPerlakuanBulanan(mon) {
  const D = RIS.data, m = mon || risMonth(), ST = RISIKO_MATRIX.statusPerlakuan;
  const rows = D.risks.map(k => { const rs = risPerlakuanRows(k, m.key); return rs.map((r, i) => `<tr>${i === 0 ? `<td rowspan="${rs.length}">${rE(k.id)}</td><td rowspan="${rs.length}">${rBr(k.deskripsi)}</td>` : ''}<td>${rBr(r.uraian)}</td><td>${rDash(r.catatan)}</td><td>${rE(ST[r.status] || r.status)}</td><td class="c">${rE(r.perluTL || 'Tidak')}</td><td>${rDash(r.tl)}</td></tr>`).join('') || `<tr><td>${rE(k.id)}</td><td>${rBr(k.deskripsi)}</td><td colspan="5" class="c">-</td></tr>`; }).join('');
  return `<section class="pg">${risDocCo()}<div class="doc-lt">PEMANTAUAN PERLAKUAN RISIKO PERIODE BULAN ${rE(m.nm).toUpperCase()} TAHUN ${rE(m.key.slice(0, 4))}<br>PROFIL</div>
    <table class="doc-tbl wide perl"><thead><tr><th colspan="2" class="grp g-id">IDENTIFIKASI RISIKO</th><th class="grp g-pl">RENCANA PERLAKUAN RISIKO</th><th colspan="4" class="grp g-an">PEMANTAUAN PERLAKUAN RISIKO ${rE(m.nm).toUpperCase()}</th></tr><tr><th>No/ ID Risk</th><th>Deskripsi Risiko</th><th>Uraian Perlakuan Risiko</th><th>Catatan Perkembangan Perlakuan Risiko</th><th>Status</th><th>Perlu Tindak Lanjut? Ya/Tidak</th><th>Tindak Lanjut Perlakuan Risiko</th></tr><tr class="num"><td>4</td><td>5</td><td>23</td><td></td><td></td><td></td><td></td></tr></thead><tbody>${rows}</tbody></table>
    ${risTtdHtml('bulanan')}</section>`;
}
function risDocHtml(doc, opts = {}) {
  const m = opts.month ? (risMonths().find(x => x.key === opts.month) || risMonth()) : risMonth();
  if (doc === 'kri') return { title: `Pemantauan KRI ${m.label}`, html: risDocKri(m), month: m };
  if (doc === 'perlakuan') return { title: `Pemantauan Perlakuan Risiko ${m.label}`, html: risDocPerlakuanBulanan(m), month: m };
  return { title: `Profil Risiko ${RIS.data.unit} ${RIS.data.year}`, html: risDocCover() + risDocKonteks() + risDocRingkasan() + risDocPeta() + risDocIdentifikasi() + risDocAnalisis() + risDocEvaluasi() + risDocPerlakuan() + risDocTarget() + risDocKriteria(), month: m };
}
const risCetakUrl = (doc, key) => `cetak-risiko.html?doc=${encodeURIComponent(doc)}${key ? `&bulan=${encodeURIComponent(key)}` : ''}`;

/* ============================================================
   HALAMAN APLIKASI (app.html) — membutuhkan helper app.js
   ============================================================ */
const RIS_VIEWS = [{ v: 'ringkasan', title: 'Ringkasan & Peta Risiko' }, { v: 'register', title: 'Risk Register' }, { v: 'kri', title: 'Pemantauan KRI' }, { v: 'perlakuan', title: 'Pemantauan Perlakuan' }, { v: 'dokumen', title: 'Dokumen & Cetak' }];
const risCan = p => typeof AUTH !== 'undefined' && AUTH.can(p);
const risMonthSelect = id => selectHtml(id, risYearMonths().map(m => ({ v: m.key, label: m.label })), risMonth().key, 'select');
function risSubnav() { return `<div class="chips ris-subnav">${RIS_VIEWS.map(x => `<a class="chip${risView === x.v ? ' active' : ''}" href="#/risiko?view=${x.v}">${rE(x.title)}</a>`).join('')}</div>`; }
function risLiveBar(extra = '') { return `<div class="live-bar"><span class="live"><i></i><span>${rE(risSourceLabel())}</span></span><span class="muted small">${RIS.data.risks.length} risiko · KRI dari modul Kinerja (${(risKin() || { months: [] }).months.length} bulan) · sumber awal: Profil Risiko ${RIS.data.year} rev. ${risTglLong(RIS.data.tanggal)}${extra ? ' · ' + extra : ''}</span></div>`; }

function pageRisiko(outer) {
  /* wadah baru tiap render: listener klik/ubah tidak menumpuk di #content saat navigate({soft:true}) */
  const root = document.createElement('div'); root.className = 'ris-page'; outer.appendChild(root);
  const re = () => { if (routeKey() === 'risiko') navigate({ soft: true }); };
  document.addEventListener('risiko:update', re); document.addEventListener('kinerja:update', re);
  risEnsureYear();
  if (!risHas()) {
    const y = RIS.year, prevY = risYears().filter(x => x < y).pop(), can = risCan('data.edit');
    root.innerHTML = `${pageHead('Manajemen Risiko', `Profil Risiko ${rE(RISIKO_SNAPSHOT.unitLong)} Tahun ${y}.`, '')}
      ${yearEmpty('manajemen risiko', risYearPick(), { hint: can ? `Buat profil risiko ${y}: salin profil ${prevY || 'tahun lalu'} sebagai dasar (risiko, kriteria, konteks; pemantauan KRI & perlakuan bulanan mulai kosong), mulai dari kosong, atau impor cadangan JSON.` : `Profil risiko ${y} belum dibuat oleh pengelola data.`, actions: can ? `${prevY ? `<button class="btn btn-primary" type="button" data-ris-new="copy">${rE('Salin profil ' + prevY + ' ke ' + y)}</button>` : ''}<button class="btn btn-outline" type="button" data-ris-new="blank">Mulai kosong</button><label class="btn btn-outline" for="risJsonUpY">Impor JSON<input id="risJsonUpY" type="file" accept="application/json,.json" hidden></label>` : '' })}`;
    root.querySelectorAll('[data-ris-new]').forEach(b => b.addEventListener('click', () => { const mode = b.dataset.risNew; if (!confirm(mode === 'copy' ? `Salin profil risiko ${prevY} sebagai dasar profil ${y}?` : `Mulai profil risiko ${y} dari kosong?`)) return; risCreateYear(mode); toast(`Profil risiko ${y} dibuat.`); }));
    const up = root.querySelector('#risJsonUpY'); if (up) up.addEventListener('change', () => { const f = up.files[0]; if (!f) return; if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `cadangan risiko · ${f.name}`); f.text().then(txt => { const j = JSON.parse(txt); if (!j || !Array.isArray(j.risks)) throw new Error('bukan cadangan modul risiko'); j.year = y; RIS.data = risNormalize(j); risSave('Impor cadangan JSON'); toast('Cadangan diimpor.'); }).catch(err => toast('Gagal impor: ' + err.message, true)); });
    return { teardown: () => { document.removeEventListener('risiko:update', re); document.removeEventListener('kinerja:update', re); } };
  }
  const r = (risView === 'register' ? risPageRegister(root) : risView === 'kri' ? risPageKri(root) : risView === 'perlakuan' ? risPagePerlakuan(root) : risView === 'dokumen' ? risPageDokumen(root) : risPageRingkasan(root)) || {};
  /* Tahun kalender sudah lewat tahun profil: tawarkan pembuatan profil tahun baru (tahun aktif otomatis pindah begitu tersimpan) */
  const yNow = new Date().getFullYear();
  if (yNow > RIS.year && risCan('data.edit') && !risYears().includes(yNow)) {
    const ph = root.querySelector('.page-head');
    (ph || root).insertAdjacentHTML(ph ? 'afterend' : 'afterbegin', `<div class="note year-note ris-newyear"><span class="ico">${icon('calendar')}</span><div><b>Profil risiko ${yNow} belum dibuat.</b> Yang tampil adalah profil ${RIS.year}. <span class="row" style="display:inline-flex;gap:6px;flex-wrap:wrap;margin-left:6px"><button class="btn btn-sm btn-primary" type="button" data-ris-new="copy">Salin profil ${RIS.year} ke ${yNow}</button><button class="btn btn-sm btn-outline" type="button" data-ris-new="blank">Mulai kosong</button></span></div></div>`);
    root.querySelectorAll('.ris-newyear [data-ris-new]').forEach(b => b.addEventListener('click', () => { const mode = b.dataset.risNew, prevY = RIS.year; if (!confirm(mode === 'copy' ? `Salin profil risiko ${prevY} sebagai dasar profil ${yNow}?` : `Mulai profil risiko ${yNow} dari kosong?`)) return; risCreateYear(mode, yNow); toast(`Profil risiko ${yNow} dibuat.`); }));
  }
  const td = r.teardown; r.teardown = () => { document.removeEventListener('risiko:update', re); document.removeEventListener('kinerja:update', re); if (td) td(); };
  root.addEventListener('change', e => { if (e.target.id === 'risBulan') { RIS.month = e.target.value; risSaveUi(); navigate({ soft: true }); } });
  root.addEventListener('click', e => { if (e.target.closest('button:not([data-ris-open]), a, input, select, textarea, label')) return; const b = e.target.closest('[data-ris-open]'); if (b) risOpenDetail(b.dataset.risOpen); });
  return r;
}

/* ---------- 1. Ringkasan ---------- */
function risPageRingkasan(root) {
  const D = RIS.data, m = risMonth(), S = risMonthStats(m), cI = risLevelCounts('inheren'), cR = risLevelCounts('residu'), cT = risLevelCounts('target');
  const hiR = cR.Ekstrem + cR['Sangat Tinggi'] + cR.Tinggi, hiI = cI.Ekstrem + cI['Sangat Tinggi'] + cI.Tinggi;
  const mode = ['inheren', 'residu', 'target'].includes(RIS.mapMode) ? RIS.mapMode : 'inheren';
  const dist = (label, c) => `<div class="ris-dist"><b>${label}</b><div class="ris-dist-bar">${RIS_LEVELS.map(l => c[l] ? `<i style="flex:${c[l]};background:${RISIKO_MATRIX.level[l].color}" title="${l}: ${c[l]}"></i>` : '').join('')}</div><span>${RIS_LEVELS.filter(l => c[l]).map(l => `${c[l]} ${l}`).join(' · ') || '–'}</span></div>`;
  root.innerHTML = `
    ${pageHead('Manajemen Risiko', `Profil Risiko ${esc(D.unitLong)} Tahun ${D.year} · ${D.risks.length} risiko teridentifikasi · pemantauan ${esc(m.label)}.`,
      risMonthSelect('risBulan') + `<a class="btn btn-outline" href="${risCetakUrl('profil')}" target="_blank" rel="noopener">${icon('printer')} Cetak Profil Risiko</a>`)}
    ${risSubnav()}${risLiveBar()}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'shield', color: 'primary', label: 'Risiko Teridentifikasi', value: D.risks.length, unit: 'risiko', delta: { val: `${hiI} inheren`, good: false, label: 'tingkat Tinggi ke atas' } })}
      ${kpiCard({ icon: 'alert', color: hiR ? 'orange' : 'green', label: 'Residu Tinggi ke Atas', value: hiR, unit: `/ ${D.risks.length}`, delta: { val: `${cR['Sangat Tinggi'] + cR.Ekstrem} sangat tinggi+`, good: !(cR['Sangat Tinggi'] + cR.Ekstrem), label: `· target ${cT.Tinggi + cT['Sangat Tinggi'] + cT.Ekstrem} tinggi+` } })}
      ${kpiCard({ icon: 'activity', color: S.kri.red ? 'red' : S.kri.amber ? 'amber' : 'green', label: `KRI Aman · ${esc(m.nm)}`, value: S.kri.green, unit: `/ ${D.risks.length}`, delta: { val: `${S.kri.amber} kuning · ${S.kri.red} merah`, good: !S.kri.red, label: S.kri.none ? `· ${S.kri.none} belum ada data` : '' } })}
      ${kpiCard({ icon: 'check', color: 'green', label: 'Perlakuan Diterapkan Seluruhnya', value: S.st.PS, unit: `/ ${S.st.total} butir`, delta: { val: `${S.st.BS} sebagian`, good: S.st.BP === 0, label: `· ${S.st.BP} belum diterapkan` } })}
    </div>
    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Peta Risiko', 'Angka di sel = nomor urut risiko · matriks 5×5 kemungkinan × dampak (kriteria PLN)', chips('risMap', [{ v: 'inheren', label: 'Inheren' }, { v: 'residu', label: 'Residu' }, { v: 'target', label: 'Target' }], mode))}
        <div class="ris-map-wrap">${risMapHtml(mode)}</div>${risLegendHtml()}
      </section>
      <section class="card">
        ${cardHead('Sebaran Tingkat Risiko', 'Inheren → residu (setelah kontrol eksisting) → target')}
        ${dist('Inheren', cI)}${dist('Residu', cR)}${dist('Target', cT)}
        <div class="note mt-4"><span class="ico">${icon('bulb')}</span><div><b>Cara baca</b>Kontrol eksisting menurunkan ${hiI - hiR} risiko dari tingkat Tinggi ke atas; perlakuan tahun ini menargetkan ${D.risks.length - (cT.Tinggi + cT['Sangat Tinggi'] + cT.Ekstrem)} risiko berada di Moderat/Rendah.</div></div>
      </section>
    </div>
    <section class="card">
      ${cardHead('Daftar Risiko & Pergerakan Tingkat', `Klik baris untuk rincian lengkap · KRI = batas yang dicapai ${esc(m.label)} dari modul Kinerja`, `<a class="btn btn-outline btn-sm" href="#/risiko?view=register">${icon('layers')} Buka Risk Register</a>`)}
      <div class="table-wrap"><table class="ris-tbl"><thead><tr><th>No</th><th>ID Risk · Deskripsi</th><th>Sasaran</th><th>Inheren</th><th>Residu</th><th>Target</th><th>KRI ${esc(m.nm)}</th><th>Perlakuan</th></tr></thead>
      <tbody>${D.risks.map(k => { const e = risKriEval(k, m), rs = risPerlakuanRows(k, m.key), ps = rs.filter(r => r.status === 'PS').length; return `<tr class="ris-row" data-ris-open="${esc(k.id)}" tabindex="0"><td class="muted">${esc(risRiskNo(k))}</td><td><b>${esc(k.deskripsi)}</b><div class="small muted">${esc(k.id)} · ${esc(k.taksonomi.split(' - ').slice(-1)[0] || '')}</div></td><td>${esc(k.sasaran)}<div class="small muted">${esc(k.subSasaran)}</div></td><td>${risLevelChip(k.inheren, true)}</td><td>${risLevelChip(k.residu, true)}</td><td>${risLevelChip(k.target, true)}</td><td>${risLamp(e.zone)} <b>${e.capai == null ? '–' : rNum(e.capai)}</b> <span class="small muted">${esc(k.kri.parameter || e.satuan || '')}</span>${e.pen != null ? `<div class="small muted">pencapaian ${rNum(e.pen, 1)}% · TL: ${esc(e.perluTL)}</div>` : '<div class="small muted">belum ada data Kinerja</div>'}</td><td>${rs.length ? `${progressRow(ps / rs.length * 100, ps === rs.length ? C.green : C.amber)}<div class="small muted">${ps}/${rs.length} butir seluruhnya</div>` : '<span class="small muted">–</span>'}</td></tr>`; }).join('')}</tbody></table></div>
    </section>`;
  root.querySelector('[data-chips="risMap"]').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; RIS.mapMode = b.dataset.v; risSaveUi(); root.querySelector('.ris-map-wrap').innerHTML = risMapHtml(RIS.mapMode); root.querySelectorAll('[data-chips="risMap"] .chip').forEach(c => c.classList.toggle('active', c === b)); });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-ris-open]')) risOpenDetail(e.target.dataset.risOpen); });
  return { export: () => ({ name: `Risk-Register-${D.unit.replace(/\s+/g, '-')}-${D.year}`, headers: ['No', 'ID Risk', 'Sasaran', 'Deskripsi', 'Pemilik', 'Inheren', 'Efektivitas kontrol', 'Residu', 'Target', 'KRI', 'Target KRI', `Capaian ${m.label}`, 'Perlu TL'], rows: D.risks.map(k => { const e = risKriEval(k, m); return [risRiskNo(k), k.id, k.sasaran, k.deskripsi, k.pemilik, (risLevel(k.inheren) || {}).code || '', k.efektivitas, (risLevel(k.residu) || {}).code || '', (risLevel(k.target) || {}).code || '', k.kri.nama, k.kri.target, e.capai == null ? '' : e.capai, e.perluTL]; }) }) };
}

/* ---------- 2. Risk Register ---------- */
function risPageRegister(root) {
  const D = RIS.data, q = RIS.q.toLowerCase(), f = RIS.filter;
  const rows = D.risks.filter(k => { const l = risLevel(k.residu); if (f !== 'all' && (!l || l.level !== f)) return false; if (!q) return true; return [k.id, k.deskripsi, k.sasaran, k.subSasaran, k.pemilik, k.taksonomi, k.kri.nama, k.pic].join(' ').toLowerCase().includes(q); });
  const cR = risLevelCounts('residu');
  root.innerHTML = `
    ${pageHead('Manajemen Risiko · Risk Register', `${D.risks.length} risiko · identifikasi, analisis (inheren/residu), evaluasi, rencana perlakuan, tingkat target & KRI.`,
      (risCan('data.edit') ? `<button class="btn btn-primary" type="button" data-ris="add">${icon('plus')} Tambah Risiko</button>` : '') + `<a class="btn btn-outline" href="${risCetakUrl('profil')}" target="_blank" rel="noopener">${icon('printer')} Cetak Profil Risiko</a>`)}
    ${risSubnav()}${risLiveBar()}
    <section class="card">
      <div class="table-tools"><div class="search"><input id="risQ" type="search" class="input" placeholder="Cari ID, deskripsi, sasaran, pemilik, KRI…" value="${esc(RIS.q)}" aria-label="Cari risiko"></div>
        ${chips('risLvl', [{ v: 'all', label: `Semua (${D.risks.length})` }, ...RIS_LEVELS.filter(l => cR[l]).map(l => ({ v: l, label: `Residu ${l} (${cR[l]})` }))], f)}</div>
      <div class="table-wrap"><table class="ris-tbl ris-reg"><thead><tr><th>No</th><th>No/ID Risk · Deskripsi</th><th>Sasaran / Taksonomi</th><th>Pemilik</th><th>Inheren</th><th>Kontrol eksisting</th><th>Residu</th><th>Target</th><th>KRI</th><th>Perlakuan · PIC</th><th></th></tr></thead>
      <tbody>${rows.length ? rows.map(k => `<tr class="ris-row" data-ris-open="${esc(k.id)}"><td class="muted">${esc(risRiskNo(k))}</td><td><b>${esc(k.deskripsi)}</b><div class="small muted">${esc(k.id)}</div></td><td>${esc(k.sasaran)}<div class="small muted">${esc(k.taksonomi)}</div></td><td class="small ris-pre">${esc(k.pemilik)}</td><td>${risLevelChip(k.inheren, true)}</td><td><span class="badge ${/sangat|^efektif/i.test(k.efektivitas) ? 'bg-green' : /sebagian/i.test(k.efektivitas) ? 'bg-amber' : 'bg-red'}">${esc(k.efektivitas || '–')}</span></td><td>${risLevelChip(k.residu, true)}</td><td>${risLevelChip(k.target, true)}</td><td class="small">${esc(k.kri.nama)}<div class="muted">target ${esc(k.kri.target)}${k.kri.kpi ? ` · KPI ${esc(k.kri.kpi)}` : ''}</div></td><td class="small">${esc(k.strategi)}<div class="muted">PIC ${esc(k.pic)} · ${esc(k.frekuensi)}</div></td><td class="nowrap">${risCan('data.edit') ? `<button class="icon-btn" type="button" data-ris="edit" data-id="${esc(k.id)}" title="Edit" aria-label="Edit ${esc(k.id)}">${icon('edit')}</button><button class="icon-btn" type="button" data-ris="del" data-id="${esc(k.id)}" title="Hapus" aria-label="Hapus ${esc(k.id)}">${icon('trash')}</button>` : `<button class="icon-btn" type="button" data-ris-open="${esc(k.id)}" title="Rincian">${icon('eye')}</button>`}</td></tr>`).join('') : `<tr><td colspan="11" class="empty">Tidak ada risiko yang cocok.</td></tr>`}</tbody></table></div>
    </section>`;
  root.querySelector('#risQ').addEventListener('input', e => { RIS.q = e.target.value; clearTimeout(root._risT); root._risT = setTimeout(() => navigate({ soft: true }), 250); });
  root.querySelector('[data-chips="risLvl"]').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; RIS.filter = b.dataset.v; navigate({ soft: true }); });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-ris]'); if (!b) return; e.stopPropagation();
    if (b.dataset.ris === 'add') risOpenForm(null);
    if (b.dataset.ris === 'edit') risOpenForm(b.dataset.id);
    if (b.dataset.ris === 'del') { const k = D.risks.find(x => x.id === b.dataset.id); if (k && confirm(`Hapus risiko ${k.id}\n"${k.deskripsi}"?\nData pemantauan bulanannya ikut dihapus.`)) { RIS.data.risks = D.risks.filter(x => x.id !== k.id); Object.values(RIS.data.bulanan).forEach(bm => { if (bm.kri) delete bm.kri[k.id]; if (bm.perlakuan) delete bm.perlakuan[k.id]; }); risSave(`Hapus ${k.id}`); toast('Risiko dihapus.'); } }
  });
  return { export: () => ({ name: `Risk-Register-${D.year}`, headers: ['No', 'ID Risk', 'Sasaran', 'Sub sasaran', 'Deskripsi', 'Taksonomi', 'Pemilik', 'Penyebab', 'Dampak', 'Inheren', 'Kontrol eksisting', 'Efektivitas', 'Residu', 'Peluang', 'Keputusan', 'Strategi', 'Rencana perlakuan', 'PIC', 'Target waktu', 'Media', 'Frekuensi', 'Target', 'KRI', 'Target KRI', 'Batas bawah', 'Batas atas', 'Parameter'], rows: rows.map(k => [risRiskNo(k), k.id, k.sasaran, k.subSasaran, k.deskripsi, k.taksonomi, k.pemilik, k.penyebab, k.dampak, (risLevel(k.inheren) || {}).code || '', k.kontrol, k.efektivitas, (risLevel(k.residu) || {}).code || '', k.peluang, k.keputusan, k.strategi, k.perlakuan, k.pic, k.targetWaktu, k.media, k.frekuensi, (risLevel(k.target) || {}).code || '', k.kri.nama, k.kri.target, k.kri.bawah, k.kri.atas, k.kri.parameter]) }) };
}

/* rincian satu risiko */
function risOpenDetail(id) {
  const k = RIS.data.risks.find(x => x.id === id); if (!k) return;
  const m = risMonth(), e = risKriEval(k, m);
  const sec = (t, body) => `<div class="ris-sec"><h4>${t}</h4>${body}</div>`;
  const kv = (l, v, pre = true) => `<div class="ris-kv"><span>${l}</span><div class="${pre ? 'ris-pre' : ''}">${v === '' || v == null ? '<span class="muted">–</span>' : v}</div></div>`;
  openModal(`<div class="modal-head"><div><h3>${esc(k.deskripsi)}</h3><div class="sub">${esc(k.id)} · ${esc(k.taksonomi)}</div></div><div class="row" style="gap:6px">${risCan('data.edit') ? `<button class="btn btn-outline btn-sm" type="button" id="risDetEdit">${icon('edit')} Edit</button>` : ''}<button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div></div>
    <div class="ris-lvls">${risLevelChip(k.inheren)}<span class="ris-arrow">→</span>${risLevelChip(k.residu)}<span class="ris-arrow">→</span>${risLevelChip(k.target)}<span class="small muted" style="margin-left:8px">inheren → residu → target</span></div>
    <div class="ris-detail">
      ${sec('Identifikasi', kv('Sasaran', esc(k.sasaran) + (k.subSasaran ? `<div class="small muted">${esc(k.subSasaran)}</div>` : ''), false) + kv('Sumber risiko', esc(k.sumber)) + kv('Pemilik risiko', esc(k.pemilik)) + kv('Penyebab', esc(k.penyebab)) + kv('Dampak', esc(k.dampak)))}
      ${sec('Analisis', kv('Inheren', `${risLevelChip(k.inheren, true)}<div class="small ris-pre" style="margin-top:6px">${esc(k.inheren.pertimbangan || '')}</div>`, false) + kv('Kontrol eksisting', esc(k.kontrol)) + kv('Efektivitas', esc(k.efektivitas)) + kv('Residu', `${risLevelChip(k.residu, true)}<div class="small ris-pre" style="margin-top:6px">${esc(k.residu.pertimbangan || '')}</div>`, false))}
      ${sec('Evaluasi & perlakuan', kv('Peluang bermanfaat', esc(k.peluang)) + kv('Keputusan', esc(k.keputusan)) + kv('Strategi', esc(k.strategi)) + kv('Rencana perlakuan', esc(k.perlakuan)) + kv('PIC · sumber daya', `${esc(k.pic)}<div class="small muted">${esc(k.sumberDaya)}</div>`, false) + kv('Target waktu', esc(k.targetWaktu)) + kv('Pemantauan', `${esc(k.media)} · ${esc(k.frekuensi)}`, false))}
      ${sec('Target & KRI', kv('Tingkat target', `${risLevelChip(k.target, true)}<div class="small ris-pre" style="margin-top:6px">${esc(k.target.pertimbangan || '')}</div>`, false) + kv('KRI', `<b>${esc(k.kri.nama)}</b><div class="small muted">target ${esc(k.kri.target)} · ambang ${esc(k.kri.bawah)} – ${esc(k.kri.atas)} · ${esc(k.kri.parameter)}</div>`, false) + kv(`Capaian ${esc(m.label)}`, e.kpi ? `${risLamp(e.zone)} <b>${e.capai == null ? '–' : rNum(e.capai)}</b> ${esc(k.kri.parameter || e.satuan)}<div class="small muted">Kinerja ${esc(e.kpi.no)} ${esc(e.kpi.name)} · target ${rNum(e.target)} · pencapaian ${e.pen == null ? '–' : rNum(e.pen, 1) + '%'} · perlu TL: ${esc(e.perluTL)}${e.manual ? ' · nilai diisi manual' : ''}</div>` : '<span class="muted">Belum ditautkan ke sub-indikator Kinerja</span>', false) + kv('Tindak lanjut peringatan', esc(k.kri.tindakLanjut)))}
    </div>`, modal => { modal.querySelector('.modal').classList.add('wide'); modal.querySelector('[data-close]').addEventListener('click', closeModal); const ed = modal.querySelector('#risDetEdit'); if (ed) ed.addEventListener('click', () => { closeModal(); risOpenForm(k.id); }); });
}

/* formulir tambah/edit risiko */
const risGet = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
const risSet = (o, p, v) => { const ks = p.split('.'); let t = o; ks.slice(0, -1).forEach(k => { if (typeof t[k] !== 'object' || t[k] === null) t[k] = {}; t = t[k]; }); t[ks[ks.length - 1]] = v; };
function risFormSchema() {
  const LIK = RISIKO_MATRIX.kemungkinan.map(x => x.label), IMP = RISIKO_MATRIX.dampak.map(x => x.label);
  return [
    { sec: 'Identifikasi risiko' },
    { k: 'id', label: 'No/ID Risk', req: true, hint: 'Harus unik, mis. UP3MSH.26.O.7.1-.010' }, { k: 'kode', label: 'No urut (3 digit)' },
    { k: 'sasaran', label: 'Sasaran / usulan kegiatan' }, { k: 'subSasaran', label: 'Sub sasaran / aspek' },
    { k: 'deskripsi', label: 'Deskripsi risiko', type: 'textarea', rows: 2, req: true, full: true },
    { k: 'jenis', label: 'Risiko / Opportunity', type: 'select', opts: ['Risiko', 'Opportunity'] }, { k: 'taksonomi', label: 'Taksonomi risiko', list: 'risTaksList' },
    { k: 'sumber', label: 'Sumber risiko (5M / PESTLE)', type: 'textarea', rows: 2 }, { k: 'pemilik', label: 'Pemilik risiko (RASCI)', type: 'textarea', rows: 3 },
    { k: 'penyebab', label: 'Penyebab risiko (P1, P2, …)', type: 'textarea', rows: 5 }, { k: 'dampak', label: 'Dampak risiko (D1, D2, …)', type: 'textarea', rows: 5 },
    { sec: 'Analisis risiko', lvl: 'inheren' },
    { k: 'inheren.k', label: 'Tingkat kemungkinan inheren', type: 'select', opts: LIK, lvl: true }, { k: 'inheren.d', label: 'Tingkat dampak inheren', type: 'select', opts: IMP, lvl: true },
    { k: 'inheren.pertimbangan', label: 'Pertimbangan penentuan tingkat inheren', type: 'textarea', rows: 4, full: true },
    { k: 'kontrol', label: 'Kontrol eksisting (program / alat kendali saat ini)', type: 'textarea', rows: 5 }, { k: 'efektivitas', label: 'Efektivitas pengendalian', type: 'select', opts: RISIKO_MATRIX.efektivitas },
    { sec: 'Tingkat risiko residu', lvl: 'residu' },
    { k: 'residu.k', label: 'Tingkat kemungkinan residu', type: 'select', opts: LIK, lvl: true }, { k: 'residu.d', label: 'Tingkat dampak residu', type: 'select', opts: IMP, lvl: true },
    { k: 'residu.pertimbangan', label: 'Pertimbangan penentuan tingkat residu', type: 'textarea', rows: 4, full: true },
    { sec: 'Evaluasi risiko' },
    { k: 'peluang', label: 'Peluang bermanfaat', type: 'textarea', rows: 2 }, { k: 'keputusan', label: 'Keputusan / opsi', type: 'select', opts: RISIKO_MATRIX.keputusan }, { k: 'strategi', label: 'Strategi perlakuan risiko', type: 'textarea', rows: 2 },
    { sec: 'Rencana perlakuan & pemantauan' },
    { k: 'perlakuan', label: 'Rencana perlakuan risiko (mitigasi penyebab / dampak)', type: 'textarea', rows: 6, full: true },
    { k: 'pic', label: 'PIC' }, { k: 'sumberDaya', label: 'Kebutuhan sumber daya' }, { k: 'targetWaktu', label: 'Target waktu' }, { k: 'media', label: 'Media pemantauan' }, { k: 'frekuensi', label: 'Frekuensi pemantauan', type: 'select', opts: RISIKO_MATRIX.frekuensi },
    { k: 'perlakuanItems', label: 'Butir perlakuan untuk pemantauan bulanan (satu baris = satu kegiatan)', type: 'lines', rows: 5, full: true },
    { sec: 'Tingkat risiko target & KRI', lvl: 'target' },
    { k: 'target.k', label: 'Tingkat kemungkinan target', type: 'select', opts: LIK, lvl: true }, { k: 'target.d', label: 'Tingkat dampak target', type: 'select', opts: IMP, lvl: true },
    { k: 'target.pertimbangan', label: 'Pertimbangan tingkat risiko target', type: 'textarea', rows: 3, full: true },
    { k: 'kri.nama', label: 'Indikator risiko utama (KRI)' }, { k: 'kri.kpi', label: 'Sumber capaian bulanan (sub-indikator Kinerja)', type: 'select', opts: [{ v: '', label: 'tidak ditautkan (isi manual)' }, ...risKpiOptions()] },
    { k: 'kri.target', label: 'Target KRI (dengan satuan)' }, { k: 'kri.parameter', label: 'Parameter / satuan' }, { k: 'kri.bawah', label: 'Batas bawah (lower threshold)' }, { k: 'kri.atas', label: 'Batas atas (upper threshold)' },
    { k: 'kri.tindakLanjut', label: 'Tindak lanjut sistem peringatan (Preventif / Responsif)', type: 'textarea', rows: 3 }, { k: 'ringkasan', label: 'Uraian ringkas untuk Ringkasan Eksekutif', type: 'textarea', rows: 3 },
  ];
}
function risOpenForm(id) {
  const D = RIS.data, orig = id ? D.risks.find(x => x.id === id) : null;
  const k = orig ? risClone(orig) : { id: `UP3MSH.${String(D.year).slice(-2)}.O.7.1-.${String(D.risks.length + 1).padStart(3, '0')}`, kode: String(D.risks.length + 1).padStart(3, '0'), jenis: 'Risiko', keputusan: 'Ambil Risiko', frekuensi: 'Bulanan', targetWaktu: `31 Desember ${D.year}`, inheren: {}, residu: {}, target: {}, kri: {}, perlakuanItems: [] };
  const taks = [...new Set(D.risks.map(x => x.taksonomi).filter(Boolean))];
  const field = f => {
    const v = risGet(k, f.k); const idf = 'rf_' + f.k.replace(/\./g, '_');
    let inp;
    if (f.type === 'textarea') inp = `<textarea id="${idf}" rows="${f.rows || 3}" data-k="${f.k}">${esc(v || '')}</textarea>`;
    else if (f.type === 'lines') inp = `<textarea id="${idf}" rows="${f.rows || 4}" data-k="${f.k}" data-lines="1">${esc((v || []).join('\n'))}</textarea>`;
    else if (f.type === 'select') inp = `<select id="${idf}" data-k="${f.k}"${f.lvl ? ' data-lvl="1"' : ''}>${(f.lvl ? [{ v: '', label: '–' }] : []).concat(f.opts.map(o => typeof o === 'string' ? { v: o, label: o } : o)).map(o => `<option value="${esc(o.v)}"${String(v == null ? '' : v) === String(o.v) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    else inp = `<input id="${idf}" type="text" data-k="${f.k}" value="${esc(v == null ? '' : v)}"${f.list ? ` list="${f.list}"` : ''}${f.req ? ' required' : ''}>`;
    return `<div class="field${f.full || f.type === 'textarea' || f.type === 'lines' ? ' full' : ''}"><label for="${idf}">${f.label}${f.req ? ' *' : ''}</label>${inp}${f.hint ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
  };
  const html = risFormSchema().map(f => f.sec ? `<div class="ris-form-sec"><h4>${f.sec}</h4>${f.lvl ? `<span class="ris-lvl-prev" data-prev="${f.lvl}">${risLevelChip(k[f.lvl], true)}</span>` : ''}</div>` : field(f)).join('');
  openModal(`<div class="modal-head"><div><h3>${orig ? 'Edit risiko' : 'Tambah risiko'}</h3><div class="sub">${orig ? esc(orig.id) : 'Risiko baru pada Risk Register ' + D.year} · tingkat risiko dihitung otomatis dari matriks 5×5</div></div><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <form class="ris-form" id="risForm" novalidate><datalist id="risTaksList">${taks.map(t => `<option value="${esc(t)}">`).join('')}</datalist>${html}
    <div class="modal-foot full"><button class="btn btn-ghost" type="button" data-close>Batal</button><button class="btn btn-primary" type="submit">${icon('check')} Simpan risiko</button></div></form>`, modal => {
    modal.querySelector('.modal').classList.add('wide');
    modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModal));
    const form = modal.querySelector('#risForm');
    const read = () => { const o = risClone(k); form.querySelectorAll('[data-k]').forEach(el => { const v = el.dataset.lines ? el.value.split('\n').map(s => s.trim()).filter(Boolean) : el.value.trim(); risSet(o, el.dataset.k, v); }); return o; };
    form.addEventListener('change', e => { if (e.target.dataset.lvl) { const o = read(); modal.querySelectorAll('[data-prev]').forEach(p => { p.innerHTML = risLevelChip(o[p.dataset.prev], true); }); } });
    form.addEventListener('submit', e => {
      e.preventDefault(); const o = read();
      if (!o.id) { toast('No/ID Risk wajib diisi.', true); return; }
      if (!o.deskripsi) { toast('Deskripsi risiko wajib diisi.', true); return; }
      if (D.risks.some(x => x.id === o.id && x !== orig && (!orig || x.id !== orig.id))) { toast('ID Risk sudah dipakai risiko lain.', true); return; }
      if (orig) { if (orig.id !== o.id) Object.values(D.bulanan).forEach(bm => { ['kri', 'perlakuan'].forEach(s => { if (bm[s] && bm[s][orig.id]) { bm[s][o.id] = bm[s][orig.id]; delete bm[s][orig.id]; } }); }); Object.assign(orig, o); }
      else D.risks.push(o);
      D.risks.sort((a, b) => (parseInt(a.kode, 10) || 999) - (parseInt(b.kode, 10) || 999));
      risSave(`${orig ? 'Edit' : 'Tambah'} ${o.id}`); closeModal(); if (!risAutoMaster()) toast(orig ? 'Risiko diperbarui.' : 'Risiko ditambahkan.');
    });
  });
}

/* ---------- 3. Pemantauan KRI bulanan ---------- */
function risPageKri(root) {
  const D = RIS.data, m = risMonth(), S = risMonthStats(m), edit = RIS.edit && risCan('data.edit'), K = risKin();
  root.innerHTML = `
    ${pageHead('Manajemen Risiko · Pemantauan KRI', `Pemantauan indikator risiko utama periode <b>${esc(m.label)}</b> · batas yang dicapai ditarik dari realisasi Kinerja s.d. bulan tersebut.`,
      risMonthSelect('risBulan') + (risCan('data.edit') ? `<button class="btn ${edit ? 'btn-success' : 'btn-outline'}" type="button" data-ris="toggle">${icon(edit ? 'check' : 'edit')} ${edit ? 'Simpan pemantauan' : 'Edit pemantauan'}</button>` : '') + `<a class="btn btn-outline" href="${risCetakUrl('kri', m.key)}" target="_blank" rel="noopener">${icon('printer')} Cetak PDF</a>`)}
    ${risSubnav()}${risLiveBar(K ? `data Kinerja ${esc(K.months[K.months.length - 1])} ${K.year}` : 'modul Kinerja belum dimuat')}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'check', color: 'green', label: 'KRI Hijau (aman)', value: S.kri.green, unit: `/ ${D.risks.length}`, delta: { val: 'pencapaian ≥ 100%', good: true, label: 'realisasi vs target Kinerja' } })}
      ${kpiCard({ icon: 'alert', color: 'amber', label: 'KRI Kuning (peringatan dini)', value: S.kri.amber, unit: `/ ${D.risks.length}`, delta: { val: '95 – 99,9%', good: S.kri.amber === 0, label: 'di dalam ambang ±5%' } })}
      ${kpiCard({ icon: 'zapOff', color: 'red', label: 'KRI Merah', value: S.kri.red, unit: `/ ${D.risks.length}`, delta: { val: '< 95%', good: S.kri.red === 0, label: 'di luar ambang' } })}
      ${kpiCard({ icon: 'flag', color: S.kri.ya ? 'orange' : 'primary', label: 'Perlu Tindak Lanjut', value: S.kri.ya, unit: 'KRI', delta: { val: S.kri.none ? `${S.kri.none} belum ada data` : 'semua terukur', good: !S.kri.none, label: '' } })}
    </div>
    <section class="card">
      ${cardHead(`Pemantauan KRI · ${esc(m.label)}`, edit ? 'Kosongkan "Batas yang dicapai" untuk memakai angka Kinerja otomatis · perubahan tersimpan saat menekan Simpan' : 'Lampu mengikuti pencapaian Kinerja: ≥100% hijau, ≥95% kuning, <95% merah · kolom "Perlu TL" & tindak lanjut dapat disunting')}
      <div class="table-wrap"><table class="ris-tbl ris-kri${edit ? ' is-edit' : ''}"><thead><tr><th>No/ID Risk</th><th>Deskripsi Risiko</th><th>KRI</th><th>Target</th><th>Batas Bawah</th><th>Batas Atas</th><th>Parameter</th><th>Batas yang Dicapai</th><th>Kinerja</th><th>Perlu TL?</th><th>Preventif / Responsif</th><th>Uraian Tindak Lanjut</th></tr></thead>
      <tbody>${D.risks.map(k => { const e = risKriEval(k, m); return `<tr data-id="${esc(k.id)}"><td class="small"><b>${esc(k.id)}</b></td><td><b data-ris-open="${esc(k.id)}" class="ris-link">${esc(k.deskripsi)}</b></td><td>${esc(k.kri.nama)}</td><td class="nowrap">${esc(k.kri.target)}</td><td class="nowrap">${esc(k.kri.bawah)}</td><td class="nowrap">${esc(k.kri.atas)}</td><td>${esc(k.kri.parameter)}</td>
        <td class="num">${edit ? `<input class="input kin-in" type="number" step="any" data-f="capai" value="${e.manual ? esc(e.override.capai) : ''}" placeholder="${e.auto == null ? '–' : rNum(e.auto)}" aria-label="Batas yang dicapai ${esc(k.id)}">` : `<b>${e.capai == null ? '–' : rNum(e.capai)}</b>${e.manual ? ' <span class="small muted" title="diisi manual">✎</span>' : ''}`}</td>
        <td>${risLamp(e.zone)} ${e.kpi ? `<span class="small">${esc(e.kpi.no)} · target ${rNum(e.target)} · ${e.pen == null ? 'belum ada data' : `pencapaian <b>${rNum(e.pen, 1)}%</b>`}</span>` : '<span class="small muted">tidak ditautkan</span>'}</td>
        <td>${edit ? `<select class="select sm" data-f="perluTL" aria-label="Perlu tindak lanjut ${esc(k.id)}"><option value="Tidak"${e.perluTL === 'Tidak' ? ' selected' : ''}>Tidak</option><option value="Ya"${e.perluTL === 'Ya' ? ' selected' : ''}>Ya</option></select>` : `<span class="badge ${e.perluTL === 'Ya' ? 'bg-orange' : 'bg-green'}">${esc(e.perluTL)}</span>`}</td>
        <td>${edit ? `<select class="select sm" data-f="jenis" aria-label="Jenis tindak lanjut ${esc(k.id)}">${['N/A', 'Preventif', 'Responsif', 'Preventif & Responsif'].map(o => `<option value="${o}"${e.jenis === o ? ' selected' : ''}>${o}</option>`).join('')}</select>` : esc(e.jenis)}</td>
        <td>${edit ? `<textarea class="input kin-in" rows="2" data-f="uraian" aria-label="Uraian tindak lanjut ${esc(k.id)}">${esc(e.uraian)}</textarea>` : `<span class="ris-pre small">${esc(e.uraian)}</span>`}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="small muted mt-2">Tingkat risiko & ambang mengikuti Risk Register. Sumber capaian: realisasi sub-indikator Kinerja UP3 Masohi (modul Kinerja) pada ${esc(m.label)}; bulan tanpa data Kinerja dapat diisi manual.</p>
    </section>`;
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-ris="toggle"]'); if (!b) return;
    if (!edit) { RIS.edit = true; navigate({ soft: true }); return; }
    const B = risMonthEnsure(m.key);
    root.querySelectorAll('tbody tr[data-id]').forEach(tr => { const id = tr.dataset.id, o = B.kri[id] || {}; const g = f => tr.querySelector(`[data-f="${f}"]`); const cap = g('capai').value.trim(); o.capai = cap === '' ? null : Number(cap); o.perluTL = g('perluTL').value; o.jenis = g('jenis').value; o.uraian = g('uraian').value.trim(); B.kri[id] = o; });
    RIS.edit = false; risSave(`Pemantauan KRI ${m.label}`); if (!risAutoMaster()) toast(`Pemantauan KRI ${m.label} disimpan.`);
  });
  return { export: () => ({ name: `Pemantauan-KRI-${m.key}`, headers: ['No/ID Risk', 'Deskripsi Risiko', 'KRI', 'Target', 'Batas Bawah', 'Batas Atas', 'Parameter', 'Batas yang Dicapai', 'Pencapaian Kinerja %', 'Perlu TL', 'Preventif/Responsif', 'Uraian'], rows: D.risks.map(k => { const e = risKriEval(k, m); return [k.id, k.deskripsi, k.kri.nama, k.kri.target, k.kri.bawah, k.kri.atas, k.kri.parameter, e.capai == null ? '' : e.capai, e.pen == null ? '' : e.pen, e.perluTL, e.jenis, e.uraian]; }) }) };
}

/* ---------- 4. Pemantauan perlakuan bulanan ---------- */
function risPagePerlakuan(root) {
  const D = RIS.data, m = risMonth(), S = risMonthStats(m), edit = RIS.edit && risCan('data.edit'), ST = RISIKO_MATRIX.statusPerlakuan;
  const stBadge = s => `<span class="badge ${s === 'PS' ? 'bg-green' : s === 'BS' ? 'bg-amber' : 'bg-red'}" title="${esc(ST[s] || s)}">${esc(s)}</span>`;
  const rowsHtml = D.risks.map(k => { const rs = risPerlakuanRows(k, m.key); return rs.map((r, i) => `<tr data-id="${esc(k.id)}" data-i="${i}">${i === 0 ? `<td rowspan="${rs.length}" class="small ris-top"><b data-ris-open="${esc(k.id)}" class="ris-link">${esc(k.id)}</b><div class="muted">${esc(k.deskripsi)}</div>${edit ? `<button class="btn btn-xs btn-outline mt-2" type="button" data-ris="add-item" data-id="${esc(k.id)}">${icon('plus')} Butir</button>` : ''}</td>` : ''}
      <td>${edit ? `<input class="input kin-in" type="text" data-f="uraian" value="${esc(r.uraian)}" aria-label="Uraian perlakuan">` : esc(r.uraian)}</td>
      <td>${edit ? `<textarea class="input kin-in" rows="2" data-f="catatan" aria-label="Catatan perkembangan">${esc(r.catatan)}</textarea>` : (r.catatan ? `<span class="ris-pre">${esc(r.catatan)}</span>` : '<span class="muted">–</span>')}</td>
      <td class="nowrap">${edit ? `<select class="select sm" data-f="status" aria-label="Status perlakuan">${['BP', 'BS', 'PS'].map(s => `<option value="${s}"${r.status === s ? ' selected' : ''}>${s}</option>`).join('')}</select>` : stBadge(r.status)}</td>
      <td>${edit ? `<select class="select sm" data-f="perluTL" aria-label="Perlu tindak lanjut"><option value="Tidak"${r.perluTL !== 'Ya' ? ' selected' : ''}>Tidak</option><option value="Ya"${r.perluTL === 'Ya' ? ' selected' : ''}>Ya</option></select>` : esc(r.perluTL || 'Tidak')}</td>
      <td>${edit ? `<div class="row" style="gap:4px"><input class="input kin-in" type="text" data-f="tl" value="${esc(r.tl || '')}" aria-label="Tindak lanjut"><button class="icon-btn" type="button" data-ris="del-item" title="Hapus butir" aria-label="Hapus butir">${icon('trash')}</button></div>` : (r.tl ? esc(r.tl) : '<span class="muted">–</span>')}</td></tr>`).join(''); }).join('');
  root.innerHTML = `
    ${pageHead('Manajemen Risiko · Pemantauan Perlakuan', `Progres pelaksanaan perlakuan risiko periode <b>${esc(m.label)}</b> · ${S.st.total} butir perlakuan pada ${D.risks.length} risiko.`,
      risMonthSelect('risBulan') + (risCan('data.edit') ? `<button class="btn ${edit ? 'btn-success' : 'btn-outline'}" type="button" data-ris="toggle">${icon(edit ? 'check' : 'edit')} ${edit ? 'Simpan pemantauan' : 'Edit pemantauan'}</button>` : '') + `<a class="btn btn-outline" href="${risCetakUrl('perlakuan', m.key)}" target="_blank" rel="noopener">${icon('printer')} Cetak PDF</a>`)}
    ${risSubnav()}${risLiveBar()}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'check', color: 'green', label: 'PS · Diterapkan Seluruhnya', value: S.st.PS, unit: `/ ${S.st.total}`, delta: { val: S.st.total ? `${Math.round(S.st.PS / S.st.total * 100)}%` : '–', good: true, label: 'butir perlakuan' } })}
      ${kpiCard({ icon: 'activity', color: 'amber', label: 'BS · Diterapkan Sebagian', value: S.st.BS, unit: `/ ${S.st.total}`, delta: { val: S.st.total ? `${Math.round(S.st.BS / S.st.total * 100)}%` : '–', good: S.st.BS === 0, label: 'masih berjalan' } })}
      ${kpiCard({ icon: 'zapOff', color: 'red', label: 'BP · Belum Diterapkan', value: S.st.BP, unit: `/ ${S.st.total}`, delta: { val: S.st.BP ? 'perlu perhatian' : 'tidak ada', good: S.st.BP === 0, label: '' } })}
      ${kpiCard({ icon: 'flag', color: S.st.ya ? 'orange' : 'primary', label: 'Perlu Tindak Lanjut', value: S.st.ya, unit: 'butir', delta: { val: `${D.risks.length} risiko dipantau`, good: true, label: `· ${esc(m.nm)}` } })}
    </div>
    <section class="card">
      ${cardHead(`Pemantauan Perlakuan Risiko · ${esc(m.label)}`, 'BP = belum diterapkan · BS = diterapkan sebagian · PS = diterapkan seluruhnya' + (edit ? ' · ubah lalu tekan Simpan' : ''))}
      <div class="table-wrap"><table class="ris-tbl ris-perl${edit ? ' is-edit' : ''}"><thead><tr><th style="min-width:200px">No/ID Risk · Deskripsi</th><th style="min-width:220px">Uraian Perlakuan Risiko</th><th style="min-width:220px">Catatan Perkembangan</th><th>Status</th><th>Perlu TL?</th><th style="min-width:160px">Tindak Lanjut</th></tr></thead><tbody id="risPerlBody">${rowsHtml}</tbody></table></div>
    </section>`;
  const collect = () => { const out = {}; root.querySelectorAll('#risPerlBody tr[data-id]').forEach(tr => { const g = f => tr.querySelector(`[data-f="${f}"]`); if (!g('uraian')) return; (out[tr.dataset.id] = out[tr.dataset.id] || []).push({ uraian: g('uraian').value.trim(), catatan: g('catatan').value.trim(), status: g('status').value, perluTL: g('perluTL').value, tl: g('tl').value.trim() }); }); return out; };
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-ris]'); if (!b) return;
    if (b.dataset.ris === 'toggle') {
      if (!edit) { RIS.edit = true; navigate({ soft: true }); return; }
      const B = risMonthEnsure(m.key), cur = collect(); D.risks.forEach(k => { B.perlakuan[k.id] = (cur[k.id] || []).filter(r => r.uraian); });
      RIS.edit = false; risSave(`Pemantauan perlakuan ${m.label}`); if (!risAutoMaster()) toast(`Pemantauan perlakuan ${m.label} disimpan.`);
    }
    if (b.dataset.ris === 'add-item' || b.dataset.ris === 'del-item') {
      const B = risMonthEnsure(m.key), cur = collect(); D.risks.forEach(k => { B.perlakuan[k.id] = cur[k.id] || []; });
      if (b.dataset.ris === 'add-item') B.perlakuan[b.dataset.id].push({ uraian: `${B.perlakuan[b.dataset.id].length + 1}. `, catatan: '', status: 'BS', perluTL: 'Tidak', tl: '' });
      else { const tr = b.closest('tr'); B.perlakuan[tr.dataset.id].splice(Number(tr.dataset.i), 1); }
      navigate({ soft: true });
    }
  });
  return { export: () => ({ name: `Pemantauan-Perlakuan-${m.key}`, headers: ['No/ID Risk', 'Deskripsi Risiko', 'Uraian Perlakuan', 'Catatan Perkembangan', 'Status', 'Perlu TL', 'Tindak Lanjut'], rows: D.risks.flatMap(k => risPerlakuanRows(k, m.key).map(r => [k.id, k.deskripsi, r.uraian, r.catatan, ST[r.status] || r.status, r.perluTL || 'Tidak', r.tl])) }) };
}

/* ---------- 5. Dokumen, konteks, tanda tangan, data ---------- */
const RIS_KONTEKS_FIELDS = [
  { k: 'internalPrev', label: 'A1. Konteks internal tahun sebelumnya', rows: 5 }, { k: 'eksternalPrev', label: 'A2. Konteks eksternal tahun sebelumnya', rows: 5 },
  { k: 'internal', label: 'B1. Konteks internal tahun berjalan', rows: 6 }, { k: 'eksternal', label: 'B2. Konteks eksternal tahun berjalan', rows: 6 },
  { k: 'sasaranStrategis', label: 'C. Sasaran strategis', rows: 3 }, { k: 'rincianSasaran', label: 'D. Rincian sasaran · format: uraian | target', rows: 9, cols: ['uraian', 'target'] },
  { k: 'stakeholder', label: 'E1. Stakeholder utama · format: nama | kaitan kepentingan', rows: 8, cols: ['nama', 'kaitan'] }, { k: 'kebutuhan', label: 'E2. Kebutuhan & harapan · format: nama | kepentingan | harapan (pisahkan butir dengan ;)', rows: 8, cols: ['nama', 'kepentingan', 'harapan'] },
  { k: 'referensi', label: 'F. Dokumen referensi', rows: 4 }, { k: 'isuPenting', label: 'Ringkasan eksekutif · konteks/isu penting', rows: 3 }, { k: 'rekomendasi', label: 'Ringkasan eksekutif · rekomendasi', rows: 3 },
];
const risLinesOut = (f, v) => (v || []).map(x => f.cols ? f.cols.map(c => String(x[c] || '').replace(/\n/g, '; ')).join(' | ') : x).join('\n');
const risLinesIn = (f, txt) => txt.split('\n').map(s => s.trim()).filter(Boolean).map(s => { if (!f.cols) return s; const parts = s.split('|').map(x => x.trim()); const o = {}; f.cols.forEach((c, i) => { o[c] = (parts[i] || '').replace(/;\s*/g, '\n'); }); return o; });
function risPageDokumen(root) {
  const D = RIS.data, m = risMonth(), sup = risIsSuper(), edit = sup && risCan('data.edit'), t = D.ttd, master = typeof MASTER !== 'undefined', auto = risAutoMaster();
  const ta = (id, label, val, rows, hint) => `<div class="field full"><label for="${id}">${label}</label><textarea id="${id}" rows="${rows}"${edit ? '' : ' readonly'}>${esc(val)}</textarea>${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
  const inp = (id, label, val, type = 'text') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(val == null ? '' : val)}"${edit ? '' : ' readonly'}></div>`;
  root.innerHTML = `
    ${pageHead('Manajemen Risiko · Dokumen & Cetak', `Profil Risiko ${esc(D.unitLong)} Tahun ${D.year}: konteks, ringkasan eksekutif, peta risiko, risk register, kriteria, serta laporan bulanan KRI & perlakuan.`, risMonthSelect('risBulan'))}
    ${risSubnav()}${risLiveBar()}
    <div class="grid grid-8-4">
      <div>
        <section class="card">
          ${cardHead('Cetak / simpan PDF', 'Dokumen dibuka di tab baru dengan tata letak resmi; gunakan tombol "Simpan PDF" atau Ctrl+P → Simpan sebagai PDF')}
          <div class="ris-docs">
            <a class="ris-doc" href="${risCetakUrl('profil')}" target="_blank" rel="noopener"><span class="kpi-icon bg-primary">${icon('file')}</span><div><b>Profil Risiko ${D.year}</b><span>Cover · konteks · ringkasan eksekutif · peta risiko · identifikasi · analisis · evaluasi · rencana perlakuan · target & KRI · kriteria</span></div>${icon('arrowRight')}</a>
            <a class="ris-doc" href="${risCetakUrl('kri', m.key)}" target="_blank" rel="noopener"><span class="kpi-icon bg-green">${icon('activity')}</span><div><b>Pemantauan KRI · ${esc(m.label)}</b><span>Indikator risiko utama, target, threshold, batas yang dicapai (dari Kinerja), perlu tindak lanjut</span></div>${icon('arrowRight')}</a>
            <a class="ris-doc" href="${risCetakUrl('perlakuan', m.key)}" target="_blank" rel="noopener"><span class="kpi-icon bg-orange">${icon('check')}</span><div><b>Pemantauan Perlakuan Risiko · ${esc(m.label)}</b><span>Catatan perkembangan tiap butir perlakuan, status BP/BS/PS, tindak lanjut</span></div>${icon('arrowRight')}</a>
          </div>
        </section>
        ${sup ? `        <section class="card">
          ${cardHead('Konteks profil risiko', `Hanya superadmin · satu baris = satu butir · ${auto ? 'simpan langsung masuk ke Data Master (semua perangkat)' : 'tersimpan di browser ini sampai kunci master diisi'}`)}
          <form id="risKonForm" class="ris-form one"><div class="form-row"><div class="field"><label for="risTgl">Tanggal penyampaian</label><input id="risTgl" type="date" value="${esc(D.tanggal || '')}"${edit ? '' : ' readonly'}></div>${inp('risOleh', 'Disampaikan oleh', D.disampaikanOleh)}</div>
            ${RIS_KONTEKS_FIELDS.map(f => ta('risK_' + f.k, f.label, risLinesOut(f, D.konteks[f.k]), f.rows)).join('')}
            <div class="ris-form-sec"><h4>Tanda tangan dokumen</h4></div>
            <div class="form-row">${inp('risTtdSNama', 'Disetujui oleh · nama', t.setuju.nama)}${inp('risTtdUNama', 'Disusun oleh · nama', t.susun.nama)}</div>
            <div class="form-row">${inp('risTtdSJab', 'Jabatan (laporan bulanan)', t.setuju.jabatan)}${inp('risTtdUJab', 'Jabatan (laporan bulanan)', t.susun.jabatan)}</div>
            <div class="form-row">${inp('risTtdSJabP', 'Jabatan (profil risiko)', t.setuju.jabatanProfil)}${inp('risTtdUJabP', 'Jabatan (profil risiko)', t.susun.jabatanProfil)}</div>
            ${edit ? `<div class="modal-foot full" style="justify-content:space-between"><button class="btn btn-ghost" type="button" data-ris="ttd-profil" title="Isi nama Manager & Asman Perencanaan dari data Profil Pengusahaan">${icon('users')} Ambil nama dari Profil</button><button class="btn btn-primary" type="submit">${icon('check')} Simpan konteks & tanda tangan</button></div>` : ''}
          </form>
        </section>` : ''}
      </div>
      <div>
        <section class="card">
          ${cardHead('Data modul', `Sumber aktif: ${esc(risSourceLabel())}`)}
          <div class="ris-data">
            <div class="kv"><span>Risiko</span><b>${D.risks.length}</b></div><div class="kv"><span>Bulan dengan pemantauan tersimpan</span><b>${Object.keys(D.bulanan).length ? Object.keys(D.bulanan).sort().map(k => esc(k)).join(', ') : '–'}</b></div><div class="kv"><span>Data master</span><b>${master ? (MASTER.has('risiko') ? 'tersedia' : 'belum ada bagian risiko') : 'tidak aktif'}</b></div>
            <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
              ${risCan('master.edit') && master ? `<button class="btn btn-primary btn-sm" type="button" data-ris="master-save" title="Simpan data aktif ke Data Master agar dipakai semua perangkat">${icon('layers')} Simpan ke Data Master</button>` : ''}
              ${master && MASTER.has('risiko') ? `<button class="btn btn-outline btn-sm" type="button" data-ris="master-use">${icon('refresh')} Pakai data master</button>` : ''}
              <button class="btn btn-outline btn-sm" type="button" data-ris="json-dl">${icon('download')} Unduh cadangan (JSON)</button>
              ${edit ? `<label class="btn btn-outline btn-sm" style="cursor:pointer">${icon('arrowUp')} Impor cadangan<input type="file" accept="application/json,.json" id="risJsonUp" hidden></label><button class="btn btn-ghost btn-sm" type="button" data-ris="reset">${icon('undo')} Reset ke data awal</button>` : ''}
            </div>
            <p class="small muted mt-2">${auto ? 'Setiap simpan oleh superadmin langsung ditulis ke Data Master, sehingga semua perangkat dan pengguna memakai profil risiko yang sama; riwayat versi ada di menu Data Master.' : sup ? 'Kunci master belum diisi di browser ini: simpanan hanya tersimpan lokal. Isi kunci di menu Data Master → Kunci tulis agar simpanan langsung ke basis data bersama.' : 'Perubahan di modul ini tersimpan di browser (lokal). Superadmin yang menyimpannya ke Data Master supaya perangkat lain memakai profil risiko yang sama.'}</p>
          </div>
        </section>
        <section class="card">
          ${cardHead('Cara kerja', '')}
          <ul class="ris-help"><li><b>Risk Register</b> adalah sumber semua dokumen; tingkat inheren/residu/target dihitung dari matriks 5×5 (kriteria kemungkinan & dampak PLN).</li><li><b>KRI bulanan</b> mengambil realisasi sub-indikator Kinerja yang ditautkan pada tiap risiko (mis. SAIDI → KPI 3a) sehingga "batas yang dicapai" terisi otomatis; bisa ditimpa manual.</li><li><b>Perlakuan bulanan</b> mencatat progres tiap butir mitigasi; butir awal diambil dari rencana perlakuan di register.</li><li>Dokumen cetak meniru format PROFIL RISIKO UP3 MASOHI dan PEMANTAUAN KRI; nama penanda tangan & tanggal diatur di halaman ini.</li></ul>
        </section>
      </div>
    </div>
    <section class="card">
      ${cardHead('Pratinjau Profil Risiko', 'Tampilan sama dengan hasil cetak · perbesar lewat tombol di kanan', `<a class="btn btn-outline btn-sm" href="${risCetakUrl('profil')}" target="_blank" rel="noopener">${icon('eye')} Buka penuh</a>`)}
      <iframe class="ris-preview" id="risPreview" src="${risCetakUrl('profil')}&embed=1" title="Pratinjau dokumen Profil Risiko" loading="lazy"></iframe>
    </section>`;
  const form = root.querySelector('#risKonForm');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault(); if (!edit) return;
    D.tanggal = root.querySelector('#risTgl').value || D.tanggal; D.disampaikanOleh = root.querySelector('#risOleh').value.trim();
    RIS_KONTEKS_FIELDS.forEach(f => { D.konteks[f.k] = risLinesIn(f, root.querySelector('#risK_' + f.k).value); });
    const g = id => root.querySelector('#' + id).value.trim();
    D.ttd = { setuju: { nama: g('risTtdSNama'), jabatan: g('risTtdSJab'), jabatanProfil: g('risTtdSJabP') }, susun: { nama: g('risTtdUNama'), jabatan: g('risTtdUJab'), jabatanProfil: g('risTtdUJabP') } };
    risSave('Konteks & tanda tangan'); if (!risAutoMaster()) toast('Konteks dan tanda tangan disimpan.');
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-ris]'); if (!b) return; const a = b.dataset.ris;
    if (a === 'ttd-profil') { try { const P = typeof PROFIL !== 'undefined' ? PROFIL : null; const mgr = P && P.org && P.org.manager; const ren = P && P.org && (P.org.induk || []).find(x => /asman.*(ren|perencanaan)/i.test(x.jabatan || '')); if (mgr && mgr.nama) root.querySelector('#risTtdSNama').value = mgr.nama.toUpperCase(); if (ren && ren.nama) root.querySelector('#risTtdUNama').value = ren.nama.toUpperCase(); toast(mgr ? 'Nama diambil dari Profil Pengusahaan; tekan Simpan.' : 'Data profil tidak tersedia.', !mgr); } catch (err) { toast('Data profil tidak tersedia.', true); } }
    if (a === 'master-save') { if (!confirm('Simpan profil risiko & pemantauan aktif ke Data Master? Semua perangkat akan memakai data ini.')) return; b.disabled = true; masterSave(risSec(RIS.year), RIS.data, `Risiko ${D.year} · ${Object.keys(D.bulanan).length} bulan pemantauan`).then(() => { localStorage.removeItem(risLsKey(RIS.year)); risApplyMaster(true); toast('Profil risiko disimpan ke Data Master.'); }).catch(err => { b.disabled = false; toast(err.message || 'Gagal menyimpan ke master.', true); }); }
    if (a === 'master-use') { if (RIS.origin === 'local' && !confirm('Ganti suntingan lokal dengan data master?')) return; localStorage.removeItem(risLsKey(RIS.year)); risApplyMaster(true); toast('Memakai data master.'); }
    if (a === 'json-dl') { const blob = new Blob([JSON.stringify(RIS.data, null, 1)], { type: 'application/json' }); const u = URL.createObjectURL(blob); const al = document.createElement('a'); al.href = u; al.download = `risiko-up3-masohi-${D.year}.json`; al.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
    if (a === 'reset') { if (!confirm('Buang semua suntingan lokal dan kembali ke data master/awal?')) return; risResetData(); toast('Data modul risiko direset.'); }
  });
  const up = root.querySelector('#risJsonUp'); if (up) up.addEventListener('change', () => { const f = up.files[0]; if (!f) return; if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `cadangan risiko · ${f.name}`); f.text().then(txt => { const j = JSON.parse(txt); if (!j || !Array.isArray(j.risks)) throw new Error('bukan cadangan modul risiko'); RIS.data = risNormalize(j); risSave('Impor cadangan JSON'); toast('Cadangan diimpor.'); }).catch(err => toast('Gagal impor: ' + err.message, true)); });
  return {};
}
