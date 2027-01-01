/* ============================================================
   MATA — Sinkronisasi Anggaran Investasi ke Data Master (server)
   Edit/hapus pekerjaan (AI_EDIT, js/pages.js) dan data SKKI (AI_SKKI, js/impor.js) semula hanya
   tersimpan di browser. Modul ini menyimpannya juga ke bagian master "anggaranAiEdit"
   (Netlify Blobs lewat /api/master) sehingga semua perangkat memakai data yang sama:
     • Superadmin dengan kunci tulis (menu Data Master → Kunci tulis): setiap simpan langsung
       dikirim ke master (debounce 0,4 dtk; bila gagal, dicoba lagi pada simpan berikutnya /
       saat aplikasi dibuka). Impor Excel (AI_IMPORT) dikirim ke bagian "anggaranAi",
       berkas PDF SKKI diunggah ke /api/master/berkas.
     • Perangkat lain: membaca master saat dibuka (event master:update) selama tidak punya
       perubahan lokal yang belum terkirim; perubahan lokal pertama kali digabung dengan
       master (per pekerjaan / per PRK, lokal menang) agar tidak saling menimpa.
   Dimuat setelah js/pages.js (AI_EDIT, aiEditSave) dan js/impor.js (AI_SKKI, aiSkkiSave).
   ============================================================ */
'use strict';
const AI_SYNC_SEC = 'anggaranAiEdit';
const AI_SYNC_LS = 'wilayah-ai-sync-v1';
const AI_SYNC = (() => { try { return Object.assign({ localAt: 0, pushedAt: 0 }, JSON.parse(localStorage.getItem(AI_SYNC_LS)) || {}); } catch (e) { return { localAt: 0, pushedAt: 0 }; } })();
const aiSyncSave = () => { try { localStorage.setItem(AI_SYNC_LS, JSON.stringify(AI_SYNC)); } catch (e) { /* abaikan */ } };
const aiIsSuper = () => { try { const s = typeof AUTH !== 'undefined' ? AUTH.session() : null; return !!(s && s.role === 'superadmin'); } catch (e) { return false; } };
const aiMasterOn = () => typeof MASTER !== 'undefined' && typeof masterSave === 'function' && MASTER.available !== false;
const aiAutoMaster = () => aiIsSuper() && aiMasterOn() && !!MASTER.writeKey();
const aiSyncDirty = () => AI_SYNC.localAt > AI_SYNC.pushedAt;
const aiSyncMaster = () => { const m = aiMasterOn() ? MASTER.get(AI_SYNC_SEC) : null; return m && typeof m === 'object' ? m : null; };
const aiSyncClone = o => JSON.parse(JSON.stringify(o));
let aiSyncTimer = null, aiSyncBusy = false, aiSyncMute = false, aiSyncWarnedAt = 0;

/* Dipanggil aiEditSave() / aiSkkiSave() setiap kali data lokal berubah */
function aiSyncChanged(note) {
  if (aiSyncMute) return;
  AI_SYNC.localAt = Date.now(); if (note) AI_SYNC.note = note; aiSyncSave();
  if (aiAutoMaster()) { clearTimeout(aiSyncTimer); aiSyncTimer = setTimeout(() => aiSyncPush(), 400); return; }
  if (aiIsSuper() && aiMasterOn() && !MASTER.writeKey() && Date.now() - aiSyncWarnedAt > 15000 && typeof toast === 'function') {
    aiSyncWarnedAt = Date.now();
    toast('Tersimpan di browser ini saja: isi kunci master (menu Data Master → Kunci tulis) agar perubahan terkirim ke server dan tampil di perangkat lain.', true);
  }
}
/* Gabungkan master ke lokal (lokal menang per pekerjaan / per PRK) — dipakai sekali untuk perangkat yang punya perubahan lama sebelum tersinkron */
function aiSyncMergeFromMaster() {
  const m = aiSyncMaster(); if (!m) return;
  const edits = { ...(m.edits || {}), ...AI_EDIT.edits }, deleted = [...new Set([...(m.deleted || []), ...AI_EDIT.deleted])];
  AI_EDIT = { edits, deleted }; AI_SKKI = { ...(m.skki || {}), ...AI_SKKI };
  aiSyncMute = true; try { aiEditSave(); aiSkkiSave(); } finally { aiSyncMute = false; }
}
function aiSyncPush(note) {
  if (aiSyncBusy || !aiAutoMaster()) return Promise.resolve(false);
  if (!AI_SYNC.pushedAt && aiSyncMaster()) aiSyncMergeFromMaster();
  aiSyncBusy = true; const at = AI_SYNC.localAt || Date.now();
  const snap = aiSyncClone({ edits: AI_EDIT.edits, deleted: AI_EDIT.deleted, skki: AI_SKKI, updatedAt: at });
  const nE = Object.keys(snap.edits).length, nD = snap.deleted.length, nS = Object.keys(snap.skki).length;
  return masterSave(AI_SYNC_SEC, snap, note || AI_SYNC.note || `Anggaran Investasi: ${nE} edit, ${nD} hapus pekerjaan, ${nS} SKKI`).then(() => {
    aiSyncBusy = false; AI_SYNC.pushedAt = at; AI_SYNC.note = ''; aiSyncSave();
    if (AI_SYNC.localAt > at) return aiSyncPush(); // ada simpanan baru selama menunggu
    if (typeof toast === 'function') toast('Tersimpan ke Data Master · semua perangkat memakai data ini.');
    try { if (typeof navigate === 'function' && typeof routeKey === 'function' && routeKey() === 'anggaran') navigate({ soft: true }); } catch (e) { /* abaikan */ }
    return true;
  }).catch(e => { aiSyncBusy = false; if (typeof toast === 'function') toast(`Tersimpan lokal; gagal menulis ke Data Master: ${e.message}`, true); return false; });
}
/* Terapkan bagian master ke browser ini (dilewati bila ada perubahan lokal yang belum terkirim, kecuali force) */
function aiApplyMaster(force) {
  const m = aiSyncMaster(); if (!m) return false;
  if (!force && aiSyncDirty()) return false;
  const edits = m.edits && typeof m.edits === 'object' ? m.edits : {}, deleted = Array.isArray(m.deleted) ? m.deleted : [], skki = m.skki && typeof m.skki === 'object' ? m.skki : {};
  const at = m.updatedAt || Date.now();
  const same = JSON.stringify([edits, deleted, skki]) === JSON.stringify([AI_EDIT.edits, AI_EDIT.deleted, AI_SKKI]);
  if (!same) { AI_EDIT = { edits, deleted }; AI_SKKI = skki; aiSyncMute = true; try { aiEditSave(); aiSkkiSave(); } finally { aiSyncMute = false; } }
  AI_SYNC.localAt = AI_SYNC.pushedAt = at; aiSyncSave();
  return !same;
}
/* Impor Excel aktif → bagian master "anggaranAi" (lalu impor lokal dibuang karena master sudah memakainya) */
function aiSyncImport() {
  if (!AI_IMPORT) return Promise.resolve(false);
  if (!aiAutoMaster()) { if (aiIsSuper() && aiMasterOn() && !MASTER.writeKey() && typeof toast === 'function') toast('Impor tersimpan di browser ini saja: isi kunci master (Data Master → Kunci tulis) agar terkirim ke server.', true); return Promise.resolve(false); }
  const imp = AI_IMPORT;
  return masterSave(aiSec(imp.tahun || AI_Y()), imp, `Anggaran Investasi ${imp.tahun || ''} ${imp.file || ''}`).then(() => { if (AI_IMPORT === imp) aiClearImport(); if (typeof toast === 'function') toast('Impor anggaran tersimpan ke Data Master · dipakai semua perangkat.'); return true; })
    .catch(e => { if (typeof toast === 'function') toast(`Impor tersimpan lokal; gagal menulis ke Data Master: ${e.message}`, true); return false; });
}
/* Pulihkan data asli: kosongkan edit/SKKI di master dan hapus impor master (semua perangkat kembali ke LKAI asli) */
function aiSyncRestore() {
  if (!aiAutoMaster()) return Promise.resolve(false);
  AI_SYNC.pushedAt = AI_SYNC.pushedAt || 1; // jangan gabung dengan master: ini penggantian penuh
  const p = [aiSyncPush('Pulihkan data asli (edit/SKKI dikosongkan)')];
  if (MASTER.has(aiSec(AI_Y())) && typeof masterDelete === 'function') p.push(masterDelete(aiSec(AI_Y())).catch(e => { if (typeof toast === 'function') toast(`Impor master tidak terhapus: ${e.message}`, true); }));
  return Promise.all(p).then(() => true);
}
/* Label status untuk kepala halaman Anggaran Investasi */
function aiSyncLabel() {
  if (!aiMasterOn()) return '';
  const info = (MASTER.info || {})[AI_SYNC_SEC];
  if (aiSyncDirty()) return aiAutoMaster() ? ' · <span class="c-amber" title="Sedang dikirim ke Data Master">perubahan sedang dikirim ke server…</span>' : ` · <span class="c-amber" title="${aiIsSuper() ? 'Isi kunci master di menu Data Master agar terkirim ke server' : 'Perubahan tersimpan di perangkat ini saja'}">perubahan lokal belum terkirim ke server</span>`;
  if (aiSyncMaster()) return ` · <span class="c-green" title="Edit pekerjaan & SKKI dibaca dari Data Master${info && info.by ? ' · ' + esc(info.by) : ''}">tersinkron dengan server</span>`;
  return '';
}
const aiSyncScope = () => aiAutoMaster() ? 'di semua perangkat (Data Master)' : 'di browser ini';

/* Saat dimuat: terapkan master dari cache lokal, lalu kirim perubahan yang tertunda */
(function aiSyncBoot() {
  try { aiApplyMaster(false); } catch (e) { /* abaikan */ }
  if (typeof MASTER !== 'undefined' && MASTER.ready && MASTER.ready.then) MASTER.ready.then(() => { try { if (aiSyncDirty() && aiAutoMaster()) aiSyncPush(); } catch (e) { /* abaikan */ } });
})();
