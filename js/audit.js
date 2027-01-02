/* MATA — pencatat aktivitas pengguna (sisi browser).
   AUDIT.log(ev, rincian) mengantre peristiwa lalu mengirimnya berkelompok ke /api/log (netlify/functions/audit.mjs)
   setiap beberapa detik, dan lewat sendBeacon saat tab ditutup/berpindah. Yang dikirim: waktu, jenis peristiwa, rincian
   singkat, halaman, identitas sesi (e-mail, nama, role), dan perangkat ringkas. Kata sandi tidak pernah dikirim.
   Bila server tidak terjangkau (mis. server statis lokal), peristiwa disimpan di localStorage browser ini
   (wilayah-audit-local-v1, maks 400) agar halaman Log Aktivitas tetap bisa menampilkan contoh.
   Jenis peristiwa: masuk, masuk.gagal, keluar, sesi (membuka aplikasi), aktif (denyut tiap 5 menit, tidak ditampilkan
   di riwayat), buka (halaman), unduh, unggah, wa (laporan WhatsApp), akun (kelola pengguna/role), sandi (ganti sandi),
   master (simpan Data Master). */
'use strict';
const AUDIT = (() => {
  const URL_API = '/api/log', LOCAL_KEY = 'wilayah-audit-local-v1', SESSION_KEY = 'wilayah-session-v1';
  const FLUSH_MS = 4000, HEARTBEAT_MS = 5 * 60 * 1000, LOCAL_MAX = 400;
  let queue = [], timer = null, serverOk = null; // serverOk: null belum tahu, true/false hasil kiriman terakhir

  const device = () => {
    const ua = navigator.userAgent || '';
    const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS X/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Lainnya';
    const m = ua.match(/(Edg|OPR|Chrome|Firefox|Safari)\/(\d+)/); let br = m ? m[1] : 'Browser';
    if (br === 'Edg') br = 'Edge'; if (br === 'OPR') br = 'Opera'; if (br === 'Safari' && /Chrome/.test(ua)) br = 'Chrome';
    const mobile = /Mobi|Android|iPhone/i.test(ua) ? ' · HP' : '';
    return `${br}${m ? ' ' + m[2] : ''} · ${os}${mobile}`;
  };
  const DEV = device();
  const who = () => { try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); return s && s.email ? { email: s.email, name: s.name || '', role: s.role || '' } : null; } catch (e) { return null; } };
  const page = () => (location.pathname.split('/').pop() || 'index.html') + (location.hash || '').slice(0, 60);

  const localRead = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } };
  const localAppend = items => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(localRead().concat(items).slice(-LOCAL_MAX))); } catch (e) { /* penuh: abaikan */ } };

  function log(ev, d, by) {
    const e = { t: new Date().toISOString(), ev, d: String(d == null ? '' : d).slice(0, 200), p: page(), by: by || who() || { email: 'anonim', name: '', role: '' }, dev: DEV };
    queue.push(e); if (queue.length > 200) queue = queue.slice(-200);
    if (!timer) timer = setTimeout(() => flush(false), FLUSH_MS);
  }
  function flush(unload) {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!queue.length) return;
    const items = queue.splice(0, 50); const body = JSON.stringify({ events: items });
    if (unload && navigator.sendBeacon && serverOk !== false) {
      try { if (navigator.sendBeacon(URL_API, new Blob([body], { type: 'application/json' }))) { if (queue.length) flush(true); return; } } catch (e) { /* lanjut ke fetch */ }
    }
    fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, cache: 'no-store' })
      .then(r => { const ct = r.headers.get('content-type') || ''; if (!r.ok || !ct.includes('json')) throw new Error('http ' + r.status); serverOk = true; })
      .catch(() => { serverOk = false; localAppend(items); });
    if (queue.length) timer = setTimeout(() => flush(false), FLUSH_MS);
  }
  /* Baca log (hanya superadmin dengan kunci master). Mengembalikan { ok, events, days, source:'server'|'lokal', error } */
  async function read(from, to, key) {
    try {
      const r = await fetch(`${URL_API}?from=${from}&to=${to}`, { headers: { Accept: 'application/json', 'X-Master-Key': key || '' }, cache: 'no-store' });
      const ct = r.headers.get('content-type') || '';
      if (!ct.includes('json')) throw Object.assign(new Error('API log tidak tersedia di server ini (hanya di Netlify)'), { noServer: true });
      const j = await r.json();
      if (!r.ok || j.ok === false) throw Object.assign(new Error(j.error || `HTTP ${r.status}`), { status: r.status });
      return { ok: true, source: 'server', events: j.events || [], days: j.days || {}, truncated: !!j.truncated, last: j.last };
    } catch (e) {
      const local = localRead().filter(x => { const d = x.t.slice(0, 10); return d >= from && d <= to; }).reverse();
      return { ok: false, source: 'lokal', events: local, days: {}, error: e.message, noServer: !!e.noServer, status: e.status };
    }
  }
  async function status() {
    try { const r = await fetch(URL_API + '/status', { headers: { Accept: 'application/json' }, cache: 'no-store' }); const ct = r.headers.get('content-type') || ''; if (!ct.includes('json')) return { ok: false, noServer: true }; return await r.json(); } catch (e) { return { ok: false, noServer: true, error: e.message }; }
  }
  async function purge(before, key) {
    const r = await fetch(`${URL_API}?before=${before}`, { method: 'DELETE', headers: { Accept: 'application/json', 'X-Master-Key': key || '' } });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`); return j;
  }

  /* denyut "sedang aktif" selama tab terlihat; kirim sisa antrean saat tab disembunyikan/ditutup */
  let hb = null;
  const startHb = () => { if (hb) return; hb = setInterval(() => { if (document.visibilityState === 'visible' && who()) log('aktif'); }, HEARTBEAT_MS); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); else startHb(); });
  window.addEventListener('pagehide', () => flush(true));
  startHb();

  return { log, flush, read, status, purge, device: () => DEV, localRead, localClear: () => localStorage.removeItem(LOCAL_KEY) };
})();
