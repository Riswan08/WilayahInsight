/* MATA — API Data Master (Netlify Function v2 + Netlify Blobs)
   Satu tempat penyimpanan bersama untuk data yang tidak punya sumber live (profil pengusahaan,
   pegawai, aset jaringan, dokumen niaga) dan untuk data modul yang diperbarui tiap bulan
   (kinerja, anggaran investasi). Semua perangkat membaca master yang sama; penulisan hanya
   dengan kunci rahasia MASTER_KEY (variabel lingkungan Netlify) yang dimasukkan superadmin
   di menu Data Master aplikasi.

   Jalur (lihat config.path):
   - GET    /api/master                      -> { ok, configured, updatedAt, sections:{nama:data}, info:{nama:{at,by,note,bytes}} }
   - GET    /api/master/status               -> { ok, configured, info, log }
   - GET    /api/master/:nama                -> { ok, nama, info, data }
   - PUT    /api/master/:nama   {data,note,by}  (X-Master-Key)  -> simpan; versi sebelumnya dicadangkan
   - DELETE /api/master/:nama                  (X-Master-Key)  -> hapus (kembali ke data bawaan aplikasi)
   - GET    /api/master/:nama/riwayat        -> [{ts,at,by,note,bytes}]
   - GET    /api/master/:nama/riwayat/:ts    -> { ok, data, ... }
   - POST   /api/master/:nama/pulihkan {ts}    (X-Master-Key)  -> pulihkan cadangan
   - POST   /api/master/foto {name,type,data(base64)} (X-Master-Key) -> { ok, url }
   - GET    /api/master/foto/:id             -> berkas gambar (cache panjang)
   - POST   /api/master/berkas {name,type:'application/pdf',data(base64)} (X-Master-Key) -> { ok, url }  (PDF SKKI, maks 4 MB)
   - GET    /api/master/berkas/:id           -> berkas PDF (cache panjang)
   Penyimpanan: store "master" — sec/<nama>, meta, bak/<nama>/<ts>, foto/<id>, berkas/<id>. */
import { getStore } from '@netlify/blobs';
import { timingSafeEqual, createHash } from 'node:crypto';

export const config = { path: ['/api/master', '/api/master/*'] };

const MAX_BAK = 24;                 // cadangan per bagian (± 2 tahun bila diperbarui bulanan)
const MAX_BODY = 5 * 1024 * 1024;   // 5 MB JSON
const MAX_FOTO = 2.5 * 1024 * 1024; // 2,5 MB gambar
const MAX_BERKAS = 4 * 1024 * 1024;  // 4 MB PDF (base64 ≈ 5,4 MB, di bawah batas isi permintaan Netlify 6 MB)
const NAME_RE = /^[a-z][a-zA-Z0-9-]{1,30}$/;
const FOTO_RE = /^[a-z0-9-]{6,40}\.(jpg|png|webp)$/;
const BERKAS_RE = /^[a-z0-9-]{6,40}\.pdf$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Master-Key', 'Access-Control-Max-Age': '86400' };

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...extra } });
const fail = (status, error) => json(status, { ok: false, error });
const store = () => getStore({ name: 'master', consistency: 'strong' });
const now = () => new Date().toISOString();
const bytesOf = v => Buffer.byteLength(JSON.stringify(v), 'utf8');

function authed(req) {
  const want = process.env.MASTER_KEY || '';
  const got = req.headers.get('x-master-key') || '';
  if (!want || !got) return false;
  const a = createHash('sha256').update(want).digest(), b = createHash('sha256').update(got).digest();
  return timingSafeEqual(a, b);
}
async function readJson(req, max = MAX_BODY) {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > max) throw new Error(`Isi terlalu besar (maks ${Math.round(max / 1048576)} MB)`);
  const t = await req.text(); if (t.length > max) throw new Error('Isi terlalu besar');
  try { return JSON.parse(t); } catch (e) { throw new Error('JSON tidak valid'); }
}
async function getMeta(st) { return (await st.get('meta', { type: 'json' })) || { sections: {}, log: [] }; }
async function putMeta(st, meta) { meta.log = (meta.log || []).slice(-60); await st.setJSON('meta', meta); }
const cleanBy = v => String(v || '').slice(0, 80);
const cleanNote = v => String(v || '').slice(0, 200);

async function backup(st, meta, name, cur) {
  if (!cur) return;
  const ts = now().replace(/[:.]/g, '-');
  await st.setJSON(`bak/${name}/${ts}`, { ...cur, backedUpAt: now() });
  const { blobs } = await st.list({ prefix: `bak/${name}/` });
  const keys = blobs.map(b => b.key).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_BAK))) await st.delete(k);
}
async function writeSection(st, name, data, by, note, kind) {
  const meta = await getMeta(st);
  const cur = await st.get(`sec/${name}`, { type: 'json' });
  await backup(st, meta, name, cur);
  const rec = { at: now(), by: cleanBy(by), note: cleanNote(note), data };
  await st.setJSON(`sec/${name}`, rec);
  meta.sections[name] = { at: rec.at, by: rec.by, note: rec.note, bytes: bytesOf(data) };
  meta.log.push({ at: rec.at, section: name, by: rec.by, note: rec.note, kind });
  await putMeta(st, meta);
  return meta.sections[name];
}

export default async (req) => {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/master\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const method = req.method.toUpperCase();
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const configured = !!process.env.MASTER_KEY;
  let st;
  try { st = store(); } catch (e) { return fail(503, 'Penyimpanan Netlify Blobs tidak tersedia: ' + e.message); }

  try {
    /* ---- foto ---- */
    if (parts[0] === 'foto') {
      if (method === 'GET' && parts[1]) {
        if (!FOTO_RE.test(parts[1])) return fail(400, 'Nama berkas tidak valid');
        const r = await st.getWithMetadata(`foto/${parts[1]}`, { type: 'arrayBuffer' });
        if (!r || !r.data) return fail(404, 'Foto tidak ditemukan');
        return new Response(r.data, { status: 200, headers: { 'Content-Type': (r.metadata && r.metadata.type) || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' } });
      }
      if (method === 'POST' && !parts[1]) {
        if (!configured) return fail(503, 'MASTER_KEY belum diatur di Netlify');
        if (!authed(req)) return fail(401, 'Kunci master salah');
        const b = await readJson(req);
        const type = String(b.type || ''); const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type];
        if (!ext) return fail(400, 'Jenis gambar harus JPEG, PNG, atau WebP');
        const buf = Buffer.from(String(b.data || '').replace(/^data:[^,]*,/, ''), 'base64');
        if (!buf.length) return fail(400, 'Data gambar kosong');
        if (buf.length > MAX_FOTO) return fail(413, `Gambar terlalu besar (maks ${MAX_FOTO / 1048576} MB)`);
        const id = `${Date.now().toString(36)}-${createHash('sha1').update(buf).digest('hex').slice(0, 10)}.${ext}`;
        await st.set(`foto/${id}`, buf, { metadata: { type, name: String(b.name || '').slice(0, 120), at: now() } });
        return json(200, { ok: true, url: `/api/master/foto/${id}`, bytes: buf.length });
      }
      return fail(405, 'Metode tidak didukung');
    }

    /* ---- berkas PDF (SKKI) ---- */
    if (parts[0] === 'berkas') {
      if (method === 'GET' && parts[1]) {
        if (!BERKAS_RE.test(parts[1])) return fail(400, 'Nama berkas tidak valid');
        const r = await st.getWithMetadata(`berkas/${parts[1]}`, { type: 'arrayBuffer' });
        if (!r || !r.data) return fail(404, 'Berkas tidak ditemukan');
        const nm = String((r.metadata && r.metadata.name) || parts[1]).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
        return new Response(r.data, { status: 200, headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nm}"`, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' } });
      }
      if (method === 'POST' && !parts[1]) {
        if (!configured) return fail(503, 'MASTER_KEY belum diatur di Netlify');
        if (!authed(req)) return fail(401, 'Kunci master salah');
        const b = await readJson(req, MAX_BERKAS * 1.4);
        if (String(b.type || '') !== 'application/pdf') return fail(400, 'Berkas harus PDF');
        const buf = Buffer.from(String(b.data || '').replace(/^data:[^,]*,/, ''), 'base64');
        if (!buf.length) return fail(400, 'Data berkas kosong');
        if (buf.length > MAX_BERKAS) return fail(413, `Berkas terlalu besar (maks ${MAX_BERKAS / 1048576} MB)`);
        if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return fail(400, 'Isi berkas bukan PDF');
        const id = `${Date.now().toString(36)}-${createHash('sha1').update(buf).digest('hex').slice(0, 10)}.pdf`;
        await st.set(`berkas/${id}`, buf, { metadata: { type: 'application/pdf', name: String(b.name || '').slice(0, 120), at: now() } });
        return json(200, { ok: true, url: `/api/master/berkas/${id}`, bytes: buf.length });
      }
      return fail(405, 'Metode tidak didukung');
    }

    /* ---- status & semua bagian ---- */
    if (!parts.length || parts[0] === 'status') {
      if (method !== 'GET') return fail(405, 'Metode tidak didukung');
      const meta = await getMeta(st);
      if (parts[0] === 'status') return json(200, { ok: true, configured, info: meta.sections, log: meta.log.slice(-30).reverse() });
      const sections = {};
      for (const name of Object.keys(meta.sections)) { const rec = await st.get(`sec/${name}`, { type: 'json' }); if (rec) sections[name] = rec.data; }
      const updatedAt = Object.values(meta.sections).map(s => s.at).sort().pop() || null;
      return json(200, { ok: true, configured, updatedAt, sections, info: meta.sections });
    }

    /* ---- per bagian ---- */
    const name = parts[0];
    if (!NAME_RE.test(name)) return fail(400, 'Nama bagian tidak valid');
    if (parts[1] === 'riwayat') {
      if (method !== 'GET') return fail(405, 'Metode tidak didukung');
      if (parts[2]) {
        const rec = await st.get(`bak/${name}/${parts[2]}`, { type: 'json' });
        return rec ? json(200, { ok: true, name, ts: parts[2], ...rec }) : fail(404, 'Cadangan tidak ditemukan');
      }
      const { blobs } = await st.list({ prefix: `bak/${name}/` });
      const list = [];
      for (const b of blobs.sort((a, c) => (a.key < c.key ? 1 : -1))) { const rec = await st.get(b.key, { type: 'json' }); if (rec) list.push({ ts: b.key.slice(`bak/${name}/`.length), at: rec.at, by: rec.by, note: rec.note, bytes: bytesOf(rec.data) }); }
      return json(200, { ok: true, name, riwayat: list });
    }
    if (parts[1] === 'pulihkan') {
      if (method !== 'POST') return fail(405, 'Metode tidak didukung');
      if (!configured) return fail(503, 'MASTER_KEY belum diatur di Netlify');
      if (!authed(req)) return fail(401, 'Kunci master salah');
      const b = await readJson(req);
      const rec = await st.get(`bak/${name}/${String(b.ts || '')}`, { type: 'json' });
      if (!rec) return fail(404, 'Cadangan tidak ditemukan');
      const info = await writeSection(st, name, rec.data, b.by, `Pulihkan versi ${rec.at}`, 'pulihkan');
      return json(200, { ok: true, name, info });
    }
    if (parts[1]) return fail(404, 'Jalur tidak dikenal');

    if (method === 'GET') {
      const rec = await st.get(`sec/${name}`, { type: 'json' });
      if (!rec) return fail(404, `Bagian ${name} belum ada di master`);
      return json(200, { ok: true, name, info: { at: rec.at, by: rec.by, note: rec.note }, data: rec.data });
    }
    if (method === 'PUT' || method === 'DELETE') {
      if (!configured) return fail(503, 'MASTER_KEY belum diatur di Netlify');
      if (!authed(req)) return fail(401, 'Kunci master salah');
      if (method === 'DELETE') {
        const meta = await getMeta(st);
        const cur = await st.get(`sec/${name}`, { type: 'json' });
        if (!cur) return fail(404, `Bagian ${name} belum ada di master`);
        await backup(st, meta, name, cur);
        await st.delete(`sec/${name}`);
        delete meta.sections[name];
        meta.log.push({ at: now(), section: name, by: cleanBy(url.searchParams.get('by')), note: 'Dihapus dari master', kind: 'hapus' });
        await putMeta(st, meta);
        return json(200, { ok: true, name, deleted: true });
      }
      const b = await readJson(req);
      if (b.data == null || typeof b.data !== 'object') return fail(400, 'Isi "data" harus objek/array JSON');
      const info = await writeSection(st, name, b.data, b.by, b.note, 'simpan');
      return json(200, { ok: true, name, info });
    }
    return fail(405, 'Metode tidak didukung');
  } catch (e) {
    return fail(e.message && /terlalu besar|tidak valid/.test(e.message) ? 400 : 500, e.message || String(e));
  }
};
