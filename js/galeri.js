/* Galeri Grafik: contoh gaya kartu & grafik (gauge, batang bersorot, daftar, donat berlegenda, area bertanda,
   bilah perbandingan, radar, peringkat, batang berkelompok) yang diisi data riil modul MATA. Dipakai sebagai contoh
   sebelum gaya ini diterapkan ke kartu dashboard/modul. Memakai helper Chart.js di app.js (mkChart, scaleX/Y, C). */
const GAL_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const galDelta = (v, unit = '', good = v >= 0, label = '') => `<span class="gd"><b class="${good ? 'up' : 'down'}">${v >= 0 ? '+' : ''}${typeof v === 'number' ? fmt.dec(v, Math.abs(v) >= 10 ? 0 : 1) : v}${unit}</b>${label}</span>`;
const galCard = (label, value, extra = '', body = '', cls = '') => `<section class="card gal ${cls}"><div class="gl">${label}</div>${extra}<div class="gv">${value}</div>${body}</section>`;
const galEmpty = (label, msg) => `<section class="card gal"><div class="gl">${label}</div><div class="gv muted">–</div><p class="small muted">${msg}</p></section>`;
const GAL_SERIES = [C.primary, C.green, C.amber, C.orange, C.blue, C.red, C.purple];

function pageGaleri(root) {
  const T = f => { try { return f(); } catch (e) { return null; } };
  const U = 'UP3 MASOHI';
  /* ---- data riil tiap modul (kartu kosong bila modulnya belum punya data) ---- */
  const RS = T(() => (typeof RDB !== 'undefined' && RDB.base && rdbHasYear()) ? rdbSummary() : null), RL = RS ? rdbLatest() : null, RSp = RS ? rdbPrev() : null, RS0 = RS && RSp ? rdbSummary(RSp.key) : RS;
  const ND = T(() => niaData()), NMs = ND ? niaMonths() : [], NM = NMs.length ? NMs[NMs.length - 1] : null;
  const jual = ND ? niaSeri('jual', 'bulanan', U) : null, gol = ND && NM != null ? niaGolongan(U, NM) : [];
  let SH = null, BM = null, ym = null;
  T(() => { const hs = sisSnaps('hop'); const last = hs[hs.length - 1]; if (last) SH = sisHop(last.tgl, true); });
  T(() => { const ms = [...sisMonths()].reverse(); for (const m of ms) { const b = sisNeracaBulanan(m); if (b && b.perTgl && b.perTgl.filter(p => p.bp != null).length >= 5) { ym = m; BM = b; break; } } });
  T(() => kinEnsureYear()); const kinOk = !!T(() => kinHas());
  const KU = kinOk ? kinUnit('up3') : null, KM = kinOk ? KU.nko.length - 1 : 0, KS = kinOk ? kinSummary(KU, KM) : null;
  const KR = kinOk ? kinRanking(KM).filter(r => !r.isUP3) : [], KR0 = kinOk && KM > 0 ? kinRanking(KM - 1).filter(r => !r.isUP3) : [];
  const aiOk = !!T(() => aiHas()), AI = aiOk ? aiTotals() : null;
  const ulpName = s => String(s || '').replace(/^ULP\s+/i, '');

  /* 1 · Gauge setengah lingkaran: rasio desa berlistrik PLN */
  const c1 = RS ? galCard('Rasio desa berlistrik PLN', '', galDelta(RS.rdbPln - RS0.rdbPln, ' pp', RS.rdbPln >= RS0.rdbPln, 'vs periode lalu'),
    `<div class="gal-gauge"><canvas id="galGauge"></canvas><div class="c"><b>${fmt.pct(RS.rdbPln)}</b><span>${fmt.num(RS.P)} dari ${fmt.num(RS.total)} desa · ${esc(RL.label)}</span></div></div>`) : galEmpty('Rasio desa berlistrik PLN', 'Data Lisdes Monitor belum tersedia.');
  /* 2 · Batang dengan sorotan bulan tertinggi: penjualan kWh */
  let c2 = galEmpty('Penjualan tenaga listrik', 'Data niaga belum tersedia.');
  if (jual && NM != null) { const cur = jual[NM], prev = NM > 0 ? jual[NM - 1] : null, d = prev ? (cur - prev) / prev * 100 : 0;
    c2 = galCard(`Penjualan kWh · ${NIA_BULAN[NM]}`, `${fmt.dec(cur / 1e6, 2)} <small>GWh</small>`, prev ? galDelta(d, '%', d >= 0, 'vs bulan lalu') : '', `<div class="gal-ch"><canvas id="galBar"></canvas></div>`); }
  /* 3 · Daftar ringkas: HOP BBM terendah */
  let c3 = galEmpty('HOP BBM kritis', 'Data HOP BBM belum tersedia.');
  if (SH && SH.rows.length) { const low = SH.rows.filter(r => r.hop != null).sort((a, b) => a.hop - b.hop).slice(0, 4), krit = SH.rows.filter(r => r.hop != null && r.hop <= 7).length;
    c3 = galCard('Pembangkit HOP ≤ 7 hari', `${krit} <small>pembangkit</small>`, galDelta(krit, '', krit === 0, `per ${sisTglLabel(SH.tgl)}`),
      `<div class="gal-rows"><div class="r h"><span>Pembangkit</span><span>Stok · HOP</span></div>${low.map(r => `<div class="r"><span><b>${esc(r.pembangkit)}</b></span><span class="${r.hop <= 7 ? 'c-red' : 'c-amber'}">${fmt.dec(r.stock, 1)} KL · <b>${fmt.num(r.hop)} hr</b></span></div>`).join('')}</div>`); }
  /* 4 · Donat dengan legenda: pelanggan per golongan */
  let c4 = galEmpty('Pelanggan per golongan', 'Data niaga belum tersedia.'), golTop = [];
  if (gol.length) { const sorted = [...gol].sort((a, b) => b.plg - a.plg); golTop = sorted.slice(0, 4); const lain = sorted.slice(4).reduce((s, g) => s + g.plg, 0); if (lain) golTop.push({ g: 'X', nama: 'Lainnya', plg: lain });
    const tot = gol.reduce((s, g) => s + g.plg, 0);
    c4 = galCard('Pelanggan per golongan', `${fmt.num(tot)} <small>pelanggan</small>`, `<span class="gd">${NIA_BULAN[NM]}</span>`,
      `<div class="gal-legend">${golTop.map((g, i) => `<span><i style="background:${GAL_SERIES[i]}"></i>${esc(g.nama)}</span>`).join('')}</div><div class="gal-ch sm"><canvas id="galDonut"></canvas></div>`); }
  /* 5 · Area dengan titik tertinggi: beban puncak harian */
  let c5 = galEmpty('Beban puncak harian', 'Data neraca daya belum tersedia.');
  if (BM && BM.perTgl && BM.perTgl.length) { const pts = BM.perTgl.filter(p => p.bp != null); const mx = pts.reduce((a, p) => (p.bp > a.bp ? p : a), pts[0]);
    c5 = galCard(`Beban puncak · ${sisMonthLabel(ym)}`, `${fmt.dec(mx.bp, 2)} <small>MW</small>`, `<span class="gd"><b>tertinggi</b>${sisTglLabel(mx.tgl)}</span>`, `<div class="gal-ch"><canvas id="galArea"></canvas></div>`); }
  /* 6 · Bilah perbandingan dua bagian: sub-indikator tercapai vs belum */
  let c6 = galEmpty('Sub-indikator kinerja', 'Data kinerja belum tersedia.');
  if (KS) { const a = KS.tercapai, b = KS.total - KS.tercapai, pa = KS.total ? a / KS.total * 100 : 0;
    c6 = galCard(`Sub-indikator · ${kinMonthName(KM)}`, `${fmt.num(KS.total)} <small>terukur</small>`, KS.prev != null ? galDelta(KS.nko - KS.prev, '', KS.nko >= KS.prev, 'NKO vs bulan lalu') : '',
      `<div class="gal-split"><div class="lbls"><span>${icon('check')} Tercapai</span><span>Di bawah target ${icon('alert')}</span></div><div class="pct"><b>${fmt.pct(pa, 0)}</b><span class="muted">vs</span><b>${fmt.pct(100 - pa, 0)}</b></div><div class="sub"><span>${a}</span><span>${b}</span></div><div class="bar"><i style="width:${pa}%;background:${C.green}"></i><i style="width:${100 - pa}%;background:${C.amber}"></i></div></div>`); }
  /* 7 · Radar: NKO per ULP, bulan ini vs bulan lalu */
  const c7 = KR.length >= 3 ? galCard('NKO per ULP', `<span class="gal-legend"><span><i style="background:${C.primary}"></i>${esc(kinMonthName(KM))}</span>${KR0.length ? `<span><i style="background:${C.green}"></i>${esc(kinMonthName(KM - 1))}</span>` : ''}</span>`, '', `<div class="gal-ch lg"><canvas id="galRadar"></canvas></div>`, 'wide') : galEmpty('NKO per ULP', 'Data kinerja ULP belum tersedia.');
  /* 8 · Peringkat dengan avatar & delta */
  const c8 = KR.length ? galCard('Peringkat NKO ULP', `<span class="gal-legend"><span>Unit</span><span>NKO</span></span>`, '',
    `<div class="gal-top">${KR.map((r, i) => { const p = KR0.find(x => x.key === r.key), d = p ? r.nko - p.nko : null; return `<div class="r"><span class="av" style="background:${GAL_SERIES[i % GAL_SERIES.length]}">${esc(ulpName(r.label).slice(0, 2).toUpperCase())}</span><span class="t"><b>${esc(r.label)}</b><span>${r.nko >= 100 ? 'tercapai' : 'di bawah target'} · peringkat ${i + 1}</span></span>${d != null ? `<span class="d ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${fmt.dec(d, 2)}</span>` : ''}<b class="v">${fmt.dec(r.nko, 2)}</b></div>`; }).join('')}</div>`, 'wide') : galEmpty('Peringkat NKO ULP', 'Data kinerja belum tersedia.');
  /* 9 · Batang berkelompok: nilai AI vs terbayar per fungsi */
  const c9 = AI && AI.fungsi.length ? galCard('Anggaran investasi per fungsi', `<span class="gal-legend"><span><i style="background:${C.primary}"></i>Nilai AI</span><span><i style="background:${C.green}"></i>Terbayar</span></span>`, '', `<div class="gal-ch lg"><canvas id="galGroup"></canvas></div>`, 'wide') : galEmpty('Anggaran investasi per fungsi', 'Data LKAI belum tersedia.');

  root.innerHTML = `${pageHead('Galeri Grafik', 'Contoh gaya kartu dan grafik mengikuti referensi, diisi data riil modul MATA. Pilih gaya yang ingin dipakai di dashboard atau modul.', '')}
    <div class="gal-grid">${c1}${c2}${c3}${c4}${c5}${c6}</div>
    <div class="gal-grid g3">${c7}${c8}${c9}</div>`;

  /* ---- grafik ---- */
  const $c = id => root.querySelector('#' + id);
  if ($c('galGauge')) mkChart($c('galGauge'), { type: 'doughnut', data: { labels: ['Berlistrik PLN', 'Sisa'], datasets: [{ data: [RS.rdbPln, 100 - RS.rdbPln], backgroundColor: [C.primary, C.track], borderWidth: 0, borderRadius: [12, 0], hoverOffset: 0 }] },
    options: { cutout: '78%', rotation: -90, circumference: 180, responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${fmt.pct(c.parsed)}` } } } } });
  if ($c('galBar')) { const mx = Math.max(...jual); mkChart($c('galBar'), { type: 'bar', data: { labels: GAL_MON, datasets: [{ data: jual.map(v => v / 1e6), backgroundColor: jual.map((v, i) => i === NM ? C.green : v === mx ? C.green : hexA(C.green, .35)), borderRadius: 5, borderSkipped: false, maxBarThickness: 18 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { title: c => `${NIA_BULAN[c[0].dataIndex]}`, label: c => ` ${fmt.dec(c.parsed.y, 2)} GWh` } } }, scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, font: { size: 10 } } }), y: { display: false, beginAtZero: true } } } }); }
  if ($c('galDonut')) mkChart($c('galDonut'), { type: 'doughnut', data: { labels: golTop.map(g => g.nama), datasets: [{ data: golTop.map(g => g.plg), backgroundColor: golTop.map((g, i) => GAL_SERIES[i]), borderWidth: 2, borderColor: C.card, hoverOffset: 6 }] },
    options: { cutout: '62%', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${fmt.num(c.parsed)} plg` } } } } });
  if ($c('galArea')) { const pts = BM.perTgl.filter(p => p.bp != null), mxI = pts.reduce((a, p, i) => (p.bp > pts[a].bp ? i : a), 0);
    mkChart($c('galArea'), { type: 'line', data: { labels: pts.map(p => Number(p.tgl.slice(8, 10))), datasets: [{ data: pts.map(p => p.bp), borderColor: C.primary, backgroundColor: gradient(C.primary, .35), fill: true, tension: .35, borderWidth: 2.2, pointRadius: pts.map((p, i) => i === mxI ? 5 : 0), pointBackgroundColor: C.card, pointBorderColor: C.primary, pointBorderWidth: 2.5, pointHoverRadius: 5 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { title: c => sisTglLabel(pts[c[0].dataIndex].tgl), label: c => ` BP ${fmt.dec(c.parsed.y, 2)} MW` } } }, scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, font: { size: 10 }, maxTicksLimit: 8 } }), y: { display: false } } } }); }
  if ($c('galRadar')) mkChart($c('galRadar'), { type: 'radar', data: { labels: KR.map(r => ulpName(r.label)), datasets: [{ label: kinMonthName(KM), data: KR.map(r => r.nko), borderColor: C.primary, backgroundColor: hexA(C.primary, .18), pointBackgroundColor: C.primary, pointBorderColor: C.card, pointRadius: 4, borderWidth: 2 },
    ...(KR0.length ? [{ label: kinMonthName(KM - 1), data: KR.map(r => { const p = KR0.find(x => x.key === r.key); return p ? p.nko : null; }), borderColor: C.green, backgroundColor: hexA(C.green, .14), pointBackgroundColor: C.green, pointBorderColor: C.card, pointRadius: 4, borderWidth: 2 }] : [])] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.r, 2)}` } } }, scales: { r: { suggestedMin: 95, suggestedMax: 110, ticks: { display: false, stepSize: 5 }, grid: { color: C.grid }, angleLines: { color: C.grid }, pointLabels: { color: C.ink, font: { size: 11, weight: '600' } } } } } });
  if ($c('galGroup')) { const F = AI.fungsi; mkChart($c('galGroup'), { type: 'bar', data: { labels: F.map(f => String(f.nama).split(' ')), datasets: [barDs('Nilai AI', F.map(f => f.nilaiAI / 1e9), C.primary, { maxBarThickness: 22 }), barDs('Terbayar', F.map(f => f.terbayar / 1e9), C.green, { maxBarThickness: 22 })] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.rp(c.parsed.y * 1e9)}` } } }, scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, autoSkip: false, font: { size: 10 } } }), y: scaleY(v => `${fmt.dec(v, 0)} M`) } } }); }
  const re = () => { if (typeof routeKey === 'function' && routeKey() === 'galeri') navigate({ soft: true }); };
  const evs = ['lisdesrdb:update', 'sistem:update', 'niaga:update', 'kinerja:update', 'master:update'];
  evs.forEach(ev => document.addEventListener(ev, re));
  return { teardown: () => evs.forEach(ev => document.removeEventListener(ev, re)) };
}
