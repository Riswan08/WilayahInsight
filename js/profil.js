/* ============================================================
   MATA — Profil Pengusahaan UP3 Masohi (profil.html)
   Menggabungkan data statis dokumen profil (js/profil-data.js) dengan data
   yang dipakai aplikasi MATA: Anggaran Investasi (js/anggaran-ai.js · LKAI),
   Kinerja (js/kinerja-data.js), dan Neraca Daya langsung dari Google Sheets
   (js/sistem-data.js). Halaman publik: tidak memerlukan login.
   ============================================================ */
'use strict';
(async () => {
  if (typeof MASTER !== 'undefined' && MASTER.ready) { try { await MASTER.ready; } catch (e) { /* pakai data bawaan */ } }
  try { if (typeof kinApplyMaster === 'function') kinApplyMaster(false); } catch (e) { /* abaikan */ }
  try { if (typeof risApplyMaster === 'function') risApplyMaster(false); } catch (e) { /* abaikan */ } // data master (profil, foto, pegawai, aset) diterapkan ke PROFIL dulu
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => (v == null || Number.isNaN(Number(v))) ? '—' : Number(v).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, d = 1) => v == null ? '—' : num(v, d) + '%';
  const rpM = v => num(v / 1e9, 2) + ' M';
  const C = { primary: '#1F6FE0', primaryLight: '#9CC4F5', green: '#33A04A', orange: '#F28C28', yellow: '#F4D23A', red: '#E04545', blue: '#1A9BD7', purple: '#7A58D9', amber: '#E0A312', dark: '#0F1F3F', muted: '#74819A', grid: 'rgba(20,35,70,.07)' };
  const P = PROFIL;
  const statCard = ({ cls = '', lbl, val, unit = '', sub = '', delta = '', deltaCls = '' }) => `<div class="pf-stat ${cls}"><div class="lbl">${lbl}</div><div class="val">${val}${unit ? `<small>${unit}</small>` : ''}</div>${sub ? `<div class="sub">${sub}</div>` : ''}${delta ? `<span class="delta ${deltaCls}">${delta}</span>` : ''}</div>`;
  const bar = (p, color) => `<div class="pf-bar"><div class="track"><div class="fill" style="width:${Math.max(0, Math.min(100, p || 0))}%;background:${color}"></div></div><span>${pct(p, 0)}</span></div>`;
  const pill = (txt, cls) => `<span class="pf-pill ${cls}">${esc(txt)}</span>`;
  const tbl = (head, rows, foot = '') => `<thead><tr>${head.map(h => `<th${/^\d|^[—-]/.test(String(h).replace(/<[^>]+>/g, '')) ? ' class="num"' : (h.num ? ' class="num"' : '')}>${h.t || h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}${foot}</tbody>`;
  const th = (t, numCol) => ({ t, num: !!numCol });

  if (window.Chart) { Chart.defaults.font.family = "'Inter', system-ui, sans-serif"; Chart.defaults.font.size = 12; Chart.defaults.color = C.muted; Chart.defaults.plugins.legend.labels.boxWidth = 10; Chart.defaults.plugins.legend.labels.usePointStyle = true; Chart.defaults.plugins.tooltip.backgroundColor = C.dark; Chart.defaults.plugins.tooltip.padding = 10; Chart.defaults.plugins.tooltip.cornerRadius = 10; }
  const charts = {};
  const mkChart = (id, cfg) => { const el = $(id); if (!el || !window.Chart) return null; if (charts[id]) charts[id].destroy(); charts[id] = new Chart(el, cfg); return charts[id]; };
  const scaleY = (fmt) => ({ grid: { color: C.grid }, border: { display: false }, ticks: { callback: fmt, padding: 6 }, beginAtZero: true });
  const scaleX = () => ({ grid: { display: false }, border: { display: false } });

  /* ---------- Hero: posisi data & tag ---------- */
  $$('[data-posisi]').forEach(e => { e.textContent = P.posisiData; });
  $$('[data-sdm-posisi]').forEach(e => { e.textContent = P.sdmPosisi; });

  /* ---------- 01 Organisasi ---------- */
  const person = (o, cls = '') => `<div class="pf-person ${cls}"><img class="ava" src="${o.foto}" alt="Foto ${esc(o.nama)}" loading="lazy" width="76" height="76"><div class="role">${esc(o.jabatan)}</div><div class="nm">${esc(o.nama)}</div>${o.ket ? `<div class="ket">${esc(o.ket)}</div>` : ''}</div>`;
  $('#orgManager').innerHTML = person(P.org.manager, 'manager');
  $('#orgInduk').innerHTML = P.org.induk.map(o => person(o)).join('');
  $('#orgMulp').innerHTML = P.org.mulp.map(o => person(o)).join('');
  const pegTotal = P.org.pegawai.reduce((s, r) => s + r.n, 0), pegInduk = P.org.pegawai[0].n;
  $('#orgTotal').textContent = num(pegTotal); $('#orgSplit').textContent = `${num(pegInduk)} di kantor induk dan ${num(pegTotal - pegInduk)} tersebar di ${P.wilayah.ulp} ULP`;
  $('#tblPegawai').innerHTML = tbl([th('Unit'), th('Pegawai', 1), th('Porsi', 1)], P.org.pegawai.map(r => `<tr><td>${esc(r.unit)}</td><td class="num"><b>${num(r.n)}</b></td><td class="num">${pct(r.n / pegTotal * 100, 1)}</td></tr>`), `<tr class="total"><td>Total keseluruhan</td><td class="num">${num(pegTotal)}</td><td class="num">100%</td></tr>`);
  const pegColors = [C.dark, C.primary, C.blue, C.green, C.red, C.purple];
  mkChart('#chPegawai', { type: 'doughnut', data: { labels: P.org.pegawai.map(r => r.unit.replace(' (kantor induk)', '')), datasets: [{ data: P.org.pegawai.map(r => r.n), backgroundColor: pegColors, borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }] }, options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: c => ` ${c.label}: ${c.parsed} pegawai (${pct(c.parsed / pegTotal * 100, 1)})` } } } } });

  /* ---------- 02 Niaga, jaringan, pembangkitan ---------- */
  /* Niaga & pelanggan: data langsung modul Niaga (Google Sheets Laporan 309, tab RAW 309 DOWNLOAD, via js/niaga-data.js) → cadangan dokumen profil.
     Rasio prabayar dan BPP tidak ada di laporan 309, jadi tetap dari dokumen profil. */
  const NG = P.niaga;
  const niaOk = () => { try { return typeof niaData === 'function' && !!niaData() && niaMonths().length > 0; } catch (e) { return false; } };
  const niaUnitName = u => u === 'UP3 MASOHI' ? 'UP3 Masohi' : 'ULP ' + u.replace('ULP ', '').charAt(0) + u.replace('ULP ', '').slice(1).toLowerCase();
  function renderNiaga() {
    const live = niaOk(), loading = typeof NIA !== 'undefined' && NIA.live && NIA.live.status === 'loading' && !live;
    $$('[data-niaga-posisi]').forEach(e => { e.className = 'pf-badge live' + (loading ? ' loading' : live ? '' : ' fallback'); e.textContent = loading ? 'memuat data langsung…' : live ? 'LIVE · posisi ' + niaMonthLabel(niaMonths().slice(-1)[0]) + ' · Laporan 309' : 'Dokumen · posisi ' + (NG.posisi || P.posisiData); });
    const docCards = [
      statCard({ lbl: 'Pelanggan TR', val: num(NG.tr), sub: `TM ${num(NG.tm)} · TT ${num(NG.tt)} · ${pct(NG.tr / NG.pelanggan * 100, 2)} dari total (${NG.posisi || P.posisiData})` }),
      statCard({ lbl: 'Rasio prabayar', val: pct(NG.prabayar / NG.pelanggan * 100, 1), sub: `${num(NG.prabayar)} prabayar · ${num(NG.pascabayar)} pascabayar${live ? ` · dokumen ${NG.posisi || P.posisiData}` : ''}` }),
      statCard({ lbl: 'BPP', val: 'Rp ' + num(NG.bppRpKwh), unit: '/kWh', sub: `biaya pokok penyediaan${live ? ` · dokumen ${NG.posisi || P.posisiData}` : ''}` }),
    ];
    /* Pelanggan per tegangan dari label tarif laporan 309: > 200 kVA = TM, ≥ 30.000 kVA = TT, sisanya TR */
    const liveTegangan = m => {
      const rows = niaTarifRows('UP3 MASOHI', m).filter(r => r.tipe === 'tarif');
      const tt = rows.filter(r => /30\.000 kVA ke atas|\/\s*TT\b/i.test(r.label)).reduce((a, r) => a + r.plg, 0);
      const tm = rows.filter(r => /> ?200 kVA|\/\s*TM\b/i.test(r.label)).reduce((a, r) => a + r.plg, 0) - tt;
      const tot = rows.reduce((a, r) => a + r.plg, 0), tr = tot - tm - tt;
      return [statCard({ lbl: 'Pelanggan TR', val: num(tr), sub: `TM ${num(tm)} · TT ${num(tt)} · ${pct(tot ? tr / tot * 100 : 0, 2)} dari total (${niaMonthLabel(m)})` })];
    };
    if (!live) {
      $('#niagaCards').innerHTML = [
        statCard({ cls: 'blue', lbl: 'Jumlah pelanggan', val: num(NG.pelanggan), unit: 'plg', sub: `prabayar ${num(NG.prabayar)} · pascabayar ${num(NG.pascabayar)}` }),
        statCard({ cls: 'blue', lbl: 'Daya tersambung', val: num(NG.dayaVA / 1e6, 2), unit: 'MVA', sub: `${num(NG.dayaVA)} VA · rata-rata ${num(NG.dayaVA / NG.pelanggan, 0)} VA/plg` }),
        statCard({ cls: 'blue', lbl: 'Penjualan tenaga listrik', val: num(NG.penjualanKwh / 1e6, 2), unit: 'GWh / bln', sub: `${num(NG.penjualanKwh)} kWh` }),
        statCard({ cls: 'blue', lbl: 'Pendapatan penjualan', val: 'Rp ' + rpM(NG.pendapatanRp), sub: `harga rata-rata Rp ${num(NG.pendapatanRp / NG.penjualanKwh, 0)}/kWh` }),
        ...docCards].join('');
      $('#niagaUlpCard').hidden = true; return;
    }
    const ms = niaMonths(), m = ms[ms.length - 1], T = niaTotal('UP3 MASOHI', m), Pv = m > 0 ? niaTotal('UP3 MASOHI', m - 1) : null;
    const tb = niaSeri('plg', 'bulanan', 'UP3 MASOHI'), tk = niaSeri('plg', 'kumulatif', 'UP3 MASOHI'), yJ = niaYoy('jual', 'UP3 MASOHI'), yP = niaYoy('plg', 'UP3 MASOHI');
    const kumRp = niaData().rekap['UP3 MASOHI'].total.slice(0, m + 1).reduce((a, r) => a + r.rp, 0);
    const pj = niaPct(yJ[2026][m], yJ[2025][m]), pp = niaPct(yP[2026][m], yP[2025][m]);
    const yoy = v => v == null ? '—' : (v >= 0 ? '+' : '') + pct(v, 1);
    $('#niagaCards').innerHTML = [
      statCard({ cls: 'blue', lbl: 'Jumlah pelanggan', val: num(T.plg), unit: 'plg', sub: `+${num(tb[m])} plg bulan ini · +${num(tk[m])} plg kumulatif ${NIA_GS.tahun}`, delta: `${yoy(pp)} vs ${NIA_GS.tahun - 1}`, deltaCls: pp >= 0 ? 'up' : 'warn' }),
      statCard({ cls: 'blue', lbl: 'Daya tersambung', val: num(T.va / 1e6, 2), unit: 'MVA', sub: `${num(T.va)} VA · rata-rata ${num(T.vaplg, 0)} VA/plg`, delta: Pv ? `${T.va - Pv.va >= 0 ? '+' : ''}${num((T.va - Pv.va) / 1e6, 2)} MVA` : '', deltaCls: 'up' }),
      statCard({ cls: 'blue', lbl: 'Penjualan tenaga listrik', val: num(T.kwh / 1e6, 2), unit: 'GWh / bln', sub: `${num(T.kwh)} kWh · kumulatif ${num(yJ[2026][m], 2)} GWh`, delta: `${yoy(pj)} YoY`, deltaCls: pj >= 0 ? 'up' : 'warn' }),
      statCard({ cls: 'blue', lbl: 'Pendapatan penjualan', val: 'Rp ' + rpM(T.rp), sub: `harga rata-rata Rp ${num(T.rpkwh, 0)}/kWh · kumulatif Rp ${rpM(kumRp)}`, delta: Pv ? `${T.rp - Pv.rp >= 0 ? '+' : ''}${rpM(T.rp - Pv.rp)}` : '', deltaCls: 'up' }),
      ...liveTegangan(m), ...docCards.slice(1)].join('');
    const units = [...NIA_UNITS.filter(u => u !== 'UP3 MASOHI'), 'UP3 MASOHI'];
    $('#cntNia').textContent = `${NIA_UNITS.length - 1} ULP · ${niaMonthLabel(m)}`;
    $('#tblNiaga tbody').innerHTML = units.map(u => { const t = niaTotal(u, m), b = niaSeri('plg', 'bulanan', u)[m], k = niaSeri('plg', 'kumulatif', u)[m], up3 = u === 'UP3 MASOHI'; return `<tr${up3 ? ' class="total"' : ''}><td><b>${esc(niaUnitName(u))}</b></td><td class="num">${num(t.plg)}</td><td class="num">${b >= 0 ? '+' : ''}${num(b)}</td><td class="num">+${num(k)}</td><td class="num">${num(t.va / 1e6, 2)}</td><td class="num">${num(t.kwh)}</td><td class="num">Rp ${rpM(t.rp)}</td><td class="num">${num(t.rpkwh, 0)}</td></tr>`; }).join('');
    $('#niaNote').innerHTML = `Ditarik langsung dari Google Sheets <a href="${NIA_GS.url}" target="_blank" rel="noopener">Laporan 309 UP3 Masohi</a> (tab RAW 309 DOWNLOAD · Laporan Penjualan Tenaga Listrik 309 per unit per bulan), sama dengan modul Niaga &amp; Pelanggan di MATA. Penambahan pelanggan adalah selisih posisi pelanggan terhadap bulan sebelumnya. Rasio prabayar, BPP, dan neraca per kantor pelayanan di bawah tetap dari dokumen profil (${NG.posisi || P.posisiData}).`;
    $('#niagaUlpCard').hidden = false;
    renderNerCharts(units.filter(u => u !== 'UP3 MASOHI').map(u => ({ u: niaUnitName(u), p: niaTotal(u, m).plg, k: niaTotal(u, m).kwh })), `LIVE · ${niaMonthLabel(m)}`);
  }
  const J = P.jaringan;
  $('#jaringanCards').innerHTML = [
    statCard({ lbl: 'JTM', val: num(J.jtm, 2), unit: 'kms', sub: `SUTM ${num(J.sutm, 2)} · SKTM ${num(J.sktm, 2)}` }),
    statCard({ lbl: 'JTR', val: num(J.jtr, 2), unit: 'kms', sub: 'jumlah resmi UP3' }),
    statCard({ lbl: 'Gardu distribusi', val: num(J.gardu), unit: 'unit', sub: `${num(J.kva)} kVA · ${J.gh} gardu hubung` }),
    statCard({ cls: 'green', lbl: 'Rasio elektrifikasi', val: num(P.wilayah.rasioElektrifikasi), unit: '%', sub: `desa berlistrik PLN ${num(P.wilayah.desaPln)}/${num(P.wilayah.desa)}` }),
  ].join('');

  /* Pembangkitan: data langsung (Google Sheets via sistem-data.js) → cadangan dokumen */
  let sisFilter = 'semua';
  const sisRows = () => {
    let live = { tgl: null, rows: [] }; try { if (typeof sisNeraca === 'function') live = sisNeraca(null); } catch (e) { /* modul sistem tidak tersedia */ }
    if (live.rows.length) return { src: typeof SIS !== 'undefined' && SIS.live && (SIS.live.status === 'ok' || SIS.live.status === 'cache' || SIS.live.status === 'partial') && live.rows.some(r => r.src) ? 'live' : 'app', tgl: live.tgl, rows: live.rows.map(r => ({ ...r, cad: r.cad != null ? r.cad : (r.dm || 0) - (r.bp || 0) })) };
    const F = P.pembangkitFallback; return { src: 'doc', tgl: F.tgl, rows: Object.entries(P.sistemKoor).map(([n, s]) => ({ sistem: n, ulp: s.ulp, status: s.st, dp: s.dp, dm: s.dm, bp: s.bp, cad: +(s.dm - s.bp).toFixed(2) })) };
  };
  const stPill = st => pill(st === 'Aman' ? 'Aman' : st, st === 'Aman' ? 'ok' : st === 'Siaga' ? 'warn' : st === 'Defisit' ? 'bad' : 'muted');
  function renderPembangkit() {
    const R = sisRows(); const S = typeof sisNeracaSummary === 'function' ? sisNeracaSummary({ rows: R.rows }) : null;
    const dp = S ? S.dp : 0, dm = S ? S.dm : 0, bp = S ? S.bp : 0, cad = S ? S.cad : 0, n = R.rows.length;
    const badge = $('#pembangkitBadge'); const loading = typeof SIS !== 'undefined' && SIS.live && SIS.live.status === 'loading' && R.src !== 'live';
    badge.className = 'pf-badge live' + (loading ? ' loading' : R.src === 'doc' ? ' fallback' : '');
    badge.textContent = loading ? 'memuat data langsung…' : (R.src === 'live' ? 'LIVE · ' : R.src === 'doc' ? 'Dokumen · ' : 'MATA · ') + 'monitoring ' + sisTglLabel(R.tgl);
    $('#pembangkitCards').innerHTML = [
      statCard({ cls: 'amber', lbl: 'Daya terpasang (DP)', val: num(dp, 2), unit: 'MW', sub: `${n} sistem kelistrikan · SPD PLN ${P.pembangkitFallback.spdPln} · sewa ${P.pembangkitFallback.spdSewa} unit` }),
      statCard({ cls: 'amber', lbl: 'Daya mampu (DM)', val: num(dm, 2), unit: 'MW', sub: `${pct(dp ? dm / dp * 100 : 0, 0)} dari daya terpasang` }),
      statCard({ cls: 'amber', lbl: 'Beban puncak (BP)', val: num(bp, 2), unit: 'MW', sub: `malam · ${sisTglLabel(R.tgl)} · beban ${pct(dm ? bp / dm * 100 : 0, 0)} dari DM` }),
      statCard({ cls: cad > 0 ? 'green' : 'red', lbl: 'Cadangan daya (CAD)', val: num(cad, 2), unit: 'MW', delta: S ? `${S.Aman} aman · ${S.Siaga} siaga · ${S.Defisit} defisit` : '', deltaCls: S && (S.Siaga || S.Defisit) ? 'warn' : 'up' }),
    ].join('');
    const rows = R.rows.filter(r => sisFilter === 'semua' || r.status === sisFilter).sort((a, b) => (b.dm || 0) - (a.dm || 0));
    $('#cntSis').textContent = `${rows.length} sistem · ${sisTglLabel(R.tgl)}`;
    $('#tblSis tbody').innerHTML = rows.map(r => { const beban = r.dm ? r.bp / r.dm * 100 : 0; return `<tr><td><b>${esc(r.sistem)}</b>${r.carry ? `<span class="sub">rekap ${esc(sisTglLabel(r.carry))}</span>` : ''}</td><td>${esc(r.ulp || '—')}</td><td>${stPill(r.status)}</td><td class="num">${num(r.dp, 2)}</td><td class="num">${num(r.dm, 2)}</td><td class="num"><b>${num(r.bp, 2)}</b></td><td class="num" style="color:${r.cad < 0 ? C.red : 'inherit'}">${num(r.cad, 2)}</td><td>${bar(beban, beban >= 100 ? C.red : beban >= 85 ? C.orange : C.green)}</td></tr>`; }).join('') || '<tr><td colspan="8" class="pf-muted">Tidak ada sistem pada filter ini.</td></tr>';
    $('#sisNote').innerHTML = `DP = daya terpasang · DM = daya mampu · BP = beban puncak malam · CAD = DM − BP. ${R.src === 'live' ? `Ditarik langsung dari Google Sheets sumber laporan <a href="${SIS_SOURCE_URL}" target="_blank" rel="noopener">Looker Studio Monitoring Beban Puncak Sistem UP3 Masohi</a>, sama dengan halaman Sistem di MATA.` : R.src === 'doc' ? 'Sumber: monitoring beban puncak malam 9 September 2026 (dokumen profil); data langsung belum tersedia.' : 'Sumber: data Sistem di aplikasi MATA.'}`;
    if (map) drawMap(mapLayer);
    renderTags();
    renderSld();
  }

  /* Diagram satu garis pengusahaan: pembangkit → JTM 20 kV → gardu distribusi → JTR → pelanggan.
     Simbol SVG beranimasi; angka dari data master/dokumen (jaringan), Sistem (pembangkit) dan Niaga (pelanggan) bila live. */
  const SLD_ICON = {
    gen: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="sld-rotor" cx="24" cy="24" r="19" stroke-dasharray="4 5"/><circle cx="24" cy="24" r="13"/><text x="24" y="29.5" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor" stroke="none" font-family="Inter,system-ui,sans-serif">G</text><path class="sld-wave" d="M18 12c2-2.6 4-2.6 6 0s4 2.6 6 0"/></svg>',
    jtm: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M19 44 22 10h4l3 34"/><path d="M14 20h20M12 28h24M10 36h28M19 44h10M16 14h16"/><path d="M20 20l8 8M28 20l-8 8M19 28l10 8M29 28l-10 8" opacity=".55"/><path d="M14 20l-4 4M34 20l4 4"/><circle cx="10" cy="24" r="1.6"/><circle cx="38" cy="24" r="1.6"/><path class="sld-arc" d="M6 21.5q-3 2.5 0 5"/><path class="sld-arc d2" d="M42 21.5q3 2.5 0 5"/></svg>',
    gardu: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M2 24h7M39 24h7"/><circle class="sld-coil" cx="18" cy="24" r="10"/><circle class="sld-coil d2" cx="30" cy="24" r="10"/><path d="M15 20v8M18 20v8M21 20v8M27 20v8M30 20v8M33 20v8" opacity=".55"/><circle class="sld-spark" cx="24" cy="24" r="2.2" fill="currentColor" stroke="none"/></svg>',
    jtr: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8v36"/><path d="M10 14h28M14 14v-3M24 14v-3M34 14v-3"/><path d="M24 14l-9 7M24 14l9 7" opacity=".55"/><path class="sld-wire" d="M2 7q6 5 12 4M34 11q6 1 12-4"/><path d="M18 44h12"/></svg>',
    plg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 24 24 10l16 14"/><path d="M12 21v19h24V21"/><path d="M21 40V30h6v10"/><rect class="sld-win" x="14" y="25" width="5" height="5" rx="1" fill="currentColor" stroke="none"/><rect class="sld-win d2" x="29" y="25" width="5" height="5" rx="1" fill="currentColor" stroke="none"/><path class="sld-bolt" d="M37 4l-3 5h4l-3 5" fill="none"/></svg>',
  };
  function renderSld() {
    const el = $('#sld'); if (!el) return;
    const F = P.pembangkitFallback;
    let dp = F.dp, dm = F.dm, genSrc = 'dokumen profil';
    try { const R = sisRows(); const S = typeof sisNeracaSummary === 'function' ? sisNeracaSummary({ rows: R.rows }) : null; if (S && S.dp) { dp = S.dp; dm = S.dm; genSrc = R.src === 'live' ? 'data langsung modul Sistem' : 'data Sistem di MATA'; } } catch (e) { /* cadangan dokumen */ }
    let plg = NG.pelanggan, va = NG.dayaVA, kwh = NG.penjualanKwh, plgSrc = 'dokumen profil';
    if (niaOk()) { const ms = niaMonths(), m = ms[ms.length - 1], T = niaTotal('UP3 MASOHI', m); plg = T.plg; va = T.va; kwh = T.kwh; plgSrc = 'data langsung modul Niaga'; }
    const nodes = [
      { k: 'gen', cls: 'amber round', lbl: 'Pembangkit', val: `${num(F.spdPln)} SPD PLN · ${num(F.spdSewa)} sewa`, sub: `DP ${num(dp, 2)} · DM ${num(dm, 2)} MW`, end: true, tip: `Pembangkit · ${genSrc}` },
      { k: 'jtm', cls: 'blue', lbl: 'JTM 20 kV', val: `${num(J.jtm, 2)} kms`, sub: `SUTM ${num(J.sutm, 2)} · SKTM ${num(J.sktm, 2)}`, tip: 'Jaringan tegangan menengah' },
      { k: 'gardu', cls: 'blue round', lbl: 'Gardu distribusi', val: `${num(J.gardu)} unit · ${num(J.kva)} kVA`, sub: `+ ${num(J.gh)} gardu hubung`, tip: 'Gardu distribusi (trafo)' },
      { k: 'jtr', cls: 'blue', lbl: 'JTR 220/380 V', val: `${num(J.jtr, 2)} kms`, sub: 'tegangan rendah', tip: 'Jaringan tegangan rendah' },
      { k: 'plg', cls: 'green round', lbl: 'Pelanggan', val: `${num(plg)} plg · ${num(va / 1e6, 2)} MVA`, sub: `penjualan ${num(kwh / 1e6, 2)} GWh / bulan`, end: true, tip: `Pelanggan · ${plgSrc}` },
    ];
    const links = ['amber-blue', 'blue', 'blue', 'blue-green'];
    el.innerHTML = nodes.map((n, i) => `<div class="sld-node ${n.cls}${n.end ? ' end' : ''}" style="--d:${i * .45}s" title="${esc(n.tip)}"><div class="sld-top">${n.end ? '' : esc(n.lbl)}</div><div class="sld-ic">${SLD_ICON[n.k]}</div><div class="sld-bot" data-lbl="${esc(n.lbl)}">${n.end ? `<b>${esc(n.lbl)}</b>` : ''}<div class="sld-val">${esc(n.val)}</div><div class="sld-sub">${esc(n.sub)}</div></div></div>` + (i < links.length ? `<div class="sld-link ${links[i]}" style="--d:${i * .3}s" aria-hidden="true"></div>` : '')).join('');
    $('#sldNote').textContent = `Aliran daya dari pembangkit ke pelanggan. Jaringan distribusi dari data master/dokumen profil · pembangkit dari ${genSrc} · pelanggan dari ${plgSrc}.`;
  }
  /* Sistem · HOP BBM pembangkit & rekap beban puncak bulanan (Google Sheets via sistem-data.js, sama dengan menu Sistem di MATA) */
  let hopFilter = 'semua';
  const hopPill = st => pill(st || '—', st === 'Aman' ? 'ok' : st === 'Siaga' ? 'warn' : st === 'Kritis' || st === 'Defisit' ? 'bad' : 'muted');
  const hopColor = st => { const a = (typeof SIS_HOP_AMBANG !== 'undefined' ? SIS_HOP_AMBANG : []).find(x => x.id === st); return a ? a.color : C.muted; };
  function renderSistemHop() {
    if (typeof sisHop !== 'function' || !$('#hopCards')) return;
    let H, S, N, B, ym; try { ym = sisCurMonth(); H = sisHop(null); S = sisHopSummary(H); N = sisNeraca(null); B = sisNeracaBulanan(ym); } catch (e) { return; }
    const loading = SIS.live && SIS.live.status === 'loading' && !H.rows.length;
    const live = SIS.live && (SIS.live.status === 'ok' || SIS.live.status === 'cache' || SIS.live.status === 'partial') && H.rows.length > 0;
    const badge = $('#hopBadge'); badge.className = 'pf-badge live' + (loading ? ' loading' : live ? '' : ' fallback');
    badge.textContent = loading ? 'memuat data langsung…' : H.tgl ? `${live ? 'LIVE' : 'MATA'} · monitoring ${sisTglLabel(H.tgl)}` : 'belum ada data';
    if (!H.rows.length) { $('#hopCards').innerHTML = `<div class="pf-stat"><div class="lbl">HOP BBM</div><div class="val">—</div><div class="sub">${loading ? 'memuat data langsung…' : 'data HOP belum tersedia'}</div></div>`; $('#cntHop').textContent = ''; $('#tblHop tbody').innerHTML = ''; return; }
    const perhatian = S.Defisit + S.Kritis;
    $('#hopCards').innerHTML = [
      statCard({ cls: perhatian ? 'red' : S.Siaga ? 'amber' : 'green', lbl: 'Pembangkit dipantau', val: num(S.n), unit: 'unit', sub: `${S.Aman} aman · ${S.Siaga} siaga · ${S.Kritis} kritis · ${S.Defisit} defisit`, delta: perhatian ? `${perhatian} perlu perhatian` : 'tidak ada kritis/defisit', deltaCls: perhatian ? 'warn' : 'up' }),
      statCard({ cls: 'blue', lbl: 'Stock BBM total', val: num(S.stock, 1), unit: 'KL', sub: `kapasitas tangki ${num(S.kap)} KL · terisi ${pct(S.isiPct, 0)}` }),
      statCard({ cls: 'amber', lbl: 'Pemakaian harian', val: num(S.avg, 1), unit: 'KL/hari', sub: `HOP agregat ${S.hopAgregat != null ? num(S.hopAgregat, 1) : '—'} hari (stock ÷ pemakaian)` }),
      S.min ? statCard({ cls: S.min.status === 'Aman' ? 'green' : S.min.status === 'Siaga' ? 'amber' : 'red', lbl: 'HOP terendah', val: num(S.min.hop), unit: 'hari', sub: `${esc(S.min.pembangkit)} · stock ${num(S.min.stock, 1)} KL · ${num(S.min.avg, 2)} KL/hari`, delta: S.min.status, deltaCls: S.min.status === 'Aman' ? 'up' : 'warn' }) : '',
    ].join('');
    // peta sistem/ULP untuk tiap pembangkit
    const rows = H.rows.map(r => { const m = N.rows.find(x => sisMatchHop(x.sistem, [r])); return { ...r, sistem: m ? m.sistem : '', ulp: m ? m.ulp : '' }; });
    const list = rows.filter(r => hopFilter === 'semua' || (hopFilter === 'perhatian' ? (r.status === 'Kritis' || r.status === 'Defisit') : r.status === hopFilter));
    $('#cntHop').textContent = `${list.length} pembangkit · ${sisTglLabel(H.tgl)}`;
    $('#tblHop tbody').innerHTML = list.map(r => { const isi = r.kap ? Math.min(100, (r.stock || 0) / r.kap * 100) : 0; return `<tr><td><b>${esc(r.pembangkit)}</b>${r.unit ? `<span class="sub">${esc(r.unit)}</span>` : ''}</td><td>${esc(r.sistem || '—')}${r.ulp ? `<span class="sub">${esc(r.ulp)}</span>` : ''}</td><td>${hopPill(r.status)}</td><td class="num">${num(r.kap)}</td><td class="num">${num(r.avg, 2)}</td><td class="num">${num(r.stock, 1)}</td><td class="num"><b style="color:${hopColor(r.status)}">${r.hop != null ? num(r.hop) : '—'}</b></td><td>${bar(isi, hopColor(r.status))}</td></tr>`; }).join('') + `<tr class="total"><td colspan="3">Total ${list.length} pembangkit</td><td class="num">${num(list.reduce((a, r) => a + (r.kap || 0), 0))}</td><td class="num">${num(list.reduce((a, r) => a + (r.avg || 0), 0), 2)}</td><td class="num">${num(list.reduce((a, r) => a + (r.stock || 0), 0), 1)}</td><td class="num">${(() => { const a = list.reduce((x, r) => x + (r.avg || 0), 0); return a ? num(list.reduce((x, r) => x + (r.stock || 0), 0) / a, 1) : '—'; })()}</td><td></td></tr>`;
    $('#hopNote').innerHTML = `HOP = hari operasi persediaan BBM = stock ÷ rata-rata pemakaian harian. Ambang: ${SIS_HOP_AMBANG.map(a => `<b style="color:${a.color}">${a.id}</b> ${a.hint}`).join(' · ')}. ${live ? `Ditarik langsung dari Google Sheets sumber <a href="${SIS_SOURCE_URL}" target="_blank" rel="noopener">Laporan Monitoring BBM UP3 Masohi</a>, sama dengan halaman Sistem › HOP BBM di MATA.` : 'Sumber: data tersimpan aplikasi MATA (halaman Sistem › HOP BBM).'}`;
    // grafik HOP per pembangkit (urut terendah)
    const withHop = rows.filter(r => r.hop != null);
    $('#chSisHop').parentElement.style.height = Math.max(240, withHop.length * 20 + 40) + 'px';
    mkChart('#chSisHop', { type: 'bar', data: { labels: withHop.map(r => r.pembangkit.replace(/^PLTD\s+/i, '')), datasets: [{ label: 'HOP (hari)', data: withHop.map(r => r.hop), backgroundColor: withHop.map(r => hopColor(r.status)), borderRadius: 6, maxBarThickness: 14 }] }, options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => { const r = withHop[c.dataIndex]; return ` ${num(r.hop)} hari · stock ${num(r.stock, 1)} KL · ${num(r.avg, 2)} KL/hari · ${r.status}`; } } } }, scales: { x: scaleY(v => num(v)), y: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10.5 }, autoSkip: false } } } } });
    $('#hopLegend').innerHTML = SIS_HOP_AMBANG.map(a => `<span class="dot" style="background:${a.color}"></span>${a.id} ${a.hint} (${S[a.id]})`).join(' &nbsp; ');
    // rekap beban puncak bulanan
    $('#cntBulan').textContent = sisMonthLabel(ym);
    if (B && B.n) {
      $('#peakNote').textContent = B.peak ? `puncak ${num(B.peak.bp, 2)} MW · ${sisTglLabel(B.peak.tgl)}` : '';
      $('#bulanNote').innerHTML = `${B.n} hari data · batang = beban puncak (BP) total UP3 per tanggal, garis = daya mampu (DM) total · merah = hari puncak bulan ini${B.perTgl.some(d => d.Defisit || d.Siaga) ? ` · ${B.perTgl.filter(d => d.Defisit).length} hari ada sistem defisit, ${B.perTgl.filter(d => d.Siaga).length} hari ada sistem siaga` : ''}.`;
      mkChart('#chSisBulan', { type: 'bar', data: { labels: B.perTgl.map(d => +d.tgl.slice(8)), datasets: [{ label: 'BP total (MW)', data: B.perTgl.map(d => +d.bp.toFixed(2)), backgroundColor: B.perTgl.map(d => d.tgl === (B.peak || {}).tgl ? C.red : d.Defisit ? C.orange : d.Siaga ? C.yellow : C.primary), borderRadius: 5, maxBarThickness: 18 }, { type: 'line', label: 'DM total (MW)', data: B.perTgl.map(d => +d.dm.toFixed(2)), borderColor: C.green, backgroundColor: C.green, borderWidth: 2, pointRadius: 2, tension: .3, fill: false }] }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { title: it => sisTglLabel(B.perTgl[it[0].dataIndex].tgl), label: c => ` ${c.dataset.label}: ${num(c.parsed.y, 2)} MW`, afterBody: it => { const d = B.perTgl[it[0].dataIndex]; return [`CAD ${num(d.cad, 2)} MW · ${d.n} sistem${d.Defisit ? ` · ${d.Defisit} defisit` : ''}${d.Siaga ? ` · ${d.Siaga} siaga` : ''}`]; } } } }, scales: { x: scaleX(), y: scaleY(v => num(v) + ' MW') } } });
    } else { $('#peakNote').textContent = ''; $('#bulanNote').textContent = loading ? 'Memuat data harian dari Google Sheets…' : 'Belum ada data harian untuk bulan ini.'; }
  }
  $('#segHop').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#segHop button').forEach(x => x.classList.toggle('on', x === b)); hopFilter = b.dataset.f; renderSistemHop(); });
  $('#segSis').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#segSis button').forEach(x => x.classList.toggle('on', x === b)); sisFilter = b.dataset.f; renderPembangkit(); });

  /* Neraca pelanggan per unit */
  const ulpOf = n => P.indukNer[n] || n;
  const ulpList = P.neraca.filter(r => r.t === 'ULP').map(r => r.n);
  const aggUlp = ulpList.map(u => { const rows = P.neraca.filter(r => ulpOf(r.n) === u); return { u, p: rows.reduce((s, r) => s + r.p, 0), d: rows.reduce((s, r) => s + r.d, 0), k: rows.reduce((s, r) => s + r.k, 0), kp: rows.length - 1 }; });
  function renderNerCharts(rows, badge) {
    ['#chNerPlg', '#chNerKwh'].forEach(id => { const h = $(id).closest('.pf-card').querySelector('h3'); let b = h.querySelector('.pf-badge'); if (!b) { b = document.createElement('span'); b.className = 'pf-badge live'; b.style.marginLeft = '8px'; h.appendChild(b); } b.textContent = badge; b.classList.toggle('fallback', !/LIVE/.test(badge)); });
    mkChart('#chNerPlg', { type: 'bar', data: { labels: rows.map(a => a.u.replace('ULP ', '')), datasets: [{ label: 'Pelanggan', data: rows.map(a => a.p), backgroundColor: rows.map(a => P.warnaUlp[a.u] || C.primary), borderRadius: 8, maxBarThickness: 44 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${num(c.parsed.y)} pelanggan` } } }, scales: { x: scaleX(), y: scaleY(v => num(v)) } } });
    mkChart('#chNerKwh', { type: 'bar', data: { labels: rows.map(a => a.u.replace('ULP ', '')), datasets: [{ label: 'Penjualan (GWh)', data: rows.map(a => +(a.k / 1e6).toFixed(2)), backgroundColor: rows.map(a => P.warnaUlp[a.u] || C.primary), borderRadius: 8, maxBarThickness: 44 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${num(c.parsed.y, 2)} GWh` } } }, scales: { x: scaleX(), y: scaleY(v => num(v, 0)) } } });
  }
  renderNerCharts(aggUlp, `Dokumen · ${P.posisiData}`);
  renderNiaga();
  document.addEventListener('niaga:update', () => { renderNiaga(); try { renderTags(); renderSld(); } catch (e) { /* hero belum siap */ } });
  try { if (typeof niaLiveFetch === 'function') niaLiveFetch(); } catch (e) { /* modul niaga tidak tersedia */ }
  let nerF = 'semua', nerQ = '';
  function renderNer() {
    const rows = P.neraca.filter(r => (nerF === 'semua' || r.t === nerF) && (!nerQ || r.n.toLowerCase().includes(nerQ) || ulpOf(r.n).toLowerCase().includes(nerQ)));
    const s = rows.reduce((a, r) => ({ p: a.p + r.p, d: a.d + r.d, k: a.k + r.k }), { p: 0, d: 0, k: 0 });
    $('#cntNer').textContent = `${rows.length} unit`;
    $('#tblNer tbody').innerHTML = rows.map(r => `<tr><td><b>${esc(r.n)}</b></td><td>${pill(r.t === 'ULP' ? 'ULP induk' : 'Kantor pelayanan', r.t === 'ULP' ? 'info' : 'muted')}</td><td><span class="dot" style="background:${P.warnaUlp[ulpOf(r.n)] || C.muted}"></span>${esc(ulpOf(r.n).replace('ULP ', ''))}</td><td class="num">${num(r.p)}</td><td class="num">${num(r.d)}</td><td class="num">${num(r.k)}</td></tr>`).join('') + `<tr class="total"><td colspan="3">Jumlah (${rows.length} unit)</td><td class="num">${num(s.p)}</td><td class="num">${num(s.d)}</td><td class="num">${num(s.k)}</td></tr>`;
  }
  renderNer();
  $('#segNer').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#segNer button').forEach(x => x.classList.toggle('on', x === b)); nerF = b.dataset.f; renderNer(); });
  $('#cariNer').addEventListener('input', e => { nerQ = e.target.value.trim().toLowerCase(); renderNer(); });

  /* Aset jaringan per ULP */
  const asetTot = P.aset.reduce((a, r) => ({ kp: a.kp + r.kp, jtm: a.jtm + r.jtm, jtr: a.jtr + r.jtr, gardu: a.gardu + r.gardu, kva: a.kva + r.kva }), { kp: 0, jtm: 0, jtr: 0, gardu: 0, kva: 0 });
  $('#tblAset').innerHTML = tbl([th('ULP'), th('KP', 1), th('JTM (kms)', 1), th('JTR (kms)', 1), th('Gardu', 1), th('Daya (kVA)', 1)], P.aset.map(r => `<tr><td><span class="dot" style="background:${P.warnaUlp['ULP ' + r.ulp]}"></span><b>${esc(r.ulp)}</b></td><td class="num">${r.kp}</td><td class="num">${num(r.jtm, 2)}</td><td class="num">${num(r.jtr, 2)}</td><td class="num">${num(r.gardu)}</td><td class="num">${num(r.kva)}</td></tr>`), `<tr class="total"><td>Total UP3 Masohi</td><td class="num">${asetTot.kp}</td><td class="num">${num(J.jtm, 2)}</td><td class="num">${num(J.jtr, 2)}</td><td class="num">${num(J.gardu)}</td><td class="num">${num(J.kva)}</td></tr>`);
  mkChart('#chAset', { type: 'bar', data: { labels: P.aset.map(r => r.ulp), datasets: [{ label: 'JTM', data: P.aset.map(r => r.jtm), backgroundColor: C.primary, borderRadius: 6, maxBarThickness: 30 }, { label: 'JTR', data: P.aset.map(r => r.jtr), backgroundColor: C.green, borderRadius: 6, maxBarThickness: 30 }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.parsed.y, 2)} kms` } } }, scales: { x: scaleX(), y: scaleY(v => num(v) + ' kms') } } });

  /* ---------- 03 Wilayah ---------- */
  const W = P.wilayah;
  $('#wilayahCards').innerHTML = [
    statCard({ lbl: 'Unit layanan pelanggan', val: W.ulp, unit: 'ULP', sub: ulpList.map(u => u.replace('ULP ', '')).join(' · ') }),
    statCard({ lbl: 'Kantor pelayanan', val: W.kp, unit: 'KP', sub: `tersebar di ${W.kabupaten} kabupaten Pulau Seram` }),
    statCard({ cls: 'green', lbl: 'Desa berlistrik PLN', val: num(W.desaPln), unit: `/ ${num(W.desa)}`, delta: `Rasio desa berlistrik ${pct(W.desaPln / W.desa * 100, 1)}`, deltaCls: 'up' }),
    statCard({ cls: 'green', lbl: 'Rasio elektrifikasi PLN', val: W.rasioElektrifikasi, unit: '%', sub: 'rumah tangga berlistrik PLN' }),
  ].join('');
  const kabTot = W.perKab.reduce((a, r) => ({ desa: a.desa + r.desa, pln: a.pln + r.pln, belum: a.belum + r.belum, ltshe: a.ltshe + r.ltshe }), { desa: 0, pln: 0, belum: 0, ltshe: 0 });
  $('#tblKab').innerHTML = tbl([th('Kabupaten'), th('Desa', 1), th('PLN', 1), th('Belum', 1), th('LTSHE', 1), th('Rasio', 1)], W.perKab.map(r => `<tr><td><b>${esc(r.kab)}</b></td><td class="num">${r.desa}</td><td class="num">${r.pln}</td><td class="num">${r.belum}</td><td class="num">${r.ltshe}</td><td class="num">${pct(r.pln / r.desa * 100, 1)}</td></tr>`), `<tr class="total"><td>Total</td><td class="num">${kabTot.desa}</td><td class="num">${kabTot.pln}</td><td class="num">${kabTot.belum}</td><td class="num">${kabTot.ltshe}</td><td class="num">${pct(kabTot.pln / kabTot.desa * 100, 1)}</td></tr>`);
  $('#cntDesaBelum').textContent = `${W.desaBelum.length} desa`;
  $('#tblDesaBelum').innerHTML = tbl([th('Kabupaten'), th('Kecamatan'), th('Desa'), th('Status')], W.desaBelum.map(r => `<tr><td>${esc(r.kab)}</td><td>${esc(r.kec)}</td><td><b>${esc(r.desa)}</b></td><td>${pill(r.st, r.st === 'LTSHE' ? 'warn' : 'bad')}</td></tr>`));

  /* Peta */
  let map = null, mapLayer = 'unit', layerGroup = null;
  /* Pandangan tetap: seluruh wilayah kerja (Pulau Seram & kepulauan SBT) untuk ketiga lapisan; zoomSnap 0 agar pulau memenuhi peta di ukuran layar apa pun */
  const SERAM_PTS = [...Object.values(P.koorNer), ...Object.values(P.sistemKoor).map(x => x.c)];
  const fitSeram = () => map.fitBounds(SERAM_PTS, { padding: [18, 18], animate: false });
  const warnaPeta = { ...P.warnaUlp, 'ULP Bula': '#8B5A2B', 'ULP Kobisonta': '#E64A9B' }; // khusus titik peta lapisan Unit (grafik/tabel tetap warna ULP standar)
  function drawMap(lay) {
    if (!map) return; mapLayer = lay;
    if (layerGroup) layerGroup.remove(); layerGroup = L.layerGroup().addTo(map);
    const legend = []; const rs = map.getSize().x < 520 ? .7 : 1; // HP: titik lebih kecil agar tidak saling tumpang tindih
    if (lay === 'unit') {
      Object.entries(P.koorNer).forEach(([n, c]) => { const isUlp = n.startsWith('ULP'), ulp = ulpOf(n), color = warnaPeta[ulp] || C.muted, d = P.neraca.find(r => r.n === n);
        L.circleMarker(c, { radius: (isUlp ? 10 : 6) * rs, color: '#fff', weight: 2, fillColor: color, fillOpacity: .95 }).bindPopup(mapPop({ accent: color, kicker: isUlp ? 'ULP induk' : `Kantor pelayanan · ${esc(ulp)}`, title: n,
          rows: d ? [{ k: 'Pelanggan', v: num(d.p), unit: 'plg', hi: true }, { k: 'Daya tersambung', v: num(d.d / 1e6, 2), unit: 'MVA' }, { k: 'Penjualan', v: num(d.k / 1e6, 2), unit: 'GWh/bln' }] : [] }), MPOP_OPT).addTo(layerGroup); });
      ulpList.forEach(u => legend.push(`<span><i style="background:${warnaPeta[u]}"></i>${esc(u)}</span>`)); legend.push('<span><i style="background:#999;width:12px;height:12px"></i>titik besar = ULP induk</span>');
    } else if (lay === 'sistem') {
      const R = sisRows(); const byKey = new Map(R.rows.map(r => [r.sistem.toUpperCase().replace(/[^A-Z]/g, ''), r]));
      Object.entries(P.sistemKoor).forEach(([n, s]) => { const key = n.toUpperCase().replace(/[^A-Z]/g, ''); const r = byKey.get(key) || [...byKey.values()].find(x => { const a = x.sistem.toUpperCase().replace(/[^A-Z]/g, ''); return a.includes(key.replace('PLTD', '').replace('PLTMG', '').slice(0, 6)) || key.includes(a.replace('PLTD', '').replace('PLTMG', '').slice(0, 6)); }) || { status: s.st, dp: s.dp, dm: s.dm, bp: s.bp, cad: +(s.dm - s.bp).toFixed(2) };
        const color = r.status === 'Defisit' ? C.red : r.status === 'Siaga' ? C.orange : C.green;
        L.circleMarker(s.c, { radius: Math.max(6, Math.min(18, Math.sqrt(r.dm || 1) * 4)) * rs, color: '#fff', weight: 2, fillColor: color, fillOpacity: .9 }).bindPopup(mapPop({ accent: color, kicker: `ULP ${esc(s.ulp)}`, title: n, status: { label: r.status, color }, note: R.src === 'live' ? 'Angka langsung dari modul Sistem MATA.' : 'Angka dari dokumen profil.',
          rows: [{ k: 'DP / DM', v: mpPair(num(r.dp, 2), num(r.dm, 2)), raw: true, unit: 'MW' }, { k: 'Beban puncak', v: num(r.bp, 2), unit: 'MW' }, { k: 'Cadangan', v: num(r.cad, 2), unit: 'MW', color, hi: true }] }), MPOP_OPT).addTo(layerGroup); });
      legend.push(`<span><i style="background:${C.green}"></i>Aman</span><span><i style="background:${C.orange}"></i>Siaga</span><span><i style="background:${C.red}"></i>Defisit</span><span><i style="background:#999;width:12px;height:12px"></i>ukuran titik = daya mampu</span>`);
    } else if (lay === 'desa') {
      /* Lapisan desa/dusun belum berlistrik: sama dengan peta Lisdes MATA (adapter lisdes-rdb.js → Lisdes Monitor) */
      const rdbOk = typeof rdbMapPoints === 'function' && typeof RDB !== 'undefined' && RDB.base;
      if (!rdbOk) {
        legend.push(`<span>${typeof RDB !== 'undefined' && RDB.error ? esc(RDB.error) : 'Memuat data desa dari Lisdes Monitor…'}</span>`);
      } else {
        const MP = rdbMapPoints(), latest = rdbLatest(), S = rdbSummary(latest.key), pts = [];
        const tahapOf = id => RDB_DUSUN_TAHAP.find(t => t.id === id) || RDB_DUSUN_TAHAP[0];
        const ring = col => `<i style="background:#fff;border:3px solid ${col};width:7px;height:7px"></i>`;
        MP.dusun.forEach(d => {
          const t = tahapOf(d.tahap);
          L.circleMarker([d.lat, d.lng], { radius: 7, color: '#fff', weight: 2, fillColor: t.color, fillOpacity: .95 })
            .bindTooltip(`<b>${esc(d.dusun)}</b><span>Desa ${esc(d.desa)} · ${esc(d.pasokan || '')}</span>`, { direction: 'top', offset: [0, -7], className: 'kin-map-label', opacity: 1 })
            .bindPopup(mapPop({ accent: t.color, kicker: `Dusun belum berlistrik · ${esc(d.kab)}`, title: `Dusun ${d.dusun}`, sub: `Desa ${esc(d.desa)}, Kec. ${esc(d.kec)}`, status: { label: t.label, color: t.color },
              rows: [{ k: 'Pasokan', v: d.pasokan || '—' }, { k: 'Tahun roadmap', v: String(d.tahun || '—') }, d.targetEnergize && { k: 'Target energize', v: d.targetEnergize, wrap: true }, d.pic && { k: 'PIC', v: d.pic, wrap: true }],
              note: d.catatan ? esc(d.catatan) : '', action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/dusun/${encodeURIComponent(d.id)}" target="_blank" rel="noopener">Buka di Lisdes Monitor →</a>` }), MPOP_OPT).addTo(layerGroup);
          pts.push([d.lat, d.lng]);
        });
        MP.desa.forEach(d => {
          const st = RDB_STATUS[d.latest] || RDB_STATUS['-'];
          L.circleMarker([d.lat, d.lng], { radius: 11, color: st.color, weight: 3.5, fillColor: '#fff', fillOpacity: .9 })
            .bindTooltip(`<b>${esc(d.nama)}</b><span>${esc(st.label)}</span>`, { direction: 'top', offset: [0, -11], className: 'kin-map-label', opacity: 1 })
            .bindPopup(mapPop({ accent: st.color, kicker: `${esc(d.jenis || 'Desa')} · ${esc(d.kode)}`, title: d.nama, sub: `Kec. ${esc(d.kec)}, ${esc(d.kab)}`, status: { label: st.label, color: st.color },
              rows: [{ k: `Status ${esc(latest.label)}`, v: st.short || st.label, color: st.color }, { k: 'Sejak', v: rdbSince(d).label }, (d.progres || d.catatan) && { k: 'Progres', v: d.progres || d.catatan, wrap: true }],
              note: `Koordinat dari ${esc(d.src)}`, action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/rdb/${encodeURIComponent(d.kode)}" target="_blank" rel="noopener">Buka di Lisdes Monitor →</a>` }), MPOP_OPT).addTo(layerGroup);
          pts.push([d.lat, d.lng]);
        });
        const nB = MP.desa.filter(d => d.latest === 'B').length, nL = MP.desa.filter(d => d.latest === 'L').length, nN = MP.desa.filter(d => d.latest === 'N').length;
        if (nB || !(nL || nN)) legend.push(`<span>${ring(C.red)}Desa tanpa listrik (${nB})</span>`);
        if (nL) legend.push(`<span>${ring(C.blue)}Desa LTSHE (${nL})</span>`);
        if (nN) legend.push(`<span>${ring(C.amber)}Desa listrik non-PLN (${nN})</span>`);
        RDB_DUSUN_TAHAP.forEach(t => { const n = MP.dusun.filter(d => d.tahap === t.id).length; if (n) legend.push(`<span><i style="background:${t.color}"></i>Dusun ${esc(t.label.toLowerCase())} (${n})</span>`); });
        /* batas pandang hanya titik di wilayah kerja (Pulau Seram & sekitarnya); titik dengan koordinat sumber keliru tetap digambar tetapi tidak menarik zoom */
        const inArea = ([la, ln]) => la > -5.3 && la < -2.2 && ln > 127.3 && ln < 132.5;
        const outNames = [...MP.desa.filter(d => !inArea([d.lat, d.lng])).map(d => d.nama), ...MP.dusun.filter(d => !inArea([d.lat, d.lng])).map(d => 'Dusun ' + d.dusun)];
        const sync = typeof rdbAuthed === 'function' && rdbAuthed() ? `pembaruan server rev ${RDB.rev}${RDB.lastSync ? ' · sinkron ' + new Date(RDB.lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}` : 'data dasar publik';
        legend.push(`<span class="pf-legend-note">Sumber Lisdes Monitor UP3 Masohi · status ${esc(latest.label)} · <b>${S.total - S.P} desa belum berlistrik PLN</b> dari ${S.total} (${S.L} LTSHE · ${S.N} non-PLN · ${S.B} tanpa listrik) · ${MP.dusun.length} dusun belum berlistrik dalam roadmap${MP.desaTanpaKoordinat ? ` · ${MP.desaTanpaKoordinat} desa belum punya koordinat` : ''}${outNames.length ? ` · ${outNames.length} titik di luar Pulau Seram (koordinat sumber perlu dikoreksi: ${esc([...new Set(outNames)].join(', '))})` : ''} · ${sync} · klik titik untuk detail.</span>`);
      }
    }
    fitSeram();
    $('#mapLegend').innerHTML = legend.join('');
  }
  if (window.L && $('#peta')) {
    map = L.map('peta', { scrollWheelZoom: false, attributionControl: false, zoomSnap: 0 }).setView([-3.35, 129.6], 8); // zoomSnap 0: fitBounds memakai zoom pecahan sehingga Pulau Seram memenuhi peta
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
    L.control.attribution({ prefix: false }).addAttribution('© OpenStreetMap').addTo(map);
    drawMap('unit');
    $('#segMap').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#segMap button').forEach(x => x.classList.toggle('on', x === b)); drawMap(b.dataset.lay); });
    document.addEventListener('lisdesrdb:update', () => { if (mapLayer === 'desa') drawMap('desa'); }); // data dasar/pembaruan Lisdes Monitor tiba → gambar ulang lapisan desa
  }

  /* ---------- 04 Anggaran investasi (LKAI · sama dengan modul Anggaran MATA) ---------- */
  if (typeof AI_LKAI !== 'undefined') {
    const K = AI_LKAI.kontrak, paid = k => k.progres === 'Terbayar' || !!k.pajak;
    const sum = {}; K.forEach(k => { const t = sum[k.prk] || (sum[k.prk] = { aki: 0, bayar: 0 }); t.aki += k.aki || 0; if (paid(k)) t.bayar += k.aki || 0; });
    const rows = AI_LKAI.prk.map(p => ({ ...p, terbayar: sum[p.prk] ? sum[p.prk].bayar : (p.terbayar || 0) }));
    const T = rows.reduce((t, r) => { ['nilaiAI', 'terkontrak', 'nilaiAKI', 'terbayar', 'lanjutan2027'].forEach(k => { t[k] = (t[k] || 0) + (r[k] || 0); }); return t; }, {});
    const kerja = K.filter(k => !k.pajak).length;
    const FCOL = { Pemasaran: C.primary, Keandalan: C.green, 'Peningkatan Keandalan Jaringan': C.purple, Efisiensi: C.orange };
    const agg = {}; rows.forEach(r => { const f = agg[r.fungsi] || (agg[r.fungsi] = { nilaiAI: 0, terkontrak: 0, nilaiAKI: 0, terbayar: 0, n: 0 }); f.nilaiAI += r.nilaiAI; f.terkontrak += r.terkontrak; f.nilaiAKI += r.nilaiAKI; f.terbayar += r.terbayar; f.n++; });
    const fungsi = Object.entries(agg).sort((a, b) => b[1].nilaiAI - a[1].nilaiAI);
    $('#aiBadge').textContent = `${AI_LKAI.judul.match(/\(([^)]+)\)/) ? AI_LKAI.judul.match(/\(([^)]+)\)/)[1] : 'LKAI'} ${AI_LKAI.tahun}`;
    $('#aiCards').innerHTML = [
      statCard({ lbl: 'Nilai anggaran investasi', val: 'Rp ' + rpM(T.nilaiAI), sub: `${rows.length} PRK · ${kerja} rincian pekerjaan` }),
      statCard({ cls: 'green', lbl: 'Terkontrak', val: 'Rp ' + rpM(T.terkontrak), delta: `${pct(T.terkontrak / T.nilaiAI * 100, 1)} dari nilai AI`, deltaCls: 'up' }),
      statCard({ cls: 'amber', lbl: 'Nilai AKI (kebutuhan bayar 2026)', val: 'Rp ' + rpM(T.nilaiAKI), sub: `lanjutan ke 2027 Rp ${rpM(T.lanjutan2027)}` }),
      statCard({ cls: T.terbayar >= T.nilaiAKI * .75 ? 'green' : 'orange', lbl: 'Terbayar', val: 'Rp ' + rpM(T.terbayar), delta: `${pct(T.nilaiAKI ? T.terbayar / T.nilaiAKI * 100 : 0, 1)} dari AKI`, deltaCls: T.terbayar >= T.nilaiAKI * .75 ? 'up' : 'warn' }),
    ].join('');
    mkChart('#chAiFungsi', { type: 'bar', data: { labels: fungsi.map(([n]) => n.replace('Peningkatan Keandalan Jaringan', 'Pen. Keandalan Jar.')), datasets: [{ label: 'Nilai AI', data: fungsi.map(([, v]) => +(v.nilaiAI / 1e9).toFixed(2)), backgroundColor: C.primaryLight, borderRadius: 6, maxBarThickness: 26 }, { label: 'Terkontrak', data: fungsi.map(([, v]) => +(v.terkontrak / 1e9).toFixed(2)), backgroundColor: C.primary, borderRadius: 6, maxBarThickness: 26 }, { label: 'Terbayar', data: fungsi.map(([, v]) => +(v.terbayar / 1e9).toFixed(2)), backgroundColor: C.green, borderRadius: 6, maxBarThickness: 26 }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: Rp ${num(c.parsed.y, 2)} M` } } }, scales: { x: scaleX(), y: scaleY(v => num(v) + ' M') } } });
    const bySrc = ['Lanjutan', 'Murni'].map(s => { const rs = rows.filter(r => r.status === s); const t = rs.reduce((a, r) => { ['nilaiAI', 'terkontrak', 'nilaiAKI', 'terbayar'].forEach(k => { a[k] += r[k] || 0; }); return a; }, { nilaiAI: 0, terkontrak: 0, nilaiAKI: 0, terbayar: 0 }); return { s, rs, t, kontrak: K.filter(k => k.status === s && !k.pajak).length }; });
    $('#aiSumber').innerHTML = bySrc.map(({ s, rs, t, kontrak }) => { const fa = {}; rs.forEach(r => { const f = fa[r.fungsi] || (fa[r.fungsi] = { nilaiAI: 0, terkontrak: 0, terbayar: 0, nilaiAKI: 0 }); f.nilaiAI += r.nilaiAI; f.terkontrak += r.terkontrak; f.terbayar += r.terbayar; f.nilaiAKI += r.nilaiAKI; });
      return `<div class="pf-src" style="--acc:${s === 'Murni' ? C.amber : C.dark}"><div class="top"><div><div class="lbl">${s === 'Lanjutan' ? 'Luncuran · lanjutan 2025' : 'Murni 2026 · rencana AI 2026'}</div><div class="val">Rp ${rpM(t.nilaiAI)}<small>nilai AI</small></div></div>${pill(`${rs.length} PRK · ${kontrak} pekerjaan`, 'info')}</div>
        <div class="duo"><div><span>Terkontrak</span><b>Rp ${rpM(t.terkontrak)}</b><span>${pct(t.nilaiAI ? t.terkontrak / t.nilaiAI * 100 : 0, 1)} dari AI</span></div><div><span>Terbayar</span><b>Rp ${rpM(t.terbayar)}</b><span>${pct(t.nilaiAKI ? t.terbayar / t.nilaiAKI * 100 : 0, 1)} dari AKI</span></div></div>
        ${Object.entries(fa).sort((a, b) => b[1].nilaiAI - a[1].nilaiAI).map(([f, v]) => `<div class="pf-frow"><div class="ft"><span><span class="dot" style="background:${FCOL[f] || C.muted}"></span>${esc(f)}</span><b>Rp ${rpM(v.nilaiAI)}</b></div><div class="track"><div class="fill" style="width:${Math.min(100, v.nilaiAI ? v.terkontrak / v.nilaiAI * 100 : 0)}%;background:${FCOL[f] || C.muted}"></div></div><div class="fb"><span>Terkontrak ${pct(v.nilaiAI ? v.terkontrak / v.nilaiAI * 100 : 0, 1)}</span><span>Terbayar <b>${pct(v.nilaiAKI ? v.terbayar / v.nilaiAKI * 100 : 0, 1)}</b> dari AKI</span></div></div>`).join('')}</div>`; }).join('');
    let aiQ = '';
    const renderAi = () => {
      const rs = rows.filter(r => !aiQ || r.uraian.toLowerCase().includes(aiQ) || r.prk.toLowerCase().includes(aiQ) || r.fungsi.toLowerCase().includes(aiQ)).sort((a, b) => b.nilaiAI - a.nilaiAI);
      const s = rs.reduce((a, r) => { ['nilaiAI', 'terkontrak', 'nilaiAKI', 'terbayar'].forEach(k => { a[k] += r[k] || 0; }); return a; }, { nilaiAI: 0, terkontrak: 0, nilaiAKI: 0, terbayar: 0 });
      $('#cntAi').textContent = `${rs.length} PRK`;
      $('#tblAi tbody').innerHTML = rs.map(r => { const p = r.nilaiAKI ? r.terbayar / r.nilaiAKI * 100 : 0; return `<tr><td class="mono">${esc(r.prk)}</td><td>${pill(r.status === 'Murni' ? 'Murni 2026' : 'Luncuran', r.status === 'Murni' ? 'warn' : 'info')}</td><td style="white-space:nowrap"><span class="dot" style="background:${FCOL[r.fungsi] || C.muted}"></span>${esc(r.fungsi)}</td><td>${esc(r.uraian)}${r.skki ? `<span class="sub">SKKI ${esc(r.skki)}</span>` : ''}</td><td class="num">${num(r.nilaiAI)}</td><td class="num">${num(r.terkontrak)}</td><td class="num">${num(r.nilaiAKI)}</td><td class="num">${r.terbayar ? num(r.terbayar) : '—'}</td><td class="num"><b style="color:${p >= 99 ? C.green : p > 0 ? C.primary : C.muted}">${pct(p, 0)}</b></td></tr>`; }).join('') + `<tr class="total"><td colspan="4">Jumlah (${rs.length} PRK)</td><td class="num">${num(s.nilaiAI)}</td><td class="num">${num(s.terkontrak)}</td><td class="num">${num(s.nilaiAKI)}</td><td class="num">${num(s.terbayar)}</td><td class="num">${pct(s.nilaiAKI ? s.terbayar / s.nilaiAKI * 100 : 0, 0)}</td></tr>`;
    };
    renderAi();
    $('#cariAi').addEventListener('input', e => { aiQ = e.target.value.trim().toLowerCase(); renderAi(); });
    $('#aiNote').innerHTML = `Sumber: ${esc(AI_LKAI.sumber)} — ${rows.length} PRK (${bySrc[0].rs.length} luncuran 2025 · ${bySrc[1].rs.length} murni 2026) dan ${kerja} rincian pekerjaan. Terbayar = jumlah AKI pekerjaan berstatus <b>Terbayar</b> (termasuk pajak), aturan yang sama dengan modul Anggaran MATA. Rincian pekerjaan, progres fisik, dan pembaruan per kontrak tersedia di aplikasi.`;
    window.__PF_AI = T;
  }

  /* ---------- 05 Kinerja (data master server bila ada, kalau tidak KIN_SNAPSHOT · sama dengan modul Kinerja MATA) ---------- */
  let kinLatest = null;
  const kinMaster = typeof kinMasterData === 'function' ? kinMasterData() : null;
  const kinSrc = kinMaster || (typeof KIN_SNAPSHOT !== 'undefined' ? KIN_SNAPSHOT : null);
  if (kinSrc) {
    const S = kinSrc, m = S.months.length - 1, up3 = S.units.find(u => u.isUP3), bulan = S.months[m], prevBulan = S.months[m - 1];
    const has = v => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
    const find = no => up3.kpi.find(k => k.no === no);
    const nko = up3.nko[m], nkoPrev = up3.nko[m - 1];
    kinLatest = { nko, bulan };
    const subs = up3.kpi.filter(k => !k.isGroup && has(k.pencapaian[m])); const tercapai = subs.filter(k => k.pencapaian[m] >= 100).length;
    const rank = S.units.filter(u => !u.isUP3).map(u => ({ u, v: u.nko[m], p: u.nko[m - 1] })).sort((a, b) => b.v - a.v);
    $('#kinBadge').textContent = `${S.months[0].slice(0, 3)}–${bulan.slice(0, 3)} ${S.year}`;
    { const info = (typeof MASTER !== 'undefined' && MASTER.info && MASTER.info.kinerja) || null; const at = info && info.at ? new Date(info.at) : null;
      $('#kinBadge').title = kinMaster ? `Data master server${at ? ' · diperbarui ' + at.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}${info && info.by ? ' oleh ' + info.by.replace(/\s*<.*$/, '') : ''}` : 'Data bawaan aplikasi (kinerja-data.js)'; }
    $('#kinLede').innerHTML = `UP3 Masohi mencatat NKO <b>${num(nko, 2)}</b> pada ${esc(bulan)} ${S.year} (skala nilai 110), ${nkoPrev != null ? (nko >= nkoPrev ? `naik ${num(nko - nkoPrev, 2)}` : `turun ${num(nkoPrev - nko, 2)}`) + ` dari ${esc(prevBulan)} (${num(nkoPrev, 2)})` : ''}. ${tercapai} dari ${subs.length} sub-indikator terukur mencapai target. ULP dengan NKO tertinggi: <b>${esc(rank[0].u.label)}</b> (${num(rank[0].v, 2)}). Sumber: ${esc(S.source)}.`;
    const kpiCard = (no, lbl, unit, good) => { const k = find(no); if (!k) return ''; const r = k.realisasi[m], t = k.target[m], p = k.pencapaian[m]; return statCard({ cls: has(p) && p >= 100 ? 'green' : 'orange', lbl, val: num(r, 2), unit, sub: `target ${k.polarity === 'min' ? '≤' : '≥'} ${num(t, 2)} ${unit}`, delta: has(p) ? `pencapaian ${pct(p, 1)}` : '', deltaCls: has(p) && p >= 100 ? 'up' : 'warn' }); };
    $('#kinCards').innerHTML = [
      statCard({ cls: nko >= 100 ? 'green' : 'amber', lbl: `NKO UP3 · ${esc(bulan)}`, val: num(nko, 2), unit: '/ 110', delta: nkoPrev != null ? `${nko >= nkoPrev ? '▲' : '▼'} ${num(Math.abs(nko - nkoPrev), 2)} dari ${esc(prevBulan)}` : '', deltaCls: nkoPrev != null && nko >= nkoPrev ? 'up' : 'warn' }),
      kpiCard('3a', 'SAIDI kumulatif', 'mnt/plg'), kpiCard('3b', 'SAIFI kumulatif', 'kali/plg'), kpiCard('2', 'Susut distribusi', '%'),
      kpiCard('1', 'Penjualan tenaga listrik', 'GWh'),
      statCard({ cls: 'blue', lbl: 'Sub-indikator tercapai', val: tercapai, unit: `/ ${subs.length}`, sub: `${pct(tercapai / subs.length * 100, 0)} sub-indikator ≥ 100% · ${esc(bulan)}` }),
    ].join('');
    const labels = S.months.map(x => x.slice(0, 3));
    const colors = { up3: C.amber, masohi: C.primary, kairatu: C.green, piru: C.purple, kobisonta: C.red, bula: C.blue };
    let seg = 'all';
    const nkoChart = () => mkChart('#chNko', { type: 'line', data: { labels, datasets: S.units.filter(u => seg === 'all' || u.key === seg || (seg !== 'all' && u.isUP3)).map(u => ({ label: u.label, data: u.nko, borderColor: colors[u.key] || C.muted, backgroundColor: colors[u.key] || C.muted, borderWidth: u.isUP3 ? 3 : 1.8, pointRadius: u.isUP3 ? 3 : 2, tension: .3, borderDash: u.isUP3 && seg !== 'all' && seg !== 'up3' ? [5, 4] : [] })) }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.parsed.y, 2)}` } } }, scales: { x: scaleX(), y: { grid: { color: C.grid }, border: { display: false }, suggestedMin: 70, suggestedMax: 112 } } } });
    $('#segNko').innerHTML = `<button class="on" data-u="all" type="button">Semua</button>` + S.units.map(u => `<button data-u="${u.key}" type="button">${esc(u.label.replace('ULP ', ''))}</button>`).join('');
    $('#segNko').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#segNko button').forEach(x => x.classList.toggle('on', x === b)); seg = b.dataset.u; nkoChart(); });
    nkoChart();
    $('#kinBulanAkhir').textContent = `${bulan} ${S.year}`; $('#kinBulanAkhir2').textContent = `${bulan} ${S.year}`;
    $('#tblRank').innerHTML = tbl([th('#'), th('Unit'), th(S.months[0].slice(0, 3), 1), th(prevBulan ? prevBulan.slice(0, 3) : '—', 1), th(bulan.slice(0, 3), 1), th('Δ bulan', 1)], [{ u: up3, v: up3.nko[m], p: up3.nko[m - 1], isUP3: true }, ...rank].map((r, i) => `<tr${r.isUP3 ? ' class="total"' : ''}><td>${r.isUP3 ? '—' : i}</td><td><span class="dot" style="background:${colors[r.u.key] || C.muted}"></span><b>${esc(r.u.label)}</b></td><td class="num">${num(r.u.nko[0], 2)}</td><td class="num">${num(r.p, 2)}</td><td class="num"><b>${num(r.v, 2)}</b></td><td class="num" style="color:${r.v - r.p >= 0 ? C.green : C.red}">${r.p != null ? (r.v - r.p >= 0 ? '+' : '') + num(r.v - r.p, 2) : '—'}</td></tr>`));
    /* Rekapitulasi indikator kinerja: tabel datar kelompok + sub-indikator (sama dengan modul Kinerja di MATA) */
    const kName = n => n.replace(/\s*\((sesuai kewenangan|diluar Clear Tamper|seluruh Pelanggan PLN)\)/gi, '').replace('Gangguan TM- Permanen', 'Gangguan TM Permanen');
    const kBobot = k => typeof k.bobot === 'number' ? k.bobot : (has(k.bobot) ? Number(k.bobot) : null);
    const kVal = (v, sat) => v == null || v === '' ? '—' : (typeof v === 'string' && !has(v)) ? esc(v) : num(v, Math.abs(Number(v)) >= 1000 && Number(v) % 1 === 0 ? 0 : 2) + (sat === '%' ? '%' : '');
    $('#tblKpi tbody').innerHTML = up3.kpi.map(k => {
      const b = kBobot(k), bTxt = b != null ? num(b, b % 1 ? 1 : 0) : esc(String(k.bobot ?? '–')), nilai = k.nilai100[m], nTxt = has(nilai) ? num(nilai, 2) : '—';
      if (k.isGroup) return `<tr class="grp"><td>${esc(k.no)}</td><td><b>${esc(kName(k.name))}</b></td><td>–</td><td class="num"><b>${bTxt}</b></td><td class="num">–</td><td class="num">–</td><td>–</td><td class="num"><b>${nTxt}</b></td><td>–</td></tr>`;
      const pen = has(k.pencapaian[m]) ? Number(k.pencapaian[m]) : null, maxN = b ? b * 1.1 : null, p = maxN && has(nilai) ? nilai / maxN * 100 : null;
      const st = pen == null ? ['Belum ada data', 'muted'] : pen >= 100 ? ['Tercapai', 'ok'] : pen >= 90 ? ['Hampir', 'warn'] : ['Di bawah target', 'bad'];
      const col = st[1] === 'ok' ? C.green : st[1] === 'warn' ? C.orange : st[1] === 'bad' ? C.red : C.muted;
      return `<tr class="${k.parent ? 'sub' : 'main'}"><td class="pf-muted">${esc(k.no)}</td><td>${k.parent ? esc(kName(k.name)) : `<b>${esc(kName(k.name))}</b>`}</td><td>${esc(k.satuan || '–')}</td><td class="num">${bTxt}</td><td class="num">${kVal(k.target[m], k.satuan)}</td><td class="num">${kVal(k.realisasi[m], k.satuan)}</td><td>${pen != null ? pill(pct(pen, 1), st[1]) : '<span class="pf-muted">—</span>'}</td><td class="num"><b>${nTxt}</b></td><td>${p != null ? bar(p, col) : `<span class="pf-muted small">${b == null ? 'kualitatif' : 'belum dinilai'}</span>`}</td></tr>`;
    }).join('');
  }

  /* ---------- 06 Profil risiko (RIS · sama dengan modul Manajemen Risiko MATA) ---------- */
  let risLatest = null;
  if (typeof risRingkas === 'function' && typeof RIS !== 'undefined' && RIS.data) {
    const R = risRingkas(), { D, m, S } = R;
    risLatest = { n: D.risks.length, hiR: R.hiR, green: S.kri.green, bulan: m.nm, year: D.year };
    $('#risBadge').textContent = `Profil Risiko ${D.year} · KRI ${m.nm}`;
    $('#risLede').innerHTML = `Profil Risiko ${esc(D.unitLong)} ${D.year} memuat <b>${D.risks.length} risiko</b> pada sasaran penjualan, keandalan, efisiensi, dan layanan pelanggan. Setelah kontrol eksisting, <b>${R.hiR}</b> risiko masih di tingkat Tinggi ke atas (target akhir tahun: ${R.hiT}). Pada ${esc(m.label)}, <b>${S.kri.green} dari ${D.risks.length}</b> indikator risiko utama (KRI) berada di zona hijau${S.kri.red ? `, ${S.kri.red} merah` : ''}${S.kri.amber ? `, ${S.kri.amber} kuning` : ''}${S.kri.none ? `, ${S.kri.none} belum terukur` : ''}; ${S.st.PS} dari ${S.st.total} butir perlakuan sudah diterapkan seluruhnya.`;
    $('#risCards').innerHTML = [
      statCard({ cls: 'blue', lbl: 'Risiko teridentifikasi', val: D.risks.length, unit: 'risiko', sub: `${R.hiI} inheren di tingkat Tinggi ke atas` }),
      statCard({ cls: R.stPlus ? 'red' : R.hiR ? 'orange' : 'green', lbl: 'Residu Tinggi ke atas', val: R.hiR, unit: `/ ${D.risks.length}`, sub: `${R.stPlus} sangat tinggi+ · target ${R.hiT} Tinggi+ akhir tahun` }),
      statCard({ cls: S.kri.red ? 'red' : S.kri.amber ? 'amber' : 'green', lbl: `KRI hijau · ${esc(m.nm)}`, val: S.kri.green, unit: `/ ${D.risks.length}`, sub: `${S.kri.amber} kuning · ${S.kri.red} merah${S.kri.none ? ` · ${S.kri.none} belum ada data` : ''}` }),
      statCard({ cls: 'green', lbl: 'Perlakuan tuntas', val: S.st.PS, unit: `/ ${S.st.total} butir`, sub: `${S.st.BS} diterapkan sebagian · ${S.st.BP} belum diterapkan` }),
    ].join('');
    const drawMapRis = f => { $('#risMap').innerHTML = risMapHtml(f, { small: true }); $('#risLegend').innerHTML = risLegendHtml(); $('#risMapLabel').textContent = f; };
    drawMapRis('residu');
    $('#segRis').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#segRis button').forEach(x => x.classList.toggle('on', x === b)); drawMapRis(b.dataset.f); });
    $('#risDist').innerHTML = risDistHtml('Inheren', R.cI) + risDistHtml('Residu', R.cR) + risDistHtml('Target', R.cT);
    $('#risDistNote').textContent = `Kontrol eksisting menurunkan ${R.hiI - R.hiR} risiko dari tingkat Tinggi ke atas; rencana perlakuan ${D.year} menargetkan ${D.risks.length - R.hiT} risiko berada di Moderat/Rendah.`;
    $('#risBulan').textContent = m.label;
    $('#tblRis tbody').innerHTML = R.rows.map(r => `<tr><td class="pf-muted">${esc(r.no)}</td><td><b>${esc(r.k.deskripsi)}</b><span class="sub">${esc(r.k.id)}</span></td><td>${esc(r.k.sasaran)}<span class="sub">${esc(r.k.subSasaran || '')}</span></td><td>${risLevelChip(r.k.inheren, true)}</td><td>${risLevelChip(r.k.residu, true)}</td><td>${risLevelChip(r.k.target, true)}</td><td>${esc(r.k.kri.nama || '–')}<span class="sub">target ${esc(r.k.kri.target || '–')}</span></td><td class="num">${risLamp(r.e.zone)}${r.e.capai == null ? '—' : rNum(r.e.capai)}${r.e.pen != null ? `<span class="sub">${rNum(r.e.pen, 1)}% dari target Kinerja</span>` : ''}</td><td class="num">${r.ps}/${r.nPerl}<span class="sub">tuntas</span></td></tr>`).join('');
  } else { const sec = $('#risiko'); if (sec) sec.hidden = true; const a = document.querySelector('#pfChapters a[href="#risiko"]'); if (a) a.hidden = true; }

  /* ---------- 07 Modul MATA ---------- */
  const ic = {
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M16 12h4"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 9-8 9 8v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  };
  const AI = window.__PF_AI;
  const mods = [
    { ic: 'wallet', bg: 'var(--primary)', t: 'Anggaran', d: 'Anggaran Investasi dari LKAI 2026: PRK, rincian pekerjaan, progres fisik, SKKI, rencana bayar, dan Lanjutan 2027.', fact: AI ? `Rp ${rpM(AI.terbayar)} <small>terbayar dari AKI Rp ${rpM(AI.nilaiAKI)}</small>` : '', href: 'app.html#/anggaran?view=ringkasan' },
    { ic: 'layers', bg: 'var(--amber)', t: 'Sistem', d: 'Neraca daya 26 sistem dan HOP BBM tiap pembangkit, ditarik langsung dari Google Sheets sumber Looker Studio, dengan rekap puncak bulanan.', live: true, fact: '', href: 'app.html#/sistem?view=neraca' },
    { ic: 'activity', bg: 'var(--purple)', t: 'Niaga & Pelanggan', d: 'Pelanggan, daya tersambung, penjualan kWh, dan pendapatan per unit, golongan, dan tarif dari Laporan 309, ditarik langsung dari Google Sheets.', live: true, href: 'app.html#/niaga?view=ringkasan' },
    { ic: 'home', bg: 'var(--green)', t: 'Lisdes', d: 'Program Listrik Desa: progres desa per program, rasio desa berlistrik, dan peta desa dari sumber UPPK Maluku.', live: true, href: 'app.html#/lisdes?view=rdb' },
    { ic: 'zap', bg: 'var(--red)', t: 'Pantau Padam', d: 'Gangguan dan padam berlangsung per penyulang, pelanggan terdampak, dan riwayat per tanggal dari sistem sumber UP3 Masohi.', live: true, href: 'app.html#/padam' },
    { ic: 'activity', bg: 'var(--blue)', t: 'Kinerja', d: 'NKO UP3 dan 5 ULP, 13 KPI utama dengan sub-indikatornya, peta infografis unit, impor laporan Excel.', fact: kinLatest ? `${num(kinLatest.nko, 2)} <small>NKO UP3 · ${esc(kinLatest.bulan)}</small>` : '', href: 'app.html#/kinerja' },
    { ic: 'box', bg: 'var(--dark)', t: 'Material MDU', d: 'Monitoring material distribusi utama untuk program Lisdes: stok, kebutuhan, dan realisasi per material.', live: true, href: 'app.html#/material' },
    { ic: 'shield', bg: 'var(--orange)', t: 'Manajemen Risiko', d: 'Profil risiko unit: risk register, peta risiko 5×5, pemantauan KRI bulanan dari data Kinerja, pemantauan perlakuan, dan cetak dokumen sesuai format resmi.', fact: risLatest ? `${risLatest.green}/${risLatest.n} <small>KRI hijau · ${esc(risLatest.bulan)}</small>` : '', href: 'app.html#/risiko' },
  ];
  const sisFact = () => { const R = sisRows(); const S = typeof sisNeracaSummary === 'function' ? sisNeracaSummary({ rows: R.rows }) : null; return S ? `${num(S.bp, 2)} MW <small>beban puncak · ${esc(sisTglLabel(R.tgl))}</small>` : ''; };
  const renderMods = () => { $('#mataModules').innerHTML = mods.map(mo => `<article class="pf-mod"><span class="ic" style="background:${mo.bg}">${ic[mo.ic]}</span>${mo.live ? '<span class="live-pill">Data langsung</span>' : ''}<h3>${esc(mo.t)}</h3><p>${esc(mo.d)}</p>${(mo.t === 'Sistem' ? sisFact() : mo.fact) ? `<div class="fact"><b>${mo.t === 'Sistem' ? sisFact() : mo.fact}</b></div>` : ''}<a class="btn btn-outline btn-sm" href="${mo.href}" data-gate>Buka ${esc(mo.t)} →</a></article>`).join(''); };
  renderMods();

  /* ---------- Tag ringkasan di hero ---------- */
  function renderTags() {
    const R = sisRows(); const S = typeof sisNeracaSummary === 'function' ? sisNeracaSummary({ rows: R.rows }) : null;
    $('#pfTags').innerHTML = [
      `Wilayah <b>${P.wilayah.kabupaten} kabupaten · Pulau Seram</b>`, `Unit <b>${P.wilayah.ulp} ULP · ${P.wilayah.kp} KP</b>`, `Pegawai <b>${num(pegTotal)} orang</b>`,
      `Pelanggan <b>${num(niaOk() ? niaTotal('UP3 MASOHI', niaMonths().slice(-1)[0]).plg : NG.pelanggan)}</b>`, S ? `Beban puncak <b>${num(S.bp, 2)} MW · ${R.rows.length} sistem</b>` : '',
      kinLatest ? `NKO ${esc(kinLatest.bulan.slice(0, 3))} <b>${num(kinLatest.nko, 2)} / 110</b>` : '',
    ].filter(Boolean).map(t => `<span class="pf-tag">${t}</span>`).join('');
    $('#pfPosisi').textContent = `Posisi data · pengusahaan ${P.posisiData}${niaOk() ? ` · niaga ${niaMonthLabel(niaMonths().slice(-1)[0])}` : ''}${kinLatest ? ` · kinerja ${kinLatest.bulan} ${KIN_SNAPSHOT.year}` : ''}`;
    $('#pfFoot').textContent = `© ${new Date().getFullYear()} MATA — Profil pengusahaan UP3 Masohi · posisi data pengusahaan ${P.posisiData}${kinLatest ? ` · kinerja s.d. ${kinLatest.bulan} ${KIN_SNAPSHOT.year}` : ''}${R.tgl ? ` · neraca daya ${sisTglLabel(R.tgl)}` : ''}`;
  }

  /* ---------- Data langsung neraca daya ---------- */
  renderPembangkit();
  try { renderSistemHop(); } catch (e) { console.warn('HOP profil:', e); }
  if (typeof sisLiveFetch === 'function') {
    document.addEventListener('sistem:update', () => { renderPembangkit(); renderSistemHop(); renderMods(); });
    try { sisLiveFetch(); } catch (e) { /* tetap pakai cadangan */ }
  }

  /* ---------- Bab aktif pada navigasi lengket ---------- */
  const chapLinks = $$('#pfChapters a');
  const secs = chapLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && secs.length) {
    const io = new IntersectionObserver(entries => { entries.forEach(en => { if (en.isIntersecting) chapLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id)); }); }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
    secs.forEach(s => io.observe(s));
  }
})();
