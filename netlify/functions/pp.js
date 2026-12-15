/* Wilayah Insight — proxy Pantau Padam (Netlify Function)
   Menyimpan kredensial sumber di variabel lingkungan Netlify (PP_USER, PP_PASS, opsional PP_BASE)
   sehingga setiap perangkat yang membuka aplikasi langsung terhubung tanpa memasukkan akun sumber.
   Jalur: /pp-api/<path>  ->  /.netlify/functions/pp/<path>  (lihat netlify.toml)
   - GET /pp-api/status                 -> { ok, configured, user }
   - GET /pp-api/gangguan?tanggal=...   -> diteruskan ke sumber dengan Bearer token server
   - GET /pp-api/gangguan/rentang?...   -> idem
   - GET /pp-api/master                 -> idem
   Hanya GET pada jalur di atas yang diteruskan; token di-cache di memori fungsi dan diperbarui bila 401. */
'use strict';

const BASE = (process.env.PP_BASE || 'https://116-212-73-111.sslip.io/api').replace(/\/+$/, '');
const USER = process.env.PP_USER || '';
const PASS = process.env.PP_PASS || '';
const ALLOWED = /^(gangguan(\/rentang)?|master)$/;

let cache = { token: null, user: null, at: 0 };

const json = (status, body, extra = {}) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  body: JSON.stringify(body),
});

async function login() {
  const res = await fetch(BASE + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USER, password: PASS }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.token) throw Object.assign(new Error(body.error || `Login sumber gagal (${res.status})`), { status: res.status === 401 ? 502 : 502 });
  cache = { token: body.token, user: body.user || { username: USER }, at: Date.now() };
  return cache.token;
}

async function forward(path, query, retry = true) {
  const token = cache.token || await login();
  const url = BASE + '/' + path + (query ? '?' + query : '');
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  if (res.status === 401 && retry) { cache.token = null; return forward(path, query, false); }
  const text = await res.text();
  return { status: res.status, text, type: res.headers.get('content-type') || 'application/json' };
}

function sameSite(event) {
  // Penjagaan ringan: hanya layani permintaan dari halaman situs ini (atau tanpa Referer, mis. alat uji).
  const ref = event.headers.referer || event.headers.origin || '';
  if (!ref) return true;
  try { const h = new URL(ref).host; return h === event.headers.host || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h); } catch (e) { return false; }
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'GET') return json(405, { error: 'Hanya GET yang didukung oleh proxy.' });
  if (!sameSite(event)) return json(403, { error: 'Akses ditolak.' });
  const m = (event.path || '').match(/\/pp(?:-api)?(?:\/(.*))?$/);
  const path = (m && m[1] ? m[1] : '').replace(/^\/+|\/+$/g, '');
  const configured = !!(USER && PASS);
  if (path === 'status' || path === '') {
    return json(200, { ok: true, configured, user: configured ? (cache.user ? (cache.user.nama || cache.user.username || USER) : USER) : null, base: configured ? BASE.replace(/\/api$/, '') : null });
  }
  if (!configured) return json(503, { error: 'Proxy belum dikonfigurasi: atur PP_USER dan PP_PASS di Netlify (Site configuration → Environment variables).' });
  if (!ALLOWED.test(path)) return json(404, { error: 'Jalur tidak diizinkan.' });
  try {
    const r = await forward(path, event.rawQuery || '');
    return { statusCode: r.status, headers: { 'Content-Type': r.type, 'Cache-Control': 'no-store' }, body: r.text };
  } catch (e) {
    return json(e.status || 502, { error: e.message || 'Proxy gagal menghubungi sumber.' });
  }
};
