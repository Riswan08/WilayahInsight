/* ============================================================
   MATA — Gerak & interaksi antarmuka (sidebar rail, flyout, indikator aktif,
   loader "mata berkedip", hitung-naik KPI, splash awal)
   Dimuat setelah js/app.js, sebelum skrip halaman. Dipanggil oleh app.js:
     uiNavAfterRender()      setelah #nav dirender ulang (indikator aktif, flyout, data-i)
     uiAfterNavigate(soft)   setelah halaman dirender (splash, hitung-naik, judul)
   Preferensi: localStorage wilayah-ui-v1 { mini: bool } — mode rail diterapkan lebih awal
   oleh skrip kecil di <head> app.html (kelas html.sb-mini) agar tidak berkedip saat muat.
   Semua animasi mengikuti prefers-reduced-motion (dimatikan di CSS; JS ikut memeriksa).
   ============================================================ */
'use strict';
const UI_LS = 'wilayah-ui-v1';
const UI = {
  t0: performance.now(), first: true, ind: null, flyTimer: null, flyFor: null,
  reduced: () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  desktop: () => window.matchMedia('(min-width: 1025px)').matches,
  mini: () => document.documentElement.classList.contains('sb-mini'),
  pref: () => { try { return JSON.parse(localStorage.getItem(UI_LS)) || {}; } catch (e) { return {}; } },
  save: p => { try { localStorage.setItem(UI_LS, JSON.stringify({ ...UI.pref(), ...p })); } catch (e) { /* abaikan */ } },
};

/* ---------- Loader "mata berkedip" (inspirasi logo MATA) ---------- */
function loaderHtml(size = '', label = 'Memuat') {
  return `<span class="mata-loader ${size}" role="status" aria-label="${esc(label)}"><svg viewBox="0 0 120 72" aria-hidden="true" focusable="false">
    <defs><linearGradient id="mlGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1F6FE0"/><stop offset=".42" stop-color="#33A04A"/><stop offset=".72" stop-color="#E0A312"/><stop offset="1" stop-color="#F28C28"/></linearGradient>
    <clipPath id="mlClip"><path d="M8 36C24 8 96 8 112 36C96 64 24 64 8 36Z"/></clipPath></defs>
    <g class="ml-eye"><path class="ml-outline" d="M8 36C24 8 96 8 112 36C96 64 24 64 8 36Z"/>
      <g clip-path="url(#mlClip)"><g class="ml-look"><circle class="ml-iris" cx="60" cy="36" r="20"/><circle class="ml-ring" cx="60" cy="36" r="13.5"/><circle class="ml-pupil" cx="60" cy="36" r="8.5"/><circle class="ml-glint" cx="54.5" cy="30" r="3.2"/></g></g>
    </g><g class="ml-orbit"><circle cx="60" cy="4" r="2.6" fill="#1F6FE0"/><circle cx="116" cy="36" r="2.6" fill="#33A04A"/><circle cx="60" cy="68" r="2.6" fill="#E0A312"/><circle cx="4" cy="36" r="2.6" fill="#F28C28"/></g>
  </svg></span>`;
}

/* ---------- Sidebar: mode rail (ikon saja) di desktop ---------- */
function uiSetMini(on, persist = true) {
  document.documentElement.classList.toggle('sb-mini', !!on);
  const b = $('#sbToggle'); if (b) { b.setAttribute('aria-expanded', String(!on)); b.setAttribute('aria-label', on ? 'Bentangkan menu' : 'Ciutkan menu'); b.title = on ? 'Bentangkan menu' : 'Ciutkan menu'; }
  if (persist) UI.save({ mini: !!on });
  uiFlyHide(true);
  [60, 200, 360].forEach(t => setTimeout(uiNavIndicator, t)); // ikuti perubahan lebar
}

/* ---------- Flyout / tooltip saat mode rail ---------- */
function uiFlyEl() {
  let f = $('#sbFly');
  if (!f) { f = document.createElement('div'); f.id = 'sbFly'; f.className = 'sb-fly'; document.body.appendChild(f);
    f.addEventListener('mouseenter', () => clearTimeout(UI.flyTimer));
    f.addEventListener('mouseleave', () => uiFlyHide());
    f.addEventListener('click', e => { if (e.target.closest('a')) uiFlyHide(true); }); }
  return f;
}
function uiFlyShow(target) {
  if (!UI.mini() || !UI.desktop()) return;
  clearTimeout(UI.flyTimer);
  const f = uiFlyEl(); const group = target.closest('.nav-group');
  const r = (group || target).getBoundingClientRect();
  let html = '', cls = 'sb-fly';
  if (group) {
    const k = group.querySelector('.nav-toggle') ? group.querySelector('.nav-toggle').dataset.k : '';
    const route = typeof ROUTES !== 'undefined' ? ROUTES[k] : null; if (!route) return;
    const cur = routeKey() === k && route.current ? route.current() : null; const n = route.count ? route.count() : 0;
    html = `<div class="sb-fly-title">${icon(route.icon)}<span>${esc(route.title)}</span>${n ? `<span class="nav-count">${n}</span>` : ''}</div>` +
      route.children.map((c, i) => `<a href="#/${k}?${c.q}" class="${cur === c.v ? 'active' : ''}" style="--i:${i}"><span>${esc(c.title)}</span>${cur === c.v ? icon('arrowRight') : ''}</a>`).join('');
    cls += ' panel';
  } else {
    const lbl = target.dataset.tip || (target.querySelector('.lbl') ? target.querySelector('.lbl').textContent : target.getAttribute('aria-label') || '');
    if (!lbl) return;
    html = `<span class="sb-tip">${esc(lbl)}</span>`; cls += ' tip';
  }
  f.className = cls; f.innerHTML = html; UI.flyFor = target;
  const sbw = $('#sidebar').getBoundingClientRect().right;
  f.style.left = Math.round(sbw + 10) + 'px';
  f.style.top = Math.round(group ? Math.max(8, r.top - 6) : r.top + r.height / 2) + 'px';
  f.classList.add('show');
  requestAnimationFrame(() => { const fr = f.getBoundingClientRect(); if (fr.bottom > innerHeight - 8) f.style.top = Math.max(8, innerHeight - 8 - fr.height) + 'px'; });
}
function uiFlyHide(now) {
  clearTimeout(UI.flyTimer);
  const f = $('#sbFly'); if (!f) return;
  const hide = () => { f.classList.remove('show'); UI.flyFor = null; };
  if (now) hide(); else UI.flyTimer = setTimeout(hide, 140);
}

/* ---------- Indikator aktif yang meluncur di antara item menu ---------- */
function uiNavIndicator() {
  const nav = $('#nav'); if (!nav) return;
  let ind = nav.querySelector('.nav-ind');
  let a = nav.querySelector('.nav-sub a.active') || nav.querySelector('a.active');
  if (a && UI.mini() && UI.desktop() && a.closest('.nav-sub')) a = a.closest('.nav-group').querySelector('.nav-parent'); // mode rail: sorot induknya
  if (!a) { if (ind) ind.classList.add('off'); return; }
  const softInd = !!a.closest('.nav-sub') || (UI.mini() && UI.desktop() && !a.classList.contains('active'));
  const nr = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
  const pos = { top: r.top - nr.top + nav.scrollTop, left: r.left - nr.left, width: r.width, height: r.height, soft: softInd };
  if (!ind) {
    ind = document.createElement('div'); ind.className = 'nav-ind'; nav.prepend(ind);
    if (UI.ind) Object.assign(ind.style, { top: UI.ind.top + 'px', left: UI.ind.left + 'px', width: UI.ind.width + 'px', height: UI.ind.height + 'px' }); else ind.classList.add('noanim');
    ind.classList.toggle('soft', UI.ind ? UI.ind.soft : pos.soft);
    void ind.offsetWidth;
  }
  ind.classList.remove('off');
  Object.assign(ind.style, { top: pos.top + 'px', left: pos.left + 'px', width: pos.width + 'px', height: pos.height + 'px' });
  ind.classList.toggle('soft', pos.soft);
  if (ind.classList.contains('noanim')) setTimeout(() => ind.classList.remove('noanim'), 50);
  UI.ind = pos;
}
function uiNavAfterRender() {
  const nav = $('#nav'); if (!nav) return;
  nav.querySelectorAll(':scope > a, :scope > .nav-group').forEach((el, i) => el.style.setProperty('--i', i));
  nav.querySelectorAll('.nav-sub a').forEach((el, i) => el.style.setProperty('--i', i));
  uiFlyHide(true);
  uiNavIndicator();
}

/* ---------- Hitung-naik angka KPI saat halaman dibuka ---------- */
function uiCountUp(root) {
  if (UI.reduced()) return;
  root.querySelectorAll('.kpi-value').forEach(el => {
    const t = el.firstChild; if (!t || t.nodeType !== 3) return;
    const raw = t.nodeValue, m = raw.trim().match(/^(Rp\s?)?(-?\d{1,3}(?:\.\d{3})*|-?\d+)(,\d+)?(\s?(?:%|T|M|Jt|rb|km|MW|MVA|kV))?$/); if (!m) return;
    const dec = m[3] ? m[3].slice(1) : '', target = parseFloat(m[2].replace(/\./g, '') + (dec ? '.' + dec : '')); if (!isFinite(target) || Math.abs(target) < 2) return;
    const pre = m[1] || '', suf = m[4] || '', d = dec.length, t0 = performance.now(), dur = 750;
    const f = v => v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); if (!el.isConnected) return; if (k < 1) { t.nodeValue = pre + f(target * e) + suf; requestAnimationFrame(step); } else t.nodeValue = raw; };
    requestAnimationFrame(step);
  });
}

/* ---------- Setelah navigasi: splash, judul, hitung-naik ---------- */
function uiAfterNavigate(soft) {
  if (UI.first) {
    UI.first = false;
    const sp = $('#splash');
    if (sp) { const wait = Math.max(0, 700 - (performance.now() - UI.t0)); setTimeout(() => { sp.classList.add('hide'); setTimeout(() => sp.remove(), 600); }, UI.reduced() ? 0 : wait); }
  }
  if (soft) return;
  const h = $('#pageTitle'); if (h) { h.classList.remove('title-in'); void h.offsetWidth; h.classList.add('title-in'); }
  uiCountUp($('#content'));
}

/* ---------- Pemasangan ---------- */
(function uiInit() {
  const pref = UI.pref();
  uiSetMini(document.documentElement.classList.contains('sb-mini') || !!pref.mini, false);
  const tg = $('#sbToggle'); if (tg) tg.addEventListener('click', () => uiSetMini(!UI.mini()));
  /* Ctrl/⌘ + B: ciutkan / bentangkan */
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b' && UI.desktop()) { e.preventDefault(); uiSetMini(!UI.mini()); } if (e.key === 'Escape') uiFlyHide(true); });
  const sb = $('#sidebar');
  if (sb) {
    const hoverSel = '.nav > a, .nav-group, .sidebar-card .btn, .brand';
    sb.addEventListener('mouseover', e => { const t = e.target.closest(hoverSel); if (!t || !UI.mini() || !UI.desktop()) return; if (UI.flyFor === t) { clearTimeout(UI.flyTimer); return; } uiFlyShow(t); });
    sb.addEventListener('mouseout', e => { const t = e.target.closest(hoverSel); if (!t) return; const to = e.relatedTarget; if (to && (t.contains(to) || (to.closest && to.closest('#sbFly')))) return; uiFlyHide(); });
    sb.addEventListener('focusin', e => { const t = e.target.closest(hoverSel); if (t && UI.mini() && UI.desktop()) uiFlyShow(t); });
    sb.addEventListener('focusout', () => uiFlyHide());
    sb.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' || !UI.mini() || !UI.desktop()) return; const f = $('#sbFly'); const a = f && f.classList.contains('show') ? f.querySelector('a') : null; if (a) { e.preventDefault(); a.focus(); } });
    sb.addEventListener('scroll', () => uiFlyHide(true), { passive: true });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-action="nav-toggle"]')) [0, 120, 260].forEach(t => setTimeout(uiNavIndicator, t)); });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { uiFlyHide(true); uiNavIndicator(); }, 120); });
  const brand = $('.brand .brand-mark'); if (brand) brand.dataset.tip = 'MATA · Dashboard';
})();
