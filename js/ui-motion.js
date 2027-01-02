/* ============================================================
   MATA — Gerak & interaksi antarmuka (sidebar rail, flyout, indikator aktif,
   loader "mata berkedip", hitung-naik KPI, splash awal)
   Dimuat setelah js/app.js, sebelum skrip halaman. Dipanggil oleh app.js:
     uiNavAfterRender()      setelah #nav dirender ulang (indikator aktif, flyout, data-i)
     uiAfterNavigate(soft)   setelah halaman dirender (splash, hitung-naik, judul)
   Preferensi: localStorage wilayah-ui-v1 { mini: bool, theme: 'light'|'dark'|'system'|'auto' } — mode rail
   ('auto' = ikuti waktu: mode malam pukul 18.00–06.00, berganti otomatis saat jam berjalan, dengan pop-up sapaan & mata berkedip)
   (html.sb-mini) dan tema gelap (html.dark) diterapkan lebih awal oleh skrip kecil di <head> app.html
   agar tidak berkedip saat muat; bawaan tema mengikuti prefers-color-scheme.
   Semua animasi mengikuti prefers-reduced-motion (dimatikan di CSS; JS ikut memeriksa).
   ============================================================ */
'use strict';
const UI_LS = 'wilayah-ui-v1';
const UI = {
  t0: performance.now(), first: true, ind: null, flyTimer: null, flyFor: null,
  reduced: () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  desktop: () => window.matchMedia('(min-width: 1025px)').matches,
  mini: () => document.documentElement.classList.contains('sb-mini'),
  dark: () => document.documentElement.classList.contains('dark'),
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

/* ---------- Jam realtime & sapaan ---------- */
const uiPad2 = n => String(n).padStart(2, '0');
const uiGreetWord = (d = new Date()) => { const h = d.getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };
const uiUserName = () => { try { const s = typeof AUTH !== 'undefined' ? AUTH.session() : null; return s && s.name ? s.name.split(' ')[0] : ''; } catch (e) { return ''; } };
function uiGreetEl() {
  let g = $('#greet');
  if (!g) { g = document.createElement('div'); g.id = 'greet'; g.className = 'greet'; g.setAttribute('role', 'status'); g.setAttribute('aria-live', 'polite');
    g.innerHTML = `<div class="greet-card">${loaderHtml('lg', 'Berganti tema').replace('mata-loader lg', 'mata-loader lg greet-eye')}<h3 class="greet-title"></h3><p class="greet-sub"></p><span class="greet-chip" hidden></span></div>`;
    document.body.appendChild(g); g.addEventListener('click', () => g.classList.remove('show')); }
  return g;
}
/* Mata terbuka → terpejam (apply dijalankan saat terpejam) → terbuka → kartu menghilang */
function uiEyeTransition(o) {
  if (UI.reduced() || UI.greetBusy) { if (o.apply) o.apply(); return; }
  UI.greetBusy = true;
  const g = uiGreetEl(); g.classList.toggle('compact', !!o.compact);
  g.querySelector('.greet-title').textContent = o.title || ''; g.querySelector('.greet-sub').textContent = o.sub || '';
  const chip = g.querySelector('.greet-chip'); chip.hidden = !o.chip; if (o.chip) chip.innerHTML = o.chip;
  g.classList.remove('shut'); g.classList.add('show');
  const tShut = o.compact ? 420 : 1000, hold = o.compact ? 900 : 2100;
  setTimeout(() => g.classList.add('shut'), tShut);
  setTimeout(() => { try { if (o.apply) o.apply(); } catch (e) { /* abaikan */ } }, tShut + 230);
  setTimeout(() => g.classList.remove('shut'), tShut + 430);
  setTimeout(() => { g.classList.remove('show'); UI.greetBusy = false; }, tShut + 430 + hold);
}
/* Sapaan sesuai waktu (sekali per sesi browser per bagian hari); bila tema ikuti waktu dan belum sesuai, ikut berganti */
function uiGreetNow(force) {
  const night = uiIsNight(), key = night ? 'n' : 'd';
  try { if (!force && sessionStorage.getItem('wilayah-greet') === key) return; sessionStorage.setItem('wilayah-greet', key); } catch (e) { /* abaikan */ }
  const name = uiUserName(), auto = uiThemePref() === 'auto', d = new Date();
  const title = `${uiGreetWord(d)}${name ? ', ' + name : ''}`;
  const sub = auto ? (night ? 'Mode malam aktif · pukul ' + uiPad2(d.getHours()) + '.' + uiPad2(d.getMinutes()) : 'Mode terang aktif · pukul ' + uiPad2(d.getHours()) + '.' + uiPad2(d.getMinutes())) : 'Selamat bekerja di MATA UP3 Masohi';
  const chip = auto ? `${icon('clock')} Tema mengikuti waktu · gelap 18.00–06.00` : '';
  uiEyeTransition({ title, sub, chip, apply: () => { if (auto && UI.dark() !== night) uiSetTheme('auto', false, true); } });
}
function uiClockTick() {
  const d = new Date(), t = $('#ckTime'), dt = $('#ckDate');
  if (t) t.innerHTML = `${uiPad2(d.getHours())}<i>.</i>${uiPad2(d.getMinutes())}<small class="ck-sec">.${uiPad2(d.getSeconds())}</small>`;
  if (dt) dt.textContent = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
  const night = uiIsNight(d);
  document.documentElement.classList.toggle('night', night);
  if (UI.night === undefined) UI.night = night;
  else if (UI.night !== night) { // melewati pukul 18.00 / 06.00 saat aplikasi terbuka
    UI.night = night;
    if (uiThemePref() === 'auto' && UI.dark() !== night) uiGreetNow(true);
    if (typeof routeKey === 'function' && routeKey() === 'dashboard' && typeof navigate === 'function') setTimeout(() => navigate({ soft: true }), 2500); // sapaan dashboard ikut berganti
  }
}

/* ---------- Sidebar: mode rail (ikon saja) di desktop ---------- */
function uiSetMini(on, persist = true) {
  document.documentElement.classList.toggle('sb-mini', !!on);
  const b = $('#sbToggle'); if (b) { b.setAttribute('aria-expanded', String(!on)); b.setAttribute('aria-label', on ? 'Bentangkan menu' : 'Ciutkan menu'); b.title = on ? 'Bentangkan menu' : 'Ciutkan menu'; }
  if (persist) UI.save({ mini: !!on });
  uiFlyHide(true);
  // tandai selama transisi lebar (260ms): konten tanpa pointer-events, grafik menunda resize (Chart.defaults.resizeDelay)
  const h = document.documentElement; h.classList.add('sb-anim'); clearTimeout(uiSetMini._t); uiSetMini._t = setTimeout(() => { h.classList.remove('sb-anim'); if (typeof chartsFlushResize === 'function') chartsFlushResize(); }, 300);
  [60, 160, 300].forEach(t => setTimeout(uiNavIndicator, t)); // ikuti perubahan lebar
}

/* ---------- Tema terang / gelap ---------- */
const THEME_COLOR = { light: '#1F6FE0', dark: '#0D1424' }; // <meta name="theme-color">
const THEME_PREFS = ['light', 'dark', 'system', 'auto'];
function uiIsNight(d = new Date()) { const h = d.getHours(); return h >= 18 || h < 6; }
function uiThemePref() { const t = UI.pref().theme; return THEME_PREFS.includes(t) ? t : 'auto'; }
function uiThemeDark(pref = uiThemePref()) { return pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches) || (pref === 'auto' && uiIsNight()); }
function uiThemeSyncUi() {
  const dark = UI.dark();
  $$('#themeSwitch .ts-opt').forEach(b => { const on = (b.dataset.theme === 'dark') === dark; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const btn = $('#themeBtn'); if (btn) { const lbl = dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'; btn.setAttribute('aria-label', lbl); btn.title = lbl; btn.dataset.tip = dark ? 'Mode terang' : 'Mode gelap'; btn.setAttribute('aria-pressed', String(dark)); }
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
  const sel = $('#setTheme'); if (sel) sel.value = uiThemePref();
}
/* pref: 'light' | 'dark' | 'system'. Mengganti kelas html.dark, palet grafik (applyChartTheme di app.js), lalu merender ulang
   halaman secara lunak agar grafik/peta ikut; transisi warna ringan lewat kelas sementara html.theme-anim. */
function uiSetTheme(pref, persist = true, quiet = false) {
  if (!THEME_PREFS.includes(pref)) pref = 'auto';
  const html = document.documentElement, dark = uiThemeDark(pref), was = UI.dark();
  if (persist) UI.save({ theme: pref });
  /* pergantian saat aplikasi sudah tampil: lewat transisi mata berkedip (tema berganti saat mata terpejam) */
  if (was !== dark && !quiet && !UI.first && !UI.reduced() && !UI.greetBusy) { uiEyeTransition({ title: dark ? 'Mode malam' : 'Mode terang', sub: dark ? 'Tampilan gelap aktif' : 'Tampilan terang aktif', compact: true, apply: () => uiSetTheme(pref, false, true) }); return; }
  if (was !== dark) {
    if (!UI.reduced()) { html.classList.add('theme-anim'); clearTimeout(UI.themeTimer); UI.themeTimer = setTimeout(() => html.classList.remove('theme-anim'), 420); }
    html.classList.toggle('dark', dark);
  }
  if (typeof applyChartTheme === 'function') applyChartTheme(dark);
  uiThemeSyncUi();
  if (was !== dark && !UI.first && typeof navigate === 'function') navigate({ soft: true });
  document.dispatchEvent(new CustomEvent('theme:change', { detail: { dark, pref } }));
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
    if (sp) { const wait = Math.max(0, 700 - (performance.now() - UI.t0)); setTimeout(() => { sp.classList.add('hide'); setTimeout(() => sp.remove(), 600); setTimeout(() => uiGreetNow(false), 500); }, UI.reduced() ? 0 : wait); } else setTimeout(() => uiGreetNow(false), 400);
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
  /* Tema: sinkronkan sakelar & palet grafik dengan kelas html.dark yang sudah dipasang skrip <head>; ikuti perubahan tema sistem bila 'system' */
  uiSetTheme(uiThemePref(), false);
  const ts = $('#themeSwitch');
  if (ts) {
    ts.addEventListener('click', e => { const b = e.target.closest('.ts-opt'); if (b) uiSetTheme(b.dataset.theme); });
    ts.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); uiSetTheme(UI.dark() ? 'light' : 'dark'); const on = ts.querySelector('.ts-opt[aria-checked="true"]'); if (on) on.focus(); } });
  }
  const tb = $('#themeBtn'); if (tb) tb.addEventListener('click', () => uiSetTheme(UI.dark() ? 'light' : 'dark'));
  const mq = window.matchMedia('(prefers-color-scheme: dark)'), onMq = () => { if (uiThemePref() === 'system') uiSetTheme('system', false); };
  uiClockTick(); setInterval(uiClockTick, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) uiClockTick(); });
  if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  /* Ctrl/⌘ + B: ciutkan / bentangkan */
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b' && UI.desktop()) { e.preventDefault(); uiSetMini(!UI.mini()); } if (e.key === 'Escape') uiFlyHide(true); });
  const sb = $('#sidebar');
  if (sb) {
    const hoverSel = '.nav > a, .nav-group, .sidebar-card .btn, .theme-btn, .brand';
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
