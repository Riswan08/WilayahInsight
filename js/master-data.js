/* ============================================================
   MATA — Data Master (klien)
   Membaca /api/master (Netlify Function + Netlify Blobs, lihat netlify/functions/master.mjs)
   dan menerapkannya ke data bawaan aplikasi:
     • profil      -> menimpa kunci tingkat atas PROFIL (org, wilayah, niaga, neraca, jaringan, aset, …)
     • kinerja     -> data dasar modul Kinerja (dipakai bila tidak ada editan lokal di browser)
     • anggaranAi  -> data dasar Anggaran Investasi (dipakai bila tidak ada impor lokal)
   Salinan terakhir disimpan di localStorage (wilayah-master-v1) agar halaman langsung memakai
   data master saat dibuka, lalu diperbarui dari server (event "master:update").
   Dimuat setelah berkas data bawaan (profil-data.js, kinerja-data.js, anggaran-ai.js) dan
   sebelum skrip halaman. Di server pengembangan tanpa Netlify Functions, API tidak tersedia:
   aplikasi tetap berjalan dengan data bawaan.
   ============================================================ */
'use strict';
const MASTER_URL = '/api/master';
const MASTER_KEY_LS = 'wilayah-master-v1', MASTER_WRITE_LS = 'wilayah-master-key-v1';
const MASTER = {
  sections: {}, info: {}, updatedAt: null, at: 0, configured: null,
  status: 'idle', error: '', available: null, ready: null,
  get: name => (MASTER.sections && MASTER.sections[name] != null) ? MASTER.sections[name] : null,
  has: name => MASTER.sections && MASTER.sections[name] != null,
  writeKey: () => { try { return localStorage.getItem(MASTER_WRITE_LS) || ''; } catch (e) { return ''; } },
  setWriteKey: k => { try { if (k) localStorage.setItem(MASTER_WRITE_LS, k); else localStorage.removeItem(MASTER_WRITE_LS); } catch (e) { /* abaikan */ } },
};
function masterEmit(changed) { try { document.dispatchEvent(new CustomEvent('master:update', { detail: { changed: !!changed, sections: Object.keys(MASTER.sections) } })); } catch (e) { /* abaikan */ } }

/* ---------- Terapkan ke data bawaan ---------- */
function masterApplyProfil() {
  const p = MASTER.get('profil'); if (!p || typeof PROFIL === 'undefined') return false;
  Object.keys(p).forEach(k => { if (p[k] != null) PROFIL[k] = p[k]; });
  return true;
}
function masterApplyLanding() {
  if (typeof PROFIL === 'undefined' || !document.getElementById('teaserNama')) return;
  const o = PROFIL.org || {}, m = o.manager || {}, w = PROFIL.wilayah || {};
  const set = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.textContent = v; };
  const foto = document.getElementById('teaserFoto'); if (foto && m.foto) { foto.src = m.foto; foto.alt = 'Foto ' + (m.nama || ''); }
  set('teaserNama', m.nama); set('teaserRole', m.jabatan);
  const induk = o.induk || [], asman = induk.filter(x => /^asman/i.test(x.jabatan || '')).length, tl = induk.filter(x => /^tl\b/i.test(x.jabatan || '')).length, peg = (o.pegawai || []).reduce((a, x) => a + (+x.n || 0), 0);
  set('teaserKet', `${asman} Asman · ${tl} TL · ${(o.mulp || []).length} MULP · ${peg.toLocaleString('id-ID')} pegawai`);
  const ulp = document.getElementById('wilUlp'); if (ulp && w.ulp) ulp.setAttribute('data-count', String(w.ulp));
  set('wilKp', w.kp ? `ULP · ${w.kp} KP` : null); set('wilDesa', w.desa ? `${w.kabupaten} kabupaten · ${w.desaPln} dari ${w.desa} desa berlistrik PLN` : null);
}
function masterApply() {
  const changed = masterApplyProfil();
  if (changed) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', masterApplyLanding, { once: true }); else masterApplyLanding(); }
  return changed;
}

/* ---------- Cache lokal ---------- */
(function masterLoadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(MASTER_KEY_LS));
    if (c && c.sections) { MASTER.sections = c.sections; MASTER.info = c.info || {}; MASTER.updatedAt = c.updatedAt || null; MASTER.at = c.at || 0; MASTER.status = 'cache'; masterApply(); }
  } catch (e) { /* abaikan */ }
})();
function masterSaveCache() { try { localStorage.setItem(MASTER_KEY_LS, JSON.stringify({ sections: MASTER.sections, info: MASTER.info, updatedAt: MASTER.updatedAt, at: MASTER.at })); } catch (e) { /* kuota */ } }

/* ---------- Ambil dari server ---------- */
async function masterFetch(opts) {
  const timeout = (opts && opts.timeout) || 6000;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), timeout);
  MASTER.status = MASTER.sections && Object.keys(MASTER.sections).length ? 'cache' : 'loading';
  try {
    const r = await fetch(MASTER_URL, { cache: 'no-store', headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined });
    const ct = r.headers.get('content-type') || '';
    if (!ct.includes('application/json')) throw Object.assign(new Error('API master tidak tersedia di server ini'), { unavailable: true });
    const j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
    MASTER.available = true; MASTER.configured = !!j.configured;
    const changed = JSON.stringify(j.sections || {}) !== JSON.stringify(MASTER.sections || {});
    MASTER.info = j.info || {}; MASTER.sections = j.sections || {}; MASTER.updatedAt = j.updatedAt || null; MASTER.at = Date.now(); MASTER.status = 'ok'; MASTER.error = '';
    masterSaveCache();
    if (changed) masterApply();
    masterEmit(changed);
    return changed;
  } catch (e) {
    MASTER.available = e.unavailable ? false : MASTER.available;
    MASTER.status = Object.keys(MASTER.sections || {}).length ? 'cache' : (e.unavailable ? 'unavailable' : 'error');
    MASTER.error = e.name === 'AbortError' ? 'Waktu tunggu API master habis' : e.message;
    masterEmit(false);
    return false;
  } finally { clearTimeout(t); }
}
MASTER.ready = masterFetch({ timeout: 4000 });

/* ---------- Penulisan (hanya superadmin dengan kunci master) ---------- */
async function masterRequest(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (method !== 'GET') { headers['Content-Type'] = 'application/json'; headers['X-Master-Key'] = MASTER.writeKey(); if (typeof AUDIT !== 'undefined') AUDIT.log('master', `${method} ${path}`); }
  const r = await fetch(MASTER_URL + path, { method, headers, cache: 'no-store', body: body == null ? undefined : JSON.stringify(body) });
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new Error('API master tidak tersedia di server ini (hanya di Netlify)');
  const j = await r.json();
  if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
const masterBy = () => { try { const s = typeof AUTH !== 'undefined' ? AUTH.session() : null; return s ? `${s.name} <${s.email}>` : ''; } catch (e) { return ''; } };
async function masterSave(name, data, note) {
  const j = await masterRequest('PUT', '/' + name, { data, note: note || '', by: masterBy() });
  MASTER.sections[name] = data; MASTER.info[name] = j.info; MASTER.updatedAt = j.info.at; MASTER.at = Date.now(); masterSaveCache(); masterApply(); masterEmit(true);
  return j;
}
async function masterDelete(name) {
  const j = await masterRequest('DELETE', '/' + name + '?by=' + encodeURIComponent(masterBy()));
  delete MASTER.sections[name]; delete MASTER.info[name]; MASTER.at = Date.now(); masterSaveCache(); masterEmit(true);
  return j;
}
async function masterRestore(name, ts) {
  const j = await masterRequest('POST', '/' + name + '/pulihkan', { ts, by: masterBy() });
  await masterFetch({ timeout: 8000 });
  return j;
}
const masterStatus = () => masterRequest('GET', '/status');
const masterHistory = name => masterRequest('GET', '/' + name + '/riwayat');
async function masterUploadFoto(file) {
  const dataUrl = await masterShrinkImage(file, 640);
  const type = dataUrl.slice(5, dataUrl.indexOf(';'));
  const j = await masterRequest('POST', '/foto', { name: file.name, type, data: dataUrl });
  return j.url;
}
/* Unggah berkas PDF (SKKI) apa adanya, maks 4 MB; mengembalikan URL /api/master/berkas/<id> */
function masterUploadBerkas(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/pdf$/i.test(file.type || '') && !/\.pdf$/i.test(file.name || '')) return reject(new Error('Berkas harus PDF'));
    if (file.size > 4 * 1024 * 1024) return reject(new Error('PDF lebih dari 4 MB tidak diunggah ke server'));
    const fr = new FileReader();
    fr.onload = () => masterRequest('POST', '/berkas', { name: file.name, type: 'application/pdf', data: fr.result }).then(j => resolve(j.url), reject);
    fr.onerror = () => reject(new Error('Berkas tidak dapat dibaca'));
    fr.readAsDataURL(file);
  });
}
/* Perkecil gambar di browser (maks sisi `max` px) agar unggahan ringan; keluaran JPEG, atau PNG bila sumber PNG transparan kecil */
function masterShrinkImage(file, max) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Pilih berkas gambar JPEG, PNG, atau WebP'));
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
      const png = file.type === 'image/png' && file.size < 400 * 1024;
      resolve(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak dapat dibaca')); };
    img.src = url;
  });
}
