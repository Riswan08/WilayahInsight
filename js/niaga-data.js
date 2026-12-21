/* ============================================================
   MATA — Modul Niaga & Pelanggan · lapisan data
   Sumber: Google Sheets "Rekap 309 UP3 Masohi 2026" (publik, dibaca lewat
   endpoint gviz CSV per gid). Memakai sisCsv/gsNum dari js/sistem-data.js bila ada; di halaman publik tanpa modul Sistem memakai parser cadangan di bawah.
   Tab yang dipakai:
     • REKAP PENAMBAHAN PELANGGAN  — penambahan per unit (kumulatif & bulanan),
       jumlah pelanggan per unit, YoY 2025/2026, penambahan per tarif & golongan
     • REKAP PENJUALAN             — kWh per unit (kumulatif GWh & bulanan), YoY,
       kWh per tarif & golongan
     • REKAP DAYA TERSAMBUNG       — tambahan daya per unit (MVA kumulatif, VA bulanan),
       total VA per unit, YoY, VA per tarif & golongan
     • REKAP 309 th 2026           — per unit × tarif × 12 bulan: pelanggan, daya (VA),
       kWh, rupiah
   ============================================================ */
const NIA_GS = {
  id: '1dPvBQa6kWXc0U3-9ZowC8MWsLGypLFcKlQS5PBd6Xpo',
  url: 'https://docs.google.com/spreadsheets/d/1dPvBQa6kWXc0U3-9ZowC8MWsLGypLFcKlQS5PBd6Xpo/edit?usp=sharing',
  gid: { plg: 728628629, jual: 692792531, daya: 1045928649, rekap: 1825817559 },
  tahun: 2026,
};
const NIA_LIVE_KEY = 'wilayah-niaga-live-v1', NIA_UI_KEY = 'wilayah-niaga-ui-v1', NIA_LIVE_TTL = 10 * 60 * 1000;
const NIA_UNITS = ['UP3 MASOHI', 'ULP MASOHI', 'ULP KAIRATU', 'ULP PIRU', 'ULP KOBISONTA', 'ULP BULA'];
const NIA_GOL = { S: 'Sosial', R: 'Rumah Tangga', B: 'Bisnis', I: 'Industri', P: 'Pemerintah', T: 'Traksi', C: 'Curah', L: 'Layanan Khusus' };
const NIA_GOL_NAMA = { SOSIAL: 'S', 'RUMAH TANGGA': 'R', BISNIS: 'B', INDUSTRI: 'I', PEMERINTAH: 'P', TRAKSI: 'T', CURAH: 'C', 'LAYANAN KHUSUS': 'L' };
const NIA_TARIF_CODES = ['S.1', 'S.2', 'R.1', 'R.1M', 'R.2', 'R.3', 'B.1', 'B.2', 'B.3', 'I.1', 'I.2', 'I.3', 'I.4', 'P.1', 'P.2', 'P.3', 'T', 'C', 'L', 'TOTAL'];
const NIA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const NIA = { live: { data: null, status: 'idle', error: '', at: 0, inflight: null, tried: 0 }, ui: { bulan: null, unit: 'UP3 MASOHI' } };
(function niaLoadUi() { try { Object.assign(NIA.ui, JSON.parse(localStorage.getItem(NIA_UI_KEY)) || {}); } catch (e) { /* abaikan */ } })();
function niaSaveUi() { try { localStorage.setItem(NIA_UI_KEY, JSON.stringify(NIA.ui)); } catch (e) { /* abaikan */ } }
const niaUnitLabel = u => u.replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => /^(UP3|ULP)$/.test(m) ? m : a + b.toLowerCase());

/* ---------- Parser cadangan (landing page memuat berkas ini tanpa sistem-data.js) ---------- */
const niaCsvParse = text => { // CSV RFC4180: kutip, koma, baris baru di dalam kutip
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c; }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); } return rows;
};
const niaCsv = text => typeof sisCsv === 'function' ? sisCsv(text) : niaCsvParse(text);
const niaGsNum = v => { // '1.234.567' · '1.234,5' · '12.5' · '(25)' · '-' → angka / null
  if (typeof gsNum === 'function') return gsNum(v);
  if (v == null) return null; let t = String(v).replace(/\s+/g, '').replace(/^-$/, ''); if (!t || /^#/.test(t)) return null;
  if (/^\(.*\)$/.test(t)) t = '-' + t.slice(1, -1);
  t = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  const n = Number(t.replace(/%$/, '')); return isFinite(n) ? n : null;
};

/* ---------- Pengambilan ---------- */
const niaGidUrl = gid => `https://docs.google.com/spreadsheets/d/${NIA_GS.id}/gviz/tq?tqx=out:csv&gid=${gid}`;
async function niaFetchGid(gid, nama) {
  const r = await fetch(niaGidUrl(gid), { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status} (${nama})`);
  const t = await r.text(); if (/^\s*<(!DOCTYPE|html)/i.test(t.slice(0, 300))) throw new Error(`Sheet tidak dapat diakses publik (${nama})`);
  return niaCsv(t);
}
/* Angka sheet: '1.234.567' (ribuan titik), '19,08' / '-0,25' (desimal koma), '12,63%' */
const niaNum = v => { const t = String(v == null ? '' : v).trim().replace(/%$/, ''); if (/^-?\d+,\d+$/.test(t)) return Number(t.replace(',', '.')); return niaGsNum(t); };
const niaNums = (row, from, n = 12) => Array.from({ length: n }, (_, i) => niaNum(row[from + i]) || 0);
const niaCell = (r, i) => (r[i] || '').trim();

/* Tab REKAP (pelanggan / penjualan / daya): blok kiri per unit, blok kanan per tarif & golongan */
function niaParseRekapTab(rows) {
  const out = { kumulatif: {}, bulanan: {}, total: {}, yoy: {}, tarif: {}, gol: {} };
  let mode = null, yoyUnit = null;
  rows.forEach(r => {
    const c2 = niaCell(r, 2), c2u = c2.toUpperCase();
    if (/^REALISASI KUMULATIF/.test(c2u)) { mode = 'kumulatif'; yoyUnit = null; }
    else if (/^REALISASI BULANAN/.test(c2u)) { mode = 'bulanan'; yoyUnit = null; }
    else if (/^REKAP 309/.test(c2u)) { mode = 'total'; yoyUnit = null; }
    else if (/^ANALISA YOY/.test(c2u)) { mode = 'yoy'; yoyUnit = null; }
    else if (mode && mode !== 'yoy' && NIA_UNITS.includes(c2u)) out[mode][c2u] = niaNums(r, 3);
    else if (mode === 'yoy') {
      if (NIA_UNITS.includes(c2u)) { yoyUnit = c2u; out.yoy[yoyUnit] = {}; }
      else if (yoyUnit && /^(2025|2026)$/.test(c2)) out.yoy[yoyUnit][c2] = niaNums(r, 3);
    }
    const c17 = niaCell(r, 17), c17u = c17.toUpperCase();
    if (c17 && NIA_TARIF_CODES.includes(c17) && !out.tarif[c17] && r.length > 29) out.tarif[c17] = niaNums(r, 18);
    if (c17u && NIA_GOL_NAMA[c17u] && !out.gol[NIA_GOL_NAMA[c17u]]) out.gol[NIA_GOL_NAMA[c17u]] = niaNums(r, 18);
  });
  return out;
}

/* Tab REKAP 309: per unit × tarif × 12 bulan (4 kolom per bulan: pelanggan, VA, kWh, Rp) */
function niaParseRekap309(rows) {
  const units = {}; let cur = null;
  const mk = () => ({ tarif: [], gol: {}, total: null });
  const read = r => Array.from({ length: 12 }, (_, m) => ({ plg: niaNum(r[1 + m * 4]) || 0, va: niaNum(r[2 + m * 4]) || 0, kwh: niaNum(r[3 + m * 4]) || 0, rp: niaNum(r[4 + m * 4]) || 0 }));
  rows.forEach(r => {
    const c0 = niaCell(r, 0), c0u = c0.toUpperCase();
    if (NIA_UNITS.includes(c0u)) { cur = units[c0u] = mk(); return; }
    if (!cur || !c0 || /^(TARIF|REKAP 309)$/i.test(c0)) return;
    if (/^JUMLAH\s*$/i.test(c0)) { cur.total = read(r); return; }
    const mj = c0.match(/^JUMLAH\s+([A-Z])$/i); if (mj) { cur.gol[mj[1].toUpperCase()] = read(r); return; }
    const kode = c0.split('/')[0].trim(); const gol = kode.charAt(0).toUpperCase();
    if (!NIA_GOL[gol]) return;
    const m = read(r); if (!m.some(x => x.plg || x.va || x.kwh || x.rp)) return; // tarif kosong sepanjang tahun
    cur.tarif.push({ label: c0.replace(/\s+/g, ' '), kode, gol, m });
  });
  return units;
}

function niaLiveEmit() { document.dispatchEvent(new CustomEvent('niaga:update')); }
function niaLiveLoad() { try { const d = JSON.parse(localStorage.getItem(NIA_LIVE_KEY)); if (d && d.data && d.data.rekap) Object.assign(NIA.live, { data: d.data, at: d.at || 0, status: 'cache' }); } catch (e) { /* abaikan */ } }
function niaLiveSave() { try { localStorage.setItem(NIA_LIVE_KEY, JSON.stringify({ data: NIA.live.data, at: NIA.live.at })); } catch (e) { /* kuota */ } }
niaLiveLoad();
const niaLiveFresh = () => NIA.live.data && Date.now() - NIA.live.at < NIA_LIVE_TTL;
function niaLiveFetch(force) {
  if (NIA.live.inflight) return NIA.live.inflight;
  if (!force && (niaLiveFresh() || Date.now() - NIA.live.tried < NIA_LIVE_TTL)) return Promise.resolve();
  NIA.live.tried = Date.now();
  let done; NIA.live.inflight = new Promise(r => { done = r; });
  NIA.live.status = 'loading'; NIA.live.error = ''; niaLiveEmit();
  (async () => {
    const [plg, jual, daya, rekap] = await Promise.all([
      niaFetchGid(NIA_GS.gid.plg, 'REKAP PENAMBAHAN PELANGGAN'), niaFetchGid(NIA_GS.gid.jual, 'REKAP PENJUALAN'),
      niaFetchGid(NIA_GS.gid.daya, 'REKAP DAYA TERSAMBUNG'), niaFetchGid(NIA_GS.gid.rekap, 'REKAP 309 th 2026'),
    ]);
    const data = { plg: niaParseRekapTab(plg), jual: niaParseRekapTab(jual), daya: niaParseRekapTab(daya), rekap: niaParseRekap309(rekap) };
    if (!data.rekap['UP3 MASOHI'] || !data.rekap['UP3 MASOHI'].total) throw new Error('Tab REKAP 309 tidak dikenali (baris JUMLAH UP3 tidak ditemukan)');
    NIA.live.data = data; NIA.live.at = Date.now(); NIA.live.status = 'ok'; NIA.live.inflight = null; niaLiveSave(); done(); niaLiveEmit();
  })().catch(e => { NIA.live.status = NIA.live.data ? 'cache' : 'error'; NIA.live.error = e.message; NIA.live.inflight = null; done(); niaLiveEmit(); });
  return NIA.live.inflight;
}

/* ---------- Akses data ---------- */
const niaData = () => NIA.live.data;
/* Bulan (indeks 0–11) yang sudah ada datanya: pelanggan total UP3 > 0 */
function niaMonths() { const D = niaData(); if (!D) return []; const t = D.rekap['UP3 MASOHI'].total; return t.map((x, i) => x.plg > 0 ? i : -1).filter(i => i >= 0); }
function niaCurMonth() { const ms = niaMonths(); if (!ms.length) return null; const b = NIA.ui.bulan; return ms.includes(b) ? b : ms[ms.length - 1]; }
const niaMonthLabel = m => m == null ? '—' : `${NIA_BULAN[m]} ${NIA_GS.tahun}`;
function niaUnit() { return NIA_UNITS.includes(NIA.ui.unit) ? NIA.ui.unit : 'UP3 MASOHI'; }
/* Agregat unit pada bulan m: {plg, va, kwh, rp} + turunan */
function niaTotal(unit, m) { const D = niaData(); const u = D && D.rekap[unit]; const t = u && u.total && u.total[m]; return t ? { ...t, rpkwh: t.kwh ? t.rp / t.kwh : 0, vaplg: t.plg ? t.va / t.plg : 0 } : { plg: 0, va: 0, kwh: 0, rp: 0, rpkwh: 0, vaplg: 0 }; }
/* Rangkuman per golongan (S/R/B/I/P/L…) pada bulan m untuk unit */
function niaGolongan(unit, m) {
  const D = niaData(); const u = D && D.rekap[unit]; if (!u) return [];
  const sumTarif = g => u.tarif.filter(t => t.gol === g).reduce((a, t) => ({ plg: a.plg + t.m[m].plg, va: a.va + t.m[m].va, kwh: a.kwh + t.m[m].kwh, rp: a.rp + t.m[m].rp }), { plg: 0, va: 0, kwh: 0, rp: 0 });
  return Object.keys(NIA_GOL).map(g => ({ g, nama: NIA_GOL[g], ...(u.gol[g] ? u.gol[g][m] : sumTarif(g)) })).filter(x => x.plg || x.kwh || x.rp);
}
/* Baris tarif unit pada bulan m (dengan subtotal golongan) */
function niaTarifRows(unit, m) {
  const D = niaData(); const u = D && D.rekap[unit]; if (!u) return [];
  const out = []; Object.keys(NIA_GOL).forEach(g => {
    const rows = u.tarif.filter(t => t.gol === g && (t.m[m].plg || t.m[m].kwh || t.m[m].rp));
    if (!rows.length) return;
    rows.forEach(t => out.push({ tipe: 'tarif', g, label: t.label, kode: t.kode, ...t.m[m] }));
    const s = u.gol[g] ? u.gol[g][m] : rows.reduce((a, t) => ({ plg: a.plg + t.m[m].plg, va: a.va + t.m[m].va, kwh: a.kwh + t.m[m].kwh, rp: a.rp + t.m[m].rp }), { plg: 0, va: 0, kwh: 0, rp: 0 });
    out.push({ tipe: 'sub', g, label: 'Jumlah ' + NIA_GOL[g], kode: g, ...s });
  });
  return out;
}
/* Deret 12 bulan untuk unit dari tab REKAP: kind 'plg'|'jual'|'daya', blok 'kumulatif'|'bulanan'|'total' */
function niaSeri(kind, blok, unit) { const D = niaData(); const t = D && D[kind] && D[kind][blok] && D[kind][blok][unit]; return t || Array(12).fill(0); }
function niaYoy(kind, unit) { const D = niaData(); const y = D && D[kind] && D[kind].yoy && D[kind].yoy[unit]; return { 2025: (y && y['2025']) || Array(12).fill(0), 2026: (y && y['2026']) || Array(12).fill(0) }; }
/* Kumulatif → bulanan */
const niaBulananDariKumulatif = arr => arr.map((v, i) => i ? v - arr[i - 1] : v);
const niaPct = (a, b) => b ? (a - b) / Math.abs(b) * 100 : null;
