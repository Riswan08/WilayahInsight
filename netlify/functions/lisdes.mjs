/* MATA — akun Lisdes Monitor bersama (Netlify Function v2 + Netlify Blobs)
   Superadmin memasukkan akun Lisdes Monitor SATU KALI (dengan kunci master). Fungsi ini masuk ke
   aplikasi sumber, menyimpan sesi + kredensial di store privat "lisdes" (tidak pernah dikirim ke
   browser), lalu meneruskan /api/state ke semua perangkat yang membuka MATA. Bila token sumber
   kedaluwarsa, fungsi masuk ulang sendiri dengan kredensial tersimpan.

   Jalur (lihat config.path):
   - GET    /lisdes-api/status                       -> { ok, configured, user:{username,nama,role}, at, by, source }
   - GET    /lisdes-api/state[?rev=N]                -> state Lisdes Monitor (304 + X-Rev bila tidak berubah)
   - POST   /lisdes-api/masuk {username,password,by} (X-Master-Key) -> masuk ke sumber & simpan akun bersama
   - DELETE /lisdes-api/akun                         (X-Master-Key) -> hapus akun bersama
   Penyimpanan: store "lisdes" — akun. */
import { getStore } from '@netlify/blobs';
import { timingSafeEqual, createHash } from 'node:crypto';

export const config = { path: ['/lisdes-api', '/lisdes-api/*'] };

const SRC = (process.env.LISDES_BASE || 'https://lisdes-monitor.netlify.app').replace(/\/+$/, '');
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Master-Key', 'Access-Control-Expose-Headers': 'X-Rev', 'Access-Control-Max-Age': '86400' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS } });
const fail = (status, error) => json(status, { ok: false, error });
const store = () => getStore({ name: 'lisdes', consistency: 'strong' });
const now = () => new Date().toISOString();

function authed(req) {
  const want = process.env.MASTER_KEY || '';
  const got = req.headers.get('x-master-key') || '';
  if (!want || !got) return false;
  const a = createHash('sha256').update(want).digest(), b = createHash('sha256').update(got).digest();
  return timingSafeEqual(a, b);
}
function sameSite(req, url) {
  // Penjagaan ringan: hanya layani permintaan dari halaman situs ini (atau tanpa Referer, mis. alat uji).
  const ref = req.headers.get('referer') || req.headers.get('origin') || '';
  if (!ref) return true;
  try { const h = new URL(ref).host; return h === url.host || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h); } catch (e) { return false; }
}
async function srcLogin(username, password) {
  const r = await fetch(SRC + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ username, password }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.token) throw Object.assign(new Error(d.error || `Masuk Lisdes Monitor gagal (HTTP ${r.status})`), { status: r.status === 401 ? 401 : 502 });
  return d; // { token, exp, user }
}
const pub = acc => acc
  ? { configured: true, user: { username: acc.username, nama: (acc.user && acc.user.nama) || '', role: (acc.user && acc.user.role) || '' }, at: acc.at, by: acc.by || '' }
  : { configured: false };

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/lisdes-api\/?/, '').replace(/\/+$/, '');
  const method = req.method.toUpperCase();
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  let st;
  try { st = store(); } catch (e) { return fail(503, 'Penyimpanan Netlify Blobs tidak tersedia: ' + e.message); }

  try {
    if (path === '' || path === 'status') {
      if (method !== 'GET') return fail(405, 'Metode tidak didukung');
      const acc = await st.get('akun', { type: 'json' });
      return json(200, { ok: true, ...pub(acc), source: SRC, keyConfigured: !!process.env.MASTER_KEY });
    }
    if (path === 'masuk') {
      if (method !== 'POST') return fail(405, 'Metode tidak didukung');
      if (!process.env.MASTER_KEY) return fail(503, 'MASTER_KEY belum diatur di Netlify');
      if (!authed(req)) return fail(401, 'Kunci master salah');
      const b = await req.json().catch(() => ({}));
      const username = String(b.username || '').trim().toLowerCase(), password = String(b.password || '');
      if (!username || !password) return fail(400, 'Isi nama pengguna dan kata sandi');
      const d = await srcLogin(username, password);
      const acc = { username, password, token: d.token, exp: d.exp || 0, user: d.user || { username }, at: now(), by: String(b.by || '').slice(0, 80) };
      await st.setJSON('akun', acc);
      return json(200, { ok: true, ...pub(acc) });
    }
    if (path === 'akun') {
      if (method !== 'DELETE') return fail(405, 'Metode tidak didukung');
      if (!authed(req)) return fail(401, 'Kunci master salah');
      await st.delete('akun');
      return json(200, { ok: true, configured: false });
    }
    if (path === 'state') {
      if (method !== 'GET') return fail(405, 'Metode tidak didukung');
      if (!sameSite(req, url)) return fail(403, 'Akses ditolak');
      const acc = await st.get('akun', { type: 'json' });
      if (!acc) return fail(404, 'Akun Lisdes Monitor bersama belum diatur');
      const rev = url.searchParams.get('rev');
      const call = token => fetch(SRC + '/api/state' + (rev ? '?rev=' + encodeURIComponent(rev) : ''), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } });
      let r = await call(acc.token);
      if (r.status === 401) { // token sumber kedaluwarsa: masuk ulang dengan kredensial tersimpan
        let d;
        try { d = await srcLogin(acc.username, acc.password); }
        catch (e) { return fail(502, `Sesi akun bersama berakhir dan masuk ulang gagal (${e.message}). Superadmin perlu memasukkan akun Lisdes Monitor lagi.`); }
        acc.token = d.token; acc.exp = d.exp || 0; acc.user = d.user || acc.user; acc.renewedAt = now();
        await st.setJSON('akun', acc);
        r = await call(acc.token);
      }
      const hdr = { 'Cache-Control': 'no-store', 'X-Rev': r.headers.get('x-rev') || '', ...CORS };
      if (r.status === 304) return new Response(null, { status: 304, headers: hdr });
      const text = await r.text();
      return new Response(text, { status: r.status, headers: { 'Content-Type': r.headers.get('content-type') || 'application/json; charset=utf-8', ...hdr } });
    }
    return fail(404, 'Jalur tidak dikenal');
  } catch (e) {
    return fail(e.status || 500, e.message || String(e));
  }
};
