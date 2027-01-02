/* MATA — Log aktivitas pengguna (Netlify Function v2 + Netlify Blobs)
   Browser setiap pengguna mengirim peristiwa (masuk, keluar, membuka halaman, unduh, unggah, laporan WA,
   perubahan akun, penyimpanan master) dalam kelompok kecil. Log dibaca hanya oleh superadmin dengan kunci
   master (X-Master-Key, variabel lingkungan MASTER_KEY) dari halaman Log Aktivitas.

   Jalur (lihat config.path):
   - GET    /api/log/status                    -> { ok, configured, keyConfigured, today, last, days }
   - POST   /api/log  {events:[...]}           -> { ok, n } (maks 50 peristiwa per kiriman, dari halaman situs ini)
   - GET    /api/log?from=YYYY-MM-DD&to=YYYY-MM-DD (X-Master-Key) -> { ok, events:[...terbaru dulu], days:{tgl:n}, truncated }
   - DELETE /api/log?before=YYYY-MM-DD           (X-Master-Key) -> hapus hari sebelum tanggal itu
   Penyimpanan: store "audit" — d/<YYYY-MM-DD> (array peristiwa hari itu, maks 5000), meta {days:{}, last, pruned}.
   Yang disimpan per peristiwa: t (waktu server), ev, d (rincian), p (halaman), by {email,name,role}, dev (perangkat ringkas),
   ip (dari header Netlify). Kata sandi tidak pernah dikirim maupun disimpan. */
import { getStore } from '@netlify/blobs';
import { timingSafeEqual, createHash } from 'node:crypto';

export const config = { path: ['/api/log', '/api/log/*'] };

const MAX_EVENTS_POST = 50, MAX_PER_DAY = 5000, MAX_READ = 4000, KEEP_DAYS = 90, MAX_BODY = 64 * 1024;
const EV_RE = /^[a-z][a-z0-9.-]{1,30}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Master-Key', 'Access-Control-Max-Age': '86400' };

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS } });
const fail = (status, error) => json(status, { ok: false, error });
const store = () => getStore({ name: 'audit', consistency: 'strong' });
const now = () => new Date().toISOString();
const dayOf = iso => String(iso).slice(0, 10);
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

function authed(req) {
  const want = process.env.MASTER_KEY || '';
  const got = req.headers.get('x-master-key') || '';
  if (!want || !got) return false;
  const a = createHash('sha256').update(want).digest(), b = createHash('sha256').update(got).digest();
  return timingSafeEqual(a, b);
}
function sameSite(req, url) {
  // Penjagaan ringan: hanya terima kiriman dari halaman situs ini (atau tanpa Referer, mis. alat uji).
  const ref = req.headers.get('referer') || req.headers.get('origin') || '';
  if (!ref) return true;
  try { const h = new URL(ref).host; return h === url.host || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h); } catch (e) { return false; }
}
function clientIp(req) {
  return clip(req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0], 45);
}
/* Bersihkan satu peristiwa dari browser; waktu memakai jam server bila jam klien kosong atau melenceng > 10 menit. */
function sanitize(e, ip, tServer) {
  if (!e || typeof e !== 'object') return null;
  const ev = clip(e.ev, 30); if (!EV_RE.test(ev)) return null;
  let t = clip(e.t, 30); const ms = Date.parse(t);
  if (!ms || Math.abs(ms - Date.parse(tServer)) > 10 * 60 * 1000) t = tServer;
  const by = e.by && typeof e.by === 'object' ? e.by : {};
  return {
    t, ev, d: clip(e.d, 200), p: clip(e.p, 80), dev: clip(e.dev, 60), ip,
    by: { email: clip(by.email, 80).toLowerCase() || 'anonim', name: clip(by.name, 60), role: clip(by.role, 24) },
  };
}
async function getMeta(st) { return (await st.get('meta', { type: 'json' })) || { days: {}, last: null, pruned: null }; }
/* Simpan dengan tulis-bersyarat (etag) dan coba ulang agar kiriman serentak dari beberapa browser tidak saling menimpa. */
async function appendDay(st, day, items) {
  for (let i = 0; i < 4; i++) {
    const cur = await st.getWithMetadata(`d/${day}`, { type: 'json' });
    const arr = cur && Array.isArray(cur.data) ? cur.data : [];
    const next = arr.concat(items).slice(-MAX_PER_DAY);
    const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
    let res; try { res = await st.setJSON(`d/${day}`, next, opt); } catch (e) { res = null; }
    if (!res || res.modified !== false) return next.length; // res kosong = versi pustaka tanpa tulis-bersyarat: anggap berhasil
  }
  // menyerah pada syarat etag: tulis biasa agar peristiwa tidak hilang
  const cur = (await st.get(`d/${day}`, { type: 'json' })) || [];
  const next = cur.concat(items).slice(-MAX_PER_DAY); await st.setJSON(`d/${day}`, next); return next.length;
}
async function prune(st, meta, before) {
  const { blobs } = await st.list({ prefix: 'd/' });
  let n = 0;
  for (const b of blobs) { const day = b.key.slice(2); if (day < before) { await st.delete(b.key); delete meta.days[day]; n++; } }
  return n;
}
const listDays = (from, to) => { const out = []; const d = new Date(from + 'T00:00:00Z'); const end = new Date(to + 'T00:00:00Z'); for (let i = 0; i < 120 && d <= end; i++) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } return out; };

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/log\/?/, '').replace(/\/+$/, '');
  const method = req.method.toUpperCase();
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  let st;
  try { st = store(); } catch (e) { return fail(503, 'Penyimpanan Netlify Blobs tidak tersedia: ' + e.message); }

  try {
    if (path === 'status') {
      if (method !== 'GET') return fail(405, 'Metode tidak didukung');
      const meta = await getMeta(st); const today = dayOf(now());
      return json(200, { ok: true, configured: true, keyConfigured: !!process.env.MASTER_KEY, today: meta.days[today] || 0, last: meta.last, days: Object.keys(meta.days).length });
    }
    if (path !== '') return fail(404, 'Jalur tidak dikenal');

    if (method === 'POST') {
      if (!sameSite(req, url)) return fail(403, 'Asal permintaan tidak diizinkan');
      const len = Number(req.headers.get('content-length') || 0); if (len > MAX_BODY) return fail(413, 'Kiriman terlalu besar');
      const text = await req.text(); if (text.length > MAX_BODY) return fail(413, 'Kiriman terlalu besar');
      let body; try { body = JSON.parse(text); } catch (e) { return fail(400, 'JSON tidak valid'); }
      const tServer = now(), ip = clientIp(req);
      const items = (Array.isArray(body.events) ? body.events : []).slice(0, MAX_EVENTS_POST).map(e => sanitize(e, ip, tServer)).filter(Boolean);
      if (!items.length) return json(200, { ok: true, n: 0 });
      // kelompokkan per hari (kiriman yang melewati tengah malam)
      const byDay = new Map(); items.forEach(e => { const k = dayOf(e.t); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); });
      const meta = await getMeta(st);
      for (const [day, arr] of byDay) meta.days[day] = await appendDay(st, day, arr);
      meta.last = tServer;
      const today = dayOf(tServer);
      if (meta.pruned !== today) { // rapikan sekali sehari: hari lebih tua dari KEEP_DAYS dihapus
        const cut = new Date(Date.parse(today) - KEEP_DAYS * 86400000).toISOString().slice(0, 10);
        try { await prune(st, meta, cut); } catch (e) { /* abaikan */ }
        meta.pruned = today;
      }
      await st.setJSON('meta', meta);
      return json(200, { ok: true, n: items.length });
    }

    if (method === 'GET') {
      if (!authed(req)) return fail(process.env.MASTER_KEY ? 401 : 503, process.env.MASTER_KEY ? 'Kunci master salah atau belum dimasukkan' : 'MASTER_KEY belum diatur di Netlify');
      const today = dayOf(now());
      const to = DAY_RE.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : today;
      const from = DAY_RE.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : to;
      if (from > to) return fail(400, 'Rentang tanggal terbalik');
      const meta = await getMeta(st);
      const days = listDays(from, to).filter(d => meta.days[d]).reverse(); // terbaru dulu
      let events = [], truncated = false;
      for (const d of days) {
        const arr = (await st.get(`d/${d}`, { type: 'json' })) || [];
        events = events.concat(arr.slice().reverse());
        if (events.length >= MAX_READ) { events = events.slice(0, MAX_READ); truncated = true; break; }
      }
      const dayCounts = {}; listDays(from, to).forEach(d => { if (meta.days[d]) dayCounts[d] = meta.days[d]; });
      return json(200, { ok: true, from, to, events, days: dayCounts, truncated, last: meta.last });
    }

    if (method === 'DELETE') {
      if (!authed(req)) return fail(401, 'Kunci master salah atau belum dimasukkan');
      const before = url.searchParams.get('before') || '';
      if (!DAY_RE.test(before)) return fail(400, 'Parameter before (YYYY-MM-DD) wajib');
      const meta = await getMeta(st); const n = await prune(st, meta, before); await st.setJSON('meta', meta);
      return json(200, { ok: true, removedDays: n });
    }
    return fail(405, 'Metode tidak didukung');
  } catch (e) {
    return fail(500, e.message || String(e));
  }
};
