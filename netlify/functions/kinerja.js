/* MATA — REST API modul Kinerja (Netlify Function, hanya-baca)
   Sumber data: js/kinerja-data.js (snapshot NKO UP3 & ULP Masohi yang sama dengan aplikasi).
   Jalur: /api/kinerja[/<path>]  ->  /.netlify/functions/kinerja/<path>  (lihat netlify.toml)

   GET /api/kinerja                              -> indeks: meta data + daftar endpoint
   GET /api/kinerja/bulan                        -> daftar bulan yang tersedia
   GET /api/kinerja/unit                         -> daftar unit + NKO bulan terpilih
   GET /api/kinerja/unit/:key[?bulan=]           -> detail unit: NKO, ringkasan, semua KPI bulan tsb
   GET /api/kinerja/unit/:key/kpi[?bulan=]       -> tabel KPI unit (dukung ?format=csv)
   GET /api/kinerja/unit/:key/kpi/:no            -> satu KPI dengan deret target/realisasi/pencapaian/nilai
   GET /api/kinerja/ranking[?bulan=]             -> peringkat NKO semua unit (dukung ?format=csv)
   GET /api/kinerja/nko                          -> deret NKO per bulan semua unit
   GET /api/kinerja/ringkasan[?bulan=]           -> ringkasan lintas unit (tercapai/total, rata-rata, terendah)
   GET /api/kinerja/kpi-utama                    -> 13 KPI utama (bobot, nilai per bulan) dari sumber

   Parameter bulan: nomor bulan 1–12 (mis. 11), nama ("November"/"nov"), atau "YYYY-MM"; default bulan terakhir.
   Respons JSON UTF-8, CORS terbuka (GET), di-cache 5 menit. Angka pencapaian dalam persen, status:
   >= 100 "Tercapai", >= 95 "Perlu Perhatian", < 95 "Di Bawah Target", kosong "Belum ada data". */
'use strict';

const { KIN_SNAPSHOT } = require('../../js/kinerja-data.js');

const BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const D = KIN_SNAPSHOT;
const has = v => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
const round = (v, d = 2) => (has(v) ? Math.round(Number(v) * 10 ** d) / 10 ** d : null);

const headers = (extra = {}) => ({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=300, s-maxage=300',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'X-Content-Type-Options': 'nosniff',
  ...extra,
});
const json = (status, body) => ({ statusCode: status, headers: headers(), body: JSON.stringify(body) });
const fail = (status, error, detail) => json(status, { ok: false, error, ...(detail ? { detail } : {}) });
const csvOut = (name, rows) => ({
  statusCode: 200,
  headers: headers({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `inline; filename="${name}.csv"` }),
  body: '\uFEFF' + rows.map(r => r.map(c => { const s = c == null ? '' : String(c); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n'),
});

/* ---------- pembantu data ---------- */
const months = () => D.months;
const monthNo = i => BULAN.indexOf(String(D.months[i] || '').toLowerCase()) + 1; // 1–12
const monthObj = i => ({ index: i, nomor: monthNo(i), nama: D.months[i], kode: `${D.year}-${String(monthNo(i)).padStart(2, '0')}` });
function monthIdx(q) {
  const n = months().length; if (!n) return -1;
  if (q == null || q === '' || q === 'terakhir' || q === 'latest') return n - 1;
  const s = String(q).trim().toLowerCase();
  let m = s.match(/^\d{4}-(\d{1,2})$/); if (m) return D.months.findIndex((_, i) => monthNo(i) === Number(m[1]));
  if (/^\d{1,2}$/.test(s)) return D.months.findIndex((_, i) => monthNo(i) === Number(s));
  return D.months.findIndex(x => x.toLowerCase() === s || x.toLowerCase().startsWith(s));
}
const unitByKey = k => D.units.find(u => u.key === String(k || '').toLowerCase());
const unitBrief = u => ({ key: u.key, label: u.label, subtitle: u.subtitle, isUP3: !!u.isUP3 });
function status(p) {
  if (!has(p)) return { kode: 'none', label: 'Belum ada data' };
  if (p >= 100) return { kode: 'tercapai', label: 'Tercapai' };
  if (p >= 95) return { kode: 'perhatian', label: 'Perlu Perhatian' };
  return { kode: 'bawah', label: 'Di Bawah Target' };
}
const kpiRow = (k, m) => ({
  no: k.no, nama: k.name, satuan: k.satuan || '', bobot: has(k.bobot) ? Number(k.bobot) : (k.bobot ?? null), kelompok: !!k.isGroup, induk: k.parent ?? null, polaritas: k.polarity || null,
  target: k.target[m] ?? null, realisasi: round(k.realisasi[m], 4), pencapaian: round(k.pencapaian[m]), nilai: round(k.nilai100 ? k.nilai100[m] : null), status: status(k.pencapaian[m]),
});
const kpiFull = k => ({
  no: k.no, nama: k.name, satuan: k.satuan || '', bobot: has(k.bobot) ? Number(k.bobot) : (k.bobot ?? null), kelompok: !!k.isGroup, induk: k.parent ?? null, polaritas: k.polarity || null,
  bulan: D.months.map((_, i) => ({ ...monthObj(i), target: k.target[i] ?? null, realisasi: round(k.realisasi[i], 4), pencapaian: round(k.pencapaian[i]), nilai: round(k.nilai100 ? k.nilai100[i] : null), status: status(k.pencapaian[i]).kode })),
});
const subs = (u, m) => u.kpi.filter(k => !k.isGroup && has(k.pencapaian[m]));
function summary(u, m) {
  const s = subs(u, m), tercapai = s.filter(k => k.pencapaian[m] >= 100), bawah = s.filter(k => k.pencapaian[m] < 100);
  const sorted = s.slice().sort((a, b) => a.pencapaian[m] - b.pencapaian[m]);
  const brief = k => k ? { no: k.no, nama: k.name, pencapaian: round(k.pencapaian[m]) } : null;
  return {
    nko: round(u.nko[m]), nkoSebelumnya: m > 0 ? round(u.nko[m - 1]) : null, deltaNko: m > 0 && has(u.nko[m]) && has(u.nko[m - 1]) ? round(u.nko[m] - u.nko[m - 1]) : null,
    subIndikator: s.length, tercapai: tercapai.length, perluPerhatian: s.filter(k => k.pencapaian[m] >= 95 && k.pencapaian[m] < 100).length, diBawahTarget: s.filter(k => k.pencapaian[m] < 95).length,
    rataPencapaian: s.length ? round(s.reduce((t, k) => t + k.pencapaian[m], 0) / s.length) : null,
    terendah: brief(sorted[0]), tertinggi: brief(sorted[sorted.length - 1]),
    belumTercapai: bawah.map(brief),
  };
}
const meta = () => ({ sumber: D.source, diambil: D.fetchedAt, diperbarui: D.updatedAt || null, tahun: D.year, jumlahBulan: D.months.length, bulanTerakhir: monthObj(D.months.length - 1), unit: D.units.map(unitBrief) });

/* ---------- handler ---------- */
exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: headers(), body: '' };
  if (event.httpMethod !== 'GET') return fail(405, 'Hanya GET yang didukung.');
  const q = event.queryStringParameters || {};
  const mm = (event.path || '').match(/\/(?:api\/kinerja|\.netlify\/functions\/kinerja)(?:\/(.*))?$/);
  const parts = (mm && mm[1] ? mm[1] : '').replace(/\/+$/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const base = `${event.headers && event.headers['x-forwarded-proto'] ? event.headers['x-forwarded-proto'] : 'https'}://${(event.headers && event.headers.host) || 'mata-up3masohi.netlify.app'}/api/kinerja`;
  if (!D.months.length) return fail(503, 'Snapshot kinerja kosong.');

  try {
    const m = monthIdx(q.bulan);
    if (q.bulan != null && m < 0) return fail(400, `Bulan "${q.bulan}" tidak tersedia.`, { tersedia: D.months.map((_, i) => monthObj(i)) });
    const B = monthObj(m);

    if (!parts.length) return json(200, {
      ok: true, nama: 'MATA · API Kinerja UP3 Masohi', versi: 1, meta: meta(),
      endpoint: {
        bulan: `${base}/bulan`, unit: `${base}/unit`, detailUnit: `${base}/unit/{key}?bulan=11`, kpiUnit: `${base}/unit/{key}/kpi?bulan=11&format=csv`, satuKpi: `${base}/unit/{key}/kpi/{no}`,
        ranking: `${base}/ranking?bulan=11`, nko: `${base}/nko`, ringkasan: `${base}/ringkasan?bulan=11`, kpiUtama: `${base}/kpi-utama`,
      },
      catatan: 'Parameter bulan: nomor 1–12, nama bulan, atau YYYY-MM; default bulan terakhir. Pencapaian dalam persen (maks 110); nilai = bobot × pencapaian.',
    });

    const [a, b, c, d] = parts;
    if (a === 'bulan' && !b) return json(200, { ok: true, tahun: D.year, bulan: D.months.map((_, i) => monthObj(i)) });

    if (a === 'unit' && !b) return json(200, { ok: true, bulan: B, unit: D.units.map(u => ({ ...unitBrief(u), nko: round(u.nko[m]), nkoSebelumnya: m > 0 ? round(u.nko[m - 1]) : null, ...(() => { const s = summary(u, m); return { tercapai: s.tercapai, subIndikator: s.subIndikator }; })() })) });

    if (a === 'unit' && b) {
      const u = unitByKey(b); if (!u) return fail(404, `Unit "${b}" tidak ditemukan.`, { tersedia: D.units.map(x => x.key) });
      if (!c) return json(200, { ok: true, bulan: B, unit: unitBrief(u), nko: D.months.map((_, i) => ({ ...monthObj(i), nko: round(u.nko[i]) })), ringkasan: summary(u, m), kpi: u.kpi.map(k => kpiRow(k, m)) });
      if (c === 'kpi' && !d) {
        const rows = u.kpi.map(k => kpiRow(k, m));
        if ((q.format || '').toLowerCase() === 'csv') return csvOut(`kinerja-${u.key}-${B.kode}`, [['No', 'Indikator', 'Satuan', 'Bobot', 'Target', 'Realisasi', 'Pencapaian (%)', 'Nilai', 'Status', 'Kelompok', 'Induk'], ...rows.map(r => [r.no, r.nama, r.satuan, r.bobot, r.target, r.realisasi, r.pencapaian, r.nilai, r.status.label, r.kelompok ? 'ya' : '', r.induk ?? ''])]);
        return json(200, { ok: true, bulan: B, unit: unitBrief(u), jumlah: rows.length, kpi: rows });
      }
      if (c === 'kpi' && d) {
        const k = u.kpi.find(x => x.no.toLowerCase() === d.toLowerCase()); if (!k) return fail(404, `KPI "${d}" tidak ditemukan pada ${u.label}.`, { tersedia: u.kpi.map(x => x.no) });
        return json(200, { ok: true, unit: unitBrief(u), kpi: kpiFull(k), anak: u.kpi.filter(x => x.parent === k.no).map(x => ({ no: x.no, nama: x.name })) });
      }
      return fail(404, 'Jalur tidak dikenal.');
    }

    if (a === 'ranking' && !b) {
      const rows = D.units.map(u => ({ ...unitBrief(u), nko: round(u.nko[m]), nkoSebelumnya: m > 0 ? round(u.nko[m - 1]) : null })).filter(r => has(r.nko)).sort((x, y) => y.nko - x.nko).map((r, i) => ({ peringkat: i + 1, ...r }));
      if ((q.format || '').toLowerCase() === 'csv') return csvOut(`ranking-nko-${B.kode}`, [['Peringkat', 'Unit', 'NKO', 'NKO bulan sebelumnya'], ...rows.map(r => [r.peringkat, r.label, r.nko, r.nkoSebelumnya])]);
      return json(200, { ok: true, bulan: B, ranking: rows, ulpTerbaik: rows.find(r => !r.isUP3) || null });
    }

    if (a === 'nko' && !b) return json(200, { ok: true, tahun: D.year, bulan: D.months.map((_, i) => monthObj(i)), unit: D.units.map(u => ({ ...unitBrief(u), nko: u.nko.map(v => round(v)) })) });

    if (a === 'ringkasan' && !b) {
      const per = D.units.map(u => ({ ...unitBrief(u), ...summary(u, m) }));
      const up3 = per.find(x => x.isUP3) || per[0], ulp = per.filter(x => !x.isUP3);
      return json(200, { ok: true, bulan: B, up3: up3 ? { key: up3.key, label: up3.label, nko: up3.nko, deltaNko: up3.deltaNko, tercapai: up3.tercapai, subIndikator: up3.subIndikator, terendah: up3.terendah } : null,
        ulp: ulp.map(x => ({ key: x.key, label: x.label, nko: x.nko, deltaNko: x.deltaNko, tercapai: x.tercapai, subIndikator: x.subIndikator, terendah: x.terendah })).sort((x, y) => (y.nko || 0) - (x.nko || 0)),
        agregat: { unitTercapaiNko100: per.filter(x => has(x.nko) && x.nko >= 100).length, totalUnit: per.length, rataNkoUlp: ulp.length ? round(ulp.reduce((t, x) => t + (x.nko || 0), 0) / ulp.length) : null } });
    }

    if (a === 'kpi-utama' && !b) return json(200, { ok: true, bulan: D.months.map((_, i) => monthObj(i)), kpi: (D.mainKPIs || []).map(k => ({ nama: k.name, bobot: k.bobot, nilai: (k.nilai100 || []).map(v => round(v)) })) });

    return fail(404, 'Jalur tidak dikenal.', { lihat: base });
  } catch (e) {
    return fail(500, 'Kesalahan server.', String(e && e.message || e));
  }
};
