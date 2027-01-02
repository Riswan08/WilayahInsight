/* MATA — akun, role & hak akses (lokal, tanpa server)
   Dipakai login.html (site.js) dan app.html (app.js / pages.js).
   Data tersimpan di localStorage browser:
     wilayah-users-v1   { users:[...], roles:[...] }
     wilayah-session-v1 { id, name, email, role, at }
   Kata sandi disimpan sebagai hash SHA-256 + salt (Web Crypto). Ini pengaman
   ringan untuk mode demo; untuk produksi gunakan server autentikasi. */
'use strict';
const AUTH = (() => {
  const USERS_KEY = 'wilayah-users-v1', SESSION_KEY = 'wilayah-session-v1';

  const PERMS = [
    { k: 'dashboard.view', label: 'Melihat dashboard & semua modul' },
    { k: 'data.edit', label: 'Mengedit data (rincian anggaran, status gangguan, transaksi material)' },
    { k: 'padam.report', label: 'Melapor gangguan / padam baru' },
    { k: 'export', label: 'Mengunduh laporan (CSV)' },
    { k: 'live.config', label: 'Mengatur sumber data live (API & kunci)' },
    { k: 'users.manage', label: 'Mengelola pengguna (buat, edit, nonaktifkan)' },
    { k: 'roles.manage', label: 'Mengelola role & hak akses' },
    { k: 'master.edit', label: 'Mengelola Data Master (profil, pegawai, aset, pembaruan bulanan modul)' },
    { k: 'log.view', label: 'Melihat log aktivitas pengguna (siapa masuk, mengunduh, mengunggah, membuat laporan WA)' },
  ];
  const ALL = PERMS.map(p => p.k);
  const DEFAULT_ROLES = [
    { key: 'superadmin', label: 'Superadmin', desc: 'Akses penuh, termasuk manajemen pengguna dan role.', perms: ALL.slice(), locked: true, color: 'bg-purple' },
    { key: 'admin', label: 'Admin', desc: 'Mengelola data dan sumber live, tanpa manajemen pengguna.', perms: ['dashboard.view', 'data.edit', 'padam.report', 'export', 'live.config'], color: 'bg-orange' },
    { key: 'operator', label: 'Operator', desc: 'Melapor gangguan dan mengedit data operasional.', perms: ['dashboard.view', 'data.edit', 'padam.report', 'export'], color: 'bg-blue' },
    { key: 'manajemen', label: 'Manajemen', desc: 'Melihat seluruh dashboard dan mengunduh laporan untuk kebutuhan manajerial.', perms: ['dashboard.view', 'export'], color: 'bg-green' },
    { key: 'viewer', label: 'Viewer', desc: 'Hanya melihat dashboard dan mengunduh laporan.', perms: ['dashboard.view', 'export'], color: 'bg-green' },
    { key: 'tamu', label: 'Tamu', desc: 'Hanya melihat dashboard, tanpa mengunduh atau mengubah apa pun.', perms: ['dashboard.view'], color: 'bg-amber' },
  ];
  /* Akun bawaan agar dashboard bisa langsung diakses (lihat README "Akun bawaan").
     Hash = SHA-256(salt + ':' + sandi); hashFnv = cadangan untuk origin tanpa Web Crypto.
     Ganti sandi lewat menu Pengguna & Role setelah masuk pertama kali. */
  const DEFAULT_USERS = [
    { id: 'seed-superadmin', name: 'Superadmin', email: 'superadmin@wilayahinsight.id', role: 'superadmin', salt: 'ee3533767b153f8687972ca1', hash: '0951c1578bfc386ae9df736903960f7188311325e0cb4a6e499bb3b7cd736f9b', hashFnv: 'fnv:6928ca456319b553' },
    { id: 'seed-admin', name: 'Admin', email: 'admin@wilayahinsight.id', role: 'admin', salt: 'ca9475d1f50a2cb280622440', hash: 'd78c029c1ca275c5c5c6ec3f34f65cb9e227d5ce8ff284d7671619e60d9bf945', hashFnv: 'fnv:26656205aeaa333' },
    { id: 'seed-manajemen', name: 'Manajemen', email: 'manajemen@wilayahinsight.id', role: 'manajemen', salt: 'b2675a2b7440ce4bd624ea24', hash: '51db6b0df865933a5f730a7972e41432681ba9d2660513156c4b93b764722192', hashFnv: 'fnv:c74ffd05e20b7a33' },
    { id: 'seed-tamu', name: 'Tamu', email: 'tamu@wilayahinsight.id', role: 'tamu', salt: '94cb9d18039eef68106c5566', hash: 'b183605f9959eb5eccf0acfc310af3289178088e6753d648b174e1f26214e0e4', hashFnv: 'fnv:43f605c5d8b6c0d3' },
  ];
  const seedUser = u => ({ ...u, active: true, seed: true, createdAt: '2026-12-15T00:00:00.000Z', createdBy: null });

  let store = null;
  const load = () => {
    if (store) return store;
    try { store = JSON.parse(localStorage.getItem(USERS_KEY) || 'null'); } catch (_) { store = null; }
    let dirty = false;
    if (!store || !Array.isArray(store.users)) { store = { users: [], roles: [] }; dirty = true; }
    if (!Array.isArray(store.roles)) { store.roles = []; dirty = true; }
    // lengkapi role & akun bawaan yang belum ada (idempoten, tidak menimpa data yang sudah ada)
    DEFAULT_ROLES.forEach(r => { if (!store.roles.some(x => x.key === r.key)) { store.roles.push({ ...r, perms: r.perms.slice() }); dirty = true; } });
    // role terkunci (superadmin) selalu memegang seluruh hak, termasuk hak baru yang ditambahkan belakangan
    store.roles.forEach(r => { if (r.locked && ALL.some(k => !r.perms.includes(k))) { r.perms = ALL.slice(); dirty = true; } });
    // akun bawaan ditanam sekali saja (dicatat di store.seeded) agar yang sudah dihapus admin tidak muncul lagi
    if (!Array.isArray(store.seeded)) store.seeded = [];
    DEFAULT_USERS.forEach(u => {
      if (store.seeded.includes(u.id)) return;
      if (!store.users.some(x => x.email === u.email || x.id === u.id)) store.users.push(seedUser(u));
      store.seeded.push(u.id); dirty = true;
    });
    if (dirty) { try { localStorage.setItem(USERS_KEY, JSON.stringify(store)); } catch (_) {} }
    return store;
  };
  const save = () => localStorage.setItem(USERS_KEY, JSON.stringify(load()));
  const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const norm = e => String(e || '').trim().toLowerCase();
  const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

  /* ---- hash kata sandi ---- */
  const toHex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  const salt = () => { const a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256); return toHex(a.buffer); };
  async function hash(pass, s) {
    const text = s + ':' + pass;
    if (window.crypto && crypto.subtle) return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
    // fallback (origin tanpa Web Crypto): FNV-1a 32-bit berulang — bukan untuk produksi
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let r = 0; r < 64; r++) for (let i = 0; i < text.length; i++) { h1 ^= text.charCodeAt(i); h1 = Math.imul(h1, 16777619) >>> 0; h2 = (h2 + h1 + i) >>> 0; }
    return 'fnv:' + h1.toString(16) + h2.toString(16);
  }

  /* ---- sesi ---- */
  const session = () => { try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); return s && s.email && s.role ? s : null; } catch (_) { return null; } };
  const setSession = u => { const s = { id: u.id, name: u.name, email: u.email, role: u.role, at: new Date().toISOString() }; localStorage.setItem(SESSION_KEY, JSON.stringify(s)); return s; };
  /* catat ke log aktivitas (js/audit.js) bila tersedia; tidak pernah menyertakan kata sandi */
  const emit = (ev, d, by) => { try { if (typeof AUDIT !== 'undefined') AUDIT.log(ev, d, by); } catch (_) { /* abaikan */ } };
  const logout = () => { emit('keluar'); localStorage.removeItem(SESSION_KEY); };
  const roleOf = key => load().roles.find(r => r.key === key) || null;
  const can = perm => { const s = session(); if (!s) return false; const r = roleOf(s.role); return !!(r && r.perms.includes(perm)); };

  /* ---- pengguna ---- */
  const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active !== false, createdAt: u.createdAt, lastLogin: u.lastLogin || null, createdBy: u.createdBy || null, seed: !!u.seed });
  const users = () => load().users.map(publicUser);
  const findByEmail = email => load().users.find(u => u.email === norm(email)) || null;
  const isSetup = () => load().users.some(u => u.role === 'superadmin');
  const countSuperadmin = () => load().users.filter(u => u.role === 'superadmin' && u.active !== false).length;

  async function createUser({ name, email, pass, role = 'viewer', createdBy = null }) {
    const em = norm(email);
    if (!name || !name.trim()) return { ok: false, error: 'Nama wajib diisi.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return { ok: false, error: 'E-mail tidak valid.' };
    if (findByEmail(em)) return { ok: false, error: 'E-mail sudah terdaftar.' };
    if (!pass || pass.length < 6) return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
    if (!roleOf(role)) return { ok: false, error: 'Role tidak dikenal.' };
    const s = salt();
    const u = { id: uid(), name: name.trim(), email: em, role, active: true, salt: s, hash: await hash(pass, s), createdAt: new Date().toISOString(), createdBy };
    load().users.push(u); save();
    emit('akun', `tambah pengguna ${em} · role ${role}`);
    return { ok: true, user: publicUser(u) };
  }
  async function setupSuperadmin(d) { if (isSetup()) return { ok: false, error: 'Superadmin sudah ada.' }; return createUser({ ...d, role: 'superadmin' }); }
  async function register(d) { return createUser({ ...d, role: 'viewer' }); }

  async function login(email, pass) {
    const u = findByEmail(email);
    if (!u) { emit('masuk.gagal', 'e-mail belum terdaftar', { email: norm(email), name: '', role: '' }); return { ok: false, error: 'E-mail belum terdaftar.', code: 'nouser' }; }
    if (u.active === false) { emit('masuk.gagal', 'akun nonaktif', { email: u.email, name: u.name, role: u.role }); return { ok: false, error: 'Akun dinonaktifkan. Hubungi superadmin.', code: 'inactive' }; }
    const h = await hash(pass, u.salt);
    if (h !== u.hash && !(u.hashFnv && h === u.hashFnv)) { emit('masuk.gagal', 'kata sandi salah', { email: u.email, name: u.name, role: u.role }); return { ok: false, error: 'Kata sandi salah.', code: 'badpass' }; }
    u.lastLogin = new Date().toISOString(); save();
    emit('masuk', (roleOf(u.role) || {}).label || u.role, { email: u.email, name: u.name, role: u.role });
    return { ok: true, user: publicUser(u), session: setSession(u) };
  }
  function lookup(email) { const u = findByEmail(email); return u ? { exists: true, active: u.active !== false, name: u.name } : { exists: false }; }

  function updateUser(id, patch, actor) {
    const u = load().users.find(x => x.id === id); if (!u) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    const me = actor || session();
    if (patch.role !== undefined && patch.role !== u.role) {
      if (!roleOf(patch.role)) return { ok: false, error: 'Role tidak dikenal.' };
      if (u.role === 'superadmin' && countSuperadmin() <= 1) return { ok: false, error: 'Harus tersisa minimal satu Superadmin aktif.' };
      u.role = patch.role;
    }
    if (patch.active !== undefined && patch.active !== (u.active !== false)) {
      if (me && me.id === u.id) return { ok: false, error: 'Anda tidak bisa menonaktifkan akun sendiri.' };
      if (!patch.active && u.role === 'superadmin' && countSuperadmin() <= 1) return { ok: false, error: 'Harus tersisa minimal satu Superadmin aktif.' };
      u.active = !!patch.active;
    }
    if (patch.name !== undefined) { if (!patch.name.trim()) return { ok: false, error: 'Nama wajib diisi.' }; u.name = patch.name.trim(); }
    if (patch.email !== undefined && norm(patch.email) !== u.email) {
      const em = norm(patch.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return { ok: false, error: 'E-mail tidak valid.' };
      if (findByEmail(em)) return { ok: false, error: 'E-mail sudah dipakai pengguna lain.' };
      u.email = em;
    }
    save(); emit('akun', `ubah pengguna ${u.email}: ${Object.keys(patch).join(', ')}`);
    if (me && me.id === u.id) setSession(u); // perbarui sesi sendiri
    return { ok: true, user: publicUser(u) };
  }
  async function setPassword(id, pass) {
    const u = load().users.find(x => x.id === id); if (!u) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    if (!pass || pass.length < 6) return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
    u.salt = salt(); u.hash = await hash(pass, u.salt); delete u.hashFnv; save(); emit('sandi', `ganti kata sandi ${u.email}`); return { ok: true };
  }
  function removeUser(id, actor) {
    const me = actor || session();
    const i = load().users.findIndex(x => x.id === id); if (i < 0) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    const u = load().users[i];
    if (me && me.id === u.id) return { ok: false, error: 'Anda tidak bisa menghapus akun sendiri.' };
    if (u.role === 'superadmin' && countSuperadmin() <= 1) return { ok: false, error: 'Superadmin terakhir tidak bisa dihapus.' };
    load().users.splice(i, 1); save(); emit('akun', `hapus pengguna ${u.email}`); return { ok: true };
  }

  /* ---- role ---- */
  const roles = () => load().roles.map(r => ({ ...r, perms: r.perms.slice(), users: load().users.filter(u => u.role === r.key).length }));
  function addRole({ label, desc = '', perms = [], color = 'bg-blue' }) {
    if (!label || !label.trim()) return { ok: false, error: 'Nama role wajib diisi.' };
    let key = slug(label) || 'role'; const base = key; let n = 2;
    while (roleOf(key)) key = base + '-' + n++;
    const r = { key, label: label.trim(), desc: desc.trim(), perms: perms.filter(p => ALL.includes(p)), color };
    if (!r.perms.includes('dashboard.view')) r.perms.unshift('dashboard.view');
    load().roles.push(r); save(); emit('akun', `tambah role ${r.label}`); return { ok: true, role: r };
  }
  function updateRole(key, patch) {
    const r = roleOf(key); if (!r) return { ok: false, error: 'Role tidak ditemukan.' };
    if (r.locked) return { ok: false, error: 'Role Superadmin terkunci dan tidak bisa diubah.' };
    if (patch.label !== undefined) { if (!patch.label.trim()) return { ok: false, error: 'Nama role wajib diisi.' }; r.label = patch.label.trim(); }
    if (patch.desc !== undefined) r.desc = patch.desc.trim();
    if (patch.color !== undefined) r.color = patch.color;
    if (patch.perms !== undefined) { r.perms = patch.perms.filter(p => ALL.includes(p)); if (!r.perms.includes('dashboard.view')) r.perms.unshift('dashboard.view'); }
    save(); return { ok: true, role: r };
  }
  function removeRole(key) {
    const r = roleOf(key); if (!r) return { ok: false, error: 'Role tidak ditemukan.' };
    if (r.locked) return { ok: false, error: 'Role Superadmin tidak bisa dihapus.' };
    if (load().users.some(u => u.role === key)) return { ok: false, error: 'Masih ada pengguna dengan role ini. Pindahkan dulu.' };
    load().roles = load().roles.filter(x => x.key !== key); save(); return { ok: true };
  }
  const resetAll = () => { localStorage.removeItem(USERS_KEY); localStorage.removeItem(SESSION_KEY); store = null; };

  return { PERMS, SESSION_KEY, USERS_KEY, session, setSession, logout, can, roleOf, isSetup, lookup, login, register, setupSuperadmin,
    users, createUser, updateUser, setPassword, removeUser, roles, addRole, updateRole, removeRole, resetAll };
})();
