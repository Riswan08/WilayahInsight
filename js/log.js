/* MATA — halaman Log Aktivitas (#/log), hanya untuk hak log.view (superadmin).
   Membaca catatan dari /api/log (netlify/functions/audit.mjs) dengan kunci master yang tersimpan di browser superadmin
   (menu Data Master), lalu menampilkan: siapa yang sedang aktif (15 menit terakhir), ringkasan per pengguna, dan riwayat
   peristiwa (masuk/keluar, halaman dibuka, unduh, unggah, laporan WA, kelola akun, ganti sandi, simpan master).
   Kata sandi tidak pernah tercatat: aplikasi hanya menyimpan hash bergaram, sehingga tidak ada yang bisa ditampilkan. */
const LOG_EV = {
  masuk: { l: 'Masuk', c: 'bg-green' }, 'masuk.gagal': { l: 'Gagal masuk', c: 'bg-red' }, keluar: { l: 'Keluar', c: 'bg-blue' }, sesi: { l: 'Membuka aplikasi', c: 'bg-blue' },
  aktif: { l: 'Aktif', c: 'bg-blue' }, buka: { l: 'Membuka halaman', c: 'bg-blue' }, unduh: { l: 'Unduh', c: 'bg-primary' }, unggah: { l: 'Unggah', c: 'bg-orange' },
  wa: { l: 'Laporan WA', c: 'bg-green' }, akun: { l: 'Kelola akun', c: 'bg-purple' }, sandi: { l: 'Ganti sandi', c: 'bg-purple' }, master: { l: 'Simpan master', c: 'bg-amber' },
};
const LOG_JENIS = { semua: null, akses: ['masuk', 'masuk.gagal', 'keluar', 'sesi'], halaman: ['buka'], unduh: ['unduh'], unggah: ['unggah'], wa: ['wa'], akun: ['akun', 'sandi', 'master'] };
const LOG = { range: '7', jenis: 'semua', q: '', res: null, loading: false, limit: 300 };
const logEv = ev => LOG_EV[ev] || { l: ev, c: 'bg-blue' };
const logIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const logWaktu = t => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const logLalu = t => { const m = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 60000)); return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : m < 1440 ? `${Math.floor(m / 60)} jam lalu` : `${Math.floor(m / 1440)} hari lalu`; };
const logIni = n => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
function logRange() { const to = new Date(); const from = new Date(); from.setDate(from.getDate() - (Number(LOG.range) || 0)); return { from: logIso(from), to: logIso(to) }; }

async function logLoad(root) {
  LOG.loading = true; const { from, to } = logRange();
  const key = typeof MASTER !== 'undefined' && MASTER.writeKey ? MASTER.writeKey() : '';
  LOG.res = await AUDIT.read(from, to, key); LOG.loading = false;
  if (root.isConnected) logRender(root);
}
function logFilter(events) {
  const allow = LOG_JENIS[LOG.jenis]; const q = LOG.q.trim().toLowerCase();
  return events.filter(e => e.ev !== 'aktif' && (!allow || allow.includes(e.ev)) && (!q || `${e.by.email} ${e.by.name} ${e.d} ${e.p}`.toLowerCase().includes(q)));
}
function logRender(root) {
  const res = LOG.res || { events: [], source: 'server' }; const all = res.events || []; const { from, to } = logRange();
  const rangeSel = selectHtml('logRange', [{ v: '0', label: 'Hari ini' }, { v: '7', label: '7 hari terakhir' }, { v: '30', label: '30 hari terakhir' }, { v: '90', label: '90 hari terakhir' }], LOG.range, 'select');
  const actions = `${rangeSel}<button class="btn btn-outline" type="button" id="logRefresh" title="Muat ulang log">${icon('refresh')} Muat ulang</button>`;
  /* catatan sumber */
  let note = '';
  if (LOG.loading) note = `<div class="note"><span class="ico">${icon('clock')}</span><div>Memuat log…</div></div>`;
  else if (res.source === 'lokal') {
    const why = res.noServer ? 'API log hanya tersedia di Netlify (server statis lokal tidak menjalankannya).' : res.status === 401 || res.status === 503 ? `${esc(res.error)}. Masukkan kunci master di <a href="#/master">Data Master</a> agar log server bisa dibaca.` : `Server log tidak terjangkau (${esc(res.error || 'tanpa keterangan')}).`;
    note = `<div class="note"><span class="ico">${icon('alert')}</span><div><b>Menampilkan catatan browser ini saja (${all.length})</b>${why} Catatan dari perangkat lain tersimpan di server dan akan tampil setelah kunci master valid.</div></div>`;
  } else if (res.truncated) note = `<div class="note"><span class="ico">${icon('info')}</span><div>Rentang ini memuat lebih dari ${fmt.num(all.length)} peristiwa; yang terlama dipotong. Persempit rentang tanggal.</div></div>`;
  /* ringkasan */
  const users = new Map();
  all.forEach(e => { const k = e.by.email || 'anonim'; const u = users.get(k) || { email: k, name: e.by.name, role: e.by.role, last: null, lastEv: null, masuk: null, buka: 0, unduh: 0, unggah: 0, wa: 0, gagal: 0, dev: '', ip: '' };
    if (!u.last || e.t > u.last) { u.last = e.t; u.lastEv = e; u.dev = e.dev; u.ip = e.ip || ''; if (e.by.name) u.name = e.by.name; if (e.by.role) u.role = e.by.role; }
    if (e.ev === 'masuk' && (!u.masuk || e.t > u.masuk)) u.masuk = e.t;
    if (e.ev === 'buka') u.buka++; if (e.ev === 'unduh') u.unduh++; if (e.ev === 'unggah') u.unggah++; if (e.ev === 'wa') u.wa++; if (e.ev === 'masuk.gagal') u.gagal++;
    users.set(k, u); });
  const U = [...users.values()].sort((a, b) => (b.last || '').localeCompare(a.last || ''));
  const cut = Date.now() - 15 * 60000; const aktif = U.filter(u => Date.parse(u.last) >= cut);
  const n = ev => all.filter(e => e.ev === ev).length;
  const roleLabel = r => { const o = typeof AUTH !== 'undefined' ? AUTH.roleOf(r) : null; return o ? o.label : (r || '–'); };
  const roleCls = r => { const o = typeof AUTH !== 'undefined' ? AUTH.roleOf(r) : null; return o ? (o.color || 'bg-blue') : 'bg-blue'; };
  const sedang = e => { const v = logEv(e.ev); return e.ev === 'aktif' ? 'sedang membuka aplikasi' : e.ev === 'buka' ? `membuka ${e.d}` : e.ev === 'unduh' ? `mengunduh ${e.d}` : e.ev === 'unggah' ? `mengunggah ${e.d}` : e.ev === 'wa' ? `laporan WA ${e.d}` : `${v.l.toLowerCase()}${e.d ? ' · ' + e.d : ''}`; };
  const rows = logFilter(all); const shown = rows.slice(0, LOG.limit);
  root.innerHTML = `
    ${pageHead('Log Aktivitas', `Siapa yang masuk, membuka halaman, mengunduh, mengunggah, dan membuat laporan WA di MATA · ${esc(fmt.date(new Date(from + 'T00:00:00')))} s.d. ${esc(fmt.date(new Date(to + 'T00:00:00')))}${res.source === 'server' && res.last ? ` · catatan terakhir ${esc(logLalu(res.last))}` : ''}. Kata sandi tidak pernah dicatat (hanya tersimpan sebagai hash).`, actions)}
    ${note}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'users', color: 'primary', label: 'Pengguna Tercatat', value: fmt.num(U.length), unit: 'akun', delta: { val: `${aktif.length} aktif`, good: true, label: '15 menit terakhir' } })}
      ${kpiCard({ icon: 'check', color: n('masuk.gagal') ? 'red' : 'green', label: 'Masuk', value: fmt.num(n('masuk')), unit: 'kali', delta: { val: `${n('masuk.gagal')} gagal`, good: !n('masuk.gagal'), label: `${n('keluar')} keluar · ${n('sesi')} buka aplikasi` } })}
      ${kpiCard({ icon: 'download', color: 'orange', label: 'Unduh & Unggah', value: `${fmt.num(n('unduh'))} / ${fmt.num(n('unggah'))}`, delta: { val: `${n('master')} master`, good: true, label: 'unduh / unggah berkas · simpan master' } })}
      ${kpiCard({ icon: 'share', color: 'green', label: 'Laporan WA', value: fmt.num(n('wa')), unit: 'kali', delta: { val: `${all.filter(e => e.ev === 'wa' && /bagikan/.test(e.d)).length} dibagikan`, good: true, label: 'buka + bagikan' } })}
    </div>
    <div class="grid grid-2">
      <section class="card">${cardHead('Sedang aktif', `${aktif.length} pengguna dengan aktivitas dalam 15 menit terakhir`)}
        ${aktif.length ? `<div class="ranked">${aktif.map(u => `<div class="ranked-item"><span class="ranked-thumb bg-green">${esc(logIni(u.name || u.email))}</span><div class="ranked-text"><b>${esc(u.name || u.email)} <span class="badge no-dot ${roleCls(u.role)}">${esc(roleLabel(u.role))}</span></b><span>${esc(u.email)} · ${esc(sedang(u.lastEv))}</span><span class="muted" style="display:block">${esc(u.dev)}${u.ip ? ' · ' + esc(u.ip) : ''} · ${esc(logWaktu(u.last))}</span></div><span class="ranked-val small">${esc(logLalu(u.last))}</span></div>`).join('')}</div>` : `<div class="empty">Tidak ada pengguna aktif dalam 15 menit terakhir.</div>`}
      </section>
      <section class="card">${cardHead('Ringkasan per pengguna', `${U.length} akun tercatat pada rentang ini`)}
        ${U.length ? `<div class="table-wrap" style="max-height:340px;overflow:auto"><table><thead><tr><th>Pengguna</th><th>Masuk terakhir</th><th class="num">Halaman</th><th class="num">Unduh</th><th class="num">Unggah</th><th class="num">WA</th><th>Perangkat terakhir</th></tr></thead><tbody>
          ${U.map(u => `<tr><td><b>${esc(u.name || u.email)}</b><div class="small muted">${esc(u.email)} · ${esc(roleLabel(u.role))}${u.gagal ? ` · <span class="c-red">${u.gagal} gagal masuk</span>` : ''}</div></td><td class="small">${u.masuk ? esc(logWaktu(u.masuk)) : '–'}</td><td class="num">${u.buka}</td><td class="num">${u.unduh}</td><td class="num">${u.unggah}</td><td class="num">${u.wa}</td><td class="small muted">${esc(u.dev)}${u.ip ? `<br>${esc(u.ip)}` : ''}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="empty">Belum ada catatan pada rentang ini.</div>`}
      </section>
    </div>
    <section class="card">
      ${cardHead('Riwayat aktivitas', `${fmt.num(rows.length)} peristiwa${rows.length !== all.length ? ` dari ${fmt.num(all.length)}` : ''} · denyut "aktif" tidak ditampilkan`, `<input class="input" id="logQ" type="search" placeholder="Cari e-mail, nama, rincian…" value="${esc(LOG.q)}" aria-label="Cari di log" style="width:220px;height:34px">`)}
      <div style="margin:-6px 0 12px">${chips('logJenis', [{ v: 'semua', label: 'Semua' }, { v: 'akses', label: 'Masuk & keluar' }, { v: 'halaman', label: 'Halaman' }, { v: 'unduh', label: 'Unduh' }, { v: 'unggah', label: 'Unggah' }, { v: 'wa', label: 'Laporan WA' }, { v: 'akun', label: 'Akun & master' }], LOG.jenis)}</div>
      ${shown.length ? `<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Rincian</th><th>Halaman</th><th>Perangkat · IP</th></tr></thead><tbody>
        ${shown.map(e => { const v = logEv(e.ev); return `<tr><td class="small" style="white-space:nowrap">${esc(logWaktu(e.t))}</td><td><b>${esc(e.by.name || e.by.email)}</b><div class="small muted">${esc(e.by.email)}${e.by.role ? ` · ${esc(roleLabel(e.by.role))}` : ''}</div></td><td><span class="badge no-dot ${v.c}">${esc(v.l)}</span></td><td class="small">${esc(e.d || '–')}</td><td class="small muted">${esc(e.p || '–')}</td><td class="small muted">${esc(e.dev || '–')}${e.ip ? `<br>${esc(e.ip)}` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>${rows.length > shown.length ? `<div style="margin-top:12px"><button class="btn btn-outline btn-sm" type="button" id="logMore">${icon('arrowDown')} Tampilkan ${fmt.num(Math.min(300, rows.length - shown.length))} lagi</button></div>` : ''}` : `<div class="empty">Tidak ada peristiwa yang cocok.</div>`}
    </section>`;
  const q = s => root.querySelector(s);
  q('#logRange').addEventListener('change', e => { LOG.range = e.target.value; LOG.limit = 300; logLoad(root); });
  q('#logRefresh').addEventListener('click', () => logLoad(root));
  q('#logQ').addEventListener('input', e => { LOG.q = e.target.value; LOG.limit = 300; clearTimeout(LOG._t); LOG._t = setTimeout(() => { const el = q('#logQ'); const pos = el ? el.selectionStart : 0; logRender(root); const el2 = root.querySelector('#logQ'); if (el2) { el2.focus(); el2.setSelectionRange(pos, pos); } }, 250); });
  const ch = q('[data-chips="logJenis"]'); if (ch) ch.addEventListener('chipchange', e => { LOG.jenis = e.detail; LOG.limit = 300; logRender(root); });
  const more = q('#logMore'); if (more) more.addEventListener('click', () => { LOG.limit += 300; logRender(root); });
}
function pageLog(root) {
  root.innerHTML = `${pageHead('Log Aktivitas', 'Memuat catatan aktivitas…', '')}<div class="card"><div class="empty">Memuat…</div></div>`;
  logLoad(root);
  const tick = setInterval(() => { if (!root.isConnected) { clearInterval(tick); return; } if (document.visibilityState === 'visible' && !LOG.loading) logLoad(root); }, 60000);
  return {
    teardown: () => clearInterval(tick),
    export: () => ({ name: 'Log-Aktivitas', headers: ['Waktu', 'E-mail', 'Nama', 'Role', 'Peristiwa', 'Rincian', 'Halaman', 'Perangkat', 'IP'], rows: logFilter((LOG.res || {}).events || []).map(e => [e.t, e.by.email, e.by.name, e.by.role, logEv(e.ev).l, e.d, e.p, e.dev, e.ip || '']) }),
  };
}
