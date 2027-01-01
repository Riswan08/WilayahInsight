/* ============================================================
   MATA — Modul Niaga & Pelanggan · lapisan data
   Sumber: Google Sheets "Laporan 309 UP3 Masohi" (publik), tab RAW 309 DOWNLOAD =
   Laporan Penjualan Tenaga Listrik (309) mentah per unit (UP3 + 5 ULP) per bulan,
   dari Desember 2023 s.d. bulan berjalan. Dibaca lewat ekspor CSV per gid (seluruh baris,
   tidak terpengaruh filter di sheet; gviz per gid hanya cadangan), lalu diolah di aplikasi:
     • rekap  — per unit × tarif × 12 bulan tahun berjalan: pelanggan, daya (VA), kWh, rupiah
     • plg    — penambahan pelanggan (selisih posisi antarbulan; Januari vs Desember tahun lalu):
                bulanan, kumulatif, posisi (total), YoY kumulatif tahun lalu vs tahun ini,
                penambahan per tarif & golongan (UP3)
     • jual   — kWh bulanan, kumulatif (GWh), YoY kumulatif (GWh), kWh per tarif & golongan (UP3)
     • daya   — tambahan daya (selisih VA antarbulan) bulanan, kumulatif (MVA), posisi VA,
                YoY kumulatif (MVA), tambahan per tarif & golongan (UP3)
   Memakai sisCsv/gsNum dari js/sistem-data.js bila ada; di halaman publik memakai parser cadangan di bawah.
   ============================================================ */
const NIA_GS = {
  id: '1AOjIOEVf2OCLHS1UcV8ppvlTpI19LLXOZ-C52k8vWtg',
  url: 'https://docs.google.com/spreadsheets/d/1AOjIOEVf2OCLHS1UcV8ppvlTpI19LLXOZ-C52k8vWtg/edit?gid=0#gid=0',
  gid: { raw: 0 }, sheet: 'RAW 309 DOWNLOAD',
  tahun: 2026,
};
const NIA_LIVE_KEY = 'wilayah-niaga-live-v3', NIA_UI_KEY = 'wilayah-niaga-ui-v1', NIA_LIVE_TTL = 10 * 60 * 1000;
const NIA_UNITS = ['UP3 MASOHI', 'ULP MASOHI', 'ULP KAIRATU', 'ULP PIRU', 'ULP KOBISONTA', 'ULP BULA'];
const NIA_GOL = { S: 'Sosial', R: 'Rumah Tangga', B: 'Bisnis', I: 'Industri', P: 'Pemerintah', T: 'Traksi', C: 'Curah', L: 'Layanan Khusus' };
const NIA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const NIA_BLN_IDX = { januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5, juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11 };

const NIA = { live: { data: null, status: 'idle', error: '', at: 0, inflight: null, tried: 0 }, ui: { bulan: null, unit: 'UP3 MASOHI' } };
(function niaLoadUi() { try { Object.assign(NIA.ui, JSON.parse(localStorage.getItem(NIA_UI_KEY)) || {}); } catch (e) { /* abaikan */ } })();
function niaSaveUi() { try { localStorage.setItem(NIA_UI_KEY, JSON.stringify(NIA.ui)); } catch (e) { /* abaikan */ } }
const niaUnitLabel = u => u.replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => /^(UP3|ULP)$/.test(m) ? m : a + b.toLowerCase());

/* ---------- Pengambilan ---------- */
const niaCsvParse = text => { // CSV RFC4180: kutip, koma, baris baru di dalam kutip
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
};
const niaCsv = text => typeof sisCsv === 'function' ? sisCsv(text) : niaCsvParse(text);
const niaExportUrl = gid => `https://docs.google.com/spreadsheets/d/${NIA_GS.id}/export?format=csv&gid=${gid}`;
const niaGidUrl = gid => `https://docs.google.com/spreadsheets/d/${NIA_GS.id}/gviz/tq?tqx=out:csv&gid=${gid}`;
async function niaRead(url, nama) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status} (tab ${nama})`);
  const t = await r.text(); if (/^\s*<(!DOCTYPE|html)/i.test(t.slice(0, 300))) throw new Error(`Sheet tidak dapat diakses publik (tab ${nama})`);
  return niaCsv(t);
}
async function niaFetchGid(gid, nama) { try { return await niaRead(niaExportUrl(gid), nama); } catch (e) { return niaRead(niaGidUrl(gid), nama); } }

/* ---------- Parser RAW 309 ---------- */
// Kolom laporan 309: [0] tarif, [4] pelanggan, [5] daya (VA), [6] pemakaian kWh (jumlah), [15] rupiah penjualan (jumlah).
// Pelanggan/daya/rupiah bergaya Indonesia (titik ribuan, koma desimal); kWh bergaya AS (koma ribuan, titik desimal).
const niaId = v => { const t = String(v == null ? '' : v).trim(); if (!t || /^[-–]+$/.test(t) || /^#/.test(t)) return 0; const n = Number(t.replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const niaUs = v => { const t = String(v == null ? '' : v).trim(); if (!t || /^[-–]+$/.test(t) || /^#/.test(t)) return 0; const n = Number(t.replace(/,/g, '')); return isFinite(n) ? n : 0; };
const NIA_RE_TARIF = /^[SRBIPTCL](\.\d+M?)?\s*(\/|$)/; // "S.1 / 450 VA I", "R.1M / 900 VA I", "P.3", "L / TR s.d 200 kVA"; bukan "II"/"III" (sub-blok) atau "LAPORAN…"
const niaV0 = () => ({ plg: 0, va: 0, kwh: 0, rp: 0 });
const niaVAdd = (a, b) => ({ plg: a.plg + b.plg, va: a.va + b.va, kwh: a.kwh + b.kwh, rp: a.rp + b.rp });
const niaVSum = arr => arr.reduce(niaVAdd, niaV0());
/* rows → raw[tahun][unit][bulan 0-11] = { total, gol: {G: v}, tarif: [{label, kode, gol, v}] }
   Tata letak kolom berbeda antarblok (lebar: pelanggan kolom 4 … rupiah kolom 15; rapat: 1, 2, 3, 11), jadi posisi kolom
   dibaca dari baris judul "TARIF … PELANGGAN … DAYA" dan baris "JUMLAH … JUMLAH" tiap blok; gaya angka kWh ditentukan per blok. */
function niaParseRaw(rows) {
  const out = {}; const blocks = []; let unit = null, cur = null;
  rows.forEach(r => {
    const c0 = (r[0] || '').trim(), u = c0.toUpperCase();
    if (NIA_UNITS.includes(u)) { unit = u; cur = null; return; } // kepala blok: "UP3 MASOHI" lalu (untuk ULP) "ULP …"
    const mb = u.match(/^BULAN\s*:\s*([A-Z]+)\s+(\d{4})/);
    if (mb) { const m = NIA_BLN_IDX[mb[1].toLowerCase()], y = +mb[2]; cur = (m == null || !unit) ? null : { y, m, unit, cols: null, rows: [] }; if (cur) blocks.push(cur); return; }
    if (!cur) return;
    const up = r.map(x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().toUpperCase());
    if (!cur.cols && up[0] === 'TARIF' && up.includes('PELANGGAN')) { cur.cols = { plg: up.indexOf('PELANGGAN'), va: up.findIndex(x => /^DAYA/.test(x)), kwhStart: up.findIndex(x => /^PEMAKAIAN/.test(x)), kwh: -1, rp: -1 }; return; }
    if (cur.cols && cur.cols.kwh < 0) { const js = up.map((x, i) => x === 'JUMLAH' ? i : -1).filter(i => i >= 0); if (js.length >= 2) { cur.cols.kwh = js.find(i => i >= cur.cols.kwhStart); cur.cols.rp = js[js.length - 1]; } return; }
    if (cur.cols && cur.cols.kwh >= 0) cur.rows.push(r);
  });
  blocks.forEach(b => {
    const c = b.cols; if (!c || c.plg < 0 || c.va < 0 || c.kwh < 0 || c.rp < 0) return;
    let us = 0, id = 0; b.rows.forEach(r => { const t = String(r[c.kwh] || '').trim(); if (/,\d{3}\.\d+$/.test(t)) us++; else if (/\.\d{3},\d+$/.test(t)) id++; });
    const kwhNum = us > id || (us === id && c.plg > 1) ? niaUs : niaId; // AS ("56,297.07") pada tata letak lebar, Indonesia ("30.547,40") pada tata letak rapat
    const val = r => ({ plg: niaId(r[c.plg]), va: niaId(r[c.va]), kwh: kwhNum(r[c.kwh]), rp: niaId(r[c.rp]) });
    const Y = out[b.y] = out[b.y] || {}; const U = Y[b.unit] = Y[b.unit] || {}; const blk = U[b.m] = { total: null, gol: {}, tarif: [] };
    b.rows.forEach(r => {
      const c0 = (r[0] || '').trim(), u = c0.toUpperCase();
      if (/^JUMLAH\s*$/.test(u)) { blk.total = val(r); return; }
      const mj = u.match(/^JUMLAH\s+([A-Z])$/); if (mj) { blk.gol[mj[1]] = val(r); return; }
      if (!NIA_RE_TARIF.test(c0)) return;
      const kode = c0.split('/')[0].replace(/\s+/g, ''), gol = kode.charAt(0); if (!NIA_GOL[gol]) return;
      blk.tarif.push({ label: c0.replace(/\s+/g, ' '), kode, gol, v: val(r) });
    });
  });
  return out;
}
/* raw → model yang dipakai halaman: { rekap, plg, jual, daya } (bentuk sama dengan tab rekap lama) */
function niaBuildYear(raw, Y) {
  const P = Y - 1;
  const blk = (y, u, m) => (raw[y] && raw[y][u] && raw[y][u][m]) || null;
  const tot = (y, u, m) => { const b = blk(y, u, m); return b ? (b.total || niaVSum(b.tarif.map(t => t.v))) : null; };
  const rekap = {};
  NIA_UNITS.forEach(u => {
    const months = Array.from({ length: 12 }, (_, m) => blk(Y, u, m));
    const labels = []; months.forEach(b => b && b.tarif.forEach(t => { if (!labels.some(x => x.label === t.label)) labels.push({ label: t.label, kode: t.kode, gol: t.gol }); }));
    const tarif = labels.map(l => ({ ...l, m: months.map(b => b ? niaVSum(b.tarif.filter(t => t.label === l.label).map(t => t.v)) : niaV0()) })).filter(t => t.m.some(x => x.plg || x.va || x.kwh || x.rp));
    const gol = {}; Object.keys(NIA_GOL).forEach(g => { const arr = months.map(b => b ? (b.gol[g] || niaVSum(b.tarif.filter(t => t.gol === g).map(t => t.v))) : niaV0()); if (arr.some(x => x.plg || x.va || x.kwh || x.rp)) gol[g] = arr; });
    rekap[u] = { tarif, gol, total: months.map((b, m) => tot(Y, u, m) || niaV0()) };
  });
  const posisi = (y, u, k) => Array.from({ length: 12 }, (_, m) => { const t = tot(y, u, m); return t ? t[k] : null; });
  const selisih = (y, u, k) => { const cur = posisi(y, u, k), dec = tot(y - 1, u, 11); return cur.map((v, m) => { if (v == null) return 0; const p = m ? cur[m - 1] : (dec ? dec[k] : null); return p == null ? 0 : v - p; }); };
  const cum = arr => { let s = 0; return arr.map(v => (s += v)); };
  const kodeVal = (b, k, by) => { const o = {}; if (b) b.tarif.forEach(t => { const key = by === 'kode' ? t.kode : t.gol; o[key] = (o[key] || 0) + t.v[k]; }); return o; };
  const kinds = { plg: { k: 'plg', delta: true, skala: 1 }, jual: { k: 'kwh', delta: false, skala: 1e6 }, daya: { k: 'va', delta: true, skala: 1e6 } };
  const data = { rekap, year: Y, tahun: Object.keys(raw).map(Number).sort() };
  Object.entries(kinds).forEach(([kind, o]) => {
    const K = { kumulatif: {}, bulanan: {}, total: {}, yoy: {}, tarif: {}, gol: {} };
    NIA_UNITS.forEach(u => {
      const pos = posisi(Y, u, o.k), ada = pos.map(v => v != null), bul = o.delta ? selisih(Y, u, o.k) : pos.map(v => v || 0);
      K.bulanan[u] = bul; K.total[u] = pos.map(v => v || 0); K.kumulatif[u] = cum(bul).map((v, m) => ada[m] ? v / o.skala : 0);
      const posP = posisi(P, u, o.k), adaP = posP.map(v => v != null), bulP = o.delta ? selisih(P, u, o.k) : posP.map(v => v || 0);
      K.yoy[u] = { [P]: cum(bulP).map((v, m) => adaP[m] ? v / o.skala : 0), [Y]: K.kumulatif[u].slice() };
    });
    ['kode', 'gol'].forEach(by => {
      const acc = {}; const U = 'UP3 MASOHI';
      for (let m = 0; m < 12; m++) {
        const b = blk(Y, U, m); if (!b) continue;
        const cur = kodeVal(b, o.k, by), prev = o.delta ? kodeVal(m ? blk(Y, U, m - 1) : blk(P, U, 11), o.k, by) : null;
        new Set([...Object.keys(cur), ...Object.keys(prev || {})]).forEach(key => { if (!acc[key]) acc[key] = Array(12).fill(0); acc[key][m] = (cur[key] || 0) - (prev ? (prev[key] || 0) : 0); });
      }
      K[by === 'kode' ? 'tarif' : 'gol'] = acc;
    });
    data[kind] = K;
  });
  return data;
}

/* Semua tahun yang ada di RAW 309 dibangun sekaligus: data.byYear[tahun]; tahun yang ditampilkan mengikuti filter tahun global */
function niaBuild(raw) {
  const has = y => { const u = raw[y] && raw[y]['UP3 MASOHI']; return !!u && Object.values(u).some(b => b && ((b.total && b.total.plg > 0) || b.tarif.some(t => t.v.plg > 0))); };
  const years = Object.keys(raw).map(Number).filter(has).sort((a, b) => a - b);
  const byYear = {}; years.forEach(Y => { byYear[Y] = niaBuildYear(raw, Y); });
  return { tahun: years, byYear };
}
const niaYears = () => { const L = NIA.live.data; return L && L.byYear ? Object.keys(L.byYear).map(Number).sort((a, b) => a - b) : []; };
const niaYearPick = () => { const ys = niaYears(); return typeof yearPick === 'function' ? yearPick(ys) : { y: ys[ys.length - 1] || NIA_GS.tahun, fallback: false }; };
const niaYear = () => niaYearPick().y || NIA_GS.tahun;
function niaLiveEmit() { document.dispatchEvent(new CustomEvent('niaga:update')); }
function niaLiveLoad() { try { const d = JSON.parse(localStorage.getItem(NIA_LIVE_KEY)); if (d && d.data && d.data.byYear) Object.assign(NIA.live, { data: d.data, at: d.at || 0, status: 'cache' }); } catch (e) { /* abaikan */ } }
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
    const rows = await niaFetchGid(NIA_GS.gid.raw, NIA_GS.sheet);
    const raw = niaParseRaw(rows); const data = niaBuild(raw);
    if (!data.tahun.length) throw new Error(`Tab ${NIA_GS.sheet} tidak dikenali (blok UP3 MASOHI tidak ditemukan)`);
    NIA.live.data = data; NIA.live.at = Date.now(); NIA.live.status = 'ok'; NIA.live.inflight = null; niaLiveSave(); done(); niaLiveEmit();
  })().catch(e => { NIA.live.status = NIA.live.data ? 'cache' : 'error'; NIA.live.error = e.message; NIA.live.inflight = null; done(); niaLiveEmit(); });
  return NIA.live.inflight;
}

/* ---------- Akses data ---------- */
const niaData = () => { const L = NIA.live.data; if (!L || !L.byYear) return null; return L.byYear[niaYear()] || null; };
/* Bulan (indeks 0–11) yang sudah ada datanya: pelanggan total UP3 > 0 */
function niaMonths() { const D = niaData(); if (!D) return []; const t = D.rekap['UP3 MASOHI'].total; return t.map((x, i) => x.plg > 0 ? i : -1).filter(i => i >= 0); }
function niaCurMonth() { const ms = niaMonths(); if (!ms.length) return null; const b = NIA.ui.bulan; return ms.includes(b) ? b : ms[ms.length - 1]; }
const niaMonthLabel = m => m == null ? '—' : `${NIA_BULAN[m]} ${niaYear()}`;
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
function niaYoy(kind, unit) { const D = niaData(); const Y = niaYear(); const y = D && D[kind] && D[kind].yoy && D[kind].yoy[unit]; return { [Y - 1]: (y && y[String(Y - 1)]) || Array(12).fill(0), [Y]: (y && y[String(Y)]) || Array(12).fill(0) }; }
/* Kumulatif → bulanan */
const niaBulananDariKumulatif = arr => arr.map((v, i) => i ? v - arr[i - 1] : v);
const niaPct = (a, b) => b ? (a - b) / Math.abs(b) * 100 : null;
