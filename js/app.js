/* ============================================================
   MATA — Manajemen Aktivitas Terintegrasi & Aktual
   App core (router, state, components, charts)
   ============================================================ */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* Palet mengikuti logo MATA: biru (utama) → hijau → kuning → oranye; selaras dengan token CSS */
const C = {
  primary: '#1F6FE0', orange: '#F28C28', green: '#33A04A', amber: '#E0A312', red: '#E04545', blue: '#1A9BD7', purple: '#163A7A', /* "purple" = navy dari palet biru; ungu tidak ada di logo */
  teal: '#2DA7E8', /* biru langit dari gradien logo */ lime: '#8CD44A', yellow: '#F4D23A', navy: '#163A7A',
  muted: '#5C6B86', text: '#14213D', // tetap di kedua tema: juga dipakai kartu WA (kanvas PNG) yang selalu terang
  axis: '#5C6B86', ink: '#14213D', grid: '#E3E9F2', track: '#E8EDF5', card: '#FFFFFF', purpleLight: '#DCE4F3', tipBg: '#14213D', tipFg: '#FFFFFF', // ikut tema (applyChartTheme)
  primaryLight: '#BBD4F7', orangeLight: '#FFD3AD', greenLight: '#B9E6C1', amberLight: '#FBE6A8',
};
/* Tinta: versi gelap tiap warna palet untuk TEKS kecil di mode terang (>= 4,5:1 di putih & latar lunak).
   Warna asli tetap untuk isian grafik, peta, dan bilah; di mode gelap warna asli sudah cukup kontras. */
const INK = { '#1F6FE0': '#185BBD', '#33A04A': '#137336', '#E0A312': '#8A5A00', '#F28C28': '#A84C08', '#E04545': '#B92828', '#1A9BD7': '#0C6690', '#2DA7E8': '#0C6690', '#163A7A': '#163A7A', '#F4D23A': '#8A5A00', '#8CD44A': '#137336', '#5C6B86': '#5C6B86', '#74819A': '#5C6B86' };
const ink = c => { const k = String(c || '').toUpperCase(); return document.documentElement.classList.contains('dark') ? c : (INK[k] || c); };
const COLOR_CLASS = { primary: 'bg-primary', orange: 'bg-orange', green: 'bg-green', amber: 'bg-amber', red: 'bg-red', blue: 'bg-blue', purple: 'bg-purple' };
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmt = {
  num: n => Math.round(n).toLocaleString('id-ID'),
  dec: (n, d = 1) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }),
  pct: (n, d = 1) => fmt.dec(n, d) + '%',
  rp: n => {
    const a = Math.abs(n);
    if (a >= 1e12) return 'Rp ' + fmt.dec(n / 1e12, 2) + ' T';
    if (a >= 1e9) return 'Rp ' + fmt.dec(n / 1e9, a / 1e9 >= 100 ? 0 : 1) + ' M';
    if (a >= 1e6) return 'Rp ' + fmt.dec(n / 1e6, 1) + ' Jt';
    return 'Rp ' + fmt.num(n);
  },
  dur: mins => { mins = Math.max(0, Math.round(mins)); const h = Math.floor(mins / 60), m = mins % 60; return h ? `${h} j ${m} mnt` : `${m} mnt`; },
  time: d => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  date: d => new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
  dateLong: d => new Date(d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
};

/* ---------- Icons (Lucide-style, inline SVG) ---------- */
const ICON_PATHS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  wallet: '<path d="M20 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2"/><circle cx="17" cy="14" r="1.5"/>',
  home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M12.5 11 10 15h3l-1.5 4"/>',
  zapOff: '<path d="M12.41 6.75 13 2l-2.43 2.92"/><path d="M18.57 12.91 21 10h-5.34"/><path d="M8 8l-5 6h9l-1 8 5-6"/><path d="m2 2 20 20"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  external: '<path d="M15 3h6v6"/><path d="m21 3-9 9"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/>', // tautan keluar aplikasi (membuka situs lain di tab baru)
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  minus: '<path d="M5 12h14"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
  zap: '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trendUp: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  trendDown: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  box: '<path d="M21 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3"/><path d="M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 12h4"/>',
  truck: '<path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 1-1h11l-2 4 2 4H5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  cable: '<path d="M4 18V8a4 4 0 0 1 8 0v8a4 4 0 0 0 8 0V6"/><path d="M2 18h4M18 6h4"/>',
};
/* Ubin peta dasar bersama untuk semua peta Leaflet di MATA: OpenStreetMap berwarna (jalan, sungai, hutan, nama tempat) */
const mataTiles = () => L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' });
const icon = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

/* ---------- Sumber data (tanpa demo) ---------- */
const LEGACY_STORE_KEY = 'wilayah-insight-v1'; // sisa data demo versi lama; dibersihkan saat boot
try { localStorage.removeItem(LEGACY_STORE_KEY); } catch (e) { /* ignore */ }
const isLive = () => typeof LIVE !== 'undefined' && LIVE.enabled;
const activeOutages = () => (typeof liveActive === 'function' ? liveActive() : []);
const outageDuration = o => ((o.selesai || Date.now()) - o.mulai) / 60000;

/* ---------- Chart helpers ---------- */
/* Bagian palet yang bergantung tema terang/gelap (html.dark). applyChartTheme() dipanggil saat boot dan oleh uiSetTheme()
   (js/ui-motion.js) saat sakelar tema berganti; halaman lalu dirender ulang (navigate soft) agar grafik, gauge, dan peta ikut. */
const THEME_C = {
  light: { axis: '#5C6B86', ink: '#14213D', grid: '#E3E9F2', track: '#E8EDF5', card: '#FFFFFF', purpleLight: '#DCE4F3', tipBg: '#14213D', tipFg: '#FFFFFF' },
  dark: { axis: '#8E9BB5', ink: '#E8EDF5', grid: '#26324D', track: '#26324D', card: '#162038', purpleLight: '#2A3A5E', tipBg: '#E8EDF5', tipFg: '#14213D' },
};
function applyChartTheme(dark) {
  Object.assign(C, THEME_C[dark ? 'dark' : 'light']);
  // permukaan grafik mengikuti token CSS yang sedang aktif (tema Aurora mengubah --card/--border/--track)
  try { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim(); if (v('--card')) C.card = v('--card'); if (v('--border')) C.grid = v('--border'); if (v('--track')) C.track = v('--track'); } catch (e) { /* abaikan */ }
  Chart.defaults.color = C.axis;
  Object.assign(Chart.defaults.plugins.tooltip, { backgroundColor: C.tipBg, titleColor: C.tipFg, bodyColor: C.tipFg });
}
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
Chart.defaults.animation = Object.assign({}, Chart.defaults.animation, { duration: 500 });
// Saat sidebar dilipat/dibentangkan (html.sb-anim, 260ms) grafik tidak di-resize per frame: sebelumnya 6 grafik dashboard
// digambar ulang ~50x dalam satu transisi. Resize ditunda dan dijalankan sekali oleh chartsFlushResize() setelah transisi.
(() => { const orig = Chart.prototype.resize; Chart.prototype.resize = function (w, h) { if (document.documentElement.classList.contains('sb-anim')) { this._pendingResize = true; return; } return orig.call(this, w, h); }; })();
function chartsFlushResize() { Object.values(Chart.instances).forEach(c => { if (c._pendingResize) { c._pendingResize = false; c.resize(); } }); }
Chart.defaults.font.size = 11;
Chart.defaults.plugins.legend.display = false;
Object.assign(Chart.defaults.plugins.tooltip, {
  padding: 10, cornerRadius: 10,
  titleFont: { weight: '700', size: 12 }, bodyFont: { size: 12 }, displayColors: true, boxPadding: 4, usePointStyle: true,
});
applyChartTheme(document.documentElement.classList.contains('dark'));
let charts = [];
function mkChart(canvas, cfg) { const c = new Chart(canvas, cfg); charts.push(c); return c; }
function destroyCharts() { charts.forEach(c => c.destroy()); charts = []; }
const scaleX = (extra = {}) => ({ grid: { display: false }, border: { display: false }, ticks: { color: C.axis, maxRotation: 0 }, ...extra });
const scaleY = (cb, extra = {}) => ({ grid: { color: C.grid, drawTicks: false }, border: { display: false, dash: [4, 4] }, ticks: { color: C.axis, padding: 8, callback: cb, maxTicksLimit: 6 }, beginAtZero: true, ...extra });
const gradient = (color, from = 0.32) => ctx => {
  const { ctx: c, chartArea } = ctx.chart; if (!chartArea) return hexA(color, 0);
  const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom); g.addColorStop(0, hexA(color, from)); g.addColorStop(1, hexA(color, 0)); return g;
};
const lineDs = (label, data, color, extra = {}) => ({ label, data, borderColor: color, backgroundColor: gradient(color), fill: true, tension: 0.42, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: C.card, pointHoverBorderColor: color, pointHoverBorderWidth: 2.5, ...extra });
const barDs = (label, data, color, extra = {}) => ({ label, data, backgroundColor: color, borderRadius: 6, borderSkipped: false, maxBarThickness: 28, ...extra });

const SPARK = {};
let uid = 0;
function sparkline(canvas, data, color) {
  mkChart(canvas, {
    type: 'line', data: { labels: data.map((_, i) => i), datasets: [{ data, borderColor: color, backgroundColor: gradient(color, 0.4), fill: true, tension: 0.45, pointRadius: 0, borderWidth: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } }, animation: { duration: 700 } },
  });
}
function initSparks() {
  Object.entries(SPARK).forEach(([id, s]) => { const el = document.getElementById(id); if (el) sparkline(el, s.data, s.color); delete SPARK[id]; });
}
function donut(canvas, labels, values, colors, opts = {}) {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  return mkChart(canvas, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 3, borderColor: C.card, hoverOffset: 6 }] },
    options: { cutout: opts.cutout || '72%', responsive: true, maintainAspectRatio: false, rotation: opts.rotation ?? 0, circumference: opts.circumference ?? 360,
      plugins: { legend: { display: false }, tooltip: { enabled: opts.tooltip !== false, callbacks: { label: c => ` ${c.label}: ${fmt.num(c.parsed)} (${fmt.pct(c.parsed / total * 100, 0)})` } } } },
  });
}
function gauge(canvas, segments, colors) {
  return mkChart(canvas, {
    type: 'doughnut', data: { labels: segments.map(s => s.label), datasets: [{ data: segments.map(s => s.value), backgroundColor: colors, borderWidth: 3, borderColor: C.card, borderRadius: 4 }] },
    options: { cutout: '76%', rotation: -90, circumference: 180, responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${fmt.num(c.parsed)}` } } } },
  });
}

/* ---------- UI components ---------- */
function datePill() { return `<span class="pill-date">${icon('calendar')} ${fmt.date(TODAY)}</span>`; }
/* ---------- Tahun data ----------
   Tidak ada filter tahun global: tiap modul memakai tahun terakhir yang punya data (yearPick tanpa tahun pilihan), sehingga
   data tahun baru langsung tampil begitu ada (unggah Excel kinerja, impor LKAI, rekap neraca) dan data lama tetap tersimpan.
   Satu-satunya pemilih tahun ada di modul Sistem (Neraca Daya & HOP BBM): sisYearPick → yearPick(daftar, tahun pilihan).
   appYear() = tahun kalender (dipakai preset "Tahun" di Pantau Padam). */
const APP_Y_NOW = new Date().getFullYear();
const appYear = () => APP_Y_NOW;
function yearPick(years, want) {
  const ys = [...new Set((years || []).map(Number).filter(y => y >= 2000 && y < 2100))].sort((a, b) => a - b);
  const latest = ys.length ? ys[ys.length - 1] : null; const w = Number(want) || latest || APP_Y_NOW;
  const older = ys.filter(y => y < w);
  return { y: w, want: w, has: ys.includes(w), years: ys, latest, prev: older.length ? older[older.length - 1] : null, fallback: false, go: false };
}
/* Data per tahun: tahun dasar (2026) memakai nama bagian master / kunci localStorage tanpa akhiran (kompatibel dengan data lama);
   tahun lain memakai akhiran: bagian "kinerja2027", kunci "wilayah-kinerja-data-v1:2027". */
const APP_Y_BASE = 2026;
const yearSec = (name, y) => Number(y) === APP_Y_BASE ? name : `${name}${y}`;
const yearLs = (key, y) => Number(y) === APP_Y_BASE ? key : `${key}:${y}`;
/* Tahun yang punya data untuk satu modul: bawaan (tahun dasar) + bagian master name/nameYYYY + kunci localStorage key/key:YYYY */
function yearsOf(name, lsKey, hasBase, ok) {
  const s = new Set(); if (hasBase) s.add(APP_Y_BASE);
  try { const sec = (typeof MASTER !== 'undefined' && MASTER.sections) || {}; Object.keys(sec).forEach(k => { const m = k.match(new RegExp(`^${name}(\\d{4})?$`)); if (m && (!ok || ok(sec[k]))) s.add(m[1] ? Number(m[1]) : APP_Y_BASE); }); } catch (e) { /* abaikan */ }
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const m = k.match(new RegExp(`^${lsKey}(?::(\\d{4}))?$`)); if (!m) continue; let d = null; try { d = JSON.parse(localStorage.getItem(k)); } catch (e2) { d = null; } if (!ok || ok(d)) s.add(m[1] ? Number(m[1]) : APP_Y_BASE); } } catch (e) { /* abaikan */ }
  return [...s].sort((a, b) => a - b);
}
/* Keadaan kosong satu modul untuk tahun terpilih: kartu penuh (halaman) atau ringkas (kartu dashboard) */
const yearGoBtn = (y, cls = 'btn btn-outline') => y ? `<button class="${cls}" type="button" data-year-go="${y}">${icon('calendar')} Lihat data ${y}</button>` : '';
function yearEmpty(modul, pick, opts = {}) {
  const alt = pick.prev || pick.latest;
  return `<section class="card year-empty"><div class="empty-year"><span class="ico">${icon('calendar')}</span><h3>Belum ada data ${modul} tahun ${pick.want}</h3><p>${opts.hint || ''}${pick.years && pick.years.length ? ` Tahun yang sudah punya data: <b>${pick.years.join(', ')}</b>.` : ''}</p><div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center">${opts.actions || ''}${pick.go ? yearGoBtn(alt) : ''}</div></div></section>`;
}
function yearEmptyInline(modul, pick, extra = '') {
  const alt = pick.prev || pick.latest;
  return `<div class="empty empty-year-inline"><div>Belum ada data ${modul} tahun <b>${pick.want}</b>.${extra ? ' ' + extra : ''}</div>${pick.go ? yearGoBtn(alt, 'btn btn-ghost btn-sm') : ''}</div>`;
}
/* Kompatibilitas: catatan lama tidak dipakai lagi (keadaan kosong menggantikannya) */
const yearNote = () => '';
const yearNoteAll = () => '';
function pageHead(title, sub, actions = '') {
  return `<div class="page-head"><div><h2>${title}</h2><p>${sub}</p></div>
    <div class="page-actions">${datePill()}${actions}<button class="btn btn-primary" type="button" data-action="export">${icon('download')} Unduh Laporan</button></div></div>`;
}
function deltaHtml(d) {
  if (!d) return '';
  const up = d.val.trim().startsWith('+'), down = d.val.trim().startsWith('-');
  const cls = d.good === undefined ? (up ? 'up' : down ? 'down' : 'flat') : (d.good ? 'up' : 'down');
  const ic = up ? 'arrowUp' : down ? 'arrowDown' : 'minus';
  return `<span class="delta ${cls}">${icon(ic)} ${esc(d.val)}</span><span>${esc(d.label || '')}</span>`;
}
function kpiCard(o) {
  const id = 'sp' + (++uid);
  if (o.spark) SPARK[id] = { data: o.spark, color: C[o.color] };
  return `<section class="card kpi" aria-label="${esc(o.label)}">
    <div class="kpi-top"><span class="kpi-icon ${COLOR_CLASS[o.color]}">${icon(o.icon)}</span><span class="kpi-label">${esc(o.label)}</span></div>
    <div class="kpi-row"><div class="kpi-value">${o.value}${o.unit ? `<small>${esc(o.unit)}</small>` : ''}</div>${o.spark ? `<div class="kpi-spark"><canvas id="${id}"></canvas></div>` : ''}</div>
    <div class="kpi-foot">${deltaHtml(o.delta)}${o.foot ? `<span>${o.foot}</span>` : ''}</div></section>`;
}
function cardHead(title, sub = '', actions = '', ic = '') {
  return `<div class="card-head"><div><h3>${ic ? icon(ic) : ''}${title}</h3>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="card-actions">${actions}</div>` : ''}</div>`;
}
const BADGE = {
  'Berjalan': 'bg-blue', 'Hampir Selesai': 'bg-green', 'Selesai': 'bg-green', 'Terlambat': 'bg-red',
  'Energize': 'bg-green', 'Konstruksi': 'bg-orange', 'Survey': 'bg-amber',
  'Investigasi': 'bg-amber', 'Penanganan': 'bg-orange', 'Pulih': 'bg-green',
  'Aman': 'bg-green', 'Menipis': 'bg-amber', 'Kritis': 'bg-red',
  'Tercapai': 'bg-green', 'Perlu Perhatian': 'bg-amber', 'Di Bawah Target': 'bg-red',
  'AI': 'bg-purple', 'AO': 'bg-blue', 'Masuk': 'bg-green', 'Keluar': 'bg-orange',
};
const badge = s => `<span class="badge ${BADGE[s] || 'bg-blue'}${s === 'Berlangsung' ? ' is-live' : ''}">${esc(s)}</span>`;
const progress = (p, color = C.primary, thin = false) => `<div class="progress${thin ? ' thin' : ''}" role="progressbar" aria-valuenow="${Math.round(p)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, Math.max(0, p))}%;background:${color}"></i></div>`;
const progressRow = (p, color) => `<div class="progress-row">${progress(p, color)}<span>${fmt.pct(p, 0)}</span></div>`;
const legendItem = (color, title, sub, val) => `<div class="legend-item"><span class="legend-dot" style="background:${color}"></span><div class="legend-text"><b>${esc(title)}</b><span>${esc(sub)}</span></div><span class="legend-val">${val}</span></div>`;
const chips = (name, items, active) => `<div class="chips" data-chips="${name}">${items.map(i => `<button class="chip${i.v === active ? ' active' : ''}" type="button" data-v="${esc(i.v)}">${esc(i.label)}</button>`).join('')}</div>`;
const selectHtml = (id, options, value, cls = 'select sm') => `<select class="${cls}" id="${id}" aria-label="${id}">${options.map(o => `<option value="${esc(o.v)}"${o.v === value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;

function openModal(html, onOpen) {
  const root = $('#modalRoot');
  root.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  root.classList.add('open'); root.setAttribute('aria-hidden', 'false');
  const first = root.querySelector('input,select,button'); if (first) first.focus();
  if (onOpen) onOpen(root);
}
function closeModal() { const root = $('#modalRoot'); root.classList.remove('open'); root.setAttribute('aria-hidden', 'true'); root.innerHTML = ''; }
function toast(msg, err = false) {
  const el = document.createElement('div'); el.className = 'toast' + (err ? ' err' : ''); el.innerHTML = `<i></i>${esc(msg)}`;
  $('#toastRoot').appendChild(el); setTimeout(() => el.classList.add('out'), 2900); setTimeout(() => el.remove(), 3250);
}
function exportCSV(name, headers, rows) {
  if (typeof AUDIT !== 'undefined') AUDIT.log('unduh', `CSV ${name} · ${rows.length} baris`);
  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}-${fmt.date(TODAY).replace(/ /g, '')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Laporan ${name} diunduh (CSV).`);
}
function greeting() { const h = new Date().getHours(); return h < 11 ? 'Selamat Pagi' : h < 15 ? 'Selamat Siang' : h < 18 ? 'Selamat Sore' : 'Selamat Malam'; }
const kpiStatus = k => { const ach = k.lowerBetter ? k.target / k.realisasi * 100 : k.realisasi / k.target * 100; return { ach, label: ach >= 100 ? 'Tercapai' : ach >= 95 ? 'Perlu Perhatian' : 'Di Bawah Target', color: ach >= 100 ? C.green : ach >= 95 ? C.amber : C.red }; };

/* ---------- Lapor padam & transaksi material (forms) ---------- */
function openLaporPadam() {
    openModal(`<div class="modal-head"><h3>Lapor Gangguan</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
      <p class="small" style="color:var(--text-2)">Mode <b>Live</b> aktif: data Pantau Padam dibaca langsung dari sistem <b>UP3 Masohi</b>. Pelaporan dan penutupan gangguan dilakukan di aplikasi sumber agar data tetap satu pintu.</p>
      <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Tutup</button><a class="btn btn-primary" href="${LIVE_APP_URL}" target="_blank" rel="noopener">${icon('zap')} Buka Pantau Padam UP3 Masohi</a></div>`);
}
function notifItems() {
  const items = [];
  try {
    if (typeof LIVE !== 'undefined' && liveAuthed()) {
      liveActive().filter(o => outageDuration(o) > 120).slice(0, 3).forEach(o => items.push({ sev: 'merah', lab: 'Padam', ic: 'zapOff', c: 'bg-red', t: `${o.penyulang || o.id} padam > ${fmt.dur(outageDuration(o))}`, s: `${o.unit || 'UP3 Masohi'}${o.pelanggan ? ' · ' + fmt.num(o.pelanggan) + ' pelanggan' : ''}`, h: '#/padam' }));
    } else if (typeof LIVE !== 'undefined' && LIVE.probed) items.push({ sev: 'info', lab: 'Info', ic: 'zap', c: 'bg-primary', t: 'Pantau Padam belum tersambung', s: 'Masuk dengan akun Pantau Padam UP3 Masohi untuk memantau gangguan', h: '#/padam' });
    if (typeof RDB !== 'undefined' && RDB.error) items.push({ sev: 'kuning', lab: 'Koneksi', ic: 'alert', c: 'bg-red', t: 'Lisdes Monitor bermasalah', s: RDB.error, h: '#/lisdes?view=rdb' });
    if (typeof sisNeraca === 'function') {
      const N = sisNeraca(SIS.ui.neracaTgl); N.rows.filter(r => r.status !== 'Aman').slice(0, 3).forEach(r => items.push({ sev: r.status === 'Defisit' ? 'merah' : 'kuning', lab: r.status, ic: 'layers', c: r.status === 'Defisit' ? 'bg-red' : 'bg-amber', t: `Sistem ${r.sistem} ${r.status.toLowerCase()}`, s: `CAD ${fmt.dec(r.cad, 2)} MW · BP ${fmt.dec(r.bp, 2)} / DM ${fmt.dec(r.dm, 2)} MW · ${sisTglLabel(N.tgl)}`, h: '#/sistem?view=neraca' }));
      const H = sisHop(SIS.ui.hopTgl); H.rows.filter(r => r.status === 'Defisit' || r.status === 'Kritis').slice(0, 3).forEach(r => items.push({ sev: r.status === 'Defisit' ? 'merah' : 'oranye', lab: r.status, ic: 'truck', c: r.status === 'Defisit' ? 'bg-red' : 'bg-orange', t: `BBM ${r.pembangkit} ${r.status.toLowerCase()} · HOP ${r.hop} hari`, s: `Stock ${fmt.dec(r.stock, 1)} KL · ${r.avg} KL/hari · ${sisTglLabel(H.tgl)}`, h: '#/sistem?view=hop' }));
    }
    if (typeof kinUnit === 'function') {
      const u = kinUnit('up3'); const m = u.nko.length - 1;
      u.kpi.filter(k => !k.isGroup && k.pencapaian[m] != null && k.pencapaian[m] < 100).sort((a, b) => a.pencapaian[m] - b.pencapaian[m]).slice(0, 3)
        .forEach(k => items.push({ sev: 'kuning', lab: 'Target', ic: 'activity', c: 'bg-amber', t: `${k.name} di bawah target`, s: `Pencapaian ${fmt.dec(k.pencapaian[m])}% · ${kinMonthName(m)} · UP3 Masohi`, h: '#/kinerja' }));
    }
  } catch (e) { /* abaikan: sumber belum siap */ }
  /* urut dari paling parah: merah (padam lama, defisit) · oranye (HOP kritis) · kuning (siaga, di bawah target, koneksi) · info; urutan di dalam tingkat dipertahankan */
  return items.map((it, i) => [it, i]).sort((a, b) => (NOTIF_SEV_RANK[a[0].sev] ?? 9) - (NOTIF_SEV_RANK[b[0].sev] ?? 9) || a[1] - b[1]).map(x => x[0]);
}
const NOTIF_SEV_RANK = { merah: 0, oranye: 1, kuning: 2, info: 3 };
/* label tombol aksi kartu "Perlu tindakan" menurut modul tujuan */
const notifCta = h => h.startsWith('#/padam') ? 'Buka Pantau Padam' : h.includes('view=hop') ? 'Buka HOP BBM' : h.startsWith('#/sistem') ? 'Buka Neraca Daya' : h.startsWith('#/kinerja') ? 'Buka Kinerja' : h.startsWith('#/lisdes') ? 'Buka Lisdes' : 'Buka modul';
function updateNotifBadge() { const d = $('#notifDot'); if (!d) return; const n = notifItems().length; d.textContent = n; d.hidden = !n; $('#notifBtn').setAttribute('aria-label', n ? `Notifikasi, ${n} perlu perhatian` : 'Notifikasi'); }
function openNotif() {
  const items = notifItems();
  if (!items.length) { openModal(`<div class="modal-head"><h3>Notifikasi</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div><div class="empty">Tidak ada notifikasi. Semua indikator dalam batas normal.</div>`); return; }
  openModal(`<div class="modal-head"><h3>Notifikasi</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="ranked">${items.map(i => `<a class="ranked-item" href="${i.h}" data-close><span class="ranked-thumb ${i.c}">${icon(i.ic)}</span><span class="ranked-text"><b>${i.t}</b><span>${i.s}</span></span>${icon('arrowRight', 'chev')}</a>`).join('')}</div>`);
}
function openSettings() {
  openModal(`<div class="modal-head"><h3>Pengaturan</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="kv"><span>Akun</span><b>${(() => { const s = typeof AUTH !== 'undefined' ? AUTH.session() : null; const r = s ? AUTH.roleOf(s.role) : null; return s ? `${esc(s.name)} · ${esc(r ? r.label : s.role)}` : 'Belum masuk'; })()}</b></div>
    <div class="kv"><span>Tampilan</span><b><select class="select sm" id="setTheme" aria-label="Tema tampilan"><option value="light">Terang</option><option value="dark">Gelap</option><option value="system">Ikuti sistem</option><option value="auto">Ikuti waktu (gelap 18.00–06.00)</option></select></b></div>
    <div class="kv"><span>Wilayah</span><b>Kantor Induk Wilayah</b></div>
    <div class="kv"><span>Tahun anggaran</span><b>2026</b></div>
    <div class="kv"><span>Sumber Pantau Padam</span><b>${LIVE.proxy ? `Live · UP3 Masohi via proxy server${LIVE.proxyUser ? ' (' + esc(LIVE.proxyUser) + ')' : ''}` : LIVE.token ? `Live · UP3 Masohi${LIVE.user ? ' (' + esc(LIVE.user.nama || LIVE.user.username || '') + ')' : ''}` : 'Belum masuk (UP3 Masohi)'}</b></div>
    <div class="kv"><span>Endpoint</span><b class="small">${isLive() ? esc(LIVE.base) : '–'}</b></div>
    <div class="kv"><span>Sumber Lisdes</span><b>${typeof LIS !== 'undefined' && lisConfigured() ? `Live · Firestore ${esc(LIS.projectId)}${LIS.mode ? ' (' + LIS.mode + ')' : ''}` : 'Belum terhubung (UPPK Maluku)'}</b></div>
    <div class="kv"><span>Sumber Kinerja</span><b>${typeof KIN !== 'undefined' ? esc(kinSourceLabel()) + ' · tersimpan di aplikasi' : '–'}</b></div>
    <p class="small muted mt-3">Data gangguan dan transaksi material yang Anda tambahkan disimpan di browser ini. Reset untuk kembali ke data awal.</p>
    <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Tutup</button>${isLive() && LIVE.token && !LIVE.proxy ? `<button class="btn btn-outline" type="button" id="btnLiveLogout">${icon('x')} Keluar Live</button>` : ''}<a class="btn btn-outline" href="index.html" id="btnLogout">${icon('x')} Keluar</a><button class="btn btn-danger" type="button" id="btnReset">${icon('refresh')} Reset Perubahan Lokal</button></div>`, root => {
    root.querySelector('#btnLogout').addEventListener('click', () => { localStorage.removeItem('wilayah-session-v1'); });
    const th = root.querySelector('#setTheme'); if (th && typeof uiSetTheme === 'function') { th.value = uiThemePref(); th.addEventListener('change', e => uiSetTheme(e.target.value)); }
    root.querySelector('#btnReset').addEventListener('click', () => { localStorage.removeItem(LEGACY_STORE_KEY); localStorage.removeItem('wilayah-ai-edit-v1'); if (typeof AI_EDIT !== 'undefined') AI_EDIT = { edits: {}, deleted: [] }; if (typeof aiClearImport === 'function') aiClearImport(); if (typeof aiSkkiClear === 'function') aiSkkiClear(); closeModal(); renderNav(); navigate(); toast('Perubahan lokal rincian Anggaran Investasi direset.'); });
    const lo = root.querySelector('#btnLiveLogout'); if (lo) lo.addEventListener('click', () => { liveLogout(); closeModal(); renderNav(); navigate(); toast('Sesi live ditutup.'); });
  });
}

/* ---------- Sesi pengguna (dari login.html, demo tanpa server) ---------- */
(function applySession() {
  try {
    const s = JSON.parse(localStorage.getItem('wilayah-session-v1') || 'null');
    if (!s || !s.email) return;
    const nm = (s.name || s.email.split('@')[0]).replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const el = $('.user-name'); if (el) el.textContent = nm;
    const ini = nm.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    const av = $('.user .avatar'); if (av) av.textContent = ini;
    const un = $('.um-name'); if (un) un.textContent = nm;
    const um = $('.um-mail'); if (um) um.textContent = s.email;
    const ua = $('.um-av'); if (ua) ua.textContent = ini;
    const r = typeof AUTH !== 'undefined' ? AUTH.roleOf(s.role) : null;
    const role = $('.user-role'); if (role) role.textContent = r ? r.label : s.email;
    const umRole = $('.um-role'); if (umRole && r) { umRole.textContent = r.label; umRole.className = 'um-role badge no-dot ' + (r.color || 'bg-blue'); umRole.hidden = false; }
    const umMail = $('.um-mail'); if (umMail) umMail.textContent = s.email;
    if (typeof AUDIT !== 'undefined') AUDIT.log('sesi', 'membuka aplikasi');
  } catch (_) { /* abaikan */ }
})();
const can = perm => typeof AUTH !== 'undefined' && AUTH.can(perm);
/* Sembunyikan tombol aksi yang tidak diizinkan untuk role ini */
function applyPerms(root = document) {
  if (!can('padam.report')) root.querySelectorAll('[data-action="lapor-padam"]').forEach(b => { b.style.display = 'none'; });
  if (!can('export')) root.querySelectorAll('[data-action="export"]').forEach(b => { b.style.display = 'none'; });
}

/* ---------- Menu profil: Pengaturan · Ganti akun · Keluar ---------- */
(function userMenu() {
  const btn = $('#userBtn'), menu = $('#userMenu'); if (!btn || !menu) return;
  const setOpen = on => { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) { const f = menu.querySelector('.um-item'); if (f) f.focus(); } };
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(menu.hidden); });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); } });
  menu.addEventListener('click', e => {
    const a = e.target.closest('[data-action]'); if (!a) return;
    const act = a.dataset.action;
    if (act === 'settings') { e.preventDefault(); setOpen(false); return; } // ditangani handler data-action global
    if (act === 'logout' || act === 'switch-account') { if (typeof AUDIT !== 'undefined') { AUDIT.log('keluar', act === 'switch-account' ? 'ganti akun' : ''); AUDIT.flush(true); } localStorage.removeItem('wilayah-session-v1'); } // tautan lanjut ke halaman tujuan
  });
})();

/* ---------- Router & shell ---------- */
let current = null; // { teardown, export }
const navOpen = {}; // status buka/tutup grup menu bertingkat (undefined = ikuti halaman aktif)
function routeKey() { return (location.hash.replace('#/', '') || 'dashboard').split('?')[0]; }
function routeQuery() { return new URLSearchParams((location.hash.split('?')[1] || '')); }
/* Warna ubin ikon sidebar per modul, mengikuti kartu modul di halaman depan (index.html) agar navigasi tidak monoton */
const NAV_COLOR = { dashboard: 'var(--primary)', anggaran: 'var(--primary)', sistem: 'var(--orange)', niaga: 'var(--amber)', lisdes: 'var(--green)', padam: 'var(--red)', kinerja: 'var(--blue)', material: 'var(--purple)', risiko: '#E8590C', master: '#0F766E', pengguna: 'var(--navy, #163A7A)' };
const navIcon = (k, name) => `<span class="nav-ico" style="--mod:${NAV_COLOR[k] || 'var(--primary)'}">${icon(name)}</span>`;
function renderNav() {
  if (typeof updateNotifBadge === 'function') try { updateNotifBadge(); } catch (e) { /* ignore */ }
  const cur = routeKey();
  $('#nav').innerHTML = Object.entries(ROUTES).filter(([, r]) => !(r.hidden && r.hidden())).map(([k, r]) => {
    const n = r.count ? r.count() : 0;
    const onPage = cur === k;
    if (!r.children) {
      return `<a href="#/${k}" class="${onPage ? 'active' : ''}"${onPage ? ' aria-current="page"' : ''}>${navIcon(k, r.icon)}<span class="lbl">${r.title}</span>${n ? `<span class="nav-count">${n}</span>` : ''}</a>`;
    }
    const curChild = onPage && r.current ? r.current() : null;
    const childActive = r.children.some(c => c.v === curChild);
    const open = navOpen[k] !== undefined ? navOpen[k] : onPage;
    const parentActive = onPage && !childActive;
    return `<div class="nav-group ${open ? 'open' : ''} ${onPage ? 'on' : ''}">
      <a href="#/${k}${r.parentQuery ? '?' + r.parentQuery : ''}" class="nav-parent ${parentActive ? 'active' : ''}"${parentActive ? ' aria-current="page"' : ''}>${navIcon(k, r.icon)}<span class="lbl">${r.title}</span>${n ? `<span class="nav-count">${n}</span>` : ''}</a>
      <button type="button" class="nav-toggle" data-action="nav-toggle" data-k="${k}" aria-expanded="${open}" aria-label="${open ? 'Tutup' : 'Buka'} submenu ${r.title}">${icon('chevronDown')}</button>
      <div class="nav-sub" role="group" aria-label="Submenu ${r.title}"><div>${r.children.map(c => `<a href="#/${k}?${c.q}" class="${curChild === c.v ? 'active' : ''}"${curChild === c.v ? ' aria-current="page"' : ''}><span>${c.title}</span></a>`).join('')}</div></div>
    </div>`;
  }).join('');
  if (typeof uiNavAfterRender === 'function') uiNavAfterRender();
}
function navigate(opts) {
  const soft = !!(opts && opts.soft === true); // re-render data tanpa lompat ke atas (polling live)
  const key = routeKey();
  let route = ROUTES[key] || ROUTES.dashboard;
  if (route.hidden && route.hidden()) { route = ROUTES.dashboard; if (location.hash !== '#/dashboard') { toast('Anda tidak punya hak akses ke halaman itu.', true); location.hash = '#/dashboard'; return; } }
  Object.keys(navOpen).forEach(k => { if (k !== key) delete navOpen[k]; }); // grup lain kembali ikut halaman aktif (tertutup)
  if (route.applyQuery) route.applyQuery(routeQuery()); // mis. #/anggaran?view=ai
  if (current && current.teardown) current.teardown();
  if (!soft && typeof AUDIT !== 'undefined') { let lbl = route.title; if (route.children && route.current) { const c = route.children.find(x => x.v === route.current()); if (c) lbl += ' · ' + c.title; } AUDIT.log('buka', lbl); }
  destroyCharts();
  const root = $('#content');
  const y = window.scrollY;
  root.innerHTML = ''; root.classList.remove('page-enter'); if (!soft) { void root.offsetWidth; root.classList.add('page-enter'); } // render ulang lunak (polling) tanpa animasi masuk
  current = route.render(root) || {};
  applyPerms(root); applyPerms($('#sidebar'));
  initSparks();
  $('#pageTitle').textContent = route.title; document.title = `${route.title} · MATA`;
  renderNav(); closeSidebar(); window.scrollTo({ top: soft ? y : 0 });
  if (typeof uiAfterNavigate === 'function') uiAfterNavigate(soft);
}
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#backdrop').classList.remove('show'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }

document.addEventListener('click', e => {
  const a = e.target.closest('[data-action]');
  if (a) {
    const act = a.dataset.action;
    if (act === 'lapor-padam') { if (!can('padam.report')) { toast('Role Anda tidak boleh melapor gangguan.', true); return; } openLaporPadam(); }
    if (act === 'settings') openSettings();
    if (act === 'nav-toggle') { const g = a.closest('.nav-group'); navOpen[a.dataset.k] = !g.classList.contains('open'); g.classList.toggle('open', navOpen[a.dataset.k]); g.classList.toggle('anim', navOpen[a.dataset.k]); if (navOpen[a.dataset.k]) setTimeout(() => g.classList.remove('anim'), 700); a.setAttribute('aria-expanded', String(navOpen[a.dataset.k])); a.setAttribute('aria-label', (navOpen[a.dataset.k] ? 'Tutup' : 'Buka') + ' submenu ' + ROUTES[a.dataset.k].title); }
    if (act === 'export') { if (!can('export')) { toast('Role Anda tidak boleh mengunduh laporan.', true); return; } if (current && current.export) { const x = current.export(); exportCSV(x.name, x.headers, x.rows); } else toast('Tidak ada tabel untuk diunduh.', true); }
    if (act === 'live-sync') { liveSync().then(() => toast(LIVE.error ? LIVE.error : 'Data live diperbarui.', !!LIVE.error)); }
    if (act === 'live-logout') { liveLogout(); renderNav(); navigate(); toast('Sesi live ditutup.'); }
    if (act === 'lisdes-sync') { lisRefresh().then(() => toast(LIS.error ? LIS.error : 'Data Lisdes diperbarui.', !!LIS.error)); }
    if (act === 'lisdes-reconfig') { lisDisconnect(); LIS.apiKey = ''; lisSave(); navigate(); }
    if (act === 'rdb-sync') { rdbPull(true).then(ch => toast(RDB.error ? RDB.error : (ch ? 'Data Lisdes Monitor diperbarui.' : 'Data Lisdes Monitor sudah yang terbaru.'), !!RDB.error)); }
    if (act === 'rdb-logout') {
      if (rdbServerOn()) { if (!confirm('Putuskan akun Lisdes Monitor bersama dari server? Semua perangkat kembali ke data dasar publik sampai akun dimasukkan lagi.')) return; rdbServerLogout().then(() => { navigate(); toast('Akun Lisdes Monitor bersama dihapus dari server.'); }).catch(e => toast(e.message || 'Gagal memutus akun.', true)); }
      else { rdbLogout(); navigate(); toast('Sesi Lisdes Monitor ditutup; kembali ke data dasar publik.'); }
    }
    if (act === 'rdb-retry') { RDB.error = null; rdbLoadBase(); rdbHealth(); navigate({ soft: true }); }
  }
  if (e.target.closest('[data-close]')) closeModal();
  if (e.target === $('#modalRoot')) closeModal();
  const chip = e.target.closest('[data-chips] .chip');
  if (chip) { const g = chip.closest('[data-chips]'); $$('.chip', g).forEach(c => c.classList.toggle('active', c === chip)); g.dispatchEvent(new CustomEvent('chipchange', { detail: chip.dataset.v })); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
$('#menuBtn').addEventListener('click', () => { const open = $('#sidebar').classList.toggle('open'); $('#backdrop').classList.toggle('show', open); $('#menuBtn').setAttribute('aria-expanded', String(open)); });
$('#backdrop').addEventListener('click', closeSidebar);
$('#notifBtn').addEventListener('click', openNotif);
document.addEventListener('click', e => { const b = e.target.closest('[data-year-go]'); if (!b) return; const y = Number(b.dataset.yearGo); if (typeof sisSetYear === 'function') sisSetYear(y); toast(`Tahun Sistem dipindah ke ${y}.`); });
$('#globalSearch').addEventListener('input', e => {
  const t = $('[data-table-search]'); if (t) { t.value = e.target.value; t.dispatchEvent(new Event('input')); }
});
$('#globalSearch').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; const q = e.target.value.trim().toLowerCase(); if (!q) return;
  const hit = Object.entries(ROUTES).find(([k, r]) => r.title.toLowerCase().includes(q) || k.includes(q));
  if (hit && !$('[data-table-search]')) location.hash = '#/' + hit[0];
});
window.addEventListener('hashchange', navigate);
/* Data master berubah (dimuat dari server / disimpan di menu Data Master): modul tanpa editan lokal mengikuti, halaman dirender ulang */
document.addEventListener('master:update', e => { if (!e.detail || !e.detail.changed) return; try { if (typeof kinApplyMaster === 'function') kinApplyMaster(false); } catch (err) { /* abaikan */ } try { if (typeof risApplyMaster === 'function') risApplyMaster(false); } catch (err) { /* abaikan */ } try { if (typeof aiApplyMaster === 'function') aiApplyMaster(false); } catch (err) { /* abaikan */ } if (routeKey() !== 'master') navigate({ soft: true }); });
