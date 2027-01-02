/* ============================================================
   MATA — Halaman modul
   Dashboard · Anggaran · Lisdes · Pantau Padam · Kinerja · Material MDU
   ============================================================ */
'use strict';

Object.assign(BADGE, { 'Berlangsung': 'bg-red', 'Temporer': 'bg-amber', 'Permanen': 'bg-blue' });
/* Dengarkan pembaruan live: render ulang halaman tanpa menggulir ke atas */
function liveListener() {
  const onUpd = e => { if (!e.detail || e.detail.changed || e.type === 'live:error') navigate({ soft: true }); else { const t = $('#liveSyncTime'); if (t) t.textContent = fmt.time(LIVE.lastSync); } };
  document.addEventListener('live:update', onUpd); document.addEventListener('live:error', onUpd);
  return () => { document.removeEventListener('live:update', onUpd); document.removeEventListener('live:error', onUpd); };
}
const liveHarian7 = () => { if (!isLive()) return null; const tgl = liveTanggal(); const days = Array.from({ length: 7 }, (_, i) => shiftDate(tgl, i - 6)); return days.map(d => LIVE.range.filter(o => isoDate(o.mulai) === d).length); };

/* ======================= DASHBOARD ======================= */
let dashMapLayer = 'unit';
function pageDashboard(root) {
  const Y = AI_Y(), aiOk = aiHas(); const AI = aiTotals(), AT = AI.T;
  kinEnsureYear(); const kinOk = kinHas();
  const KU = kinOk ? kinUnit('up3') : null, KM = kinOk ? KU.nko.length - 1 : 0, KS = kinOk ? kinSummary(KU, KM) : null, KR = kinOk ? kinRanking(KM).filter(r => !r.isUP3) : [];
  const kFind = no => (kinOk ? KU.kpi.find(k => k.no === no) : null);
  const active = activeOutages();
  const terdampak = active.reduce((s, o) => s + (o.pelanggan || 0), 0);
  const live = isLive();
  const realPct = aiPct(AT.terbayar, AT.nilaiAKI);
  const rdbOk = typeof RDB !== 'undefined' && RDB.base && rdbHasYear(); const RS = rdbOk ? rdbSummary() : null, RSp = rdbOk ? rdbPrev() : null, RS0 = rdbOk && RSp ? rdbSummary(RSp.key) : RS, RL = rdbOk ? rdbLatest() : null;
  const saidi = kFind('3a'), saifi = kFind('3b'), susut = kFind('2');
  const ND = typeof niaData === 'function' ? niaData() : null, NMs = ND ? niaMonths() : [], NM = NMs.length ? NMs[NMs.length - 1] : null;
  const NT = ND && NM != null ? niaTotal('UP3 MASOHI', NM) : null, NY = NT ? niaYoy('jual', 'UP3 MASOHI') : null, NTb = NT ? niaSeri('plg', 'bulanan', 'UP3 MASOHI') : null;
  if (typeof niaLiveFetch === 'function') niaLiveFetch();
  // Sistem: neraca daya & HOP BBM (Google Sheets via sistem-data.js)
  let SN = { tgl: null, rows: [] }, SH = { tgl: null, rows: [] };
  try { if (typeof sisNeraca === 'function') { sisLiveFetch(); if (sisHasYear()) { SN = sisNeraca(null); SH = sisHop(null); } } } catch (e) { /* modul sistem tidak tersedia */ }
  const SS = SN.rows.length ? sisNeracaSummary(SN) : null, SHS = SH.rows.length ? sisHopSummary(SH) : null;
  const sisLiveOk = typeof SIS !== 'undefined' && (SIS.live.status === 'ok' || SIS.live.status === 'cache' || SIS.live.status === 'partial');
  const sisWatch = SS ? SN.rows.filter(r => r.status !== 'Aman').sort((a, b) => (a.cad || 0) - (b.cad || 0)).slice(0, 5) : [];
  const sisTop = SS && !sisWatch.length ? [...SN.rows].sort((a, b) => (b.bp || 0) - (a.bp || 0)).slice(0, 5) : [];
  const hopLow = SHS ? SH.rows.filter(r => r.hop != null).slice(0, 5) : [];
  const sess = AUTH.session(), sessRole = sess && AUTH.roleOf(sess.role);
  const who = { name: (sess && sess.name) || 'Manajer Wilayah', role: sessRole ? sessRole.label : (sess && sess.role) || 'Pengguna' };

  root.innerHTML = `
    ${pageHead(`${greeting()}, ${esc(who.name)}`, `Anda masuk sebagai <b>${esc(who.role)}</b>. Berikut ringkasan aktivitas UP3 Masohi yang terintegrasi dan aktual hari ini.`, `<button class="btn btn-outline" type="button" data-action="lapor-padam">${icon('plus')} Lapor Gangguan</button>`)}
${(() => { const acts = typeof notifItems === 'function' ? notifItems() : []; const src = 'Pantau Padam, Neraca Daya, HOP BBM, Kinerja, dan Lisdes'; return `
    <section class="card act-card${acts.length ? ` act-hero sev-${acts[0].sev || 'info'}` : ''}">
      ${cardHead(acts.length ? `<span class="act-cnt">${acts.length}</span>Perlu tindakan hari ini` : 'Perlu tindakan hari ini', acts.length ? `${acts.length} hal dari ${src}, diurutkan dari yang paling mendesak. Klik untuk membuka modulnya.` : `Dicek dari ${src}.`)}
      ${acts.length ? (() => { const top = acts[0], rest = acts.slice(1, 7); return `<div class="act-split${rest.length ? '' : ' solo'}">
        <a class="act-top sev-${top.sev || 'info'}" href="${top.h}"><span class="act-tag"><i></i>Paling mendesak</span><span class="act-top-row"><span class="ranked-thumb">${icon(top.ic)}</span><span class="ranked-text"><b>${esc(top.t)}</b><span>${esc(top.s)}</span></span></span><span class="act-cta">${notifCta(top.h)} ${icon('arrowRight')}</span></a>
        ${rest.length ? `<div class="act-list">${rest.map(i => `<a class="act-item sev-${i.sev || 'info'}" href="${i.h}"><span class="ranked-thumb ${i.c}">${icon(i.ic)}</span><span class="ranked-text"><b>${esc(i.t)}</b><span><span class="act-sev">${esc(i.lab || 'Info')}</span>${esc(i.s)}</span></span>${icon('arrowRight', 'chev')}</a>`).join('')}${acts.length > 7 ? `<p class="small muted act-more">${acts.length - 7} hal lain ada di Notifikasi (ikon lonceng).</p>` : ''}</div>` : ''}
      </div>`; })()
        : `<div class="act-ok">${icon('check')}<div><b>Tidak ada yang perlu ditangani.</b><span>Tidak ada padam aktif yang lama, semua sistem dalam status normal, dan indikator kinerja dalam target.</span></div></div>`}
    </section>
    <div class="grid grid-4">
      ${aiOk ? kpiCard({ icon: 'wallet', color: 'primary', label: 'Terbayar Anggaran Investasi', value: fmt.rp(AT.terbayar), delta: { val: fmt.pct(realPct), good: realPct >= 75, label: 'dari AKI ' + fmt.rp(AT.nilaiAKI) }, spark: AI.fungsi.map(f => f.terbayar / M) }) : kpiCard({ icon: 'wallet', color: 'primary', label: 'Terbayar Anggaran Investasi', value: '–', delta: { val: `belum ada data ${Y}`, good: false, label: 'impor LKAI di modul Anggaran' } })}
      ${rdbOk ? kpiCard({ icon: 'home', color: 'green', label: 'Rasio Desa Berlistrik PLN', value: fmt.pct(RS.rdbPln), delta: { val: `${RS.rdbPln - RS0.rdbPln >= 0 ? '+' : ''}${fmt.dec(RS.rdbPln - RS0.rdbPln, 2)} pp`, good: RS.rdbPln >= RS0.rdbPln, label: `${RS.P}/${RS.total} desa · ${RL.label}` }, spark: rdbTrend().slice(-16).map(t => t.rdbPln) }) : kpiCard({ icon: 'home', color: 'green', label: 'Rasio Desa Berlistrik PLN', value: '–', delta: { val: typeof RDB !== 'undefined' && RDB.error ? 'koneksi bermasalah' : 'memuat…', good: false, label: 'sumber Lisdes Monitor UP3 Masohi' } })}
      ${kpiCard({ icon: 'zapOff', color: 'red', label: 'Padam Berlangsung · Live', value: fmt.num(active.length), unit: 'gangguan', delta: { val: `${fmt.num(LIVE.list.length)} ${liveIsRange() ? 'dalam periode' : 'hari ini'}`, good: active.length === 0, label: liveAuthed() ? (LIVE.lastSync ? `UP3 Masohi · ${fmt.time(LIVE.lastSync)}` : 'menyinkronkan…') : 'belum masuk' }, spark: liveHarian7() })}
      ${kinOk ? kpiCard({ icon: 'activity', color: KS.nko >= 100 ? 'green' : 'amber', label: 'NKO UP3 Masohi', value: fmt.dec(KS.nko, 2), unit: '/ 110', delta: KS.prev != null ? { val: `${KS.nko - KS.prev >= 0 ? '+' : ''}${fmt.dec(KS.nko - KS.prev, 2)}`, good: KS.nko >= KS.prev, label: `vs ${kinMonthName(KM - 1)}` } : null, spark: KU.nko }) : kpiCard({ icon: 'activity', color: 'amber', label: 'NKO UP3 Masohi', value: '–', unit: '/ 110', delta: { val: `belum ada data ${Y}`, good: false, label: 'unggah Excel di modul Kinerja' } })}
    </div>`; })()}

    <section class="card">
      ${cardHead('Peta Pulau Seram · wilayah kerja UP3 Masohi', '5 ULP · 26 kantor pelayanan · 26 sistem kelistrikan · desa & dusun belum berlistrik (Lisdes Monitor)', `<div class="seg seg-map" id="dashSeg" role="group" aria-label="Lapisan peta"><button type="button" data-lay="unit">Unit (ULP &amp; KP)</button><button type="button" data-lay="sistem">Sistem kelistrikan</button><button type="button" data-lay="desa">Desa belum berlistrik</button></div>`)}
      <div id="dashMap" class="kin-map seram-map" role="region" aria-label="Peta Pulau Seram wilayah kerja UP3 Masohi"></div>
      <div class="seram-legend" id="dashMapLegend"></div>
    </section>

    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead(`Anggaran Investasi ${Y} per Fungsi`, aiOk ? `Nilai AI, terkontrak, terbayar, dan lanjutan ke ${aiNextYear()} · Rp Miliar · ${esc(aiBase().unit)}` : `Tahun ${Y}`, `<a class="btn btn-ghost btn-sm" href="#/anggaran">Ringkasan Anggaran</a>`)}
        ${aiOk ? `
        <div class="legend-inline" style="margin-bottom:10px"><span><i style="background:${C.primaryLight}"></i>Nilai AI</span><span><i style="background:${C.primary}"></i>Terkontrak</span><span><i style="background:${C.green}"></i>Terbayar</span><span><i style="background:${C.amber}"></i>Lanjutan 2027</span></div>
        <div class="chart-box h-260"><canvas id="chDashAI" role="img" aria-label="Grafik anggaran investasi per fungsi"></canvas></div>
        <div class="stat-strip">
          <div><span class="ico">${icon('layers')}</span><div><small>Nilai AI</small><b>${fmt.rp(AT.nilaiAI)}</b></div></div>
          <div><span class="ico">${icon('flag')}</span><div><small>Terkontrak</small><b>${fmt.rp(AT.terkontrak)} · ${fmt.pct(aiPct(AT.terkontrak, AT.nilaiAI), 0)}</b></div></div>
          <div><span class="ico">${icon('wallet')}</span><div><small>Nilai AKI</small><b>${fmt.rp(AT.nilaiAKI)}</b></div></div>
          <div><span class="ico">${icon('check')}</span><div><small>Terbayar</small><b>${fmt.rp(AT.terbayar)} · ${fmt.pct(realPct, 0)}</b></div></div>
        </div>
        ` : yearEmptyInline('anggaran investasi', aiYearPick(), 'Impor LKAI tahun ini di modul Anggaran.')}
      </section>
      <section class="card">
        ${cardHead('Rasio Desa Berlistrik', rdbOk ? `Sumber: Lisdes Monitor UP3 Masohi · ${esc(RL.label)}` : 'Sumber: Lisdes Monitor UP3 Masohi', `<a class="btn btn-ghost btn-sm" href="#/lisdes?view=rdb">Lihat Lisdes</a>`)}
        ${rdbOk ? rdbDashTiles(RS) + rdbDashTarget() : typeof RDB !== 'undefined' && RDB.base ? yearEmptyInline('Lisdes (rasio desa berlistrik)', rdbYearPick(), 'Lisdes Monitor belum memiliki periode laporan tahun ini.') : `<div class="empty">${typeof RDB !== 'undefined' && RDB.error ? 'Koneksi Lisdes Monitor bermasalah. ' + esc(RDB.error) : 'Memuat data desa berlistrik dari Lisdes Monitor…'}</div>`}
      </section>
    </div>

    <div class="grid grid-2">
      <section class="card">
        ${cardHead(SS && sisLiveOk ? 'Sistem · Neraca Daya · Live' : 'Sistem · Neraca Daya', SS ? `${SS.n} sistem kelistrikan · beban puncak malam ${esc(sisTglLabel(SN.tgl))}` : 'Sumber: Google Sheets monitoring beban puncak', `<a class="btn btn-ghost btn-sm" href="#/sistem?view=neraca">Lihat Sistem</a>`)}
        ${SS ? `<div class="status-tiles" style="margin-top:0">
          <div class="status-tile"><span class="pct c-muted">DP ${fmt.dec(SS.dp, 2)}</span><b>${fmt.dec(SS.dm, 2)}</b><small>Daya mampu (MW)</small></div>
          <div class="status-tile"><span class="pct ${SS.bebanPct >= 90 ? 'c-red' : SS.bebanPct >= 80 ? 'c-amber' : 'c-green'}">${fmt.pct(SS.bebanPct, 0)} dari DM</span><b>${fmt.dec(SS.bp, 2)}</b><small>Beban puncak (MW)</small></div>
          <div class="status-tile"><span class="pct ${SS.cad > 0 ? 'c-green' : 'c-red'}">cadangan</span><b>${fmt.dec(SS.cad, 2)}</b><small>CAD = DM − BP (MW)</small></div>
          <div class="status-tile"><span class="pct ${SS.Defisit ? 'c-red' : SS.Siaga ? 'c-amber' : 'c-green'}">${SS.Siaga} siaga · ${SS.Defisit} defisit</span><b>${SS.Aman}</b><small>Sistem aman</small></div>
        </div>
        <div class="small muted" style="margin:14px 0 8px"><b>${sisWatch.length ? `${sisWatch.length} sistem perlu perhatian` : 'Semua sistem aman · 5 beban puncak terbesar'}</b></div>
        <div class="ranked">${(sisWatch.length ? sisWatch : sisTop).map((r, k) => { const beban = r.dm ? (r.bp || 0) / r.dm * 100 : 0, col = (SIS_STATUS[r.status] || {}).color || C.muted; return `<div class="ranked-item"><span class="rank ${k < 3 ? 'rank-' + (k + 1) : 'rank-n'}">${k + 1}</span><div class="ranked-text"><b>${esc(r.sistem)}</b><span>${esc(r.ulp || '–')} · DM ${fmt.dec(r.dm, 2)} · BP ${fmt.dec(r.bp, 2)} MW · ${progressRow(beban, col)}</span></div><span class="ranked-val" style="color:${ink(col)}">${esc(r.status)}<br><span class="small muted">CAD ${fmt.dec(r.cad, 2)}</span></span></div>`; }).join('')}</div>` : `${typeof SIS !== 'undefined' && SIS.live.status === 'loading' ? '<div class="empty">Memuat neraca daya dari Google Sheets…</div>' : !sisHasYear() ? yearEmptyInline('neraca daya', sisYearPick(), 'Belum ada rekap neraca tahun ini di Google Sheets.') : `<div class="empty">Belum ada data neraca daya tahun ${Y}.</div>`}`}
      </section>
      <section class="card">
        ${cardHead(SHS && sisLiveOk ? 'Sistem · HOP BBM · Live' : 'Sistem · HOP BBM', SHS ? `${SHS.n} pembangkit · stock ${fmt.dec(SHS.stock, 1)} KL · pemakaian ${fmt.dec(SHS.avg, 1)} KL/hari · ${esc(sisTglLabel(SH.tgl))}` : 'Hari operasi persediaan BBM pembangkit', `<a class="btn btn-ghost btn-sm" href="#/sistem?view=hop">Lihat HOP</a>`)}
        ${SHS ? `<div class="status-tiles" style="margin-top:0">${SIS_HOP_AMBANG.map(a => `<div class="status-tile"><span class="pct" style="color:${ink(a.color)}">${fmt.pct(SHS[a.id] / (SHS.n || 1) * 100, 0)}</span><b>${SHS[a.id]}</b><small>${esc(a.id)} · ${esc(a.hint)}</small></div>`).join('')}</div>
        <div class="small muted" style="margin:14px 0 8px"><b>HOP terendah</b> · HOP agregat UP3 ${SHS.hopAgregat != null ? fmt.dec(SHS.hopAgregat, 1) : '–'} hari · tangki terisi ${fmt.pct(SHS.isiPct, 0)}</div>
        <div class="ranked">${hopLow.map((r, k) => `<div class="ranked-item"><span class="rank ${k < 3 ? 'rank-' + (k + 1) : 'rank-n'}">${k + 1}</span><div class="ranked-text"><b>${esc(r.pembangkit)}</b><span>stock ${fmt.dec(r.stock, 1)} KL · ${fmt.dec(r.avg, 2)} KL/hari · ${progressRow(r.isiPct || 0, r.stColor)}</span></div><span class="ranked-val" style="color:${ink(r.stColor)}">${fmt.num(r.hop)} hari<br><span class="small muted">${esc(r.status || '–')}</span></span></div>`).join('')}</div>` : `${typeof SIS !== 'undefined' && SIS.live.status === 'loading' ? '<div class="empty">Memuat data HOP dari Google Sheets…</div>' : !sisHasYear() ? yearEmptyInline('HOP BBM', sisYearPick(), 'Belum ada rekap HOP tahun ini di Google Sheets.') : `<div class="empty">Belum ada data HOP tahun ${Y} (tab HOP Masohi BBM ${Y} belum terisi).</div>`}`}
      </section>
    </div>

    <section class="card">
      ${cardHead(NT ? 'Niaga & Pelanggan · Live' : 'Niaga & Pelanggan', NT ? `Posisi ${esc(niaMonthLabel(NM))} · UP3 Masohi · Laporan 309 dari Google Sheets (tab RAW 309 DOWNLOAD)` : 'Sumber: Google Sheets Laporan 309 UP3 Masohi (tab RAW 309 DOWNLOAD)', `<a class="btn btn-ghost btn-sm" href="#/niaga?view=ringkasan">Lihat Niaga</a>`)}
      ${NT ? `<div class="grid grid-4-8">
        <div class="status-tiles nia-tiles">
          <div class="status-tile"><span class="pct ${NTb[NM] >= 0 ? 'c-green' : 'c-red'}">${NTb[NM] >= 0 ? '+' : ''}${fmt.num(NTb[NM])} plg</span><b>${fmt.num(NT.plg)}</b><small>Pelanggan</small></div>
          <div class="status-tile"><span class="pct c-muted">${fmt.num(NT.vaplg)} VA/plg</span><b>${fmt.dec(NT.va / 1e6, 2)}</b><small>Daya tersambung (MVA)</small></div>
          <div class="status-tile"><span class="pct ${NY[niaYear()][NM] >= NY[niaYear() - 1][NM] ? 'c-green' : 'c-red'}">${niaPctTxt(niaPct(NY[niaYear()][NM], NY[niaYear() - 1][NM]))} YoY</span><b>${fmt.dec(NT.kwh / 1e6, 2)}</b><small>Penjualan bulan (GWh)</small></div>
          <div class="status-tile"><span class="pct c-muted">Rp ${fmt.num(NT.rpkwh)}/kWh</span><b>${fmt.rp(NT.rp)}</b><small>Pendapatan bulan</small></div>
        </div>
        <div class="chart-box h-200"><canvas id="chDashNia" role="img" aria-label="Penjualan bulanan ${niaYear()} vs ${niaYear() - 1}"></canvas></div>
      </div>` : `${typeof NIA !== 'undefined' && NIA.live.status === 'error' ? '<div class="empty">Data niaga belum dapat ditarik: ' + esc(NIA.live.error) + '</div>' : typeof NIA !== 'undefined' && (NIA.live.status === 'ok' || NIA.live.status === 'cache') && !niaYearPick().has ? yearEmptyInline('niaga', niaYearPick(), 'Laporan 309 belum memuat tahun ini.') : '<div class="empty">Memuat data niaga dari Google Sheets…</div>'}`}
    </section>

    <div class="grid grid-2">
      <section class="card">
        ${cardHead(live ? 'Padam Berlangsung · Live' : 'Padam Aktif Terbaru', live ? 'Sumber: Pantau Padam UP3 Masohi' : '', `<a class="btn btn-ghost btn-sm" href="#/padam">Lihat Semua</a>`)}
        ${active.length ? `<div class="ranked">${active.slice(0, 5).map((o, i) => `<div class="ranked-item"><span class="rank ${i < 3 ? 'rank-' + (i + 1) : 'rank-n'}">${i + 1}</span><span class="ranked-thumb ${o.status === 'Penanganan' ? 'bg-orange' : 'bg-amber'}">${icon('zapOff')}</span><div class="ranked-text"><b>${esc(o.penyulang)}</b><span>${esc(o.unit)} · ${o.pelanggan ? fmt.num(o.pelanggan) + ' plg' : esc(o.penyebab)}</span></div><span class="ranked-val" data-dur="${o.id}">${fmt.dur(outageDuration(o))}</span></div>`).join('')}</div>` : `<div class="empty">${live && !liveAuthed() ? 'Masuk ke sumber live di menu Pantau Padam.' : live && !LIVE.lastSync ? 'Menyinkronkan data live…' : 'Tidak ada padam berlangsung. Semua penyulang normal.'}</div>`}
      </section>
      <section class="card">
        ${cardHead('Insight Kinerja', '', '', 'bulb')}
        ${kinOk ? `
        <div class="insight-grid">
          <div><small>SAIDI (${esc(kinMonthName(KM))})</small><b>${kinVal(saidi.realisasi[KM])} <span class="small ${saidi.pencapaian[KM] >= 100 ? 'c-green' : 'c-red'}">target ${kinVal(saidi.target[KM])}</span></b></div>
          <div><small>SAIFI (${esc(kinMonthName(KM))})</small><b>${kinVal(saifi.realisasi[KM])} <span class="small ${saifi.pencapaian[KM] >= 100 ? 'c-green' : 'c-red'}">target ${kinVal(saifi.target[KM])}</span></b></div>
          <div><small>Susut Distribusi</small><b class="${susut.pencapaian[KM] >= 100 ? 'c-green' : 'c-red'}">${kinVal(susut.realisasi[KM], '%')}</b><span class="small muted">target ${kinVal(susut.target[KM], '%')}</span></div>
          <div><small>ULP Terbaik</small><b>${esc(KR[0].label)}</b><span class="small muted">NKO ${fmt.dec(KR[0].nko, 2)}</span></div>
        </div>
        <div class="insight-foot">${KS.tercapai}/${KS.total} sub-indikator tercapai. ${KS.worst ? `Fokus: ${esc(KS.worst.name.replace(/\s*\(.*?\)/g, ''))} (${fmt.pct(KS.worst.pencapaian[KM])}).` : ''} <a href="#/kinerja">Lihat Kinerja</a></div>
        ` : yearEmptyInline('kinerja', kinYearPick(), 'Unggah Excel kinerja tahun ini di modul Kinerja.')}
      </section>
    </div>
    ${typeof risDashHtml === 'function' ? risDashHtml() : ''}`;

  // charts
  if (aiOk) mkChart($('#chDashAI'), { type: 'bar', data: { labels: AI.fungsi.map(f => f.nama), datasets: [barDs('Nilai AI', AI.fungsi.map(f => +(f.nilaiAI / M).toFixed(2)), C.primaryLight), barDs('Terkontrak', AI.fungsi.map(f => +(f.terkontrak / M).toFixed(2)), C.primary), barDs('Terbayar', AI.fungsi.map(f => +(f.terbayar / M).toFixed(2)), C.green), barDs('Lanjutan 2027', AI.fungsi.map(f => +(f.lanjutan2027 / M).toFixed(2)), C.amber)] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.rp(c.parsed.y * M)}` } } }, scales: { x: scaleX(), y: scaleY(v => v + ' M') } } });
  if (NT) { const b25 = niaBulananDariKumulatif(NY[niaYear() - 1]), b26 = niaSeri('jual', 'bulanan', 'UP3 MASOHI'); mkChart($('#chDashNia'), { type: 'bar', data: { labels: MONTHS, datasets: [barDs(String(niaYear() - 1), b25.map(v => +v.toFixed(2)), C.primaryLight), barDs(String(niaYear()), b26.map((v, i) => NMs.includes(i) ? +(v / 1e6).toFixed(2) : null), C.primary)] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.y, 2)} GWh` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.dec(v, 0) + ' GWh') } } }); }
  const dashMap = typeof seramMap === 'function' ? seramMap('dashMap', { legend: 'dashMapLegend', seg: 'dashSeg', layer: dashMapLayer, tiles: mataTiles, onLayer: l => { dashMapLayer = l; } }) : null; // lapisan terakhir dipertahankan saat dashboard digambar ulang oleh pembaruan live
  const tick = setInterval(() => $$('[data-dur]').forEach(el => { const o = LIVE.list.find(x => x.id === el.dataset.dur); if (o) el.textContent = fmt.dur(outageDuration(o)); }), 30000);
  const offLive = live ? liveListener() : () => {};
  const offLis = typeof LIS !== 'undefined' ? lisdesListener() : () => {};
  const offKin = kinerjaListener();
  const offNia = typeof niagaListener === 'function' ? niagaListener() : () => {};
  const offSis = typeof sistemListener === 'function' ? sistemListener() : () => {};
  const offRis = typeof risikoListener === 'function' ? risikoListener() : () => {};
  return { teardown: () => { clearInterval(tick); if (dashMap) dashMap.destroy(); offLive(); offLis(); offKin(); offNia(); offSis(); offRis(); }, export: () => ({ name: 'Ringkasan-Dashboard', headers: ['Indikator', 'Nilai'], rows: [['Tahun filter', Y], ...(SS ? [['Daya mampu total (MW) ' + sisTglLabel(SN.tgl), SS.dm], ['Beban puncak total (MW)', SS.bp], ['Cadangan daya (MW)', SS.cad], ['Sistem siaga/defisit', SS.Siaga + SS.Defisit]] : []), ...(SHS ? [['Stock BBM total (KL) ' + sisTglLabel(SH.tgl), SHS.stock], ['HOP agregat (hari)', SHS.hopAgregat], ['Pembangkit kritis/defisit', SHS.Kritis + SHS.Defisit]] : []), ...(NT ? [['Pelanggan UP3 Masohi (' + niaMonthLabel(NM) + ')', NT.plg], ['Penjualan bulan (kWh)', NT.kwh], ['Pendapatan bulan (Rp)', NT.rp]] : []), ...(rdbOk ? [['Rasio Desa Berlistrik PLN (' + RL.label + ')', fmt.pct(RS.rdbPln)], ['Desa Belum Berlistrik', RS.B]] : []), ['Terbayar Anggaran Investasi', fmt.rp(AT.terbayar)], ['Nilai AKI', fmt.rp(AT.nilaiAKI)], ['Padam Aktif', active.length], ['Pelanggan Terdampak', terdampak], ['NKO UP3 Masohi', KS.nko]] }) };
}

/* ======================= ANGGARAN ======================= */
let angView = 'ringkasan'; // ringkasan | ai | ao
/* Filter fungsi di halaman Anggaran Investasi: Pemasaran, atau Dalefi (Keandalan & Efisiensi, termasuk Peningkatan Keandalan Jaringan) */
const AI_FGRP = {
  all: { label: 'Semua Fungsi', fungsi: null },
  pemasaran: { label: 'Pemasaran', fungsi: ['Pemasaran'] },
  dalefi: { label: 'Dalefi (Keandalan & Efisiensi)', fungsi: ['Keandalan', 'Efisiensi', 'Peningkatan Keandalan Jaringan'] },
};
let aiFgrp = 'all';
const aiFgrpMatch = f => aiFgrp === 'all' || !AI_FGRP[aiFgrp] || AI_FGRP[aiFgrp].fungsi.includes(f);
const aiFgrpSelect = () => selectHtml('aiFgrp', Object.entries(AI_FGRP).map(([v, g]) => ({ v, label: g.label })), aiFgrp, 'select');
/* Filter tahun anggaran (awalan nomor PRK: 2024.WMMU…, 2025.WMMU…, 2026.WMMU…): satu tahun atau gabungan, mis. "2025,2026" */
let aiTahun = 'all';
const aiPrkTahun = prk => String(prk || '').slice(0, 4);
const aiTahunList = () => aiTahun === 'all' ? null : aiTahun.split(',');
const aiTahunMatch = prk => { const L = aiTahunList(); return !L || L.includes(aiPrkTahun(prk)); };
function aiTahunOpts() { // dari data: 2026 · 2025 & 2026 · 2025 · 2024–2026 · 2024
  const ys = [...new Set(aiPrkAll().map(r => aiPrkTahun(r.prk)))].filter(y => /^\d{4}$/.test(y)).sort().reverse();
  const opts = [{ v: 'all', label: ys.length > 1 ? `Semua Tahun (${ys[ys.length - 1]}–${ys[0]})` : 'Semua Tahun' }];
  ys.forEach((y, i) => {
    if (i === 1) opts.push({ v: ys.slice(0, 2).sort().join(','), label: `${ys[1]} & ${ys[0]}` });
    if (i > 1) opts.push({ v: ys.slice(0, i + 1).sort().join(','), label: `${y}–${ys[0]}` });
    opts.push({ v: y, label: `Tahun ${y}` });
  });
  return opts;
}
const aiTahunLabel = () => (aiTahunOpts().find(o => o.v === aiTahun) || {}).label || aiTahun;
const aiTahunSelect = () => selectHtml('aiTahun', aiTahunOpts(), aiTahun, 'select');
const aiUrl = () => '#/anggaran?view=ai' + (aiFgrp === 'all' ? '' : '&fungsi=' + aiFgrp) + (aiTahun === 'all' ? '' : '&tahun=' + aiTahun);
/* ======================= ANGGARAN INVESTASI (LKAI UP3 Masohi 2026) ======================= */
Object.assign(BADGE, { 'Lanjutan': 'bg-blue', 'Murni': 'bg-purple', 'Luncuran': 'bg-amber', 'Terbayar': 'bg-green', 'Fisik 0%': 'bg-red', 'Fisik 1–25%': 'bg-amber', 'Fisik 26–50%': 'bg-amber', 'Fisik 51–75%': 'bg-blue', 'Fisik 76–99%': 'bg-blue', 'Pemberkasan': 'bg-blue', 'Meluncur 2027': 'bg-amber' });
/* Pilihan progres (label sesuai LKAI) -> nilai internal + persen untuk bar */
const AI_PROG_OPTS = [
  { v: 'Fisik 0%', label: 'Progres Fisik 0%', pct: 0 }, { v: 'Fisik 1–25%', label: 'Progres Fisik 1%-25%', pct: 13 }, { v: 'Fisik 26–50%', label: 'Progres Fisik 26%-50%', pct: 38 },
  { v: 'Fisik 51–75%', label: 'Progres Fisik 51%-75%', pct: 63 }, { v: 'Fisik 76–99%', label: 'Progres Fisik 76%-99%', pct: 88 }, { v: 'Selesai', label: 'Pekerjaan Selesai', pct: 100 },
  { v: 'Pemberkasan', label: 'Proses Pemberkasan', pct: 100 }, { v: 'Terbayar', label: 'Terbayar', pct: 100 }, { v: 'Meluncur 2027', label: 'Meluncur 2027', pct: null },
];
/* Perubahan pengguna (edit/hapus) disimpan di browser; data asli di js/anggaran-ai.js tidak diubah */
const AI_EDIT_KEY = 'wilayah-ai-edit-v1';
let AI_EDIT = (() => { try { const x = JSON.parse(localStorage.getItem(AI_EDIT_KEY)); return x && x.edits ? x : { edits: {}, deleted: [] }; } catch (e) { return { edits: {}, deleted: [] }; } })();
function aiEditSave() { try { localStorage.setItem(AI_EDIT_KEY, JSON.stringify(AI_EDIT)); } catch (e) { /* ignore */ } if (typeof aiSyncChanged === 'function') aiSyncChanged('Edit/hapus pekerjaan Anggaran Investasi'); }
const aiEditCount = () => Object.keys(AI_EDIT.edits).length + AI_EDIT.deleted.length;
const aiLocalCount = () => aiEditCount() + (typeof AI_IMPORT !== 'undefined' && AI_IMPORT ? 1 : 0) + (typeof aiSkkiCount === 'function' ? aiSkkiCount() : 0);
/* Ringkasan per PRK: Nilai AI, No SKKI, Proyeksi dari master (ditimpa unggahan SKKI PDF per PRK); Lanjutan 2027 = Terkontrak − Terbayar (nilai kontrak yang belum terbayar, menjadi luncuran 2027); Terkontrak = Σ nilai kontrak, Nilai AKI = Σ AKI kontrak,
   Terbayar = Σ AKI kontrak berprogres "Terbayar" (dan baris pajak), sehingga mengubah progres pekerjaan menjadi Terbayar langsung menambah Terbayar PRK; Sisa AKI = Nilai AKI − Terbayar,
   Sisa AI = Nilai AI − Terkontrak, Sisa AI (Proyeksi) = Sisa AI − Proyeksi. Terbayar master hanya dipakai bila PRK tidak punya kontrak sama sekali. */
const aiKontrakTerbayar = k => !!k && (k.progres === 'Terbayar' || !!k.pajak);
function aiPrkAll() {
  const K = aiKontrakAll(), sum = {};
  K.forEach(k => { const t = sum[k.prk] || (sum[k.prk] = { nilai: 0, aki: 0, bayar: 0 }); t.nilai += k.nilai || 0; t.aki += k.aki || 0; if (aiKontrakTerbayar(k)) t.bayar += k.aki || 0; });
  const base = aiBase().prk;
  const SK = typeof AI_SKKI !== 'undefined' ? AI_SKKI : {};
  const rows = base.map(p => { const t = sum[p.prk] || { nilai: 0, aki: 0, bayar: 0 }, o = SK[p.prk] || null; const nilaiAI = o && o.nilaiAI != null ? o.nilaiAI : (p.nilaiAI || 0), proyeksi = o && o.proyeksi != null ? o.proyeksi : (p.proyeksi || 0); const terbayar = sum[p.prk] ? t.bayar : (p.terbayar || 0); return { ...p, nilaiAI, terbayar, skki: o && o.skki ? o.skki : (p.skki || ''), skkiFile: o ? o.file || '' : '', skkiTgl: o && o.tanggal ? o.tanggal : (p.skkiTgl || ''), proyeksi, terkontrak: t.nilai, sisaAI: nilaiAI - t.nilai, sisaProyeksi: nilaiAI - t.nilai - proyeksi, nilaiAKI: t.aki, sisaAKI: t.aki - terbayar, lanjutan2027: Math.max(0, t.nilai - terbayar) }; });
  Object.keys(sum).filter(c => !base.some(b => b.prk === c)).sort().forEach(c => { const t = sum[c], k = K.find(x => x.prk === c), o = SK[c] || null; const nilaiAI = o && o.nilaiAI != null ? o.nilaiAI : 0, proyeksi = o && o.proyeksi != null ? o.proyeksi : 0; rows.push({ no: rows.length + 1, status: k.status, prk: c, fungsi: k.fungsi, uraian: '(PRK belum ada di Ringkasan PRK)', skki: o && o.skki ? o.skki : '', skkiFile: o ? o.file || '' : '', skkiTgl: o && o.tanggal ? o.tanggal : '', nilaiAI, proyeksi, terkontrak: t.nilai, sisaAI: nilaiAI - t.nilai, sisaProyeksi: nilaiAI - t.nilai - proyeksi, nilaiAKI: t.aki, terbayar: t.bayar, sisaAKI: t.aki - t.bayar, lanjutan2027: Math.max(0, t.nilai - t.bayar), baru: !nilaiAI }); });
  return rows;
}
function aiKontrakAll() { return aiBase().kontrak.filter(k => !AI_EDIT.deleted.includes(k.id)).map(k => AI_EDIT.edits[k.id] ? { ...k, ...AI_EDIT.edits[k.id], edited: true } : k); }
function aiOpenEdit(k) {
  const rencList = [...new Set(aiBase().kontrak.map(x => x.rencBayar).filter(Boolean))].sort();
  openModal(`
    <div class="modal-head"><h3>Edit Pekerjaan</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <form class="form" id="formAi" novalidate>
      <div class="field"><label for="aiUraian">Uraian pekerjaan</label><input id="aiUraian" name="uraian" value="${esc(k.uraian)}" required><div class="error">Uraian wajib diisi.</div><div class="hint">PRK ${esc(k.prk)} · ${esc(k.kontrak || 'tanpa nomor kontrak')} · ${esc(k.status)}</div></div>
      <div class="field"><label for="aiPelaksana">Pelaksana</label><input id="aiPelaksana" name="pelaksana" value="${esc(k.pelaksana)}" placeholder="cth. PT NIAR INDAH PERSADA"></div>
      <div class="form-row">
        <div class="field"><label for="aiNilai">Nilai kontrak (Rp)</label><input id="aiNilai" name="nilai" type="number" min="0" step="1" value="${k.nilai || ''}" placeholder="0"><div class="error">Nilai harus angka ≥ 0.</div></div>
        <div class="field"><label for="aiAki">AKI (Rp)</label><input id="aiAki" name="aki" type="number" min="0" step="1" value="${k.aki || ''}" placeholder="0"><div class="error">AKI harus angka ≥ 0.</div><div class="hint">Nilai yang dibayar. Bila progres <b>Terbayar</b> dan AKI kosong, AKI otomatis = nilai kontrak dan masuk ke kolom Terbayar PRK.</div></div>
      </div>
      <div class="form-row">
        <div class="field"><label for="aiProgres">Progres</label><select id="aiProgres" name="progres">${AI_PROG_OPTS.map(o => `<option value="${esc(o.v)}"${o.v === k.progres ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}${AI_PROG_OPTS.some(o => o.v === k.progres) ? '' : `<option value="${esc(k.progres)}" selected>${esc(k.progres)}</option>`}</select></div>
        <div class="field"><label for="aiRenc">Rencana bayar</label><input id="aiRenc" name="rencBayar" list="aiRencList" value="${esc(k.rencBayar)}" placeholder="cth. September"><datalist id="aiRencList">${rencList.map(r => `<option value="${esc(r)}">`).join('')}</datalist></div>
      </div>
      <div class="modal-foot" style="justify-content:space-between"><button class="btn btn-danger" type="button" id="aiDelBtn">${icon('trash')} Hapus</button><div class="row"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-primary" type="submit">${icon('check')} Simpan</button></div></div>
    </form>`, root => {
    root.querySelector('#formAi').addEventListener('submit', e => {
      e.preventDefault(); const f = e.target; let ok = true;
      const chk = (name, bad) => { f[name].closest('.field').classList.toggle('invalid', bad); ok = ok && !bad; };
      chk('uraian', !f.uraian.value.trim()); chk('nilai', f.nilai.value !== '' && !(Number(f.nilai.value) >= 0)); chk('aki', f.aki.value !== '' && !(Number(f.aki.value) >= 0));
      if (!ok) return;
      const opt = AI_PROG_OPTS.find(o => o.v === f.progres.value);
      const nilai = Math.round(Number(f.nilai.value) || 0); let aki = Math.round(Number(f.aki.value) || 0);
      if (f.progres.value === 'Terbayar' && !aki) aki = nilai; // terbayar penuh bila AKI tidak diisi
      AI_EDIT.edits[k.id] = { uraian: f.uraian.value.trim(), pelaksana: f.pelaksana.value.trim(), nilai, aki, progres: f.progres.value, progresPct: opt ? opt.pct : k.progresPct, rencBayar: f.rencBayar.value.trim() };
      aiEditSave(); closeModal(); toast('Perubahan pekerjaan disimpan.'); navigate({ soft: true });
    });
    root.querySelector('#aiDelBtn').addEventListener('click', () => aiConfirmDelete(k));
    root.querySelector('#aiProgres').addEventListener('change', e => { const a = root.querySelector('#aiAki'), n = root.querySelector('#aiNilai'); if (e.target.value === 'Terbayar' && !Number(a.value)) a.value = Math.round(Number(n.value) || 0) || ''; });
  });
}
function aiConfirmDelete(k) {
  openModal(`
    <div class="modal-head"><h3>Hapus Pekerjaan?</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <p class="small" style="margin:0 0 6px"><b>${esc(k.uraian)}</b></p><p class="small muted" style="margin:0">${esc(k.prk)} · ${esc(k.kontrak || '–')} · ${k.nilai ? 'Rp ' + fmt.num(k.nilai) : 'tanpa nilai'}</p>
    <p class="small muted" style="margin-top:10px">Pekerjaan disembunyikan dari daftar ${typeof aiSyncScope === 'function' ? aiSyncScope() : 'di browser ini'}. Bisa dipulihkan lewat tombol <b>Pulihkan data asli</b>.</p>
    <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-danger" type="button" id="aiDelYes">${icon('trash')} Hapus</button></div>`, root => {
    root.querySelector('#aiDelYes').addEventListener('click', () => { if (!AI_EDIT.deleted.includes(k.id)) AI_EDIT.deleted.push(k.id); delete AI_EDIT.edits[k.id]; aiEditSave(); closeModal(); toast('Pekerjaan dihapus dari daftar.'); navigate({ soft: true }); });
  });
}
function aiRestoreAll() {
  openModal(`
    <div class="modal-head"><h3>Pulihkan Data Asli?</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <p class="small muted" style="margin:0">${AI_IMPORT ? `Data impor <b>${esc(AI_IMPORT.file)}</b>, ` : aiMasterData() ? `Data master <b>${esc(aiMasterData().file || aiMasterData().sumber || '')}</b>, ` : ''}${aiSkkiCount() ? `${aiSkkiCount()} unggahan SKKI (PDF), ` : ''}${aiEditCount()} perubahan (edit/hapus) ${typeof aiSyncScope === 'function' ? aiSyncScope() : 'di browser ini'} akan dibuang dan daftar kembali ke isi LKAI asli.${typeof aiAutoMaster === 'function' && aiAutoMaster() ? ' <b class="c-red">Berlaku untuk semua perangkat</b> karena perubahan ini ditulis ke Data Master.' : ''}</p>
    <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-primary" type="button" id="aiRestoreYes">${icon('undo')} Pulihkan</button></div>`, root => {
    root.querySelector('#aiRestoreYes').addEventListener('click', () => { AI_EDIT = { edits: {}, deleted: [] }; aiEditSave(); aiClearImport(); aiSkkiClear(); if (typeof aiSyncRestore === 'function') aiSyncRestore(); closeModal(); toast('Data asli dipulihkan.'); navigate({ soft: true }); });
  });
}
const aiActBtns = k => !AUTH.can('data.edit') ? '<span class="muted small">–</span>' : `<span class="act-btns"><button class="act-btn" type="button" data-ai-edit="${k.id}" title="Edit pekerjaan" aria-label="Edit ${esc(k.uraian)}">${icon('edit')}</button><button class="act-btn danger" type="button" data-ai-del="${k.id}" title="Hapus pekerjaan" aria-label="Hapus ${esc(k.uraian)}">${icon('trash')}</button></span>`;
const aiBindActions = (el, K) => el.addEventListener('click', e => { const b = e.target.closest('[data-ai-edit],[data-ai-del]'); if (!b) return; e.stopPropagation(); const id = Number(b.dataset.aiEdit || b.dataset.aiDel); const k = K.find(x => x.id === id); if (!k) return; if (b.dataset.aiEdit) aiOpenEdit(k); else aiConfirmDelete(k); });
const angViewSelect = (withRingkasan = true) => selectHtml('angView', [...(withRingkasan ? [{ v: 'ringkasan', label: 'Ringkasan (AI + AO)' }] : []), { v: 'ai', label: 'Anggaran Investasi' }, { v: 'ao', label: 'Anggaran Operasi' }], angView, 'select');
const aiPct = (a, b) => b ? a / b * 100 : 0;
const AI_FCOL = { 'Pemasaran': C.primary, 'Keandalan': C.green, 'Peningkatan Keandalan Jaringan': C.purple, 'Efisiensi': C.orange };
function aiTotals() { // ringkasan LKAI (data riil) untuk dashboard & ringkasan anggaran
  const P = aiPrkAll(), K = aiKontrakAll();
  const T = P.reduce((t, r) => { ['nilaiAI', 'terkontrak', 'sisaAI', 'nilaiAKI', 'terbayar', 'sisaAKI', 'lanjutan2027'].forEach(k => { t[k] = (t[k] || 0) + (r[k] || 0); }); return t; }, {});
  const agg = {}; P.forEach(r => { const f = agg[r.fungsi] || (agg[r.fungsi] = { nilaiAI: 0, terkontrak: 0, terbayar: 0, lanjutan2027: 0, n: 0 }); f.nilaiAI += r.nilaiAI; f.terkontrak += r.terkontrak; f.terbayar += r.terbayar; f.lanjutan2027 += r.lanjutan2027 || 0; f.n++; });
  const fungsi = Object.entries(agg).sort((a, b) => b[1].nilaiAI - a[1].nilaiAI).map(([nama, v]) => ({ nama, ...v }));
  return { P, T, fungsi, kerja: K.filter(k => !k.pajak).length };
}
const aiProgColor = p => p == null ? C.muted : p >= 100 ? C.green : p >= 50 ? C.blue : p > 0 ? C.amber : C.red;
let aiOpen = {}; // PRK yang dibuka rinciannya
let aiQ = '', aiFungsi = 'all', aiProg = 'all', aiStatus = 'all';
function aiEmptyPage(root, sub, viewSel) {
  const Y = AI_Y(), can = AUTH.can('data.edit');
  root.innerHTML = `${pageHead('Anggaran', sub, `${viewSel}${can ? `<button class="btn btn-outline" type="button" data-action="ai-import">${icon('upload')} Impor Excel</button>` : ''}`)}
    ${yearEmpty('anggaran investasi', aiYearPick(), { hint: `Impor LKAI ${Y} (Rincian Pekerjaan + Ringkasan PRK, format template) untuk mulai memantau anggaran investasi tahun ini. Data tahun lain tetap tersimpan terpisah.`, actions: can ? `<button class="btn btn-primary" type="button" data-action="ai-import">${icon('upload')} Impor LKAI ${Y}</button>` : '' })}`;
  root.querySelectorAll('[data-action="ai-import"]').forEach(b => b.addEventListener('click', aiOpenImport));
  const vs = $('#angView'); if (vs) vs.addEventListener('change', e => { angView = e.target.value; location.hash = '#/anggaran?view=' + angView; });
  return {};
}
function pageAnggaranAI(root) {
  if (!aiHas()) return aiEmptyPage(root, `Anggaran Investasi tahun ${AI_Y()}.`, angViewSelect());
  const D = aiBase(), P = aiPrkAll().filter(r => aiFgrpMatch(r.fungsi) && aiTahunMatch(r.prk)), K = aiKontrakAll().filter(k => aiFgrpMatch(k.fungsi) && aiTahunMatch(k.prk));
  const fgrpNote = (aiFgrp === 'all' ? '' : ` · <b class="c-primary">Fungsi ${esc(AI_FGRP[aiFgrp].label)}</b>`) + (aiTahun === 'all' ? '' : ` · <b class="c-primary">${esc(aiTahunLabel())}</b>`);
  const T = P.reduce((t, r) => { ['nilaiAI', 'terkontrak', 'proyeksi', 'sisaAI', 'sisaProyeksi', 'nilaiAKI', 'terbayar', 'sisaAKI', 'lanjutan2027'].forEach(k => { t[k] = (t[k] || 0) + (r[k] || 0); }); return t; }, {});
  const byPrk = {}; K.forEach(k => (byPrk[k.prk] = byPrk[k.prk] || []).push(k));
  const kerja = K.filter(k => !k.pajak);
  const fungsiAgg = {}; P.forEach(r => { const f = fungsiAgg[r.fungsi] || (fungsiAgg[r.fungsi] = { nilaiAI: 0, terkontrak: 0, nilaiAKI: 0, terbayar: 0, lanjutan2027: 0, n: 0, nLanjut: 0 }); f.nilaiAI += r.nilaiAI; f.terkontrak += r.terkontrak || 0; f.nilaiAKI += r.nilaiAKI || 0; f.terbayar += r.terbayar; f.lanjutan2027 += r.lanjutan2027 || 0; f.n++; if ((r.lanjutan2027 || 0) > 1000) f.nLanjut++; });
  const fungsiRows = Object.entries(fungsiAgg).sort((a, b) => b[1].nilaiAI - a[1].nilaiAI);
  const FCOL = { 'Pemasaran': C.primary, 'Keandalan': C.green, 'Peningkatan Keandalan Jaringan': C.purple, 'Efisiensi': C.orange };
  const progAgg = {}; kerja.forEach(k => { progAgg[k.progres] = (progAgg[k.progres] || 0) + 1; });
  const progOrder = ['Terbayar', 'Pemberkasan', 'Selesai', 'Fisik 76–99%', 'Fisik 51–75%', 'Fisik 26–50%', 'Fisik 1–25%', 'Fisik 0%', 'Meluncur 2027', 'Belum ada data'];
  const progRows = progOrder.filter(p => progAgg[p]).map(p => ({ nama: p, jumlah: progAgg[p] }));
  const PCOL = { 'Terbayar': C.green, 'Pemberkasan': '#3FB0A0', 'Meluncur 2027': '#F0B36B', 'Selesai': '#5BC08C', 'Fisik 76–99%': C.blue, 'Fisik 51–75%': '#7FA6F3', 'Fisik 26–50%': C.amber, 'Fisik 1–25%': '#F3C56B', 'Fisik 0%': C.red, 'Belum ada data': C.track };
  const selesai = kerja.filter(k => k.progresPct === 100).length;
  const fungsiOpts = [{ v: 'all', label: aiFgrp === 'all' ? 'Semua Fungsi' : 'Semua (' + AI_FGRP[aiFgrp].label.split(' (')[0] + ')' }, ...[...new Set(K.map(k => k.fungsi))].map(f => ({ v: f, label: f }))];
  const progOpts = [{ v: 'all', label: 'Semua Progres' }, ...progOrder.filter(p => progAgg[p]).map(p => ({ v: p, label: p }))];
  const rp = v => v ? fmt.rp(v) : '<span class="muted">–</span>';
  const rpFull = v => v ? 'Rp ' + fmt.num(v) : '–';

  root.innerHTML = `
    ${pageHead('Anggaran', `${esc(D.judul)} · ${esc(D.unit)} · ${P.length} PRK, ${kerja.length} pekerjaan terkontrak${fgrpNote}.${typeof aiSyncLabel === 'function' ? aiSyncLabel() : ''}`, angViewSelect(false) + aiFgrpSelect() + aiTahunSelect() + `<button class="btn btn-outline" type="button" data-action="ai-wa" title="Kartu satu halaman + teks laporan untuk grup WhatsApp (Pemasaran & Dalefi)">${icon('share')} Laporan WA</button><button class="btn btn-outline" type="button" data-action="ai-export" title="Unduh XLSX: Ringkasan PRK + Rincian Pekerjaan">${icon('download')} Ekspor Data</button>` + (AUTH.can('data.edit') ? `<button class="btn btn-primary" type="button" data-action="ai-import" title="Unggah CSV/XLSX rincian pekerjaan (unduh template di dalamnya)">${icon('arrowUp')} Impor Data</button>` : ''))}
    <div class="live-bar"><span class="small muted">Sumber: <b>${esc(D.sumber)}</b> · nilai dalam Rupiah · AKI = Anggaran Kas Investasi</span></div>
    <div class="grid grid-4">
      ${kpiCard({ icon: 'layers', color: 'purple', label: 'Nilai Anggaran Investasi', value: fmt.rp(T.nilaiAI), delta: { val: `${P.filter(p => p.status === 'Murni').length} murni`, good: true, label: `· ${P.filter(p => p.status === 'Lanjutan').length} lanjutan` } })}
      ${kpiCard({ icon: 'flag', color: 'primary', label: 'Terkontrak', value: fmt.rp(T.terkontrak), delta: { val: fmt.pct(aiPct(T.terkontrak, T.nilaiAI), 2), good: true, label: `· sisa AI ${rpFull(T.sisaAI)}` } })}
      ${kpiCard({ icon: 'wallet', color: 'blue', label: 'Nilai AKI', value: fmt.rp(T.nilaiAKI), delta: { val: fmt.pct(aiPct(T.nilaiAKI, T.nilaiAI)), good: true, label: 'dari nilai AI' } })}
      ${kpiCard({ icon: 'check', color: 'green', label: 'Terbayar', value: fmt.rp(T.terbayar), delta: { val: fmt.pct(aiPct(T.terbayar, T.nilaiAKI)), good: aiPct(T.terbayar, T.nilaiAKI) >= 75, label: `dari AKI · sisa ${fmt.rp(T.sisaAKI)}` } })}
    </div>
    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Nilai AI per PRK', 'Terbayar · AKI belum terbayar · terkontrak belum AKI (Rp Miliar)')}
        <div class="legend-inline" style="margin-bottom:10px"><span><i style="background:${C.green}"></i>Terbayar</span><span><i style="background:${C.blue}"></i>Sisa AKI</span><span><i style="background:${C.primaryLight}"></i>Belum AKI</span></div>
        <div class="chart-box" style="height:${Math.max(300, P.length * 22)}px"><canvas id="chAiPrk" role="img" aria-label="Nilai AI per PRK"></canvas></div>
        <div class="stat-strip">
          <div><span class="ico">${icon('calendar')}</span><div><small>Lanjutan ke ${aiNextYear()} (terkontrak belum terbayar)</small><b>${fmt.rp(T.lanjutan2027)}</b></div></div>
          <div><span class="ico">${icon('box')}</span><div><small>Sisa AKI (belum dibayar)</small><b>${fmt.rp(T.sisaAKI)}</b></div></div>
          <div><span class="ico">${icon('check')}</span><div><small>Pekerjaan selesai / terbayar</small><b>${selesai} dari ${kerja.length}</b></div></div>
          <div><span class="ico">${icon('users')}</span><div><small>Pelaksana</small><b>${new Set(kerja.map(k => k.pelaksana).filter(Boolean)).size} penyedia</b></div></div>
        </div>
      </section>
      <section class="card">
        ${cardHead('Komposisi per Fungsi', 'Nilai AI menurut fungsi')}
        <div class="donut-wrap" style="width:170px;height:170px"><canvas id="chAiFungsi" role="img" aria-label="Komposisi nilai AI per fungsi"></canvas><div class="donut-center"><b>${P.length}</b><span>PRK</span></div></div>
        <div class="legend mt-4">${fungsiRows.map(([f, v]) => legendItem(FCOL[f] || C.muted, f, `${v.n} PRK · terbayar ${fmt.pct(aiPct(v.terbayar, v.nilaiAI), 0)} · lanjutan 2027 ${v.lanjutan2027 > 1000 ? fmt.rp(v.lanjutan2027) : '–'}`, fmt.rp(v.nilaiAI))).join('')}</div>
        <div style="margin-top:20px">${cardHead('Progres Pekerjaan', `${kerja.length} kontrak (di luar pajak)`)}</div>
        <div class="donut-row"><div class="donut-wrap" style="width:120px;height:120px"><canvas id="chAiProg" role="img" aria-label="Sebaran progres pekerjaan"></canvas></div>
          <div class="legend" style="gap:6px">${progRows.map(r => legendItem(PCOL[r.nama], r.nama, '', r.jumlah)).join('')}</div></div>
      </section>
    </div>
    <section class="card">
      ${cardHead(`Lanjutan ke ${aiNextYear()} per Fungsi`, `Nilai kontrak yang belum terbayar sampai akhir ${D.tahun} dan menjadi luncuran ${aiNextYear()} · Lanjutan ${aiNextYear()} = Terkontrak − Terbayar · total <b class="c-amber">${rpFull(T.lanjutan2027)}</b> (${fmt.pct(aiPct(T.lanjutan2027, T.terkontrak), 1)} dari terkontrak)`)}
      <div class="table-wrap"><table><thead><tr><th>Fungsi</th><th class="num">PRK</th><th class="num">Nilai AI</th><th class="num">Terkontrak</th><th class="num">Nilai AKI</th><th class="num">Terbayar</th><th class="num">Lanjutan 2027</th><th style="min-width:180px">Porsi lanjutan dari terkontrak</th></tr></thead>
        <tbody>${fungsiRows.map(([f, v]) => `<tr><td><b><i class="dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${FCOL[f] || C.muted};margin-right:8px;vertical-align:middle"></i>${esc(f)}</b><span class="sub">${v.nLanjut} dari ${v.n} PRK punya sisa lanjutan</span></td><td class="num">${v.n}</td><td class="num">${rp(v.nilaiAI)}</td><td class="num">${rp(v.terkontrak)}</td><td class="num">${rp(v.nilaiAKI)}</td><td class="num c-green">${rp(v.terbayar)}</td><td class="num"><b class="c-amber">${v.lanjutan2027 > 1000 ? rp(v.lanjutan2027) : '<span class="muted">–</span>'}</b></td><td>${progressRow(aiPct(v.lanjutan2027, v.terkontrak), C.amber)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td><b>TOTAL</b></td><td class="num"><b>${P.length}</b></td><td class="num"><b>${rpFull(T.nilaiAI)}</b></td><td class="num"><b>${rpFull(T.terkontrak)}</b></td><td class="num"><b>${rpFull(T.nilaiAKI)}</b></td><td class="num"><b>${rpFull(T.terbayar)}</b></td><td class="num"><b class="c-amber">${rpFull(T.lanjutan2027)}</b></td><td>${progressRow(aiPct(T.lanjutan2027, T.nilaiAI), C.amber)}</td></tr></tfoot></table></div>
    </section>
    <section class="card">
      ${cardHead('Ringkasan per PRK', 'Klik baris untuk melihat rincian pekerjaan/kontrak di bawah PRK tersebut', `<div class="table-tools">${chips('aiStatus', [{ v: 'all', label: 'Semua' }, { v: 'Lanjutan', label: 'Lanjutan' }, { v: 'Murni', label: 'Murni' }], aiStatus)}<button class="btn btn-ghost btn-xs" type="button" id="aiToggleAll">${Object.keys(aiOpen).length ? 'Tutup semua' : 'Buka semua'}</button>${AUTH.can('data.edit') ? `<button class="btn btn-outline btn-xs" type="button" id="aiSkki" title="Unggah SKKI/SKKAI (PDF) untuk memperbarui No SKKI dan Nilai AI satu PRK">${icon('arrowUp')} Unggah SKKI (PDF)</button>` : ''}</div>`)}
      <div class="table-wrap"><table class="ai-table"><thead><tr><th class="ai-no">No</th><th class="ai-uraian">PRK · Uraian</th><th class="num">Nilai AI</th><th class="num">Terkontrak</th><th class="num">Proyeksi /<br>Rencana Kontrak</th><th class="num">Sisa AI</th><th class="num">Sisa AI<br>(Proyeksi / Renc. Kontrak)</th><th class="num">Nilai AKI</th><th class="num">Terbayar</th><th class="num">Sisa AKI</th><th class="num">Lanjutan 2027</th><th style="min-width:120px">Bayar / AKI</th><th>Sumber Anggaran /<br>No SKKI</th></tr></thead><tbody id="aiPrkBody"></tbody>
        <tfoot><tr><td></td><td><b>TOTAL</b></td><td class="num"><b>${rpFull(T.nilaiAI)}</b></td><td class="num"><b>${rpFull(T.terkontrak)}</b><div class="small muted">${fmt.pct(aiPct(T.terkontrak, T.nilaiAI), 2)}</div></td><td class="num"><b>${T.proyeksi ? fmt.num(T.proyeksi) : '–'}</b></td><td class="num"><b>${T.sisaAI ? fmt.num(T.sisaAI) : '–'}</b></td><td class="num"><b>${T.sisaProyeksi ? fmt.num(T.sisaProyeksi) : '–'}</b></td><td class="num"><b>${rpFull(T.nilaiAKI)}</b></td><td class="num"><b>${rpFull(T.terbayar)}</b></td><td class="num"><b>${rpFull(T.sisaAKI)}</b></td><td class="num"><b>${rpFull(T.lanjutan2027)}</b></td><td>${progressRow(aiPct(T.terbayar, T.nilaiAKI), C.green)}</td><td class="small muted">${P.filter(p => p.skki).length} dari ${P.length} PRK ber-SKKI</td></tr></tfoot></table></div>
    </section>
    <section class="card">
      ${cardHead('Rincian Pekerjaan (Kontrak)', `<span id="aiCount">${kerja.length}</span> pekerjaan${AI_IMPORT ? ` · <span class="c-amber">data impor ${esc(AI_IMPORT.file)}</span>` : aiMasterData() ? ` · <span class="c-green">data master</span>` : ''}${aiEditCount() ? ` · <span class="c-amber">${aiEditCount()} perubahan tersimpan di browser</span>` : ''}`, `<div class="table-tools">${aiLocalCount() ? `<button class="btn btn-ghost btn-xs" type="button" id="aiRestore">${icon('undo')} Pulihkan data asli</button>` : ''}<input class="input" data-table-search placeholder="Cari pekerjaan / kontrak / pelaksana…" aria-label="Cari pekerjaan" value="${esc(aiQ)}">${selectHtml('aiFungsi', fungsiOpts, aiFungsi)}${selectHtml('aiProg', progOpts, aiProg)}</div>`)}
      <div class="table-wrap"><table><thead><tr><th>Uraian Pekerjaan</th><th>PRK</th><th>Pelaksana</th><th class="num">Nilai Kontrak</th><th class="num">AKI</th><th>Kontrak</th><th style="min-width:140px">Progres</th><th>Rencana Bayar</th><th>Aksi</th></tr></thead><tbody id="aiKontrakBody"></tbody></table></div>
    </section>`;

  /* ---- tabel PRK + rincian ---- */
  const kontrakRow = k => `<tr class="ai-sub"><td><b>${esc(k.uraian)}</b><span class="sub">${esc(k.kontrak || '–')}${k.pajak ? ' · pajak' : ''}${k.edited ? ' <span class="tag-edit">diubah</span>' : ''}</span></td><td class="small">${esc(k.pelaksana || '–')}</td><td class="num">${rpFull(k.nilai)}</td><td class="num">${rp(k.aki)}</td><td class="small nowrap">${esc(k.tglKontrak || '–')}${k.tglSelesai ? ` – ${esc(k.tglSelesai)}` : ''}</td><td>${k.progresPct == null ? badge(k.progres) : `<div class="progress-row">${progress(k.progresPct, aiProgColor(k.progresPct))}<span>${esc(k.progres)}</span></div>`}</td><td class="small">${esc(k.rencBayar || '–')}${k.rencSelesai ? `<br><span class="muted">selesai ${esc(k.rencSelesai)}</span>` : ''}</td><td>${aiActBtns(k)}</td></tr>`;
  const drawPrk = () => {
    const rows = P.filter(r => aiStatus === 'all' || r.status === aiStatus);
    $('#aiPrkBody').innerHTML = (rows.length ? '' : `<tr><td colspan="13"><div class="empty small muted" style="padding:18px">Tidak ada PRK untuk filter ini.</div></td></tr>`) + rows.map(r => { const open = !!aiOpen[r.prk]; const ks = byPrk[r.prk] || []; const pctBayar = aiPct(r.terbayar, r.nilaiAKI); return `
      <tr class="ai-row${open ? ' open' : ''}" data-prk="${esc(r.prk)}" tabindex="0" role="button" aria-expanded="${open}">
        <td class="muted">${r.no}</td>
        <td><b>${esc(r.uraian)}</b><span class="sub">${esc(r.prk)} · ${esc(r.fungsi)} ${badge(r.status)} <span class="muted">${ks.length} kontrak</span>${r.baru ? ' <span class="tag-edit">Nilai AI belum diisi</span>' : ''}</span></td>
        <td class="num">${rpFull(r.nilaiAI)}</td><td class="num">${rpFull(r.terkontrak)}<div class="small muted">${fmt.pct(aiPct(r.terkontrak, r.nilaiAI), 2)}</div></td><td class="num ${r.proyeksi ? '' : 'muted'}">${r.proyeksi ? fmt.num(r.proyeksi) : '0'}</td><td class="num ${r.sisaAI < 0 ? 'c-red' : r.sisaAI ? 'c-amber' : 'muted'}">${r.sisaAI ? fmt.num(r.sisaAI) : '–'}</td><td class="num ${r.sisaProyeksi < 0 ? 'c-red' : r.sisaProyeksi ? 'c-amber' : 'muted'}">${r.sisaProyeksi ? fmt.num(r.sisaProyeksi) : '–'}</td>
        <td class="num">${rpFull(r.nilaiAKI)}</td><td class="num">${rpFull(r.terbayar)}</td><td class="num ${r.sisaAKI > 1000 ? 'c-red' : ''}">${rpFull(r.sisaAKI)}</td><td class="num">${rpFull(r.lanjutan2027)}</td>
        <td>${r.nilaiAKI ? progressRow(pctBayar, pctBayar >= 99.9 ? C.green : pctBayar > 0 ? C.amber : C.red) : '<span class="small muted">belum ada AKI</span>'}</td>
        <td class="sk-cell"><button class="sk-btn${r.skki ? '' : ' empty'}" type="button" data-skki="${esc(r.prk)}" title="${r.skki ? 'Lihat SKKI / unggah pembaruan' : 'Unggah SKKI (PDF)'}">${r.skki ? `<span class="sk-no">${esc(r.skki)}</span>${r.skkiFile ? `<span class="sub">${icon('file')} ${esc(r.skkiFile)}${r.skkiTgl ? ` · ${esc(r.skkiTgl)}` : ''}</span>` : (r.skkiTgl ? `<span class="sub">${esc(r.skkiTgl)}</span>` : '<span class="sub muted">belum ada PDF</span>')}` : `${icon('arrowUp')} <span>${AUTH.can('data.edit') ? 'Unggah SKKI' : 'Belum ada SKKI'}</span>`}</button></td>
      </tr>
      ${open ? `<tr class="ai-detail"><td colspan="13"><div class="ai-detail-wrap">${ks.length ? `<table><thead><tr><th>Uraian Pekerjaan</th><th>Pelaksana</th><th class="num">Nilai Kontrak</th><th class="num">AKI</th><th>Tgl Kontrak</th><th style="min-width:150px">Progres</th><th>Rencana Bayar</th><th>Aksi</th></tr></thead><tbody>${ks.map(kontrakRow).join('')}</tbody></table>` : '<div class="empty">Belum ada rincian kontrak untuk PRK ini.</div>'}</div></td></tr>` : ''}`; }).join('');
  };
  drawPrk();
  const bImp = root.querySelector('[data-action="ai-import"]'); if (bImp) bImp.addEventListener('click', aiOpenImport);
  const bWa = root.querySelector('[data-action="ai-wa"]'); if (bWa) bWa.addEventListener('click', () => aiWaOpen());
  const bSk = root.querySelector('#aiSkki'); if (bSk) bSk.addEventListener('click', aiOpenSkki);
  root.querySelector('[data-action="ai-export"]').addEventListener('click', () => { try { aiExportXlsx(); toast('Data Anggaran Investasi diunduh (XLSX).'); } catch (e) { toast(e.message, true); } });
  aiBindActions($('#aiPrkBody'), K);
  $('#aiPrkBody').addEventListener('click', e => { const sb = e.target.closest('[data-skki]'); if (sb) { e.stopPropagation(); aiSkkiInfo(sb.dataset.skki); return; } if (e.target.closest('[data-ai-edit],[data-ai-del]')) return; const tr = e.target.closest('tr.ai-row'); if (!tr) return; const k = tr.dataset.prk; if (aiOpen[k]) delete aiOpen[k]; else aiOpen[k] = true; drawPrk(); });
  $('#aiPrkBody').addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const tr = e.target.closest('tr.ai-row'); if (!tr) return; e.preventDefault(); tr.click(); });
  $('#aiToggleAll').addEventListener('click', e => { if (Object.keys(aiOpen).length) aiOpen = {}; else P.forEach(r => { aiOpen[r.prk] = true; }); e.target.textContent = Object.keys(aiOpen).length ? 'Tutup semua' : 'Buka semua'; drawPrk(); });
  $('[data-chips="aiStatus"]').addEventListener('chipchange', e => { aiStatus = e.detail; drawPrk(); });

  /* ---- tabel rincian pekerjaan ---- */
  let filtered = kerja;
  const drawK = () => {
    filtered = kerja.filter(k => (aiFungsi === 'all' || k.fungsi === aiFungsi) && (aiProg === 'all' || k.progres === aiProg) && (!aiQ || (k.uraian + ' ' + k.kontrak + ' ' + k.pelaksana + ' ' + k.prk).toLowerCase().includes(aiQ)));
    $('#aiCount').textContent = filtered.length;
    $('#aiKontrakBody').innerHTML = filtered.length ? filtered.map(k => `<tr><td><b>${esc(k.uraian)}</b><span class="sub">${esc(k.kontrak || '–')} ${badge(k.status)}${k.edited ? ' <span class="tag-edit">diubah</span>' : ''}</span></td><td class="small nowrap">${esc(k.prk)}<br><span class="muted">${esc(k.fungsi)}</span></td><td class="small">${esc(k.pelaksana || '–')}</td><td class="num">${rpFull(k.nilai)}</td><td class="num">${rp(k.aki)}</td><td class="small nowrap">${esc(k.tglKontrak || '–')}${k.tglSelesai ? `<br><span class="muted">s.d. ${esc(k.tglSelesai)}</span>` : ''}</td><td>${k.progresPct == null ? badge(k.progres) : `<div class="progress-row">${progress(k.progresPct, aiProgColor(k.progresPct))}<span>${esc(k.progres)}</span></div>`}</td><td class="small">${esc(k.rencBayar || '–')}${k.rencSelesai ? `<br><span class="muted">${esc(k.rencSelesai)}</span>` : ''}</td><td>${aiActBtns(k)}</td></tr>`).join('') : `<tr><td colspan="9" class="empty">Tidak ada pekerjaan yang cocok.</td></tr>`;
  };
  drawK();
  aiBindActions($('#aiKontrakBody'), K);
  const rs = $('#aiRestore'); if (rs) rs.addEventListener('click', aiRestoreAll);
  $('[data-table-search]').addEventListener('input', e => { aiQ = e.target.value.trim().toLowerCase(); drawK(); });
  $('#aiFungsi').addEventListener('change', e => { aiFungsi = e.target.value; drawK(); });
  $('#aiProg').addEventListener('change', e => { aiProg = e.target.value; drawK(); });
  $('#angView').addEventListener('change', e => { angView = e.target.value; location.hash = '#/anggaran?view=' + angView; });
  $('#aiFgrp').addEventListener('change', e => { aiFgrp = AI_FGRP[e.target.value] ? e.target.value : 'all'; aiOpen = {}; history.replaceState(null, '', aiUrl()); navigate({ soft: true }); });
  $('#aiTahun').addEventListener('change', e => { aiTahun = /^(all|\d{4}(,\d{4})*)$/.test(e.target.value) ? e.target.value : 'all'; aiOpen = {}; history.replaceState(null, '', aiUrl()); navigate({ soft: true }); });

  /* ---- grafik ---- */
  const sorted = P.slice().sort((a, b) => b.nilaiAI - a.nilaiAI);
  const M = 1e9;
  mkChart($('#chAiPrk'), { type: 'bar', data: { labels: sorted.map(r => r.prk), datasets: [
      barDs('Terbayar', sorted.map(r => r.terbayar / M), C.green, { maxBarThickness: 14 }),
      barDs('Sisa AKI', sorted.map(r => r.sisaAKI / M), C.blue, { maxBarThickness: 14 }),
      barDs('Belum AKI', sorted.map(r => Math.max(0, r.terkontrak - r.nilaiAKI) / M), C.primaryLight, { maxBarThickness: 14 })] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { tooltip: { callbacks: { title: i => { const r = sorted[i[0].dataIndex]; return `${r.prk} · ${r.uraian}`; }, label: c => ` ${c.dataset.label}: ${fmt.rp(c.parsed.x * M)}`, footer: i => `Nilai AI ${fmt.rp(sorted[i[0].dataIndex].nilaiAI)}` } } },
      scales: { x: scaleY(v => v + ' M', { stacked: true }), y: scaleX({ stacked: true, ticks: { color: C.axis, font: { size: 10 } } }) } } });
  const dF = donut($('#chAiFungsi'), fungsiRows.map(([f]) => f), fungsiRows.map(([, v]) => v.nilaiAI / M), fungsiRows.map(([f]) => FCOL[f] || C.muted), { cutout: '70%' });
  dF.options.plugins.tooltip.callbacks.label = c => ` ${c.label}: ${fmt.rp(c.parsed * M)} (${fmt.pct(c.parsed * M / T.nilaiAI, 0)})`; dF.update();
  donut($('#chAiProg'), progRows.map(r => r.nama), progRows.map(r => r.jumlah), progRows.map(r => PCOL[r.nama]), { cutout: '68%' });
  /* Unduhan: bagian 1 ringkasan per PRK (mengikuti filter status tabel PRK), bagian 2 rincian pekerjaan/kontrak (mengikuti filter tabel kontrak) */
  return { export: () => {
    const prkRows = P.filter(r => aiStatus === 'all' || r.status === aiStatus);
    const PT = prkRows.reduce((t, r) => { ['nilaiAI', 'terkontrak', 'proyeksi', 'sisaAI', 'sisaProyeksi', 'nilaiAKI', 'terbayar', 'sisaAKI', 'lanjutan2027'].forEach(k => { t[k] = (t[k] || 0) + (r[k] || 0); }); return t; }, {});
    const pctTxt = (a, b) => fmt.pct(aiPct(a, b), 2);
    const rows = [
      [`RINGKASAN PER PRK${aiStatus === 'all' ? '' : ' · status ' + aiStatus} (${prkRows.length} PRK)`],
      ['No', 'Status', 'PRK', 'Fungsi', 'Uraian', 'Sumber Anggaran / No SKKI', 'Nilai AI', 'Terkontrak', '% Terkontrak', 'Proyeksi / Rencana Kontrak', 'Sisa AI', 'Sisa AI (Proyeksi / Rencana Kontrak)', 'Nilai AKI', 'Terbayar', '% Terbayar', 'Sisa AKI', 'Lanjutan 2027', 'Jumlah Kontrak'],
      ...prkRows.map(r => [r.no, r.status, r.prk, r.fungsi, r.uraian, r.skki || '', r.nilaiAI, r.terkontrak, pctTxt(r.terkontrak, r.nilaiAI), r.proyeksi || 0, r.sisaAI, r.sisaProyeksi, r.nilaiAKI, r.terbayar, pctTxt(r.terbayar, r.nilaiAKI), r.sisaAKI, r.lanjutan2027, kerja.filter(k => k.prk === r.prk).length]),
      ['', '', 'TOTAL', '', '', '', PT.nilaiAI || 0, PT.terkontrak || 0, pctTxt(PT.terkontrak, PT.nilaiAI), PT.proyeksi || 0, PT.sisaAI || 0, PT.sisaProyeksi || 0, PT.nilaiAKI || 0, PT.terbayar || 0, pctTxt(PT.terbayar, PT.nilaiAKI), PT.sisaAKI || 0, PT.lanjutan2027 || 0, kerja.length],
      [],
      [`RINCIAN PEKERJAAN (KONTRAK) (${filtered.length} dari ${kerja.length} pekerjaan)`],
      ['Status', 'PRK', 'Fungsi', 'Uraian Pekerjaan', 'Nomor Kontrak', 'Nilai Kontrak', 'Tgl Kontrak', 'Tgl Selesai', 'Pelaksana', 'AKI', 'Sisa', 'Progres', 'Rencana Selesai', 'Rencana Bayar', 'Luncuran/Murni'],
      ...filtered.map(k => [k.status, k.prk, k.fungsi, k.uraian, k.kontrak, k.nilai, k.tglKontrak, k.tglSelesai, k.pelaksana, k.aki, k.sisa, k.progres, k.rencSelesai, k.rencBayar, k.jenis]),
    ];
    return { name: 'Anggaran-Investasi-UP3-Masohi-2026', headers: [`${D.judul} · ${D.unit} · diunduh ${fmt.date(TODAY)}`], rows };
  } };
}

function pageAnggaranAO(root) {
  const A = { tahun: aiBase().tahun };
  root.innerHTML = `
    ${pageHead('Anggaran', `Anggaran Operasi (AO) tahun ${A.tahun}.`, angViewSelect(false))}
    <section class="card" style="max-width:640px;margin:12px auto;width:100%">
      <div class="row" style="gap:12px;margin-bottom:12px"><span class="kpi-icon bg-blue">${icon('wallet')}</span><div><h3 style="font-size:17px">Belum ada data Anggaran Operasi</h3><div class="small muted">Data simulasi sudah dihapus. Halaman ini akan terisi setelah laporan AO ${A.tahun} diunggah.</div></div></div>
      <p class="small muted">Sementara itu, data riil tersedia di <a href="#/anggaran?view=ai">Anggaran Investasi</a> (LKAI UP3 Masohi ${A.tahun}).</p>
    </section>`;
  $('#angView').addEventListener('change', e => { angView = e.target.value; location.hash = '#/anggaran?view=' + angView; });
  return {};
}

function pageAnggaran(root) {
  if (angView === 'ai') return pageAnggaranAI(root);
  if (angView === 'ao') return pageAnggaranAO(root);
  if (!aiHas()) return aiEmptyPage(root, `Ringkasan anggaran tahun ${AI_Y()}.`, angViewSelect());
  const D = aiBase(), { P, T, fungsi, kerja } = aiTotals();
  const pctBayar = aiPct(T.terbayar, T.nilaiAKI);
  let filtered = P, q = '', fg = 'all';
  root.innerHTML = `
    ${pageHead('Anggaran', `Ringkasan anggaran tahun ${D.tahun} · ${esc(D.unit)} · Anggaran Investasi dari ${esc(D.sumber)}; Anggaran Operasi belum diunggah.`, angViewSelect())}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'layers', color: 'purple', label: 'Nilai Anggaran Investasi', value: fmt.rp(T.nilaiAI), delta: { val: `${P.length} PRK`, good: true, label: `· ${kerja} pekerjaan terkontrak` } })}
      ${kpiCard({ icon: 'flag', color: 'primary', label: 'Terkontrak', value: fmt.rp(T.terkontrak), delta: { val: fmt.pct(aiPct(T.terkontrak, T.nilaiAI), 2), good: true, label: `· sisa AI ${fmt.rp(T.sisaAI)}` } })}
      ${kpiCard({ icon: 'wallet', color: 'blue', label: 'Nilai AKI', value: fmt.rp(T.nilaiAKI), delta: { val: fmt.pct(aiPct(T.nilaiAKI, T.nilaiAI)), good: true, label: 'dari nilai AI' } })}
      ${kpiCard({ icon: 'check', color: 'green', label: 'Terbayar', value: fmt.rp(T.terbayar), delta: { val: fmt.pct(pctBayar), good: pctBayar >= 75, label: `dari AKI · sisa ${fmt.rp(T.sisaAKI)}` } })}
    </div>
    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Anggaran Investasi per Fungsi', `Nilai AI, terkontrak, terbayar, dan lanjutan ke ${aiNextYear()} (terkontrak belum terbayar) · Rp Miliar`, `<a class="btn btn-ghost btn-sm" href="#/anggaran?view=ai">Rincian AI</a>`)}
        <div class="legend-inline" style="margin-bottom:10px"><span><i style="background:${C.primaryLight}"></i>Nilai AI</span><span><i style="background:${C.primary}"></i>Terkontrak</span><span><i style="background:${C.green}"></i>Terbayar</span><span><i style="background:${C.amber}"></i>Lanjutan 2027</span></div>
        <div class="chart-box h-260"><canvas id="chAngFungsi" role="img" aria-label="Grafik anggaran investasi per fungsi"></canvas></div>
        <div class="stat-strip">
          ${fungsi.map(f => `<div><span class="ico" style="color:${AI_FCOL[f.nama] || C.muted}">${icon('layers')}</span><div><small>${esc(f.nama)}</small><b>${fmt.rp(f.terbayar)} · ${fmt.pct(aiPct(f.terbayar, f.nilaiAI), 0)}</b><small class="c-amber">lanjutan 2027 ${f.lanjutan2027 > 1000 ? fmt.rp(f.lanjutan2027) : '–'}</small></div></div>`).join('')}
        </div>
      </section>
      <section class="card">
        ${cardHead('Komposisi AI vs AO', 'Investasi vs Operasi')}
        <div class="donut-wrap"><canvas id="chAngAIAO" role="img" aria-label="Komposisi anggaran investasi"></canvas><div class="donut-center"><b>${fmt.pct(pctBayar, 0)}</b><span>AI terbayar</span></div></div>
        <div class="legend mt-4">
          ${legendItem(C.purple, 'Anggaran Investasi (AI)', `AKI ${fmt.rp(T.nilaiAKI)}`, fmt.rp(T.terbayar))}
          ${progress(pctBayar, C.purple, true)}
          ${legendItem(C.muted, 'Anggaran Operasi (AO)', 'Belum ada data', '–')}
          ${progress(0, C.muted, true)}
        </div>
        <div class="note mt-4"><span class="ico">${icon('info')}</span><div><b>Anggaran Operasi</b>Laporan AO ${D.tahun} belum diunggah, sehingga komposisi hanya menampilkan AI. <a href="#/anggaran?view=ao">Buka Anggaran Operasi</a>.</div></div>
      </section>
    </div>
    <section class="card">
      ${cardHead('Ringkasan per PRK', `${P.length} PRK · sumber ${esc(D.sumber)}`, `<div class="table-tools"><input class="input" data-table-search placeholder="Cari PRK / uraian…" aria-label="Cari PRK">${selectHtml('angFungsi', [{ v: 'all', label: 'Semua Fungsi' }, ...fungsi.map(f => ({ v: f.nama, label: f.nama }))], 'all')}</div>`)}
      <div class="table-wrap"><table><thead><tr><th>PRK</th><th>Fungsi</th><th class="num">Nilai AI</th><th class="num">Terkontrak</th><th class="num">Terbayar</th><th style="min-width:130px">Serapan AKI</th><th>Status</th></tr></thead><tbody id="angTbody"></tbody></table></div>
    </section>`;

  const tbody = $('#angTbody');
  const draw = () => {
    filtered = P.filter(r => (fg === 'all' || r.fungsi === fg) && (!q || (r.prk + ' ' + r.uraian).toLowerCase().includes(q)));
    tbody.innerHTML = filtered.length ? filtered.map(r => { const pc = aiPct(r.terbayar, r.nilaiAKI); return `<tr><td><b>${esc(r.uraian)}</b><span class="sub">${esc(r.prk)}${r.skki ? ` · ${esc(r.skki)}` : ''}</span></td><td>${esc(r.fungsi)}</td><td class="num">${r.nilaiAI ? 'Rp ' + fmt.num(r.nilaiAI) : '<span class="muted">–</span>'}</td><td class="num">${r.terkontrak ? 'Rp ' + fmt.num(r.terkontrak) : '<span class="muted">–</span>'}</td><td class="num">${r.terbayar ? 'Rp ' + fmt.num(r.terbayar) : '<span class="muted">–</span>'}</td><td>${progressRow(pc, pc >= 100 ? C.green : pc >= 50 ? C.primary : C.amber)}</td><td>${badge(r.status)}</td></tr>`; }).join('') : `<tr><td colspan="7" class="empty">Tidak ada PRK yang cocok.</td></tr>`;
  };
  draw();
  $('[data-table-search]').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
  $('#angFungsi').addEventListener('change', e => { fg = e.target.value; draw(); });
  $('#angView').addEventListener('change', e => { angView = e.target.value; location.hash = '#/anggaran?view=' + angView; });

  mkChart($('#chAngFungsi'), { type: 'bar', data: { labels: fungsi.map(f => f.nama), datasets: [barDs('Nilai AI', fungsi.map(f => +(f.nilaiAI / M).toFixed(2)), C.primaryLight), barDs('Terkontrak', fungsi.map(f => +(f.terkontrak / M).toFixed(2)), C.primary), barDs('Terbayar', fungsi.map(f => +(f.terbayar / M).toFixed(2)), C.green), barDs('Lanjutan 2027', fungsi.map(f => +(f.lanjutan2027 / M).toFixed(2)), C.amber)] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.rp(c.parsed.y * M)}` } } }, scales: { x: scaleX(), y: scaleY(v => v + ' M') } } });
  donut($('#chAngAIAO'), ['AI terbayar', 'AI sisa AKI'], [T.terbayar / M, Math.max(0, T.nilaiAKI - T.terbayar) / M], [C.purple, C.purpleLight]);
  return { export: () => ({ name: 'Ringkasan-Anggaran-' + D.tahun, headers: ['PRK', 'Fungsi', 'Uraian', 'Status', 'Nilai AI', 'Terkontrak', 'Sisa AI', 'Nilai AKI', 'Terbayar', 'Sisa AKI', 'Lanjutan 2027'], rows: filtered.map(r => [r.prk, r.fungsi, r.uraian, r.status, r.nilaiAI, r.terkontrak, r.sisaAI, r.nilaiAKI, r.terbayar, r.sisaAKI, r.lanjutan2027]) }) };
}

/* ======================= LISDES ======================= */
function lisdesListener() {
  const onUpd = () => { if (location.hash.startsWith('#/lisdes') || location.hash.startsWith('#/dashboard')) navigate({ soft: true }); };
  ['lisdes:update', 'lisdes:error', 'lisdesrdb:update'].forEach(ev => document.addEventListener(ev, onUpd));
  return () => ['lisdes:update', 'lisdes:error', 'lisdesrdb:update'].forEach(ev => document.removeEventListener(ev, onUpd));
}
Object.assign(BADGE, { 'On Progress': 'bg-orange', 'Belum Mulai': 'bg-amber', 'OK': 'bg-green', 'BELUM SESUAI': 'bg-red', 'Belum ada KR': 'bg-amber' });

let lisUp3 = 'all', lisSt = 'all', lisQ = '';
function pageLisdesLive(root) {
  const head = (sub, extra = '') => `<div class="page-head"><div><h2>Listrik Desa (Lisdes)</h2><p>${sub}</p></div>
    <div class="page-actions">${lisViewSelect()}${extra}<a class="btn btn-outline" href="${LIS_APP_URL}" target="_blank" rel="noopener">${icon('zap')} Buka Aplikasi Sumber</a><button class="btn btn-primary" type="button" data-action="export">${icon('download')} Unduh Laporan</button></div></div>`;

  /* --- belum dikonfigurasi: minta Project ID + Web API key --- */
  if (!lisConfigured()) {
    root.innerHTML = `${head('Sumber data: <b>Dashboard Monitoring Progres & MDU Lisdes 2026</b> (UPPK Maluku) · data dipublikasikan admin ke Cloud Firestore.')}
      <section class="card" style="max-width:560px;margin:12px auto;width:100%">
        <div class="row" style="gap:12px;margin-bottom:14px"><span class="kpi-icon bg-green">${icon('home')}</span><div><h3 style="font-size:17px">Sambungkan ke data Lisdes</h3><div class="small muted">Sekali isi, tersimpan di browser ini saja.</div></div></div>
        <form class="form" id="formLis" novalidate>
          <div class="field"><label for="lsProject">Firebase Project ID</label><input id="lsProject" name="projectId" value="${esc(LIS.projectId || LIS_DEFAULT_PROJECT)}" required><div class="hint">Diambil dari alamat aplikasi sumber (<code>&lt;project-id&gt;.web.app</code>).</div><div class="error">Project ID wajib diisi.</div></div>
          <div class="field"><label for="lsKey">Web API Key</label><input id="lsKey" name="apiKey" placeholder="AIza…" autocomplete="off" required><div class="hint">Kunci web publik proyek Firebase aplikasi sumber: Firebase Console › Project settings › <i>Web API Key</i>, atau minta ke admin aplikasi. Hanya dipakai untuk membaca dokumen <code>sharedData/current</code> dan <code>sharedMaterialData/current</code>.</div><div class="error">Web API key wajib diisi.</div></div>
          <div class="modal-foot"><button class="btn btn-primary" type="submit">${icon('check')} Sambungkan</button></div>
        </form>
      </section>`;
    lisBindView();
    $('#formLis').addEventListener('submit', e => {
      e.preventDefault(); const f = e.target; let ok = true;
      ['projectId', 'apiKey'].forEach(n => { const w = f[n].closest('.field'); const bad = !f[n].value.trim(); w.classList.toggle('invalid', bad); ok = ok && !bad; });
      if (!ok) return;
      lisSetConfig(f.projectId.value, f.apiKey.value); LIS.enabled = true; lisSave(); lisConnect(); toast('Menghubungkan ke Firestore…'); navigate();
    });
    return {};
  }

  const S = lisSummary(), M = lisMduSummary();
  const locs = lisHasData() ? LIS.data.locations : [];
  const syncTxt = S.updatedAt ? `dipublikasikan ${new Date(S.updatedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${S.updatedBy ? ` oleh ${esc(S.updatedBy)}` : ''}` : (LIS.lastSync ? `sinkron ${fmt.time(LIS.lastSync)}` : 'menghubungkan…');
  const modeTxt = LIS.mode === 'sdk' ? 'push realtime' : LIS.mode === 'rest' ? 'polling 30 dtk' : '';
  root.innerHTML = `
    ${head(`<span class="live" style="color:var(--green);background:var(--green-soft)"><i style="background:var(--green)"></i>LIVE</span>&nbsp; Sumber: <b>Monitoring Progres & MDU Lisdes 2026</b> · ${syncTxt}${modeTxt ? ` · ${modeTxt}` : ''} <button class="btn btn-ghost btn-xs" type="button" data-action="lisdes-reconfig">Ubah koneksi</button>`, `<button class="btn btn-outline" type="button" data-action="lisdes-sync">${icon('refresh')} Sinkron</button>`)}
    ${LIS.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Koneksi bermasalah</b>${esc(LIS.error)}${lisHasData() ? ' · menampilkan data terakhir yang tersimpan.' : ''} <button class="btn btn-xs btn-outline" type="button" data-action="lisdes-sync" style="margin-left:8px">Coba lagi</button></div></div>` : ''}
    ${!lisHasData() ? (LIS.error ? '' : `<div class="empty">Mengambil data progres Lisdes dari Firestore…</div>`) : `
    <div class="grid grid-4">
      ${kpiCard({ icon: 'activity', color: 'green', label: 'Progres Realisasi (rata-rata)', value: fmt.pct(S.realisasi), delta: { val: `${S.realisasi - S.rencana >= 0 ? '+' : ''}${fmt.dec(S.realisasi - S.rencana)} pp`, good: S.realisasi >= S.rencana, label: `vs rencana ${fmt.pct(S.rencana)}` }, spark: S.perUp3.map(u => u.realisasi) })}
      ${kpiCard({ icon: 'check', color: 'green', label: 'Lokasi Selesai', value: `${S.status['Selesai'] || 0}<small>/ ${S.n} lokasi</small>`, delta: { val: fmt.pct((S.status['Selesai'] || 0) / (S.n || 1) * 100, 0), good: true, label: 'energize / selesai fisik' } })}
      ${kpiCard({ icon: 'wrench', color: 'primary', label: 'Sedang Dikerjakan', value: fmt.num(S.status['On Progress'] || 0), unit: 'lokasi', delta: { val: `${fmt.num(S.personil)} personil`, good: true, label: 'vendor + warga' } })}
      ${kpiCard({ icon: 'clock', color: 'amber', label: 'Belum Mulai', value: fmt.num(S.status['Belum Mulai'] || 0), unit: 'lokasi', delta: { val: S.cutoffDate ? `cut-off ${esc(S.cutoffDate)}` : '–', good: false, label: 'target selesai 31 Des 2026' } })}
    </div>
    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Progres per UP3', 'Rata-rata rencana (baseline) vs realisasi aktual per lokasi')}
        <div class="legend-inline" style="margin-bottom:10px"><span><i style="background:${C.greenLight}"></i>Rencana</span><span><i style="background:${C.green}"></i>Realisasi</span></div>
        <div class="chart-box h-260"><canvas id="chLisUp3" role="img" aria-label="Progres rencana vs realisasi per UP3"></canvas></div>
        <div class="stat-strip">
          <div><span class="ico">${icon('calendar')}</span><div><small>Mulai Proyek</small><b>${esc(S.startDate || '–')}</b></div></div>
          <div><span class="ico">${icon('flag')}</span><div><small>Data Cut-Off</small><b>${esc(S.cutoffDate || '–')}</b></div></div>
          <div><span class="ico">${icon('layers')}</span><div><small>Tahapan</small><b>${S.perTahap.map(t => `${esc(t.tahap.replace('TAHAP ', 'T'))}: ${t.n}`).join(' · ')}</b></div></div>
          <div><span class="ico">${icon('mapPin')}</span><div><small>Cakupan</small><b>${S.n} lokasi · ${S.perUp3.length} UP3</b></div></div>
        </div>
      </section>
      <section class="card">
        ${cardHead('Status Lokasi', `${S.n} dusun / desa`)}
        <div class="donut-wrap"><canvas id="chLisStatus" role="img" aria-label="Status lokasi"></canvas><div class="donut-center"><b>${S.n}</b><span>Lokasi</span></div></div>
        <div class="legend mt-4">
          ${legendItem(C.green, 'Selesai', 'Fisik 100%', `${S.status['Selesai'] || 0}`)}
          ${legendItem(C.orange, 'On Progress', 'Sedang dikerjakan', `${S.status['On Progress'] || 0}`)}
          ${legendItem(C.amber, 'Belum Mulai', 'Antrean', `${S.status['Belum Mulai'] || 0}`)}
        </div>
        <div class="note mt-4"><span class="ico">${icon('crown')}</span><div><b>UP3 Terdepan</b>${(() => { const b = S.perUp3.slice().sort((a, c) => c.realisasi - a.realisasi)[0]; return b ? `UP3 ${esc(b.up3)}: realisasi ${fmt.pct(b.realisasi)} (${b.selesai}/${b.n} lokasi selesai).` : '–'; })()}</div></div>
      </section>
    </div>
    <div class="grid grid-5-7">
      <section class="card">
        ${cardHead('Realisasi Fisik Akumulasi', 'Gabungan seluruh lokasi · realisasi / rencana')}
        <div class="legend" style="gap:12px">${S.fisik.map(f => { const p = f.rencana ? f.realisasi / f.rencana * 100 : 0; return `<div><div class="row between"><b class="small">${esc(f.nama)}</b><span class="small">${fmt.dec(f.realisasi, f.unit === 'kms' ? 2 : 0)} / ${fmt.dec(f.rencana, f.unit === 'kms' ? 2 : 0)} ${f.unit} · <b>${fmt.pct(p)}</b></span></div>${progress(p, p >= 100 ? C.green : p >= 50 ? C.primary : C.amber, true)}</div>`; }).join('')}</div>
      </section>
      <section class="card">
        ${cardHead('Material MDU Lisdes', M ? `${M.items} item KR · ${M.lokasi} lokasi material` : 'Belum ada data material')}
        ${M ? `<div class="grid grid-2" style="gap:12px">
          <div style="padding:12px;border:1px solid var(--border);border-radius:14px"><small class="muted">Material Diambil Vendor</small><div class="kpi-value" style="font-size:24px;margin:4px 0">${fmt.pct(M.pctDiambil)}</div>${progress(M.pctDiambil, C.green, true)}<div class="small muted mt-2">${fmt.num(M.totalDiambil)} dari ${fmt.num(M.totalVol)} satuan</div></div>
          <div style="padding:12px;border:1px solid var(--border);border-radius:14px"><small class="muted">Status Progres KR</small><div class="row mt-2" style="flex-wrap:wrap;gap:6px">${Object.entries(M.kr).map(([k, v]) => `${badge(k)} <b class="small">${v}</b>`).join('')}</div><small class="muted" style="display:block;margin-top:8px">Gudang: ${Object.entries(M.gudang).map(([g, v]) => `${esc(g)} ${v}`).join(' · ')}</small></div>
        </div>
        <div class="table-wrap mt-3"><table><thead><tr><th>Jenis Material</th><th class="num">Item</th><th class="num">Volume</th><th class="num">Diambil</th><th style="min-width:120px">Progres</th></tr></thead><tbody>
          ${M.perJenis.map(j => { const p = j.volume ? j.diambil / j.volume * 100 : 0; return `<tr><td><b>${esc(j.nama)}</b></td><td class="num">${j.items}</td><td class="num">${fmt.num(j.volume)} <span class="small muted">${esc(j.satuan)}</span></td><td class="num">${fmt.num(j.diambil)}</td><td>${progressRow(p, p >= 100 ? C.green : p > 0 ? C.primary : C.amber)}</td></tr>`; }).join('')}
        </tbody></table></div>` : ''}
      </section>
    </div>
    <section class="card">
      ${cardHead('Daftar Lokasi Proyek', `${S.n} dusun / desa`, `<div class="table-tools"><input class="input" data-table-search placeholder="Cari dusun / desa / kecamatan…" aria-label="Cari lokasi" value="${esc(lisQ)}">${selectHtml('lisUp3', [{ v: 'all', label: 'Semua UP3' }, ...S.perUp3.map(u => ({ v: u.up3, label: 'UP3 ' + u.up3 }))], lisUp3)}${chips('lisSt', [{ v: 'all', label: 'Semua' }, { v: 'Selesai', label: 'Selesai' }, { v: 'On Progress', label: 'On Progress' }, { v: 'Belum Mulai', label: 'Belum Mulai' }], lisSt)}</div>`)}
      <div class="table-wrap"><table><thead><tr><th>Lokasi</th><th>UP3 / Tahap</th><th>Pelaksana</th><th class="num">Rencana</th><th class="num">Realisasi</th><th class="num">Deviasi</th><th style="min-width:130px">Progres</th><th>Status</th></tr></thead><tbody id="lisTbody"></tbody></table></div>
    </section>`}`;

  const offLive = lisdesListener();
  if (!lisHasData()) return { teardown: offLive };
  let filtered = locs;
  const tbody = $('#lisTbody');
  const draw = () => {
    filtered = locs.filter(l => (lisSt === 'all' || l.status === lisSt) && (lisUp3 === 'all' || lisTitle(l.up3) === lisUp3) && (!lisQ || [l.namaDusun, l.namaDesa, l.kecamatan, l.kabupaten, l.pelaksana].join(' ').toLowerCase().includes(lisQ)));
    tbody.innerHTML = filtered.length ? filtered.map(l => { const r = lisNum(l.progresKeseluruhan), p = lisNum(l.rencanaProgres), d = r - p; return `<tr><td><b>${esc(l.namaDusun || l.namaDesa || '–')}</b><span class="sub">${esc([l.namaDesa, l.kecamatan ? 'Kec. ' + l.kecamatan : '', l.kabupaten].filter(Boolean).join(' · '))}</span></td><td>${esc(lisTitle(l.up3))}<span class="sub">${esc(l.tahap || '')}</span></td><td class="small">${esc(l.pelaksana || '–')}</td><td class="num">${fmt.pct(p)}</td><td class="num"><b>${fmt.pct(r)}</b></td><td class="num ${d < 0 ? 'c-red' : 'c-green'}">${d >= 0 ? '+' : ''}${fmt.dec(d)}</td><td>${progressRow(r, l.status === 'Selesai' ? C.green : l.status === 'On Progress' ? C.primary : C.amber)}</td><td>${badge(l.status || '–')}</td></tr>`; }).join('') : `<tr><td colspan="8" class="empty">Tidak ada lokasi yang cocok.</td></tr>`;
  };
  draw();
  $('[data-table-search]').addEventListener('input', e => { lisQ = e.target.value.trim().toLowerCase(); draw(); });
  lisBindView();
  $('#lisUp3').addEventListener('change', e => { lisUp3 = e.target.value; draw(); });
  $('[data-chips="lisSt"]').addEventListener('chipchange', e => { lisSt = e.detail; draw(); });
  mkChart($('#chLisUp3'), { type: 'bar', data: { labels: S.perUp3.map(u => 'UP3 ' + u.up3), datasets: [barDs('Rencana', S.perUp3.map(u => u.rencana), C.greenLight), barDs('Realisasi', S.perUp3.map(u => u.realisasi), C.green)] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.pct(c.parsed.y)}`, footer: i => `${S.perUp3[i[0].dataIndex].selesai}/${S.perUp3[i[0].dataIndex].n} lokasi selesai` } } }, scales: { x: scaleX(), y: scaleY(v => v + '%', { max: 100 }) } } });
  donut($('#chLisStatus'), ['Selesai', 'On Progress', 'Belum Mulai'], [S.status['Selesai'] || 0, S.status['On Progress'] || 0, S.status['Belum Mulai'] || 0], [C.green, C.orange, C.amber]);
  return { teardown: offLive, export: () => ({ name: 'Lisdes-Live', headers: ['No', 'Dusun', 'Desa', 'Kecamatan', 'Kabupaten', 'UP3', 'Tahap', 'Pelaksana', 'Rencana %', 'Realisasi %', 'Deviasi', 'Status', 'Tiang TM real/renc', 'Tiang TR real/renc', 'JTM kms real/renc', 'JTR kms real/renc', 'Gardu real/renc', 'Update'], rows: filtered.map(l => { const f = k => `${lisNum(l[k] && l[k].realisasiTotal)}/${lisNum(l[k] && l[k].rencanaTotal)}`; return [l.no, l.namaDusun, l.namaDesa, l.kecamatan, l.kabupaten, lisTitle(l.up3), l.tahap, l.pelaksana, lisNum(l.rencanaProgres), lisNum(l.progresKeseluruhan), lisNum(l.deviasi), l.status, f('penanamanTiangTM'), f('penanamanTiangTR'), f('penarikanKonduktorTM'), f('penarikanKonduktorTR'), f('garduDistribusi'), l.lastUpdated || '']; }) }) };
}

/* ---------- Lisdes · Rasio Desa Berlistrik — sumber Lisdes Monitor UP3 Masohi (js/lisdes-rdb.js) ---------- */
let lisView = 'rdb', rdbKab = 'all', rdbSt = 'all', rdbTahap = 'all', rdbMapF = 'all';
const lisViewSelect = () => selectHtml('lisView', [{ v: 'rdb', label: 'Rasio Desa Berlistrik (Lisdes Monitor)' }, { v: 'konstruksi', label: 'Progres Konstruksi (Lisdes Monitor)' }, ...(lisView === 'progres' ? [{ v: 'progres', label: 'Progres Lisdes 2026 (UPPK Maluku)' }] : [])], lisView);
function lisBindView() { const s = $('#lisView'); if (s) s.addEventListener('change', e => { lisView = e.target.value; history.replaceState(null, '', '#/lisdes?view=' + lisView); navigate({ soft: true }); }); }
const rdbBadge = code => { const st = RDB_STATUS[code] || RDB_STATUS['-']; return `<span class="badge ${st.cls}">${esc(st.short)}</span>`; };
const rdbTahapBadge = id => { const t = RDB_DUSUN_TAHAP.find(x => x.id === id) || RDB_DUSUN_TAHAP[0]; return `<span class="badge ${t.cls}">${esc(t.label)}</span>`; };
function rdbDashTiles(S) {
  return `<div class="status-tiles">
    <div class="status-tile"><span class="pct c-green">${fmt.pct(S.rdbPln, 1)}</span><b>${S.P}</b><small>Berlistrik PLN</small></div>
    <div class="status-tile"><span class="pct c-amber">${fmt.pct(S.N / S.total * 100, 1)}</span><b>${S.N}</b><small>Non-PLN</small></div>
    <div class="status-tile"><span class="pct c-blue">${fmt.pct(S.L / S.total * 100, 1)}</span><b>${S.L}</b><small>LTSHE</small></div>
    <div class="status-tile"><span class="pct c-red">${fmt.pct(S.B / S.total * 100, 1)}</span><b>${S.B}</b><small>Belum Berlistrik</small></div>
  </div>`;
}
/* Dashboard: daftar desa yang belum berlistrik PLN (Belum, Non-PLN, LTSHE) beserta status Lisdes Monitor dan progres
   roadmap dusunnya (tahap, pasokan, target energize) atau catatan progres admin bila desa belum masuk roadmap. */
function rdbDashTarget() {
  const order = { B: 0, N: 1, L: 2 }; const dus = rdbDusunList();
  const L = rdbDesaList().filter(d => d.latest && d.latest !== 'P' && d.latest !== '-').sort((a, b) => (order[a.latest] ?? 9) - (order[b.latest] ?? 9) || a.nama.localeCompare(b.nama));
  if (!L.length) return `<div class="small muted" style="margin-top:12px">Semua desa sudah berlistrik PLN.</div>`;
  const rows = L.map(d => {
    const ds = dus.filter(x => x.kodeDesa === d.kode); const t = ds[0]; const cat = d.progres || d.catatan || '';
    const prog = t ? `${rdbTahapBadge(t.tahap)} <span class="small muted">${esc(t.pasokan || '–')}${t.targetEnergize ? ` · target ${esc(t.targetEnergize)}` : ''}${ds.length > 1 ? ` · ${ds.length} dusun` : ''}${cat ? ` · ${esc(cat)}` : ''}</span>`
      : `<span class="small muted">${esc(cat || 'Belum masuk roadmap dusun')}</span>`;
    return `<div class="rdb-tgt-item"><div class="rdb-tgt-row"><div><b>${esc(d.nama)}</b><div class="small muted">${esc(d.kec)} · ${esc(d.kab)}</div></div><div class="rdb-tgt-st">${rdbBadge(d.latest)}<div class="small muted">sejak ${esc(rdbSince(d).short)}</div></div></div><div class="rdb-tgt-prog">${prog}</div></div>`;
  }).join('');
  return `<div class="small" style="margin:14px 0 8px"><b>Desa belum berlistrik PLN · ${L.length}</b> <span class="muted">· status Lisdes Monitor &amp; tahap roadmap dusun</span></div><div class="rdb-tgt">${rows}</div>`;
}
function rdbLoginCard() {
  const srv = rdbCanServer(), rev = RDB.health && RDB.health.rev ? ` (server sumber sudah pada revisi ${RDB.health.rev})` : '';
  const head = srv
    ? `<h3 style="font-size:16px">Hubungkan akun Lisdes Monitor untuk semua perangkat</h3><div class="small muted">Cukup satu kali: akun disimpan di server MATA (Data Master) dan pembaruan Lisdes Monitor terbaca otomatis di setiap perangkat tanpa masuk lagi${rev}.${rdbToken() ? ' <b>Sesi di browser ini hanya berlaku untuk perangkat ini</b>; masukkan akun di sini agar perangkat lain ikut LIVE.' : ''}</div>`
    : `<h3 style="font-size:16px">Masuk akun Lisdes Monitor untuk pembaruan terkini</h3><div class="small muted">Tanpa masuk, MATA menampilkan data dasar yang dipublikasikan aplikasi sumber${rev}.</div>`;
  const note = srv
    ? `Akun yang sama dengan aplikasi <a href="${RDB_URL}" target="_blank" rel="noopener">Lisdes Monitor</a> (peran Tamu sudah cukup). Kredensial dikirim ke server MATA dengan kunci master, disimpan terenkripsi di Netlify, dan dipakai server untuk masuk ulang otomatis bila sesi sumber berakhir. Pembaruan diambil tiap 60 detik.`
    : `Akun yang sama dengan aplikasi <a href="${RDB_URL}" target="_blank" rel="noopener">Lisdes Monitor</a> (peran Tamu sudah cukup). Kredensial hanya dikirim ke <code>lisdes-monitor.netlify.app</code>; token sesi disimpan di browser ini dan dapat dikeluarkan kapan saja. Pembaruan diambil tiap 60 detik.${rdbSuperNoKey() ? ' <b>Isi kunci master di Data Master › Kunci tulis</b> agar akun cukup dimasukkan sekali dan terbaca di semua perangkat.' : ''}`;
  return `<section class="card" style="margin-bottom:16px"><div class="grid grid-2" style="align-items:center;gap:18px">
    <div><div class="row" style="gap:12px;margin-bottom:8px;align-items:flex-start"><span class="kpi-icon ${srv ? 'bg-primary' : 'bg-green'}">${icon(srv ? 'layers' : 'users')}</span><div>${head}</div></div>
      <div class="small muted">${note}</div></div>
    <form class="form" id="formRdb" data-mode="${srv ? 'server' : 'browser'}" novalidate autocomplete="off">
      <div class="field"><label for="rdbUser">Nama pengguna</label><input id="rdbUser" name="username" autocomplete="username" required></div>
      <div class="field"><label for="rdbPass">Kata sandi</label><input id="rdbPass" name="password" type="password" autocomplete="current-password" required></div>
      <div class="modal-foot" style="justify-content:flex-start"><button class="btn btn-primary" type="submit">${icon('check')} ${srv ? 'Simpan di server &amp; muat pembaruan' : 'Masuk &amp; muat pembaruan'}</button></div>
    </form></div></section>`;
}
function pageLisdesRdb(root) {
  const actions = `${lisViewSelect()}<a class="btn btn-outline" href="${RDB_URL}" target="_blank" rel="noopener">${icon('zap')} Buka Lisdes Monitor</a>`;
  const headHtml = sub => `<div class="page-head"><div><h2>Listrik Desa (Lisdes)</h2><p>${sub}</p></div><div class="page-actions">${actions}<button class="btn btn-primary" type="button" data-action="export">${icon('download')} Unduh Laporan</button></div></div>`;
  if (!RDB.base) {
    root.innerHTML = `${headHtml('Sumber: <b>Lisdes Monitor UP3 Masohi</b> · Rasio Desa Berlistrik, dusun belum berlistrik, perizinan Lisdes Grid 2026.')}
      ${RDB.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Tidak dapat memuat</b>${esc(RDB.error)} <button class="btn btn-xs btn-outline" type="button" data-action="rdb-retry">Coba lagi</button></div></div>` : `<div class="empty">Memuat data Lisdes Monitor…</div>`}`;
    lisBindView(); return {};
  }
  if (!rdbHasYear()) { root.innerHTML = `${headHtml(`Sumber: <b>Lisdes Monitor UP3 Masohi</b> · Rasio Desa Berlistrik tahun ${rdbYearPick().want}.`)}${yearEmpty('Lisdes (rasio desa berlistrik)', rdbYearPick(), { hint: `Lisdes Monitor belum memiliki periode laporan tahun ${rdbYearPick().want}; data akan muncul otomatis begitu periode pertama tahun ini dipublikasikan.` })}`; lisBindView(); return {}; }
  const ps = rdbYearPeriods(), latest = ps[ps.length - 1], prev = rdbPrev(), yPick = rdbYearPick();
  const S = rdbSummary(), S0 = prev ? rdbSummary(prev.key) : S, tr = rdbTrend(ps.length > 1 ? ps : rdbPeriods()), byKab = rdbSummaryBy('kab');
  const desa = rdbDesaList(), target = desa.filter(d => d.latest !== 'P'), dusun = rdbDusunList(), lok = rdbPerizinan(), trans = rdbTransitions();
  const kabs = [...new Set(desa.map(d => d.kab))].sort();
  const enr = dusun.filter(d => d.tahap === 'energize').length, kon = dusun.filter(d => d.tahap === 'konstruksi').length;
  const pz = lok.map(l => ({ l, p: rdbLokasiProgress(l) })); const pzTot = pz.reduce((a, x) => a + x.p.total, 0), pzDone = pz.reduce((a, x) => a + x.p.done, 0), pzKendala = pz.filter(x => x.p.kendala).length, pzOverdue = pz.reduce((a, x) => a + x.p.overdue, 0);
  const MP = rdbMapPoints();
  const authed = rdbAuthed(), tone = authed ? 'green' : 'amber';
  const status = rdbStatusBar();
  root.innerHTML = `
    ${headHtml(status)}
    ${RDB.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Pembaruan bermasalah</b>${esc(RDB.error)} · menampilkan data terakhir yang tersimpan.</div></div>` : ''}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'home', color: 'green', label: `Rasio Desa Berlistrik PLN · ${latest.label}`, value: fmt.pct(S.rdbPln), delta: { val: `${S.rdbPln - S0.rdbPln >= 0 ? '+' : ''}${fmt.dec(S.rdbPln - S0.rdbPln, 2)} pp`, good: S.rdbPln >= S0.rdbPln, label: `${S.P} dari ${S.total} desa · vs ${prev ? prev.short : '–'}` }, spark: tr.slice(-16).map(t => t.rdbPln) })}
      ${kpiCard({ icon: 'zap', color: 'primary', label: 'Berlistrik (semua sumber)', value: fmt.pct(S.rdbAll), delta: { val: `${S.berlistrik} desa`, label: `${S.N} Non-PLN · ${S.L} LTSHE` }, spark: tr.slice(-16).map(t => t.rdbAll) })}
      ${kpiCard({ icon: 'alert', color: 'red', label: 'Desa Belum Berlistrik', value: fmt.num(S.B), unit: 'desa', delta: { val: `${S.B - S0.B > 0 ? '+' : ''}${S.B - S0.B}`, good: S.B - S0.B <= 0, label: `vs ${prev ? prev.short : '–'} · ${target.length} desa target PLN` } })}
      ${kpiCard({ icon: 'mapPin', color: 'amber', label: 'Dusun Belum Berlistrik (Roadmap)', value: fmt.num(dusun.length), unit: 'dusun', delta: { val: `${enr} energize`, good: enr > 0, label: `${kon} konstruksi · ${dusun.filter(d => d.tahap === 'perizinan').length} perizinan` } })}
    </div>
    ${authed && !(rdbCanServer() && !rdbServerOn()) ? '' : rdbLoginCard()}
    <div class="grid grid-2">
      <section class="card">${cardHead('Tren Rasio Desa Berlistrik', `${esc(ps[0].label)} – ${esc(latest.label)} · ${ps.length} periode`)}<div class="chart-box h-260"><canvas id="chRdbTrend" role="img" aria-label="Tren rasio desa berlistrik"></canvas></div></section>
      <section class="card">${cardHead('Per Kabupaten', `Status desa per ${esc(latest.label)}`)}<div class="table-wrap"><table><thead><tr><th>Kabupaten</th><th class="num">Desa</th><th class="num">PLN</th><th class="num">Non-PLN</th><th class="num">LTSHE</th><th class="num">Belum</th><th style="min-width:140px">RDB PLN</th></tr></thead><tbody>
        ${byKab.map(k => `<tr><td><b>${esc(k.name)}</b></td><td class="num">${k.total}</td><td class="num c-green">${k.P}</td><td class="num">${k.N}</td><td class="num">${k.L}</td><td class="num ${k.B ? 'c-red' : ''}">${k.B}</td><td>${progressRow(k.rdbPln, C.green)}</td></tr>`).join('')}
        <tr><td><b>TOTAL</b></td><td class="num"><b>${S.total}</b></td><td class="num c-green"><b>${S.P}</b></td><td class="num"><b>${S.N}</b></td><td class="num"><b>${S.L}</b></td><td class="num c-red"><b>${S.B}</b></td><td>${progressRow(S.rdbPln, C.green)}</td></tr></tbody></table></div></section>
    </div>
    <section class="card">
      ${cardHead('Peta Lokasi Desa &amp; Dusun Belum Berlistrik', `${MP.dusun.length} dusun roadmap · ${MP.desa.length} desa target PLN berkoordinat${MP.desaTanpaKoordinat ? ` · <span class="c-amber">${MP.desaTanpaKoordinat} desa tanpa koordinat</span>` : ''} · klik titik untuk rincian`, chips('rdbMapF', [{ v: 'all', label: `Semua (${MP.dusun.length + MP.desa.length})` }, { v: 'Grid', label: `Dusun Grid (${MP.dusun.filter(d => d.pasokan === 'Grid').length})` }, { v: 'PLTS', label: `Dusun PLTS (${MP.dusun.filter(d => d.pasokan !== 'Grid').length})` }, { v: 'desa', label: `Desa target (${MP.desa.length})` }], rdbMapF))}
      <div class="kin-map" id="rdbMap" style="height:460px" role="region" aria-label="Peta lokasi desa dan dusun belum berlistrik"></div>
      <div class="kin-map-legend">${RDB_DUSUN_TAHAP.map(t => `<span><i style="background:${t.color};border-radius:50%"></i>Dusun · ${esc(t.label)} (${MP.dusun.filter(d => d.tahap === t.id).length})</span>`).join('')}${['B', 'N', 'L'].map(c => `<span><i style="background:#fff;border:3px solid ${RDB_STATUS[c].color};border-radius:50%;box-sizing:border-box"></i>Desa · ${esc(RDB_STATUS[c].label)} (${MP.desa.filter(d => d.latest === c).length})</span>`).join('')}</div>
    </section>
    <div class="grid grid-2">
      <section class="card">${cardHead('Roadmap Dusun Belum Berlistrik', `${dusun.length} dusun · tahap per dusun`, chips('rdbTahap', [{ v: 'all', label: 'Semua' }, ...RDB_DUSUN_TAHAP.map(t => ({ v: t.id, label: t.label.split(' /')[0] }))], rdbTahap))}
        <div id="rdbDusunWrap" style="max-height:460px;overflow:auto"></div></section>
      <section class="card">${cardHead('Perizinan Jaringan Lisdes Grid 2026', `${lok.length} lokasi · ${pzDone}/${pzTot} tahapan selesai${pzKendala ? ` · <span class="c-red">${pzKendala} kendala</span>` : ''}${pzOverdue ? ` · <span class="c-amber">${pzOverdue} lewat target</span>` : ''}`)}
        <div class="table-wrap"><table><thead><tr><th>Lokasi</th><th>Kabupaten</th><th>Kawasan</th><th style="min-width:150px">Progres</th><th>Tahap berjalan</th></tr></thead><tbody>
        ${pz.length ? pz.map(({ l, p }) => `<tr><td><b>${esc(l.nama)}</b><div class="small muted">${esc(l.jenis || '')}${l.pic ? ` · ${esc(l.pic)}` : ''}</div></td><td>${esc(l.kab || '')}</td><td class="small">${esc(l.kawasan || '')}</td><td>${progressRow(p.pct, p.kendala ? C.red : C.primary)}<div class="small muted">${p.done}/${p.total}${p.overdue ? ` · <span class="c-amber">${p.overdue} lewat target</span>` : ''}</div></td><td class="small">${p.current.length ? p.current.map(c => `<div><b>${esc(c.jalur)}</b>: ${esc(c.tahap)} <span class="muted">(${esc(RDB_TAHAP_STATUS[c.status] || c.status)})</span></div>`).join('') : '<span class="c-green">Semua tahapan selesai</span>'}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">Belum ada data perizinan.</td></tr>'}
        </tbody></table></div></section>
    </div>
    <section class="card">
      ${cardHead('Desa Target PLN', `Belum berlistrik PLN per ${esc(latest.label)} · ${target.length} desa`, `${selectHtml('rdbKab', [{ v: 'all', label: 'Semua Kabupaten' }, ...kabs.map(k => ({ v: k, label: k }))], rdbKab)}${chips('rdbSt', [{ v: 'all', label: 'Semua' }, { v: 'B', label: 'Belum Berlistrik' }, { v: 'N', label: 'Non-PLN' }, { v: 'L', label: 'LTSHE' }], rdbSt)}`)}
      <div id="rdbTargetWrap"></div>
    </section>
    <section class="card">
      ${cardHead('Perubahan Status Terbaru', `${trans.length} perubahan tercatat sejak ${esc(ps[0].label)}`)}
      <div class="table-wrap"><table><thead><tr><th>Periode</th><th>Desa</th><th>Kecamatan</th><th>Kabupaten</th><th>Dari</th><th>Menjadi</th></tr></thead><tbody>
      ${trans.slice(0, 12).map(t => `<tr><td>${esc(t.period.label)}</td><td><b>${esc(t.nama)}</b></td><td>${esc(t.kec)}</td><td>${esc(t.kab)}</td><td>${rdbBadge(t.from)}</td><td>${rdbBadge(t.to)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum ada perubahan status.</td></tr>'}
      </tbody></table></div>
    </section>`;
  const drawDusun = () => { const L = dusun.filter(d => rdbTahap === 'all' || d.tahap === rdbTahap); $('#rdbDusunWrap').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Dusun</th><th>Desa / Kecamatan</th><th>Kabupaten</th><th>Pasokan</th><th>Tahap</th><th>Target</th></tr></thead><tbody>${L.length ? L.map(d => `<tr><td><b>${esc(d.dusun)}</b><div class="small muted">Roadmap ${d.tahun || ''}${d.pic ? ` · ${esc(d.pic)}` : ''}</div></td><td>${esc(d.desa)}<div class="small muted">${esc(d.kec)}</div></td><td>${esc(d.kab)}</td><td>${esc(d.pasokan || '–')}</td><td>${rdbTahapBadge(d.tahap)}</td><td class="small">${d.targetEnergize ? esc(d.targetEnergize) : '–'}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">Tidak ada dusun pada tahap ini.</td></tr>'}</tbody></table></div>`; };
  const drawTarget = () => { const L = target.filter(d => (rdbKab === 'all' || d.kab === rdbKab) && (rdbSt === 'all' || d.latest === rdbSt)); $('#rdbTargetWrap').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Desa</th><th>Kecamatan</th><th>Kabupaten</th><th>Status</th><th>Sejak</th><th>Progres / Catatan</th></tr></thead><tbody>${L.length ? L.map(d => `<tr><td><b>${esc(d.nama)}</b><div class="small muted">${esc(d.jenis || '')} · ${esc(d.kode)}</div></td><td>${esc(d.kec)}</td><td>${esc(d.kab)}</td><td>${rdbBadge(d.latest)}</td><td class="small">${esc(rdbSince(d).label)}</td><td class="small">${esc(d.progres || d.catatan || '–')}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">Semua desa berlistrik PLN pada filter ini.</td></tr>'}</tbody></table></div>`; };
  drawDusun(); drawTarget(); lisBindView();
  /* ---- peta Leaflet: dusun (isi warna tahap) & desa target PLN (cincin warna status) ---- */
  let rdbMap = null, rdbLayer = null;
  const tahapOf = id => RDB_DUSUN_TAHAP.find(t => t.id === id) || RDB_DUSUN_TAHAP[0];
  const drawMap = () => {
    if (typeof L === 'undefined' || !$('#rdbMap')) return;
    if (!rdbMap) {
      rdbMap = L.map('rdbMap', { scrollWheelZoom: false, attributionControl: true });
      mataTiles().addTo(rdbMap);
    }
    if (rdbLayer) rdbLayer.remove(); rdbLayer = L.layerGroup().addTo(rdbMap);
    const pts = [];
    const showDus = rdbMapF !== 'desa', showDesa = rdbMapF === 'all' || rdbMapF === 'desa';
    if (showDus) MP.dusun.filter(d => rdbMapF === 'all' || rdbMapF === 'desa' || (rdbMapF === 'Grid' ? d.pasokan === 'Grid' : d.pasokan !== 'Grid')).forEach(d => {
      const t = tahapOf(d.tahap);
      const mk = L.circleMarker([d.lat, d.lng], { radius: 8, color: '#fff', weight: 2, fillColor: t.color, fillOpacity: .95 }).addTo(rdbLayer);
      mk.bindTooltip(`<b>${esc(d.dusun)}</b><span>Desa ${esc(d.desa)} · ${esc(d.pasokan || '')}</span>`, { direction: 'top', offset: [0, -8], className: 'kin-map-label', opacity: 1 });
      mk.bindPopup(mapPop({ accent: t.color, kicker: `Dusun · ${esc(d.kab)}`, title: `Dusun ${d.dusun}`, sub: `Desa ${esc(d.desa)}, Kec. ${esc(d.kec)}`, status: { label: t.label, color: t.color },
        rows: [{ k: 'Pasokan', v: d.pasokan || '–' }, { k: 'Tahun roadmap', v: String(d.tahun || '–') }, d.targetEnergize && { k: 'Target energize', v: d.targetEnergize, wrap: true }, d.pic && { k: 'PIC', v: d.pic, wrap: true }, { k: 'Koordinat', v: `${Number(d.lat).toFixed(5)}, ${Number(d.lng).toFixed(5)}` }],
        note: d.catatan ? esc(d.catatan) : '', action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/dusun/${encodeURIComponent(d.id)}" target="_blank" rel="noopener">${icon('arrowRight')} Buka di Lisdes Monitor</a>` }), MPOP_OPT);
      pts.push([d.lat, d.lng]);
    });
    if (showDesa) MP.desa.forEach(d => {
      const st = RDB_STATUS[d.latest] || RDB_STATUS['-'];
      const mk = L.circleMarker([d.lat, d.lng], { radius: 12, color: st.color, weight: 3.5, fillColor: '#fff', fillOpacity: .9 }).addTo(rdbLayer);
      mk.bindTooltip(`<b>${esc(d.nama)}</b><span>${esc(st.label)}</span>`, { direction: 'top', offset: [0, -12], className: 'kin-map-label', opacity: 1 });
      mk.bindPopup(mapPop({ accent: st.color, kicker: `${esc(d.jenis || 'Desa')} · ${esc(d.kode)}`, title: d.nama, sub: `Kec. ${esc(d.kec)}, ${esc(d.kab)}`, status: { label: st.label, color: st.color },
        rows: [{ k: `Status ${latest.label}`, v: st.short || st.label, color: st.color }, { k: 'Sejak', v: rdbSince(d).label }, (d.progres || d.catatan) && { k: 'Progres', v: d.progres || d.catatan, wrap: true }],
        note: `Koordinat dari ${esc(d.src)}`, action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/rdb/${encodeURIComponent(d.kode)}" target="_blank" rel="noopener">${icon('arrowRight')} Buka di Lisdes Monitor</a>` }), MPOP_OPT);
      pts.push([d.lat, d.lng]);
    });
    const ptsIn = pts.filter(([la, ln]) => la > -5.3 && la < -2.2 && ln > 127.3 && ln < 132.5); // abaikan koordinat sumber yang keliru (jauh di luar Seram) saat mengatur zoom
    if (ptsIn.length) rdbMap.fitBounds(ptsIn, { padding: [36, 36], maxZoom: 11 }); else if (pts.length) rdbMap.fitBounds(pts, { padding: [36, 36], maxZoom: 11 }); else rdbMap.setView([-3.3, 129.0], 8);
    setTimeout(() => rdbMap && rdbMap.invalidateSize(), 50);
  };
  drawMap();
  $('[data-chips="rdbMapF"]').addEventListener('chipchange', e => { rdbMapF = e.detail; drawMap(); });
  $('[data-chips="rdbTahap"]').addEventListener('chipchange', e => { rdbTahap = e.detail; drawDusun(); });
  $('[data-chips="rdbSt"]').addEventListener('chipchange', e => { rdbSt = e.detail; drawTarget(); });
  $('#rdbKab').addEventListener('change', e => { rdbKab = e.target.value; drawTarget(); });
  const lf = $('#formRdb'); if (lf) lf.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, btn = f.querySelector('button[type=submit]');
    if (!f.username.value.trim() || !f.password.value) { toast('Isi nama pengguna dan kata sandi.', true); return; }
    btn.disabled = true;
    const srv = f.dataset.mode === 'server';
    try { const u = await (srv ? rdbServerLogin : rdbLogin)(f.username.value, f.password.value); toast(srv ? `Akun Lisdes Monitor (${u.nama || u.username}) tersimpan di server · semua perangkat memuat pembaruan.` : `Masuk Lisdes Monitor sebagai ${u.nama || u.username}.`); navigate({ soft: true }); }
    catch (err) { btn.disabled = false; toast(err.message || 'Gagal masuk.', true); }
  });
  mkChart($('#chRdbTrend'), { type: 'line', data: { labels: tr.map(t => t.short), datasets: [lineDs('RDB PLN', tr.map(t => +t.rdbPln.toFixed(2)), C.green), lineDs('Semua sumber', tr.map(t => +t.rdbAll.toFixed(2)), C.primary, { fill: false })] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.pct(c.parsed.y, 2)}` } } }, scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, autoSkip: true, maxTicksLimit: 9 } }), y: { grid: { color: C.grid }, border: { display: false }, ticks: { color: C.axis, callback: v => v + '%' } } } } });
  return { teardown: () => { if (rdbMap) { rdbMap.remove(); rdbMap = null; } }, export: () => ({ name: 'Lisdes-RDB-' + latest.key, headers: ['Kode', 'Desa', 'Jenis', 'Kecamatan', 'Kabupaten', 'Status ' + latest.label, 'Sejak', 'Progres / Catatan'], rows: target.map(d => [d.kode, d.nama, d.jenis || '', d.kec, d.kab, RDB_STATUS[d.latest].label, rdbSince(d).label, d.progres || d.catatan || '']) }) };
}
/* ---------- Progres Konstruksi · Lisdes APBN 2026 (Lisdes Monitor, halaman #/konstruksi) ---------- */
let konsSt = '', konsQ = '', konsKec = '', konsLok = '';
const konsPill = s => { const st = RDB_KSTATUS[s] || RDB_KSTATUS.belum; return `<span class="badge ${st.cls}">${esc(st.short)}</span>`; };
const konsQty = (v, it) => fmt.dec(v || 0, it.dec);
const konsTone = p => p >= 100 ? C.green : p > 0 ? C.orange : C.muted;
function rdbStatusBar() {
  const authed = rdbAuthed(), tone = authed ? 'green' : 'amber';
  return `<span class="live" style="color:var(--${tone});background:var(--${tone}-soft)"><i style="background:var(--${tone})"></i>${authed ? 'LIVE' : 'PUBLIK'}</span>&nbsp; Sumber: <b>Lisdes Monitor UP3 Masohi</b> · ${esc(rdbSyncText())}${authed ? ` · akun <b>${esc(rdbUserLabel())}</b>${rdbServerOn() ? ' <span class="badge bg-primary" title="Akun disimpan di server MATA; semua perangkat memakainya">bersama · server</span>' : ''} <button class="btn btn-ghost btn-xs" type="button" data-action="rdb-sync">${icon('refresh')} Segarkan</button>${rdbServerOn() ? (rdbCanServer() ? `<button class="btn btn-ghost btn-xs" type="button" data-action="rdb-logout" title="Hapus akun bersama dari server; semua perangkat kembali ke data dasar publik">Putuskan akun server</button>` : '') : `<button class="btn btn-ghost btn-xs" type="button" data-action="rdb-logout">Keluar</button>`}` : ''}`;
}
function pageLisdesKonstruksi(root) {
  const actions = `${lisViewSelect()}<a class="btn btn-outline" href="${RDB_URL}/#/konstruksi" target="_blank" rel="noopener">${icon('zap')} Buka Lisdes Monitor</a><button class="btn btn-outline" type="button" data-kons="wa" title="Kartu gambar + teks laporan untuk grup WhatsApp">${icon('share')} Laporan WA</button>`;
  const bindWa = () => { const b = root.querySelector('[data-kons="wa"]'); if (b) b.addEventListener('click', () => konsWaOpen()); };
  const headHtml = sub => `<div class="page-head"><div><h2>Listrik Desa · Progres Konstruksi</h2><p>${sub}</p></div><div class="page-actions">${actions}<button class="btn btn-primary" type="button" data-action="export">${icon('download')} Unduh Laporan</button></div></div>`;
  if (!rdbKonstruksiOk()) {
    root.innerHTML = `${headHtml('Sumber: <b>Lisdes Monitor UP3 Masohi</b> · progres pekerjaan Lisdes APBN 2026 per lokasi (tiang, JTM, JTR, gardu, SLO) dan Kurva S.')}
      ${RDB.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Tidak dapat memuat</b>${esc(RDB.error)} <button class="btn btn-xs btn-outline" type="button" data-action="rdb-retry">Coba lagi</button></div></div>` : `<div class="empty">Memuat data progres konstruksi dari Lisdes Monitor…</div>`}`;
    lisBindView(); bindWa(); return {};
  }
  const all = rdbKonstruksiList(), S = rdbKonstruksiSummary(all), lap = rdbKonstruksiLaporan();
  const kecs = [...new Set(all.map(l => l.kec).filter(Boolean))].sort();
  if (konsLok && !all.some(l => l.id === konsLok)) konsLok = '';
  const focus = konsLok ? all.find(l => l.id === konsLok) : null, K = rdbKonstruksiKurva(focus ? [focus] : null), SK = focus ? rdbKonstruksiSummary([focus]) : S;
  const dev = K.cutoff ? K.cutoff.realisasi - K.cutoff.rencana : null;
  const byKec = kecs.map(k => { const ls = all.filter(l => l.kec === k); const g = id => ls.filter(l => RDB_KSTATUS[l.status].grup === id).length; return { kec: k, kab: ls[0].kab, n: ls.length, selesai: g('selesai'), fisik: g('fisik'), progres: g('progres'), belum: g('belum'), avg: ls.reduce((a, l) => a + rdbKonstruksiProgress(l).fisik, 0) / ls.length }; });
  const pts = rdbKonstruksiPoints(all); const nSlo = S.sloTerbit + S.sloBelum;
  const tglLap = lap.tanggal ? fmt.date(lap.tanggal) : '–', target0 = all.find(l => l.target);
  const KURVA_LABEL = { s: 'kurva S standar (lambat–cepat–lambat)', linear: 'linear (merata tiap minggu)', depan: 'depan (cepat di awal)', belakang: 'belakang (menumpuk di akhir)' };
  const tile = (pct, pctCls, val, small) => `<div class="status-tile"><span class="pct ${pctCls}">${pct}</span><b>${val}</b><small>${small}</small></div>`;
  const mt = SK.mat.tiang, kon = { r: SK.mat.jtm.rencana + SK.mat.jtr.rencana, a: SK.mat.jtm.realisasi + SK.mat.jtr.realisasi };
  root.innerHTML = `
    ${headHtml(rdbStatusBar())}
    ${RDB.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Pembaruan bermasalah</b>${esc(RDB.error)} · menampilkan data terakhir yang tersimpan.</div></div>` : ''}
    <div class="grid grid-3 grid-kons">
      ${kpiCard({ icon: 'layers', color: 'primary', label: `Total lokasi · ${esc(lap.program || 'Lisdes APBN 2026')}`, value: fmt.num(S.n), unit: 'lokasi', delta: { val: `rata-rata fisik ${Math.round(S.fisik)}%`, good: S.fisik >= 50, label: `${kecs.length} kecamatan · laporan per ${tglLap}` } })}
      ${kpiCard({ icon: 'check', color: 'green', label: 'Selesai (SLO terbit)', value: fmt.num(S.selesai), unit: 'lokasi', delta: { val: `${S.pctSelesai}%`, good: S.selesai > 0, label: 'dari total lokasi · semua item & SLO tuntas' } })}
      ${kpiCard({ icon: 'home', color: 'blue', label: 'Selesai fisik · SLO proses', value: fmt.num(S.selesaiFisik), unit: 'lokasi', delta: { val: `${S.pctFisik}%`, good: true, label: 'konstruksi tuntas, menunggu SLO terbit' } })}
      ${kpiCard({ icon: 'activity', color: 'orange', label: 'Progress', value: fmt.num(S.progres), unit: 'lokasi', delta: { val: `${S.byStatus.progres} on progress`, good: true, label: `${S.byStatus.persiapan} persiapan material · ${S.pctProgres}% dari total` } })}
      ${kpiCard({ icon: 'alert', color: 'amber', label: 'Belum mulai', value: fmt.num(S.belum), unit: 'lokasi', delta: S.overdue ? { val: `${S.overdue} lokasi lewat target`, good: false, label: `${S.pctBelum}% dari total` } : { val: `${S.pctBelum}%`, good: S.belum === 0, label: target0 ? `target selesai ${fmt.date(target0.target)}` : 'dari total lokasi' } })}
      ${kpiCard({ icon: 'flag', color: 'purple', label: 'SLO terbit', value: fmt.num(S.sloTerbit), unit: `/ ${nSlo} lokasi`, delta: { val: fmt.pct(nSlo ? S.sloTerbit / nSlo * 100 : 0, 0), good: S.sloTerbit === nSlo, label: `${S.sloBelum} lokasi SLO masih proses` } })}
    </div>
    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Peta lokasi konstruksi', `${pts.length} dari ${all.length} lokasi berkoordinat · warna = status pekerjaan · ukuran = tiang rencana · klik titik untuk rincian`)}
        <div class="kin-map" id="konsMap" style="height:420px" role="region" aria-label="Peta lokasi konstruksi Lisdes APBN 2026"></div>
        <div class="kin-map-legend">${RDB_KGRUP.map(g => `<span><i style="background:${g.color};border-radius:50%"></i>${g.label}</span>`).join('')}</div>
      </section>
      <section class="card">
        ${cardHead('Rekap material & pekerjaan', 'Akumulasi realisasi terhadap rencana seluruh lokasi')}
        <div class="kons-mat">${RDB_KITEMS.map(it => { const m = S.mat[it.id]; return `<div class="kons-mat-row"><div class="row-between"><b>${it.label}</b><span class="small muted">${konsQty(m.realisasi, it)} / ${konsQty(m.rencana, it)} ${it.satuan}</span></div>${progressRow(m.pct, konsTone(m.pct))}<small class="muted">${m.lokasiSelesai}/${m.lokasi} lokasi selesai</small></div>`; }).join('')}</div>
      </section>
    </div>
    <section class="card">
      ${cardHead('Kurva-S Pemantauan Progres Konstruksi', `Rencana kumulatif (baseline) vs realisasi aktual · M-0 ${fmt.date(K.mulai)} · target 100% ${fmt.date(K.target)} (M-${K.targetW.toFixed(1).replace('.', ',')})${K.cutoff ? ` · cut-off H-1 ${fmt.date(K.cutoff.date)} (${K.cutoff.label})${K.cutoff.dataDate ? ` · data terakhir ${fmt.date(K.cutoff.dataDate)}` : ''}` : ' · belum ada titik realisasi'}`, selectHtml('konsLok', [{ v: '', label: `Semua lokasi UP3 Masohi (${Math.round(S.fisik)}%)` }, ...all.map(l => ({ v: l.id, label: `Dusun ${l.dusun} · Desa ${l.desa} (${Math.round(rdbKonstruksiProgress(l).fisik)}%)` }))], konsLok))}
      <div class="status-tiles" style="margin:0 0 14px">
        ${focus ? tile(`${Math.round(SK.fisik)}% fisik`, 'c-primary', esc(RDB_KSTATUS[focus.status].short), esc(focus.kec)) : tile(`${Math.round(SK.fisik)}% fisik`, 'c-primary', `${SK.selesai + SK.selesaiFisik} <small style="font-size:12px;color:var(--muted)">/ ${SK.n}</small>`, 'lokasi fisik tuntas')}
        ${K.cutoff ? tile(dev !== null ? `${dev >= 0 ? '+' : ''}${dev.toFixed(1)} poin vs rencana` : '–', dev === null ? 'c-muted' : dev >= -0.5 ? 'c-green' : dev >= -10 ? 'c-amber' : 'c-red', `${Math.round(K.cutoff.realisasi)}%`, `realisasi cut-off · rencana ${Math.round(K.cutoff.rencana)}%`) : tile('–', 'c-muted', '–', 'belum ada realisasi')}
        ${tile(`${mt.rencana ? Math.round(mt.realisasi / mt.rencana * 100) : 0}%`, mt.rencana && mt.realisasi >= mt.rencana ? 'c-green' : 'c-amber', konsQty(mt.realisasi, RDB_KITEMS[0]), `/ ${konsQty(mt.rencana, RDB_KITEMS[0])} btg tiang`)}
        ${tile(`${kon.r ? Math.round(kon.a / kon.r * 100) : 0}%`, kon.r && kon.a >= kon.r ? 'c-green' : 'c-amber', fmt.dec(kon.a, 2), `/ ${fmt.dec(kon.r, 2)} kms konduktor (JTM + JTR)`)}
      </div>
      <div class="chart-box h-300"><canvas id="chKons" role="img" aria-label="Kurva S rencana kumulatif vs realisasi progres konstruksi"></canvas></div>
      <div class="small muted" style="margin-top:10px">Baseline: ${K.manualLokasi ? 'titik rencana khusus lokasi ini' : K.manual ? 'titik rencana yang diatur Admin Lisdes Monitor (interpolasi linear)' : (KURVA_LABEL[K.kurva] || KURVA_LABEL.s) + ' dari M-0 ke target'}. Realisasi = progres fisik rata-rata item (tiang, JTM, JTR, gardu, SLO) yang diinterpolasi antar titik tercatat; titik baru tercatat setiap Admin memperbarui progres di Lisdes Monitor.${focus ? '' : ' Kurva total = rata-rata seluruh lokasi.'}</div>
    </section>
    <section class="card">
      ${cardHead('Status per lokasi', `<span id="konsCount">${all.length}</span> dari ${all.length} lokasi · realisasi / rencana per item · ✓ = item tuntas`, `<div class="table-tools">${chips('konsSt', [{ v: '', label: `Semua (${S.n})` }, { v: 'selesai', label: `Selesai (${S.selesai})` }, { v: 'fisik', label: `Selesai fisik (${S.selesaiFisik})` }, { v: 'progres', label: `Progress (${S.progres})` }, { v: 'belum', label: `Belum mulai (${S.belum})` }], konsSt)}${selectHtml('konsKec', [{ v: '', label: 'Semua kecamatan' }, ...kecs.map(k => ({ v: k, label: k }))], konsKec)}<input class="input" data-table-search placeholder="Cari dusun / desa…" aria-label="Cari lokasi" value="${esc(konsQ)}"></div>`)}
      <div class="table-wrap"><table class="kons-table"><thead><tr><th>No</th><th>Lokasi</th>${RDB_KITEMS.map(it => `<th class="num">${it.label} <small class="muted" style="text-transform:none">${it.satuan}</small></th>`).join('')}<th style="min-width:150px">Progres fisik</th><th>Status</th><th>Target</th></tr></thead><tbody id="konsBody"></tbody></table></div>
    </section>
    <div class="grid grid-2">
      <section class="card">
        ${cardHead('Per kecamatan', `${kecs.length} kecamatan · ${all.length} lokasi`)}
        <div class="table-wrap"><table><thead><tr><th>Kecamatan</th><th class="num">Lokasi</th><th class="num">Selesai</th><th class="num">Fisik</th><th class="num">Progress</th><th class="num">Belum</th><th style="min-width:130px">Rata-rata fisik</th></tr></thead><tbody>
          ${byKec.map(k => `<tr><td><b>${esc(k.kec)}</b><div class="small muted">${esc(k.kab)}</div></td><td class="num">${k.n}</td><td class="num c-green">${k.selesai}</td><td class="num c-blue">${k.fisik}</td><td class="num c-orange">${k.progres}</td><td class="num ${k.belum ? 'c-red' : ''}">${k.belum}</td><td>${progressRow(k.avg, konsTone(k.avg))}</td></tr>`).join('')}
          <tr><td><b>TOTAL</b></td><td class="num"><b>${S.n}</b></td><td class="num c-green"><b>${S.selesai}</b></td><td class="num c-blue"><b>${S.selesaiFisik}</b></td><td class="num c-orange"><b>${S.progres}</b></td><td class="num c-red"><b>${S.belum}</b></td><td>${progressRow(S.fisik, konsTone(S.fisik))}</td></tr>
        </tbody></table></div>
      </section>
      <section class="card">
        ${cardHead('Info laporan', 'Kepala laporan progres yang dibagikan di grup WA · dikelola Admin Lisdes Monitor', `<a class="btn btn-ghost btn-sm" href="${RDB_URL}/#/konstruksi/laporan" target="_blank" rel="noopener">Laporan progres</a>`)}
        <div class="table-wrap"><table><tbody>
          <tr><td class="muted" style="width:40%">Program</td><td><b>${esc(lap.program || '–')}</b></td></tr>
          <tr><td class="muted">Unit / wilayah</td><td>${esc(lap.unit || '–')} · ${esc(lap.uiw || '')}</td></tr>
          <tr><td class="muted">Ditujukan kepada</td><td>${esc(lap.kepada || '–')}</td></tr>
          <tr><td class="muted">Tanggal laporan sumber</td><td>${tglLap}</td></tr>
          <tr><td class="muted">Mulai pelaksanaan (M-0)</td><td>${lap.mulai ? fmt.date(lap.mulai) : '–'}</td></tr>
          <tr><td class="muted">Tahap paket</td><td>${S.tahapLengkap ? Object.keys(S.tahap).sort((a, b) => Number(a) - Number(b)).map(t => `Tahap ${esc(t)}: ${S.tahap[t]} lokasi`).join(' · ') : esc(lap.tahapTeks || '–').split('\n').join(' · ')}</td></tr>
          <tr><td class="muted">PIC pelaksana</td><td>${esc([...new Set(all.map(l => l.pic).filter(Boolean))].join(', ') || '–')}</td></tr>
        </tbody></table></div>
      </section>
    </div>`;
  const itemCell = (l, it) => { const v = l.item[it.id]; if (!(v.rencana > 0) && !(v.realisasi > 0)) return '<td class="num muted">–</td>'; const p = rdbKonstruksiItemPct(v); return `<td class="num"><b class="${p >= 100 ? 'c-green' : p > 0 ? 'c-orange' : 'muted'}">${konsQty(v.realisasi, it)}</b><span class="muted"> / ${konsQty(v.rencana, it)}</span>${p >= 100 ? ' <span class="c-green">✓</span>' : ''}</td>`; };
  const draw = () => {
    const rows = all.filter(l => (!konsSt || RDB_KSTATUS[l.status].grup === konsSt) && (!konsKec || l.kec === konsKec) && (!konsQ || (l.dusun + ' ' + l.desa + ' ' + l.kec).toLowerCase().includes(konsQ)));
    $('#konsCount').textContent = rows.length;
    $('#konsBody').innerHTML = rows.length ? rows.map(l => { const p = rdbKonstruksiProgress(l); return `<tr><td class="num muted">${l.no}</td><td><a href="${RDB_URL}/#/konstruksi/${encodeURIComponent(l.id)}" target="_blank" rel="noopener" style="text-decoration:none"><b>Dusun ${esc(l.dusun)}</b></a><div class="small muted">Desa ${esc(l.desa)} · Kec. ${esc(l.kec)}${l.tahap ? ` · Tahap ${esc(l.tahap)}` : ''}</div></td>${RDB_KITEMS.map(it => itemCell(l, it)).join('')}<td>${progressRow(p.fisik, konsTone(p.fisik))}<div class="small muted">${p.itemDone}/${p.itemTotal} item selesai</div></td><td>${konsPill(l.status)}</td><td class="small" style="white-space:nowrap">${l.target ? `<span class="${p.overdue ? 'c-red' : ''}">${fmt.date(l.target)}${p.overdue ? `<br><small>${-p.daysLeft} hari lewat</small>` : ''}</span>` : '–'}</td></tr>`; }).join('') : `<tr><td colspan="${RDB_KITEMS.length + 5}"><div class="empty">Tidak ada lokasi yang cocok dengan filter.</div></td></tr>`;
  };
  draw();
  let konsMap = null;
  if (window.L && $('#konsMap')) {
    konsMap = L.map('konsMap', { scrollWheelZoom: false }); mataTiles().addTo(konsMap); const b = [];
    pts.forEach(({ l, lat, lng }) => { const st = RDB_KSTATUS[l.status], p = rdbKonstruksiProgress(l); const r = Math.max(7, Math.min(16, 5 + Math.sqrt(l.item.tiang.rencana || 0) * 1.1));
      L.circleMarker([lat, lng], { radius: r, color: '#fff', weight: 2, fillColor: st.color, fillOpacity: .92 }).addTo(konsMap)
        .bindTooltip(`<b>${esc(l.dusun)}</b><span>${esc(st.short)} · ${Math.round(p.fisik)}%</span>`, { direction: 'top', offset: [0, -r], className: 'kin-map-label', opacity: 1 })
        .bindPopup(mapPop({ accent: st.color, kicker: `Lisdes APBN 2026 · ${esc(l.kec)}`, title: `Dusun ${l.dusun}`, sub: `Desa ${esc(l.desa)}, ${esc(l.kab)}`, status: { label: st.label, color: st.color },
          rows: [{ k: 'Progres fisik', v: `${Math.round(p.fisik)}%`, hi: true, color: st.color }, ...RDB_KITEMS.filter(it => l.item[it.id].rencana > 0).map(it => ({ k: it.label, v: `${konsQty(l.item[it.id].realisasi, it)} / ${konsQty(l.item[it.id].rencana, it)}`, unit: it.satuan })), l.target && { k: 'Target selesai', v: fmt.date(l.target), color: p.overdue ? C.red : undefined }],
          note: l.pic ? `PIC ${esc(l.pic)}` : '', action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/konstruksi/${encodeURIComponent(l.id)}" target="_blank" rel="noopener">Buka di Lisdes Monitor ${icon('external')}</a>` }), MPOP_OPT);
      b.push([lat, lng]); });
    const bIn = b.filter(([la, ln]) => la > -5.3 && la < -2.2 && ln > 127.3 && ln < 132.5);
    if (bIn.length) konsMap.fitBounds(bIn, { padding: [30, 30], maxZoom: 11 }); else if (b.length) konsMap.fitBounds(b, { padding: [30, 30], maxZoom: 11 }); else konsMap.setView([-3.3, 129.3], 8);
    setTimeout(() => konsMap && konsMap.invalidateSize(), 50);
  }
  const cutIdx = K.cutoff ? K.weeks.reduce((m, w) => w.realisasi == null ? m : w.w, -1) : -1; // titik cut-off digambar pada minggu terakhir yang punya realisasi (sumbu kategori mingguan)
  mkChart($('#chKons'), { type: 'line', data: { labels: K.weeks.map(w => w.label), datasets: [
    { label: 'Rencana kumulatif (baseline)', data: K.weeks.map(w => +w.rencana.toFixed(1)), borderColor: C.primary, borderDash: [6, 4], borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, fill: false, tension: .3 },
    lineDs('Realisasi aktual', K.weeks.map(w => w.realisasi == null ? null : +w.realisasi.toFixed(1)), C.green, { spanGaps: false }),
    ...(K.cutoff ? [{ label: `Cut-off ${fmt.date(K.cutoff.date)}`, data: K.weeks.map(w => w.w === cutIdx ? +K.cutoff.realisasi.toFixed(1) : null), borderColor: C.red, backgroundColor: C.red, pointRadius: 6, pointHoverRadius: 7, showLine: false, fill: false }] : [])] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { title: items => { const w = K.weeks[items[0].dataIndex]; return `${w.label} · ${fmt.date(w.date)}`; }, label: c => c.parsed.y == null ? null : ` ${c.dataset.label}: ${fmt.pct(c.parsed.y, 0)}` } } }, scales: { x: scaleX(), y: { ...scaleY(v => v + '%'), max: 100 } } } });
  lisBindView(); bindWa();
  $('[data-chips="konsSt"]').addEventListener('chipchange', e => { konsSt = e.detail; draw(); });
  $('#konsKec').addEventListener('change', e => { konsKec = e.target.value; draw(); });
  $('[data-table-search]').addEventListener('input', e => { konsQ = e.target.value.trim().toLowerCase(); draw(); });
  $('#konsLok').addEventListener('change', e => { konsLok = e.target.value; navigate({ soft: true }); });
  return { teardown: () => { if (konsMap) { konsMap.remove(); konsMap = null; } }, export: () => ({ name: 'Lisdes-Progres-Konstruksi-' + (lap.tanggal || ''), headers: ['No', 'Dusun', 'Desa', 'Kecamatan', 'Kabupaten', 'Tahap paket', ...RDB_KITEMS.flatMap(it => [`${it.label} rencana (${it.satuan})`, `${it.label} realisasi (${it.satuan})`]), 'Progres fisik (%)', 'Status', 'Target', 'PIC'], rows: all.map(l => { const p = rdbKonstruksiProgress(l); return [l.no, l.dusun, l.desa, l.kec, l.kab, l.tahap || '', ...RDB_KITEMS.flatMap(it => [l.item[it.id].rencana, l.item[it.id].realisasi]), Math.round(p.fisik), RDB_KSTATUS[l.status].label, l.target || '', l.pic]; }) }) };
}
function pageLisdes(root) { // view=rdb (Rasio Desa Berlistrik) | view=konstruksi (Progres Konstruksi) — keduanya Lisdes Monitor; view=progres (UPPK, hanya lewat tautan langsung: pengaturan sumber Material MDU)
  if (lisView === 'progres') return pageLisdesLive(root);
  const off = lisdesListener(); // render ulang saat data dasar selesai dimuat / pembaruan server tiba
  const r = (lisView === 'konstruksi' ? pageLisdesKonstruksi(root) : pageLisdesRdb(root)) || {}; const td = r.teardown;
  r.teardown = () => { off(); if (td) td(); }; return r;
}

/* ======================= SISTEM (Neraca Daya & HOP BBM) ======================= */
let sisView = 'neraca', sisSt = 'all', sisHopSt = 'all';
const sisViewSelect = () => selectHtml('sisView', [{ v: 'neraca', label: 'Neraca Daya Sistem' }, { v: 'hop', label: 'HOP BBM Sistem' }], sisView);
const sisBadge = st => { const o = SIS_STATUS[st]; return `<span class="badge ${o ? o.cls : 'bg-purple'}">${esc(st === 'Aman' ? 'Normal' : st)}</span>`; };
const sisHopBadge = r => r.status ? `<span class="badge ${r.stCls}">${esc(r.status)}</span>` : '<span class="badge bg-purple no-dot">Tidak ada data</span>';
const sisLooker = view => `${SIS_SOURCE_URL}${SIS_PAGE[view] ? '/page/' + SIS_PAGE[view] : ''}`;
const sisEmbedUrl = view => { const code = sisViewOf(view); return `https://lookerstudio.google.com/embed/reporting/${SIS_SOURCE_URL.split('/reporting/')[1]}${SIS_PAGE[view] ? '/page/' + SIS_PAGE[view] : ''}${code ? '?s=' + encodeURIComponent(code) : ''}`; };
/* Sematan laporan Looker Studio (iframe). Tampil hanya bila pemilik laporan mengaktifkan File → Embed report;
   bila belum, Google menampilkan "Melihat di situs lain telah dinonaktifkan" di dalam bingkai (tidak bisa dideteksi lintas-origin). */
function sisEmbed(view, title) {
  const show = SIS.ui.embed !== false;
  return `<section class="card">
    ${cardHead(`Laporan Looker Studio · ${title}`, `Tampilan langsung halaman sumber (filter tanggal di dalam laporan) · <a href="${sisLooker(view)}" target="_blank" rel="noopener">buka di tab baru</a>`, `<button class="btn btn-outline btn-sm" type="button" data-sis="embed-toggle">${show ? icon('eyeOff') + ' Sembunyikan' : icon('eye') + ' Tampilkan'}</button>`)}
    ${show ? `<div class="sis-embed"><iframe src="${sisEmbedUrl(view)}" title="Looker Studio · ${esc(title)}" loading="lazy" allowfullscreen></iframe></div>
    <div class="small muted" style="margin-top:8px">Laporan langsung dari Looker Studio (tanpa login)${sisViewOf(view) ? ` · dibuka dengan <b>tampilan tersimpan</b> <code>${esc(sisViewOf(view))}</code> (filter tanggal ikut tersimpan; tanggal lain tetap bisa dipilih di dalam bingkai)` : ' · tanpa tampilan tersimpan, sehingga laporan menjumlah semua tanggal sampai Tanggal dipilih di dalam bingkai'}. Angka pada kartu-kartu MATA berasal dari data tersimpan/impor.</div>
    ${AUTH.can('data.edit') ? `<form class="sis-view-form" data-sis-view="${view}"><label class="small muted" for="sisViewIn-${view}">Ganti tampilan tersimpan: di Looker Studio pilih Tanggal terbaru › panah di tombol <b>Bagikan</b> › <b>Dapatkan link laporan</b> › centang <b>Tautkan ke tampilan laporan saat ini</b> › salin tautan <code>…/s/kode</code> dan tempel di sini</label><div class="sis-view-row"><input id="sisViewIn-${view}" class="input" type="text" placeholder="https://lookerstudio.google.com/s/…" value="${esc(sisViewOf(view))}" autocomplete="off"><button class="btn btn-outline btn-sm" type="submit">${icon('check')} Terapkan</button>${(SIS.ui.view || {})[view] !== undefined ? `<button class="btn btn-ghost btn-sm" type="button" data-sis="view-reset">Bawaan</button>` : ''}</div></form>` : ''}` : ''}
  </section>`;
}
function sistemListener() { const on = () => { if (location.hash.startsWith('#/sistem') || location.hash.startsWith('#/dashboard')) navigate({ soft: true }); }; document.addEventListener('sistem:update', on); return () => document.removeEventListener('sistem:update', on); }
function sisHead(title, sub, view, dates, curTgl, onDateId) {
  const edit = AUTH.can('data.edit'); const ym = sisCurMonth();
  return pageHead(title, sub, `${sisViewSelect()}${selectHtml('sisTahun', sisYears().map(y => ({ v: String(y), label: String(y) })), String(sisYearPick().y), 'select')}${selectHtml('sisBulan', sisYearMonths().map(m => ({ v: m, label: sisMonthLabel(m) })), ym, 'select')}${selectHtml(onDateId, dates.length ? dates.map(d => ({ v: d, label: sisTglLabel(d) })) : [{ v: '', label: 'Belum ada tanggal' }], curTgl || '', 'select')}${view === 'neraca' && AUTH.can('export') && typeof sisWaOpen === 'function' ? `<button class="btn btn-outline btn-wa" type="button" data-sis="wa" title="Teks siap tempel + kartu gambar laporan beban puncak malam (dengan peta sistem) untuk grup WhatsApp">${icon('share')} Laporan WA</button>` : view === 'hop' && AUTH.can('export') && typeof hopWaOpen === 'function' ? `<button class="btn btn-outline btn-wa" type="button" data-sis="wa-hop" title="Teks siap tempel + kartu gambar laporan HOP BBM (posisi stok H-1) untuk grup WhatsApp">${icon('share')} Laporan WA</button>` : ''}${edit ? `<button class="btn btn-outline" type="button" data-sis="import" title="Impor CSV/XLSX hasil ekspor tabel Looker Studio">${icon('arrowUp')} Impor Data</button>` : ''}<a class="btn btn-outline" href="${sisLooker(view)}" target="_blank" rel="noopener" title="Buka laporan sumber di Looker Studio">${icon('zap')} Looker Studio</a>`);
}
const sisBar = (lastNote) => { const L = SIS.live, ym = sisCurMonth(); const nN = sisDates('neraca', ym).length, nH = sisDates('hop', ym).length; const ok = L.status === 'ok' || L.status === 'cache' || L.status === 'partial';
  const badge = L.status === 'loading' ? ['Memuat…', 'var(--primary)', 'var(--primary-soft)', 'var(--primary-600)'] : L.status === 'error' ? ['GAGAL', C.red, 'var(--red-soft)', C.red] : ok ? ['LIVE', C.green, 'var(--green-soft)', 'var(--green-ink)'] : ['DATA AWAL', 'var(--primary)', 'var(--primary-soft)', 'var(--primary-600)'];
  return `<div class="live-bar"><span class="live" style="color:${badge[3]};background:${badge[2]}"><i style="background:${badge[1]}"></i>${badge[0]}</span>
  <span class="muted small">Ditarik langsung dari Google Sheets sumber laporan <a href="${SIS_SOURCE_URL}" target="_blank" rel="noopener">Looker Studio</a> (<a href="${SIS_GS.neraca.url}" target="_blank" rel="noopener">NeracaDaya 2026 MASOHI</a> · <a href="${SIS_GS.hop.url}" target="_blank" rel="noopener">Masohi BBM</a>) · ${esc(sisMonthLabel(ym))}: <b>${nN}</b> hari neraca daya · <b>${nH}</b> hari HOP${L.at ? ` · diperbarui ${fmt.time(L.at)}` : ''}${(SIS.live.neraca[ym] || {}).noTable ? ` · <span class="c-amber">neraca ${esc(sisMonthLabel(ym))} dari rekap resmi (DB Rekapan UP3) · tabel mesin ${ym.slice(0, 4)} belum dikonfigurasi</span>` : new Date().getFullYear() > SIS_GS.neraca.year && +ym.slice(0, 4) === SIS_GS.neraca.year ? ` · <span class="c-amber">buku kerja neraca ${new Date().getFullYear()} belum dikonfigurasi · menampilkan data terakhir ${SIS_GS.neraca.year}</span>` : ''}${L.error ? ` · <span class="c-red">${esc(L.error)}</span>` : ''} · <button class="btn btn-ghost btn-xs" type="button" data-sis="refresh">${icon('refresh')} Segarkan</button>${lastNote ? ` · impor: ${esc(lastNote)}` : ''}${SIS.origin === 'impor' && AUTH.can('data.edit') ? ` · <button class="btn btn-ghost btn-xs" type="button" data-sis="reset">Hapus data impor</button>` : ''}</span></div>`; };
function sisBind(root, kind) {
  root.querySelectorAll('[data-sis]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.sis === 'import') sisOpenImport(kind);
    if (b.dataset.sis === 'wa') sisWaOpen();
    if (b.dataset.sis === 'wa-hop') hopWaOpen();
    if (b.dataset.sis === 'refresh') { sisLiveFetch(sisCurMonth(), true).then(() => toast(SIS.live.error ? 'Sebagian sumber gagal: ' + SIS.live.error : 'Data Sistem diperbarui dari Google Sheets.', !!SIS.live.error)); }
    if (b.dataset.sis === 'goto-tgl') { if (kind === 'neraca') SIS.ui.neracaTgl = b.dataset.tgl; else SIS.ui.hopTgl = b.dataset.tgl; sisSaveUi(); navigate({ soft: true }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (b.dataset.sis === 'reset' && confirm('Hapus semua data impor Sistem di browser ini dan kembali ke data awal laporan?')) { sisReset(); toast('Data Sistem dikembalikan ke data awal.'); }
    if (b.dataset.sis === 'embed-toggle') { SIS.ui.embed = SIS.ui.embed === false; sisSaveUi(); navigate({ soft: true }); }
    if (b.dataset.sis === 'view-reset') { const f = b.closest('[data-sis-view]'); if (f) { SIS.ui.view = SIS.ui.view || {}; delete SIS.ui.view[f.dataset.sisView]; sisSaveUi(); navigate({ soft: true }); toast('Tampilan tersimpan dikembalikan ke bawaan.'); } }
  }));
  root.querySelectorAll('form[data-sis-view]').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault(); const raw = f.querySelector('input').value.trim(); const code = sisViewCode(raw);
    if (raw && !code) { toast('Tautan tidak dikenali. Tempel tautan https://lookerstudio.google.com/s/… dari "Dapatkan link laporan".', true); return; }
    SIS.ui.view = SIS.ui.view || {}; SIS.ui.view[f.dataset.sisView] = code; sisSaveUi(); navigate({ soft: true }); toast(code ? `Tampilan tersimpan ${code} diterapkan.` : 'Tampilan tersimpan dikosongkan.');
  }));
  const vs = $('#sisView'); if (vs) vs.addEventListener('change', e => { sisView = e.target.value; history.replaceState(null, '', '#/sistem?view=' + sisView); navigate({ soft: true }); });
  const mb = $('#sisBulan'); if (mb) mb.addEventListener('change', e => { SIS.ui.month = e.target.value; SIS.ui.neracaTgl = SIS.ui.hopTgl = null; sisSaveUi(); sisLiveFetch(SIS.ui.month); navigate({ soft: true }); });
  const yb = $('#sisTahun'); if (yb) yb.addEventListener('change', e => sisSetYear(e.target.value));
}
/* Kartu rekap bulanan */
function sisRekapNeracaCard(ym) {
  const B = sisNeracaBulanan(ym); if (!B.n) return `<section class="card">${cardHead('Rekap Bulanan · ' + esc(sisMonthLabel(ym)), 'Belum ada data harian untuk bulan ini')}<div class="empty">${SIS.live.status === 'loading' ? 'Memuat data harian dari Google Sheets…' : 'Tidak ada tanggal dengan data pada bulan ini.'}</div></section>`;
  const pk = B.peak; const hariSiaga = B.perTgl.filter(d => d.Siaga || d.Defisit).length;
  return `<section class="card">
    ${cardHead('Rekap Bulanan · ' + esc(sisMonthLabel(ym)), `${B.n} hari data · beban puncak malam total UP3 per tanggal dan puncak tiap sistem`)}
    <div class="grid grid-2">
      <div>
        <div class="status-tiles" style="margin:0 0 10px">
          <div class="status-tile"><span class="pct c-red">${esc(sisTglLabel(pk.tgl))}</span><b>${fmt.dec(pk.bp, 2)}</b><small>BP tertinggi (MW) · <button class="btn btn-ghost btn-xs" type="button" data-sis="goto-tgl" data-tgl="${pk.tgl}">lihat hari itu</button></small></div>
          <div class="status-tile"><span class="pct c-muted">rata-rata</span><b>${fmt.dec(B.perTgl.reduce((a, d) => a + d.bp, 0) / B.n, 2)}</b><small>BP harian (MW)</small></div>
          <div class="status-tile"><span class="pct ${hariSiaga ? 'c-amber' : 'c-green'}">${fmt.pct(hariSiaga / B.n * 100, 0)}</span><b>${hariSiaga}</b><small>hari ada siaga/defisit</small></div>
        </div>
        <div class="chart-box h-260"><canvas id="chSisBulan" role="img" aria-label="Beban puncak total per tanggal"></canvas></div>
      </div>
      <div class="table-wrap" style="max-height:380px;overflow:auto"><table><thead><tr><th>Sistem</th><th class="num">BP maks (MW)</th><th>Tanggal puncak</th><th class="num">Rata-rata</th><th style="min-width:110px">Maks / DM</th></tr></thead><tbody>
        ${B.perSistem.map(o => `<tr><td><b>${esc(o.sistem)}</b><div class="small muted">ULP ${esc(o.ulp)} · ${o.n} hari${o.siaga ? ` · <span class="c-amber">${o.siaga} siaga</span>` : ''}${o.defisit ? ` · <span class="c-red">${o.defisit} defisit</span>` : ''}</div></td><td class="num"><b>${o.max != null ? fmt.dec(o.max, 2) : '–'}</b></td><td>${o.maxTgl ? `<button class="btn btn-ghost btn-xs" type="button" data-sis="goto-tgl" data-tgl="${o.maxTgl}">${esc(sisTglLabel(o.maxTgl))}</button>` : '–'}</td><td class="num">${o.avg != null ? fmt.dec(o.avg, 2) : '–'}</td><td>${o.pct != null ? progressRow(o.pct, o.pct > 90 ? C.red : o.pct > 75 ? C.yellow : C.green) : '–'}</td></tr>`).join('')}
      </tbody></table></div>
    </div>
    <div class="small muted" style="margin-top:8px">${B.rekapOnly ? 'Bulan ini belum memiliki tabel mesin di sheet NeracaDaya, sehingga data harian per sistem diambil dari rekap resmi DB Rekapan UP3 (DM &amp; BP malam per tanggal); peringkat puncak per sistem memakai angka rekap tersebut.' : 'Data harian per sistem dijumlahkan dari tabel mesin sheet NeracaDaya (DM &amp; BP malam); PLTMG Masohi &amp; Kairatu tidak ada di tabel mesin sehingga memakai rekap resmi terakhir (ditandai "rekap") dan tidak ikut peringkat puncak per sistem.'}</div>
  </section>`;
}
function sisRekapHopCard(ym) {
  const B = sisHopBulanan(ym); if (!B.n) return `<section class="card">${cardHead('Rekap Bulanan · ' + esc(sisMonthLabel(ym)), 'Belum ada data harian untuk bulan ini')}<div class="empty">${SIS.live.status === 'loading' ? 'Memuat data harian dari Google Sheets…' : 'Tidak ada tanggal dengan data pada bulan ini.'}</div></section>`;
  const lo = B.low;
  return `<section class="card">
    ${cardHead('Rekap Bulanan · ' + esc(sisMonthLabel(ym)), `${B.n} hari data · stock total UP3 per tanggal dan HOP terendah tiap pembangkit`)}
    <div class="grid grid-2">
      <div>
        <div class="status-tiles" style="margin:0 0 10px">
          <div class="status-tile"><span class="pct c-red">${lo ? esc(sisTglLabel(lo.tgl)) : '–'}</span><b>${lo && lo.hop != null ? fmt.dec(lo.hop, 1) : '–'}</b><small>HOP agregat terendah (hari)</small></div>
          <div class="status-tile"><span class="pct c-muted">rata-rata</span><b>${fmt.dec(B.perTgl.reduce((a, d) => a + d.stock, 0) / B.n, 1)}</b><small>stock harian (KL)</small></div>
          <div class="status-tile"><span class="pct c-amber">${B.perTgl.filter(d => d.kritis).length} hari</span><b>${Math.max(...B.perTgl.map(d => d.kritis))}</b><small>maks pembangkit kritis/defisit per hari</small></div>
        </div>
        <div class="chart-box h-260"><canvas id="chSisHopBulan" role="img" aria-label="Stock BBM total per tanggal"></canvas></div>
      </div>
      <div class="table-wrap" style="max-height:380px;overflow:auto"><table><thead><tr><th>Pembangkit</th><th class="num">HOP terendah</th><th>Tanggal</th><th class="num">HOP terakhir</th><th class="num">Hari kritis</th></tr></thead><tbody>
        ${B.perPembangkit.map(o => { const st = sisHopStatus(o.min); return `<tr><td><b>${esc(o.pembangkit)}</b><div class="small muted">${o.n} hari data</div></td><td class="num"><b style="color:${st ? ink(st.color) : C.muted}">${o.min != null ? o.min : '–'}</b> hari</td><td>${o.minTgl ? `<button class="btn btn-ghost btn-xs" type="button" data-sis="goto-tgl" data-tgl="${o.minTgl}">${esc(sisTglLabel(o.minTgl))}</button>` : '–'}</td><td class="num">${o.last != null ? `${o.last} <span class="small muted">(${esc(sisTglLabel(o.lastTgl))})</span>` : '–'}</td><td class="num ${o.kritisHari ? 'c-red' : ''}">${o.kritisHari}</td></tr>`; }).join('')}
      </tbody></table></div>
    </div>
  </section>`;
}
function sisDrawBulanChart(id, B, kind) {
  const el = $(id); if (!el || !B.n) return;
  if (kind === 'neraca') mkChart(el, { type: 'bar', data: { labels: B.perTgl.map(d => +d.tgl.slice(8)), datasets: [barDs('BP total (MW)', B.perTgl.map(d => +d.bp.toFixed(2)), B.perTgl.map(d => d.tgl === B.peak.tgl ? C.red : d.Defisit ? C.orange : d.Siaga ? C.yellow : C.primary), { maxBarThickness: 18 }), { ...lineDs('DM total (MW)', B.perTgl.map(d => +d.dm.toFixed(2)), C.green), type: 'line', fill: false, pointRadius: 0, borderDash: [4, 4], borderWidth: 1.5 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { title: it => sisTglLabel(B.perTgl[it[0].dataIndex].tgl), label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.y, 2)} MW`, afterBody: it => { const d = B.perTgl[it[0].dataIndex]; return [`CAD ${fmt.dec(d.cad, 2)} MW · ${d.Siaga} siaga · ${d.Defisit} defisit`]; } } } }, scales: { x: scaleX(), y: scaleY(v => fmt.dec(v, 0) + ' MW') } } });
  else mkChart(el, { type: 'bar', data: { labels: B.perTgl.map(d => +d.tgl.slice(8)), datasets: [barDs('Stock total (KL)', B.perTgl.map(d => +d.stock.toFixed(1)), B.perTgl.map(d => d.kritis ? C.yellow : C.primary), { maxBarThickness: 18, yAxisID: 'y' }), { ...lineDs('Pembangkit kritis/defisit', B.perTgl.map(d => d.kritis), C.red), type: 'line', fill: false, yAxisID: 'y1', pointRadius: 3, borderWidth: 1.5 }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { title: it => sisTglLabel(B.perTgl[it[0].dataIndex].tgl), afterBody: it => { const d = B.perTgl[it[0].dataIndex]; return [`HOP agregat ${d.hop != null ? fmt.dec(d.hop, 1) : '–'} hari · pemakaian ${fmt.dec(d.avg, 1)} KL/hari`]; } } } }, scales: { x: scaleX(), y: scaleY(v => fmt.num(v) + ' KL'), y1: { position: 'right', grid: { display: false }, border: { display: false }, ticks: { color: C.axis, precision: 0 }, beginAtZero: true } } } });
}


/* ---------- Neraca Daya ---------- */
function sisEmptyPage(root, title, sub) {
  root.innerHTML = `${pageHead(title, sub, `${sisViewSelect()}${selectHtml('sisTahun', sisYears().map(y => ({ v: String(y), label: String(y) })), String(sisYearPick().y), 'select')}`)}${yearEmpty('neraca daya & HOP BBM', sisYearPick(), { hint: `Belum ada rekap resmi (DB Rekapan UP3) maupun tabel mesin tahun ${sisYearPick().want} di Google Sheets. Data muncul otomatis begitu rekap tanggal pertama tahun ini terisi.` })}`;
  const vs = $('#sisView'); if (vs) vs.addEventListener('change', e => { sisView = e.target.value; history.replaceState(null, '', '#/sistem?view=' + sisView); navigate({ soft: true }); });
  const yb = $('#sisTahun'); if (yb) yb.addEventListener('change', e => sisSetYear(e.target.value));
  return {};
}
function pageSistemNeraca(root) {
  if (!sisHasYear()) { sisLiveFetch(); return sisEmptyPage(root, 'Sistem · Neraca Daya', `Monitoring beban puncak malam sistem pembangkit UP3 Masohi tahun ${sisYearPick().want}.`); }
  const ym = sisCurMonth(); sisLiveFetch(ym); const datesN = sisDates('neraca', ym), datesH = sisDates('hop', ym);
  const tglN = SIS.ui.neracaTgl && datesN.includes(SIS.ui.neracaTgl) ? SIS.ui.neracaTgl : datesN[datesN.length - 1];
  const tglH = SIS.ui.hopTgl && datesH.includes(SIS.ui.hopTgl) ? SIS.ui.hopTgl : (datesH.filter(d => d <= (tglN || '9')).pop() || datesH[datesH.length - 1]);
  const N = sisNeraca(tglN), S = sisNeracaSummary(N), H = sisHop(tglH);
  const P = N.prev ? sisNeracaSummary(sisNeraca(N.prev)) : null;
  const ulps = S.ulp.map(u => u.ulp); const ulpF = SIS.ui.ulp && ulps.includes(SIS.ui.ulp) ? SIS.ui.ulp : 'all';
  const rows = N.rows.map(r => ({ ...r, hop: sisMatchHop(r.sistem, H.rows) }));
  const margin = sisMargin;
  const risky = sisRiskyRows(rows).slice(0, 6);
  const snap = SIS.data.neraca.find(x => x.tgl === N.tgl) || {};
  const delta = (cur, prev, d = 2, unit = ' MW') => P ? { val: `${cur - prev >= 0 ? '+' : ''}${fmt.dec(cur - prev, d)}${unit}`, good: cur >= prev, label: `vs ${sisTglLabel(N.prev)}` } : null;
  root.innerHTML = `
    ${sisHead('Sistem · Neraca Daya', `Monitoring beban puncak malam ${S.n} sistem pembangkit UP3 Masohi per <b>${esc(sisTglLabel(N.tgl))}</b> · CAD = DM − BP.`, 'neraca', datesN, N.tgl, 'sisTgl')}
    ${sisBar(SIS.data.lastNote)}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'layers', color: S.Defisit ? 'red' : S.Siaga ? 'amber' : 'green', label: 'Sistem Pembangkit', value: fmt.num(S.n), unit: 'sistem', delta: { val: `${S.Aman} normal`, good: S.Aman === S.n, label: `${S.Siaga} siaga · ${S.Defisit} defisit` } })}
      ${kpiCard({ icon: 'zap', color: 'primary', label: 'Daya Pasang (DP)', value: fmt.dec(S.dp, 2), unit: 'MW', delta: delta(S.dp, P && P.dp) || { val: `${fmt.pct(S.dm / (S.dp || 1) * 100, 0)}`, label: 'DM terhadap DP' } })}
      ${kpiCard({ icon: 'activity', color: 'green', label: 'Daya Mampu (DM)', value: fmt.dec(S.dm, 2), unit: 'MW', delta: delta(S.dm, P && P.dm) || { val: `${fmt.pct(S.dm / (S.dp || 1) * 100, 0)} dari DP`, good: true, label: 'derating ' + fmt.dec(S.dp - S.dm, 2) + ' MW' } })}
      ${kpiCard({ icon: 'trendUp', color: S.bebanPct > 90 ? 'red' : S.bebanPct > 75 ? 'amber' : 'primary', label: 'Beban Puncak (BP)', value: fmt.dec(S.bp, 2), unit: 'MW', delta: { val: `CAD ${fmt.dec(S.cad, 2)} MW`, good: S.cad > 0, label: `beban ${fmt.pct(S.bebanPct, 0)} dari DM` } })}
    </div>
    <section class="card">
      ${cardHead('Peta Sistem Kelistrikan · Pulau Seram', `${rows.length} sistem pembangkit per ${esc(sisTglLabel(N.tgl))} · warna = status neraca, ukuran titik = daya mampu · klik titik untuk rincian`)}
      <div class="kin-map" id="sisMap" style="height:460px" role="region" aria-label="Peta sistem kelistrikan UP3 Masohi"></div>
      <div class="kin-map-legend"><span><i style="background:${C.green};border-radius:50%"></i>Aman</span><span><i style="background:${C.orange};border-radius:50%"></i>Siaga</span><span><i style="background:${C.red};border-radius:50%"></i>Defisit</span><span><i style="background:#9AA3AE;border-radius:50%"></i>ukuran titik = daya mampu (MW)</span></div>
    </section>
    ${sisRekapNeracaCard(ym)}
    ${sisEmbed('neraca', 'Dashboard UP3 Masohi (Neraca Daya)')}
    <div class="grid grid-2">
      <section class="card">${cardHead('Neraca Daya per ULP', 'DP, DM, dan BP (MW) per unit layanan')}<div class="chart-box h-260"><canvas id="chSisUlp" role="img" aria-label="Neraca daya per ULP"></canvas></div>
        <div class="status-tiles"><div class="status-tile"><span class="pct c-green">${fmt.pct(S.Aman / (S.n || 1) * 100, 0)}</span><b>${S.Aman}</b><small>Normal</small></div><div class="status-tile"><span class="pct c-amber">${fmt.pct(S.Siaga / (S.n || 1) * 100, 0)}</span><b>${S.Siaga}</b><small>Siaga</small></div><div class="status-tile"><span class="pct c-red">${fmt.pct(S.Defisit / (S.n || 1) * 100, 0)}</span><b>${S.Defisit}</b><small>Defisit</small></div><div class="status-tile"><span class="pct c-muted">${fmt.pct(S.bebanPct, 0)}</span><b>${fmt.dec(S.cad, 2)}</b><small>CAD total (MW)</small></div></div></section>
      <section class="card">${cardHead('Perlu Perhatian', 'Sistem berstatus siaga/defisit menurut neraca daya', `<a class="btn btn-ghost btn-sm" href="#/sistem?view=hop">HOP BBM</a>`)}
        ${risky.length ? `<div class="table-wrap"><table><thead><tr><th>Sistem</th><th>Status</th><th class="num">BP / DM</th><th style="min-width:130px">Cadangan</th><th>HOP BBM</th></tr></thead><tbody>${risky.map(r => `<tr><td><b>${esc(r.sistem)}</b><div class="small muted">ULP ${esc(r.ulp)}</div></td><td>${sisBadge(r.status)}</td><td class="num">${fmt.dec(r.bp, 2)} / ${fmt.dec(r.dm, 2)}</td><td>${progressRow(Math.max(0, margin(r) || 0), r.status === 'Defisit' ? C.red : r.status === 'Siaga' ? C.yellow : C.green)}<div class="small muted">CAD ${fmt.dec(r.cad, 2)} MW</div></td><td>${r.hop ? `${sisHopBadge(r.hop)} <span class="small muted">${r.hop.hop != null ? r.hop.hop + ' hari' : ''}</span>` : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Semua sistem normal dengan cadangan memadai.</div>'}
        <div class="note mt-4"><span class="ico">${icon('info')}</span><div><b>Catatan khusus ${esc(sisTglLabel(N.tgl))}</b>${AUTH.can('data.edit') ? `<textarea id="sisNote" class="input" rows="3" placeholder="Sistem padam · penyebab · perbaikan · normal kembali" style="width:100%;margin-top:6px;height:auto;min-height:76px;padding:8px 12px;line-height:1.4;resize:vertical">${esc(snap.catatan || '')}</textarea><div style="margin-top:6px"><button class="btn btn-sm btn-outline" type="button" id="sisNoteSave">${icon('check')} Simpan catatan</button></div>` : `<div class="small" style="white-space:pre-wrap">${esc(snap.catatan || 'Tidak ada catatan padam.')}</div>`}</div></div>
      </section>
    </div>
    <section class="card">
      ${cardHead('Rincian per Sistem', `${rows.length} sistem · status dari laporan; HOP BBM dipadankan dari tabel HOP ${esc(sisTglLabel(H.tgl))}`, `${selectHtml('sisUlp', [{ v: 'all', label: 'Semua ULP' }, ...ulps.map(u => ({ v: u, label: 'ULP ' + u }))], ulpF)}${chips('sisSt', [{ v: 'all', label: 'Semua' }, { v: 'Aman', label: 'Normal' }, { v: 'Siaga', label: 'Siaga' }, { v: 'Defisit', label: 'Defisit' }], sisSt)}`)}
      <div id="sisTableWrap"></div>
    </section>`;
  const draw = () => {
    const L = rows.filter(r => (ulpF === 'all' || r.ulp === ulpF) && (sisSt === 'all' || r.status === sisSt));
    let lastUlp = null;
    $('#sisTableWrap').innerHTML = `<div class="table-wrap"><table><thead><tr><th>ULP</th><th>Sistem</th><th>Status</th><th class="num">DP (MW)</th><th class="num">DM (MW)</th><th class="num">BP (MW)</th><th class="num">CAD (MW)</th><th style="min-width:140px">Beban / DM</th><th>HOP BBM</th></tr></thead><tbody>
      ${L.length ? L.map(r => { const first = r.ulp !== lastUlp; lastUlp = r.ulp; const bp = r.bebanPct || 0; return `<tr><td>${first ? `<b>${esc(r.ulp)}</b>` : ''}</td><td><b>${esc(r.sistem)}</b>${r.catatan ? `<div class="small muted">${esc(r.catatan)}</div>` : ''}${r.carry ? `<div class="small muted" title="Tidak ada data harian di tabel mesin; memakai rekap resmi ${esc(sisTglLabel(r.carry))}">rekap ${esc(sisTglLabel(r.carry))}</div>` : r.mesin ? `<div class="small muted">${r.mesinOp}/${r.mesin} mesin operasi${r.bpSiang != null ? ` · BP siang ${fmt.dec(r.bpSiang, 2)}` : ''}</div>` : ''}</td><td>${sisBadge(r.status)}</td><td class="num">${fmt.dec(r.dp, 2)}</td><td class="num">${fmt.dec(r.dm, 2)}</td><td class="num"><b>${fmt.dec(r.bp, 2)}</b></td><td class="num ${r.cad < 0 ? 'c-red' : ''}">${fmt.dec(r.cad, 2)}</td><td>${progressRow(bp, bp > 90 ? C.red : bp > 75 ? C.yellow : C.green)}</td><td>${r.hop ? `${sisHopBadge(r.hop)}${r.hop.hop != null ? ` <span class="small muted">${r.hop.hop} hari</span>` : ''}` : '<span class="muted small">–</span>'}</td></tr>`; }).join('') : '<tr><td colspan="9" class="empty">Tidak ada sistem pada filter ini.</td></tr>'}
      <tr><td></td><td><b>TOTAL${ulpF !== 'all' ? ' ULP ' + esc(ulpF) : ''}</b></td><td></td><td class="num"><b>${fmt.dec(L.reduce((a, r) => a + (r.dp || 0), 0), 2)}</b></td><td class="num"><b>${fmt.dec(L.reduce((a, r) => a + (r.dm || 0), 0), 2)}</b></td><td class="num"><b>${fmt.dec(L.reduce((a, r) => a + (r.bp || 0), 0), 2)}</b></td><td class="num"><b>${fmt.dec(L.reduce((a, r) => a + (r.cad || 0), 0), 2)}</b></td><td></td><td></td></tr></tbody></table></div>`;
  };
  draw(); sisBind(root, 'neraca');
  /* ---- peta sistem kelistrikan (koordinat dari dokumen profil, angka dari neraca tanggal terpilih) ---- */
  let sisMap = null;
  const buildSisMap = () => {
    if (typeof L === 'undefined' || typeof PROFIL === 'undefined' || !PROFIL.sistemKoor || !$('#sisMap')) return;
    sisMap = L.map('sisMap', { scrollWheelZoom: false, attributionControl: true }); mataTiles().addTo(sisMap);
    const norm = s => String(s).toUpperCase().replace(/[^A-Z]/g, ''), strip = k => k.replace('PLTD', '').replace('PLTMG', '').slice(0, 6);
    const byKey = new Map(rows.map(r => [norm(r.sistem), r])); const pts = [];
    Object.entries(PROFIL.sistemKoor).forEach(([n, s]) => {
      const key = norm(n);
      const r = byKey.get(key) || [...byKey.values()].find(x => { const a = norm(x.sistem); return a.includes(strip(key)) || key.includes(strip(a)); }) || { sistem: n, status: s.st, dp: s.dp, dm: s.dm, bp: s.bp, cad: +(s.dm - s.bp).toFixed(2), dok: true };
      const color = r.status === 'Defisit' ? C.red : r.status === 'Siaga' ? C.orange : C.green;
      const hopV = r.hop == null ? null : (typeof r.hop === 'object' ? r.hop.hop : r.hop);
      pts.push(s.c);
      L.circleMarker(s.c, { radius: Math.max(6, Math.min(20, Math.sqrt(r.dm || 1) * 4)), color: '#fff', weight: 2, fillColor: color, fillOpacity: .92 }).addTo(sisMap)
        .bindTooltip(`<b>${esc(r.sistem || n)}</b><span>${fmt.dec(r.dm, 2)} MW · ${esc(r.status)}</span>`, { direction: 'top', offset: [0, -6], className: 'kin-map-label' })
        .bindPopup(mapPop({ accent: color, kicker: `ULP ${esc(s.ulp)} · ${r.dok ? 'dokumen profil' : esc(sisTglLabel(N.tgl))}`, title: r.sistem || n, status: { label: r.status, color },
          rows: [{ k: 'DP / DM', v: mpPair(fmt.dec(r.dp, 2), fmt.dec(r.dm, 2)), raw: true, unit: 'MW' }, { k: 'Beban puncak', v: fmt.dec(r.bp, 2), unit: 'MW' }, r.bebanPct != null && { k: 'Beban / DM', v: fmt.pct(r.bebanPct, 0), color: r.bebanPct > 90 ? C.red : r.bebanPct > 75 ? C.orange : C.green }, { k: 'Cadangan', v: fmt.dec(r.cad, 2), unit: 'MW', color, hi: true }, hopV != null && isFinite(hopV) && { k: 'HOP BBM', v: fmt.dec(hopV, 1), unit: 'hari' }],
          note: r.dok ? 'Angka dari dokumen profil; sistem ini tidak ada di neraca tanggal terpilih.' : (r.catatan ? esc(r.catatan) : '') }), MPOP_OPT);
    });
    if (pts.length) sisMap.fitBounds(L.latLngBounds(pts).pad(0.12)); else sisMap.setView([-3.35, 129.6], 8);
  };
  buildSisMap();
  $('#sisTgl').addEventListener('change', e => { SIS.ui.neracaTgl = e.target.value; sisSaveUi(); navigate({ soft: true }); });
  sisDrawBulanChart('#chSisBulan', sisNeracaBulanan(ym), 'neraca');
  $('#sisUlp').addEventListener('change', e => { SIS.ui.ulp = e.target.value; sisSaveUi(); navigate({ soft: true }); });
  $('[data-chips="sisSt"]').addEventListener('chipchange', e => { sisSt = e.detail; draw(); });
  const ns = $('#sisNoteSave'); if (ns) ns.addEventListener('click', () => { const sn = SIS.data.neraca.find(x => x.tgl === N.tgl); if (sn) { sn.catatan = $('#sisNote').value.trim(); sisSave(`Catatan ${sisTglLabel(N.tgl)} diperbarui`); toast('Catatan tersimpan.'); } });
  mkChart($('#chSisUlp'), { type: 'bar', data: { labels: S.ulp.map(u => 'ULP ' + u.ulp), datasets: [barDs('DP', S.ulp.map(u => +u.dp.toFixed(2)), C.primaryLight), barDs('DM', S.ulp.map(u => +u.dm.toFixed(2)), C.primary), barDs('BP', S.ulp.map(u => +u.bp.toFixed(2)), C.green)] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.y, 2)} MW` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.dec(v, 0) + ' MW') } } });
  return { teardown: () => { if (sisMap) { sisMap.remove(); sisMap = null; } }, export: () => ({ name: 'Neraca-Daya-' + N.tgl, headers: ['Tanggal', 'ULP', 'Sistem', 'Status', 'DP (MW)', 'DM (MW)', 'BP (MW)', 'CAD (MW)', 'Beban/DM %', 'HOP BBM (hari)', 'Catatan'], rows: rows.map(r => [N.tgl, r.ulp, r.sistem, r.status, r.dp, r.dm, r.bp, r.cad, r.bebanPct != null ? +r.bebanPct.toFixed(1) : '', r.hop && r.hop.hop != null ? r.hop.hop : '', r.catatan || '']) }) };
}

/* ---------- HOP BBM ---------- */
function pageSistemHop(root) {
  if (!sisHasYear()) { sisLiveFetch(); return sisEmptyPage(root, 'Sistem · HOP BBM', `Hari operasi persediaan BBM pembangkit UP3 Masohi tahun ${sisYearPick().want}.`); }
  const ym = sisCurMonth(); sisLiveFetch(ym); const datesH = sisDates('hop', ym), datesN = sisDates('neraca', ym);
  const tglH = SIS.ui.hopTgl && datesH.includes(SIS.ui.hopTgl) ? SIS.ui.hopTgl : datesH[datesH.length - 1];
  const tglN = SIS.ui.neracaTgl && datesN.includes(SIS.ui.neracaTgl) ? SIS.ui.neracaTgl : (datesN.filter(d => d <= (tglH || '9')).pop() || datesN[datesN.length - 1]);
  const H = sisHop(tglH), S = sisHopSummary(H), N = sisNeraca(tglN);
  const P = H.prev ? sisHopSummary(sisHop(H.prev)) : null;
  const rows = H.rows.map(r => { const m = N.rows.find(x => sisMatchHop(x.sistem, [r])); return { ...r, ulp: m ? m.ulp : '', sistem: m ? m.sistem : '' }; });
  const perhatian = rows.filter(r => r.status === 'Defisit' || r.status === 'Kritis');
  const withHop = rows.filter(r => r.hop != null);
  root.innerHTML = `
    ${sisHead('Sistem · HOP BBM', `Hari Operasi Persediaan (HOP) BBM ${S.n} pembangkit UP3 Masohi · posisi stok <b>${esc(sisTglLabel(H.tgl))}</b> (H-1, dilaporkan ${H.tgl ? esc(sisTglLabel(hopWaIsoPlus(H.tgl, 1))) : '–'}) · HOP = stock ÷ rata-rata pemakaian harian.`, 'hop', datesH, H.tgl, 'sisTglHop')}
    ${sisBar(SIS.data.lastNote)}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'truck', color: S.Defisit ? 'red' : S.Kritis ? 'orange' : S.Siaga ? 'amber' : 'green', label: 'Pembangkit Dipantau', value: fmt.num(S.n), unit: 'unit', delta: { val: `${S.Defisit + S.Kritis} kritis/defisit`, good: S.Defisit + S.Kritis === 0, label: `${S.Siaga} siaga · ${S.Aman} aman${S.tanpa ? ` · ${S.tanpa} tanpa data` : ''}` } })}
      ${kpiCard({ icon: 'box', color: 'primary', label: 'Stock BBM', value: fmt.dec(S.stock, 1), unit: 'KL', delta: P ? { val: `${S.stock - P.stock >= 0 ? '+' : ''}${fmt.dec(S.stock - P.stock, 1)} KL`, good: S.stock >= P.stock, label: `vs ${sisTglLabel(H.prev)} · ${fmt.pct(S.isiPct, 0)} kapasitas` } : { val: `${fmt.pct(S.isiPct, 0)}`, good: S.isiPct >= 50, label: `dari kapasitas ${fmt.num(S.kap)} KL` } })}
      ${kpiCard({ icon: 'activity', color: 'amber', label: 'Pemakaian Harian', value: fmt.dec(S.avg, 1), unit: 'KL/hari', delta: { val: `HOP agregat ${S.hopAgregat != null ? fmt.dec(S.hopAgregat, 1) : '–'} hari`, good: (S.hopAgregat || 0) >= 15, label: 'stock total ÷ pemakaian total' } })}
      ${S.min ? kpiCard({ icon: 'alert', color: S.min.status === 'Defisit' || S.min.status === 'Kritis' ? 'red' : 'amber', label: 'HOP Terendah', value: fmt.num(S.min.hop), unit: 'hari', foot: `<span>${esc(S.min.pembangkit)} · stock ${fmt.dec(S.min.stock, 1)} KL · ${S.min.avg} KL/hari</span>` }) : ''}
    </div>
    ${sisRekapHopCard(ym)}
    ${sisEmbed('hop', 'Laporan Monitoring BBM UP3 Masohi (HOP)')}
    <div class="grid grid-2">
      <section class="card">${cardHead('HOP per Pembangkit', `Hari operasi persediaan, urut terendah · ambang: ${SIS_HOP_AMBANG.map(a => `${a.id} ${a.hint}`).join(' · ')}`)}<div class="chart-box" style="height:${Math.max(260, withHop.length * 22 + 40)}px"><canvas id="chSisHop" role="img" aria-label="HOP BBM per pembangkit"></canvas></div>
        <div class="kin-map-legend">${SIS_HOP_AMBANG.map(a => `<span><i style="background:${a.color}"></i>${esc(a.id)} · ${esc(a.hint)} (${S[a.id]})</span>`).join('')}</div></section>
      <section class="card">${cardHead('Perlu Perhatian', `${perhatian.length} pembangkit defisit/kritis (HOP ≤ 7 hari)`, `<a class="btn btn-ghost btn-sm" href="#/sistem?view=neraca">Neraca daya →</a>`)}
        ${perhatian.length ? `<div class="table-wrap"><table><thead><tr><th>Pembangkit</th><th>Status</th><th class="num">HOP</th><th class="num">Stock (KL)</th><th class="num">Pakai/hari</th><th style="min-width:120px">Isi tangki</th></tr></thead><tbody>${perhatian.map(r => `<tr><td><b>${esc(r.pembangkit)}</b>${r.sistem ? `<div class="small muted">${esc(r.sistem)} · ULP ${esc(r.ulp)}</div>` : ''}</td><td>${sisHopBadge(r)}</td><td class="num"><b>${r.hop}</b> hari</td><td class="num">${fmt.dec(r.stock, 1)}</td><td class="num">${r.avg != null ? r.avg : '–'}</td><td>${progressRow(r.isiPct || 0, r.stColor)}<div class="small muted">kap. ${fmt.num(r.kap)} KL</div></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Tidak ada pembangkit dengan HOP kritis.</div>'}
        <div class="status-tiles">${SIS_HOP_AMBANG.map(a => `<div class="status-tile"><span class="pct" style="color:${ink(a.color)}">${fmt.pct(S[a.id] / (S.n || 1) * 100, 0)}</span><b>${S[a.id]}</b><small>${esc(a.id)}</small></div>`).join('')}</div>
      </section>
    </div>
    <section class="card">
      ${cardHead('Rincian HOP BBM per Pembangkit', `${rows.length} pembangkit · ${esc(sisTglLabel(H.tgl))}`, chips('sisHopSt', [{ v: 'all', label: 'Semua' }, ...SIS_HOP_AMBANG.map(a => ({ v: a.id, label: a.id }))], sisHopSt))}
      <div id="sisHopWrap"></div>
    </section>`;
  const draw = () => {
    const L = rows.filter(r => sisHopSt === 'all' || r.status === sisHopSt);
    $('#sisHopWrap').innerHTML = `<div class="table-wrap"><table><thead><tr><th>No</th><th>Nama Pembangkit</th><th>Sistem / ULP</th><th class="num">Kapasitas (KL)</th><th class="num">Rata-rata (KL/hari)</th><th class="num">Stock (KL)</th><th style="min-width:130px">Isi tangki</th><th class="num">HOP (hari)</th><th>Status</th></tr></thead><tbody>
      ${L.length ? L.map((r, i) => `<tr><td class="muted">${i + 1}</td><td><b>${esc(r.pembangkit)}</b><div class="small muted">${esc(r.unit || '')}${r.ket ? ` · ${esc(r.ket)}` : ''}${r.death != null ? ` · dead stock ${r.death} KL` : ''}</div></td><td class="small">${r.sistem ? `${esc(r.sistem)}<div class="muted">ULP ${esc(r.ulp)}</div>` : '<span class="muted">–</span>'}</td><td class="num">${r.kap != null ? fmt.num(r.kap) : '–'}</td><td class="num">${r.avg != null ? r.avg : '–'}</td><td class="num"><b>${r.stock != null ? fmt.dec(r.stock, 1) : '–'}</b></td><td>${progressRow(r.isiPct || 0, r.stColor)}</td><td class="num"><b style="color:${ink(r.stColor)}">${r.hop != null ? r.hop : '–'}</b></td><td>${sisHopBadge(r)}</td></tr>`).join('') : '<tr><td colspan="9" class="empty">Tidak ada pembangkit pada filter ini.</td></tr>'}
      <tr><td></td><td><b>TOTAL</b></td><td></td><td class="num"><b>${fmt.num(L.reduce((a, r) => a + (r.kap || 0), 0))}</b></td><td class="num"><b>${fmt.dec(L.reduce((a, r) => a + (r.avg || 0), 0), 2)}</b></td><td class="num"><b>${fmt.dec(L.reduce((a, r) => a + (r.stock || 0), 0), 1)}</b></td><td></td><td></td><td></td></tr></tbody></table></div>`;
  };
  draw(); sisBind(root, 'hop');
  $('#sisTglHop').addEventListener('change', e => { SIS.ui.hopTgl = e.target.value; sisSaveUi(); navigate({ soft: true }); });
  sisDrawBulanChart('#chSisHopBulan', sisHopBulanan(ym), 'hop');
  $('[data-chips="sisHopSt"]').addEventListener('chipchange', e => { sisHopSt = e.detail; draw(); });
  mkChart($('#chSisHop'), { type: 'bar', data: { labels: withHop.map(r => r.pembangkit), datasets: [barDs('HOP (hari)', withHop.map(r => r.hop), withHop.map(r => r.stColor), { maxBarThickness: 16 })] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => { const r = withHop[c.dataIndex]; return ` HOP ${r.hop} hari · stock ${fmt.dec(r.stock, 1)} KL · ${r.avg} KL/hari · ${r.status}`; } } } }, scales: { x: scaleY(v => v + ' hr', { beginAtZero: true }), y: { grid: { display: false }, border: { display: false }, ticks: { color: C.text, font: { size: 11 }, autoSkip: false } } } } });
  return { export: () => ({ name: 'HOP-BBM-' + H.tgl, headers: ['Tanggal', 'No', 'Nama Pembangkit', 'Unit Pelaksana', 'Sistem', 'ULP', 'Kapasitas (KL)', 'Rata-rata (KL/hari)', 'Stock (KL)', 'Isi %', 'HOP (hari)', 'Status'], rows: rows.map((r, i) => [H.tgl, i + 1, r.pembangkit, r.unit, r.sistem, r.ulp, r.kap, r.avg, r.stock, r.isiPct != null ? +r.isiPct.toFixed(1) : '', r.hop, r.status || '']) }) };
}
function pageSistem(root) {
  const off = sistemListener();
  const r = (sisView === 'hop' ? pageSistemHop(root) : pageSistemNeraca(root)) || {}; const td = r.teardown;
  r.teardown = () => { off(); if (td) td(); }; return r;
}

/* ======================= NIAGA & PELANGGAN ======================= */
/* Sumber: Google Sheets "Laporan 309 UP3 Masohi", tab RAW 309 DOWNLOAD (js/niaga-data.js). Tiga tampilan: ringkasan, pelanggan & daya, penjualan. */
let niaView = 'ringkasan';
const NIA_GOL_COLOR = { S: C.purple, R: C.primary, B: C.orange, I: C.amber, P: C.green, L: C.teal, T: C.muted, C: C.muted };
const niaViewSelect = () => selectHtml('niaView', [{ v: 'ringkasan', label: 'Ringkasan Niaga' }, { v: 'pelanggan', label: 'Pelanggan & Daya' }, { v: 'penjualan', label: 'Penjualan Tenaga Listrik' }], niaView);
function niagaListener() { const on = () => { if (location.hash.startsWith('#/niaga') || location.hash.startsWith('#/dashboard')) navigate({ soft: true }); }; document.addEventListener('niaga:update', on); return () => document.removeEventListener('niaga:update', on); }
const niaGwh = kwh => fmt.dec(kwh / 1e6, 2), niaMva = va => fmt.dec(va / 1e6, 2);
const niaDelta = (cur, prev, f, unit, label) => prev == null ? null : { val: `${cur - prev >= 0 ? '+' : ''}${f(cur - prev)}${unit}`, good: cur >= prev, label };
const niaPctTxt = p => p == null ? '–' : `${p >= 0 ? '+' : ''}${fmt.pct(p, 1)}`;
const niaDot = g => `<span class="legend-dot" style="background:${NIA_GOL_COLOR[g] || C.muted};display:inline-block;margin-right:6px"></span>`;
const niaPrevLabel = m => m > 0 ? `vs ${NIA_BULAN[m - 1]}` : 'bulan pertama';
function niaHead(title, sub) {
  const ms = niaMonths(), m = niaCurMonth();
  return pageHead(title, sub, `${niaViewSelect()}${selectHtml('niaUnit', NIA_UNITS.map(u => ({ v: u, label: niaUnitLabel(u) })), niaUnit(), 'select')}${selectHtml('niaBulan', ms.length ? ms.map(i => ({ v: String(i), label: niaMonthLabel(i) })) : [{ v: '', label: 'Belum ada bulan' }], m == null ? '' : String(m), 'select')}<button class="btn btn-ghost" type="button" data-nia="refresh" title="Tarik ulang dari Google Sheets">${icon('refresh')} Segarkan</button>`);
}
function niaBar() {
  const L = NIA.live, ok = L.status === 'ok' || L.status === 'cache', ms = niaMonths();
  const b = L.status === 'loading' ? ['Memuat…', 'var(--primary)', 'var(--primary-soft)', 'var(--primary-600)'] : L.status === 'error' ? ['GAGAL', C.red, 'var(--red-soft)', C.red] : ok ? ['LIVE', C.green, 'var(--green-soft)', 'var(--green-ink)'] : ['MENUNGGU', 'var(--primary)', 'var(--primary-soft)', 'var(--primary-600)'];
  return `<div class="live-bar"><span class="live" style="color:${b[3]};background:${b[2]}"><i style="background:${b[1]}"></i>${b[0]}</span>
    <span class="muted small">Ditarik langsung dari Google Sheets <a href="${NIA_GS.url}" target="_blank" rel="noopener">Laporan 309 UP3 Masohi</a> (tab RAW 309 DOWNLOAD · laporan 309 per unit per bulan, diolah di aplikasi)${ms.length ? ` · data s.d. <b>${esc(niaMonthLabel(ms[ms.length - 1]))}</b>` : ''}${L.at ? ` · diperbarui ${fmt.time(L.at)}` : ''}${L.error ? ` · <span class="c-red">${esc(L.error)}</span>` : ''}</span></div>`;
}
function niaBind(root) {
  root.querySelectorAll('[data-nia="refresh"]').forEach(b => b.addEventListener('click', () => niaLiveFetch(true).then(() => toast(NIA.live.error ? 'Gagal menarik data: ' + NIA.live.error : 'Data Niaga diperbarui dari Google Sheets.', !!NIA.live.error))));
  const vs = $('#niaView'); if (vs) vs.addEventListener('change', e => { niaView = e.target.value; history.replaceState(null, '', '#/niaga?view=' + niaView); navigate({ soft: true }); });
  const us = $('#niaUnit'); if (us) us.addEventListener('change', e => { NIA.ui.unit = e.target.value; niaSaveUi(); navigate({ soft: true }); });
  const mb = $('#niaBulan'); if (mb) mb.addEventListener('change', e => { NIA.ui.bulan = Number(e.target.value); niaSaveUi(); navigate({ soft: true }); });
}
function niaEmpty(root, title, sub) {
  const L = NIA.live, yp = niaYearPick();
  if ((L.status === 'ok' || L.status === 'cache') && !yp.has) { root.innerHTML = `${niaHead(title, sub)}${niaBar()}${yearEmpty('niaga', yp, { hint: `Laporan 309 (Google Sheets, tab RAW 309 DOWNLOAD) belum memuat laporan tahun ${yp.want}. Data akan muncul otomatis begitu laporan bulan pertama tahun ini diisi.` })}`; niaBind(root); return {}; }
  root.innerHTML = `${niaHead(title, sub)}${niaBar()}<section class="card"><div class="empty">${L.status === 'loading' ? 'Memuat data niaga dari Google Sheets…' : L.status === 'error' ? `Data belum dapat ditarik: ${esc(L.error)} <button class="btn btn-ghost btn-sm" type="button" data-nia="refresh">Coba lagi</button>` : 'Belum ada data.'}</div></section>`;
  niaBind(root); return {};
}
function pageNiaga(root) {
  const off = niagaListener(); niaLiveFetch();
  const r = (niaView === 'pelanggan' ? pageNiagaPelanggan(root) : niaView === 'penjualan' ? pageNiagaPenjualan(root) : pageNiagaRingkasan(root)) || {}; const td = r.teardown;
  r.teardown = () => { off(); if (td) td(); }; return r;
}
const niaUnitRows = m => [...NIA_UNITS.filter(x => x !== 'UP3 MASOHI'), 'UP3 MASOHI'].map(x => ({ x, up3: x === 'UP3 MASOHI', t: niaTotal(x, m) }));
const niaKum = (x, m, k) => { const t = niaData().rekap[x]; return t ? t.total.slice(0, m + 1).reduce((a, b) => a + b[k], 0) : 0; };

function pageNiagaRingkasan(root) {
  const title = 'Niaga & Pelanggan · Ringkasan';
  if (!niaData()) return niaEmpty(root, title, 'Pelanggan, daya tersambung, penjualan tenaga listrik, dan pendapatan UP3 Masohi per unit.');
  const m = niaCurMonth(), u = niaUnit(), ms = niaMonths(), T = niaTotal(u, m), P = m > 0 ? niaTotal(u, m - 1) : null;
  const tambah = niaSeri('plg', 'bulanan', u), tambahKum = niaSeri('plg', 'kumulatif', u), yJ = niaYoy('jual', u);
  const gol = niaGolongan(u, m), units = NIA_UNITS.filter(x => x !== 'UP3 MASOHI'), tot = niaTotal('UP3 MASOHI', m);
  const bln25 = niaBulananDariKumulatif(yJ[niaYear() - 1]), bln26 = niaSeri('jual', 'bulanan', u).map(v => v / 1e6);
  root.innerHTML = `
    ${niaHead(title, `Posisi <b>${esc(niaMonthLabel(m))}</b> · ${esc(niaUnitLabel(u))} · Laporan Penjualan Tenaga Listrik (309) versi pusat.`)}
    ${niaBar()}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'users', color: 'primary', label: 'Jumlah Pelanggan', value: fmt.num(T.plg), unit: 'plg', delta: niaDelta(T.plg, P && P.plg, v => fmt.num(v), ' plg', niaPrevLabel(m)) || { val: `+${fmt.num(tambah[m])} plg`, good: true, label: 'penambahan bulan ini' }, foot: `+${fmt.num(tambahKum[m])} plg kumulatif ${niaYear()}` })}
      ${kpiCard({ icon: 'zap', color: 'amber', label: 'Daya Tersambung', value: niaMva(T.va), unit: 'MVA', delta: niaDelta(T.va / 1e6, P && P.va / 1e6, v => fmt.dec(v, 2), ' MVA', niaPrevLabel(m)), foot: `rata-rata ${fmt.num(T.vaplg)} VA per pelanggan` })}
      ${kpiCard({ icon: 'activity', color: 'green', label: 'Penjualan Bulan Ini', value: niaGwh(T.kwh), unit: 'GWh', delta: niaDelta(T.kwh / 1e6, P && P.kwh / 1e6, v => fmt.dec(v, 2), ' GWh', niaPrevLabel(m)), foot: `kumulatif ${fmt.dec(yJ[niaYear()][m], 2)} GWh · ${niaPctTxt(niaPct(yJ[niaYear()][m], yJ[niaYear() - 1][m]))} YoY` })}
      ${kpiCard({ icon: 'wallet', color: 'purple', label: 'Pendapatan Penjualan', value: fmt.rp(T.rp), delta: niaDelta(T.rp / 1e9, P && P.rp / 1e9, v => fmt.dec(v, 2), ' M', niaPrevLabel(m)), foot: `harga rata-rata Rp ${fmt.num(T.rpkwh)}/kWh` })}
    </div>
    <div class="grid grid-2">
      <section class="card">${cardHead('Penjualan Bulanan (GWh)', `${niaYear()} vs ${niaYear() - 1} · ${esc(niaUnitLabel(u))}`)}<div class="chart-box h-260"><canvas id="chNiaJual" role="img" aria-label="Penjualan bulanan"></canvas></div></section>
      <section class="card">${cardHead('Komposisi per Golongan Tarif', `${esc(niaMonthLabel(m))} · porsi kWh, pelanggan, dan pendapatan`)}
        <div class="grid grid-2" style="align-items:center"><div class="chart-box h-220"><canvas id="chNiaGol" role="img" aria-label="Komposisi kWh per golongan"></canvas></div>
        <div class="legend-list">${gol.map(g => legendItem(NIA_GOL_COLOR[g.g], g.nama, `${fmt.num(g.plg)} plg · ${fmt.rp(g.rp)}`, fmt.pct(g.kwh / (T.kwh || 1) * 100, 1))).join('')}</div></div></section>
    </div>
    <section class="card">${cardHead('Per Unit Layanan', `${esc(niaMonthLabel(m))} · pelanggan, daya, penjualan, dan pendapatan tiap ULP`)}
      <div class="grid grid-4-8">
        <div class="chart-box h-260"><canvas id="chNiaUlp" role="img" aria-label="Penjualan per ULP"></canvas></div>
        <div class="table-wrap"><table><thead><tr><th>Unit</th><th class="num">Pelanggan</th><th class="num">+Bulan ini</th><th class="num">Daya (MVA)</th><th class="num">kWh</th><th class="num">Pendapatan</th><th class="num">Rp/kWh</th><th style="min-width:110px">Porsi kWh</th></tr></thead><tbody>
          ${niaUnitRows(m).map(({ x, up3, t }) => { const tb = niaSeri('plg', 'bulanan', x)[m]; return `<tr${up3 ? ' class="row-total"' : ''}><td><b>${esc(niaUnitLabel(x))}</b></td><td class="num">${fmt.num(t.plg)}</td><td class="num ${tb < 0 ? 'c-red' : 'c-green'}">${tb >= 0 ? '+' : ''}${fmt.num(tb)}</td><td class="num">${niaMva(t.va)}</td><td class="num">${fmt.num(t.kwh)}</td><td class="num">${fmt.rp(t.rp)}</td><td class="num">${fmt.num(t.rpkwh)}</td><td>${up3 ? '' : progressRow(t.kwh / (tot.kwh || 1) * 100, C.primary)}</td></tr>`; }).join('')}
        </tbody></table></div>
      </div></section>`;
  mkChart($('#chNiaJual'), { type: 'bar', data: { labels: MONTHS, datasets: [barDs(String(niaYear() - 1), bln25.map(v => +v.toFixed(2)), C.primaryLight), barDs(String(niaYear()), bln26.map((v, i) => ms.includes(i) ? +v.toFixed(2) : null), C.primary)] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.y, 2)} GWh` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.dec(v, 0)) } } });
  mkChart($('#chNiaGol'), { type: 'doughnut', data: { labels: gol.map(g => g.nama), datasets: [{ data: gol.map(g => g.kwh), backgroundColor: gol.map(g => NIA_GOL_COLOR[g.g]), borderWidth: 2, borderColor: C.card, hoverOffset: 6 }] }, options: { maintainAspectRatio: false, cutout: '64%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${fmt.num(c.parsed)} kWh (${fmt.pct(c.parsed / (T.kwh || 1) * 100, 1)})` } } } } });
  mkChart($('#chNiaUlp'), { type: 'bar', data: { labels: units.map(x => niaUnitLabel(x).replace('ULP ', '')), datasets: [barDs('Penjualan (GWh)', units.map(x => +(niaTotal(x, m).kwh / 1e6).toFixed(2)), C.green)] }, options: { maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${fmt.dec(c.parsed.x, 2)} GWh` } } }, scales: { x: scaleY(v => fmt.dec(v, 0)), y: scaleX() } } });
  niaBind(root);
  return { export: () => ({ name: `Niaga-Ringkasan-${NIA_BULAN[m]}-${niaYear()}`, headers: ['Unit', 'Pelanggan', 'Penambahan bulan ini', 'Daya (VA)', 'kWh', 'Rupiah', 'Rp/kWh'], rows: niaUnitRows(m).map(({ x, t }) => [niaUnitLabel(x), t.plg, niaSeri('plg', 'bulanan', x)[m], t.va, t.kwh, t.rp, Math.round(t.rpkwh)]) }) };
}

function pageNiagaPelanggan(root) {
  const title = 'Niaga & Pelanggan · Pelanggan & Daya';
  if (!niaData()) return niaEmpty(root, title, 'Penambahan pelanggan dan daya tersambung per unit dan per tarif, dibandingkan tahun lalu.');
  const m = niaCurMonth(), u = niaUnit(), ms = niaMonths(), T = niaTotal(u, m), P = m > 0 ? niaTotal(u, m - 1) : null, D = niaData();
  const tb = niaSeri('plg', 'bulanan', u), tk = niaSeri('plg', 'kumulatif', u), yP = niaYoy('plg', u), yD = niaYoy('daya', u), tb25 = niaBulananDariKumulatif(yP[niaYear() - 1]);
  const plgSeri = niaSeri('plg', 'total', u), dayaSeri = niaSeri('daya', 'total', u);
  const tarif = Object.entries(D.plg.tarif).filter(([k]) => k !== 'TOTAL').map(([k, arr]) => ({ k, g: k.charAt(0), bulan: arr[m], kum: arr.slice(0, m + 1).reduce((a, b) => a + b, 0) })).filter(x => x.kum || x.bulan || (D.daya.tarif[x.k] && D.daya.tarif[x.k][m]));
  const totTarif = D.plg.tarif.TOTAL ? D.plg.tarif.TOTAL[m] : tarif.reduce((a, x) => a + x.bulan, 0);
  root.innerHTML = `
    ${niaHead(title, `Posisi <b>${esc(niaMonthLabel(m))}</b> · ${esc(niaUnitLabel(u))} · penambahan pelanggan netto dan daya tersambung dari Laporan 309.`)}
    ${niaBar()}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'users', color: 'primary', label: 'Jumlah Pelanggan', value: fmt.num(T.plg), unit: 'plg', delta: niaDelta(T.plg, P && P.plg, v => fmt.num(v), ' plg', niaPrevLabel(m)), foot: `posisi akhir ${NIA_BULAN[m]} ${niaYear()}` })}
      ${kpiCard({ icon: 'plus', color: 'green', label: 'Penambahan Bulan Ini', value: fmt.num(tb[m]), unit: 'plg', delta: niaDelta(tb[m], m > 0 ? tb[m - 1] : null, v => fmt.num(v), ' plg', niaPrevLabel(m)), foot: `${niaYear() - 1}: ${fmt.num(tb25[m])} plg pada bulan yang sama` })}
      ${kpiCard({ icon: 'trendUp', color: yP[niaYear()][m] >= yP[niaYear() - 1][m] ? 'green' : 'red', label: `Kumulatif ${niaYear()}`, value: fmt.num(tk[m]), unit: 'plg', delta: { val: niaPctTxt(niaPct(yP[niaYear()][m], yP[niaYear() - 1][m])), good: yP[niaYear()][m] >= yP[niaYear() - 1][m], label: `vs ${fmt.num(yP[niaYear() - 1][m])} plg s.d. ${NIA_BULAN[m]} ${niaYear() - 1}` }, foot: `rata-rata ${fmt.num(tk[m] / (m + 1))} plg per bulan` })}
      ${kpiCard({ icon: 'zap', color: 'amber', label: 'Tambahan Daya Kumulatif', value: fmt.dec(yD[niaYear()][m], 2), unit: 'MVA', delta: { val: niaPctTxt(niaPct(yD[niaYear()][m], yD[niaYear() - 1][m])), good: yD[niaYear()][m] >= yD[niaYear() - 1][m], label: `vs ${fmt.dec(yD[niaYear() - 1][m], 2)} MVA s.d. ${NIA_BULAN[m]} ${niaYear() - 1}` }, foot: `daya tersambung ${niaMva(T.va)} MVA` })}
    </div>
    <div class="grid grid-2">
      <section class="card">${cardHead('Penambahan Pelanggan Bulanan', `${niaYear()} (batang) vs ${niaYear() - 1} (garis) · ${esc(niaUnitLabel(u))}`)}<div class="chart-box h-260"><canvas id="chNiaTambah" role="img" aria-label="Penambahan pelanggan bulanan"></canvas></div></section>
      <section class="card">${cardHead('Jumlah Pelanggan & Daya Tersambung', `posisi akhir bulan ${niaYear()} · ${esc(niaUnitLabel(u))}`)}<div class="chart-box h-260"><canvas id="chNiaPlg" role="img" aria-label="Jumlah pelanggan dan daya tersambung per bulan"></canvas></div></section>
    </div>
    <div class="grid grid-2">
      <section class="card">${cardHead('Per Unit Layanan', `${esc(niaMonthLabel(m))} · penambahan pelanggan dan daya`)}
        <div class="table-wrap"><table><thead><tr><th>Unit</th><th class="num">Pelanggan</th><th class="num">+Bulan</th><th class="num">Kum. ${niaYear()}</th><th class="num">Kum. ${niaYear() - 1}</th><th class="num">YoY</th><th class="num">+Daya (MVA)</th></tr></thead><tbody>
          ${niaUnitRows(m).map(({ x, up3, t }) => { const b = niaSeri('plg', 'bulanan', x)[m], y = niaYoy('plg', x), d = niaYoy('daya', x), p = niaPct(y[niaYear()][m], y[niaYear() - 1][m]); return `<tr${up3 ? ' class="row-total"' : ''}><td><b>${esc(niaUnitLabel(x))}</b></td><td class="num">${fmt.num(t.plg)}</td><td class="num">${b >= 0 ? '+' : ''}${fmt.num(b)}</td><td class="num"><b>${fmt.num(y[niaYear()][m])}</b></td><td class="num muted">${fmt.num(y[niaYear() - 1][m])}</td><td class="num ${p == null ? '' : p >= 0 ? 'c-green' : 'c-red'}">${niaPctTxt(p)}</td><td class="num">${fmt.dec(d[niaYear()][m], 2)}</td></tr>`; }).join('')}
        </tbody></table></div></section>
      <section class="card">${cardHead('Penambahan per Tarif · UP3 Masohi', `${esc(niaMonthLabel(m))} dan kumulatif ${niaYear()} (netto, sudah termasuk pengurangan)`)}
        <div class="table-wrap" style="max-height:400px;overflow:auto"><table><thead><tr><th>Tarif</th><th>Golongan</th><th class="num">Bulan ini</th><th class="num">Kum. ${niaYear()}</th><th class="num">Daya tarif (MVA)</th></tr></thead><tbody>
          ${tarif.map(x => `<tr><td><b>${esc(x.k)}</b></td><td>${niaDot(x.g)}${esc(NIA_GOL[x.g] || x.g)}</td><td class="num ${x.bulan < 0 ? 'c-red' : ''}">${x.bulan >= 0 ? '+' : ''}${fmt.num(x.bulan)}</td><td class="num"><b>${x.kum >= 0 ? '+' : ''}${fmt.num(x.kum)}</b></td><td class="num muted">${D.daya.tarif[x.k] ? niaMva(D.daya.tarif[x.k][m]) : '–'}</td></tr>`).join('')}
          <tr class="row-total"><td colspan="2"><b>Total UP3 Masohi</b></td><td class="num">${totTarif >= 0 ? '+' : ''}${fmt.num(totTarif)}</td><td class="num">+${fmt.num(tarif.reduce((a, x) => a + x.kum, 0))}</td><td class="num">${niaMva(niaTotal('UP3 MASOHI', m).va)}</td></tr>
        </tbody></table></div>
        <div class="small muted" style="margin-top:8px">Rincian per tarif tersedia untuk UP3 Masohi (agregat) pada sumber; per ULP hanya tersedia totalnya.</div></section>
    </div>`;
  mkChart($('#chNiaTambah'), { type: 'bar', data: { labels: MONTHS, datasets: [barDs(`Penambahan ${niaYear()}`, tb.map((v, i) => ms.includes(i) ? v : null), C.primary), { ...lineDs(`Penambahan ${niaYear() - 1}`, tb25, C.orange), type: 'line', fill: false, pointRadius: 3, borderDash: [5, 4], borderWidth: 2 }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.num(c.parsed.y)} plg` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.num(v)) } } });
  mkChart($('#chNiaPlg'), { type: 'line', data: { labels: MONTHS, datasets: [lineDs('Pelanggan', plgSeri.map((v, i) => ms.includes(i) ? v : null), C.primary, { yAxisID: 'y' }), lineDs('Daya tersambung (MVA)', dayaSeri.map((v, i) => ms.includes(i) ? +(v / 1e6).toFixed(2) : null), C.amber, { yAxisID: 'y1', fill: false })] }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${c.datasetIndex ? fmt.dec(c.parsed.y, 2) + ' MVA' : fmt.num(c.parsed.y) + ' plg'}` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.num(v), { beginAtZero: false }), y1: scaleY(v => fmt.dec(v, 1), { position: 'right', beginAtZero: false, grid: { display: false } }) } } });
  niaBind(root);
  return { export: () => ({ name: `Niaga-Pelanggan-${NIA_BULAN[m]}-${niaYear()}`, headers: ['Unit', 'Pelanggan', 'Penambahan bulan ini', `Kumulatif ${niaYear()}`, `Kumulatif ${niaYear() - 1}`, 'Tambahan daya kumulatif (MVA)', 'Daya tersambung (VA)'], rows: niaUnitRows(m).map(({ x, t }) => { const y = niaYoy('plg', x), d = niaYoy('daya', x); return [niaUnitLabel(x), t.plg, niaSeri('plg', 'bulanan', x)[m], y[niaYear()][m], y[niaYear() - 1][m], d[niaYear()][m], t.va]; }) }) };
}

function pageNiagaPenjualan(root) {
  const title = 'Niaga & Pelanggan · Penjualan Tenaga Listrik';
  if (!niaData()) return niaEmpty(root, title, 'kWh dan rupiah penjualan per tarif, per golongan, dan per unit, dibandingkan kumulatif tahun lalu.');
  const m = niaCurMonth(), u = niaUnit(), ms = niaMonths(), T = niaTotal(u, m), P = m > 0 ? niaTotal(u, m - 1) : null;
  const y = niaYoy('jual', u), rows = niaTarifRows(u, m), gol = niaGolongan(u, m), kumRp = niaKum(u, m, 'rp'), kumKwh = niaKum(u, m, 'kwh');
  root.innerHTML = `
    ${niaHead(title, `Posisi <b>${esc(niaMonthLabel(m))}</b> · ${esc(niaUnitLabel(u))} · Laporan 309 versi pusat (plus tarif).`)}
    ${niaBar()}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'activity', color: 'green', label: 'Penjualan Bulan Ini', value: niaGwh(T.kwh), unit: 'GWh', delta: niaDelta(T.kwh / 1e6, P && P.kwh / 1e6, v => fmt.dec(v, 2), ' GWh', niaPrevLabel(m)), foot: `${fmt.num(T.kwh)} kWh` })}
      ${kpiCard({ icon: 'trendUp', color: y[niaYear()][m] >= y[niaYear() - 1][m] ? 'green' : 'red', label: `Kumulatif ${niaYear()}`, value: fmt.dec(y[niaYear()][m], 2), unit: 'GWh', delta: { val: niaPctTxt(niaPct(y[niaYear()][m], y[niaYear() - 1][m])), good: y[niaYear()][m] >= y[niaYear() - 1][m], label: `vs ${fmt.dec(y[niaYear() - 1][m], 2)} GWh s.d. ${NIA_BULAN[m]} ${niaYear() - 1}` }, foot: `rata-rata ${fmt.dec(y[niaYear()][m] / (m + 1), 2)} GWh per bulan` })}
      ${kpiCard({ icon: 'wallet', color: 'purple', label: 'Pendapatan Bulan Ini', value: fmt.rp(T.rp), delta: niaDelta(T.rp / 1e9, P && P.rp / 1e9, v => fmt.dec(v, 2), ' M', niaPrevLabel(m)), foot: `kumulatif ${fmt.rp(kumRp)}` })}
      ${kpiCard({ icon: 'percent', color: 'primary', label: 'Harga Rata-rata', value: fmt.num(T.rpkwh), unit: 'Rp/kWh', delta: niaDelta(T.rpkwh, P && P.rpkwh, v => fmt.num(v), ' Rp/kWh', niaPrevLabel(m)), foot: `kumulatif Rp ${fmt.num(kumRp / (kumKwh || 1))}/kWh` })}
    </div>
    <div class="grid grid-2">
      <section class="card">${cardHead('Penjualan Kumulatif (GWh)', `${niaYear()} vs ${niaYear() - 1} · ${esc(niaUnitLabel(u))}`)}<div class="chart-box h-260"><canvas id="chNiaKum" role="img" aria-label="Penjualan kumulatif"></canvas></div></section>
      <section class="card">${cardHead('kWh & Pendapatan per Golongan', `${esc(niaMonthLabel(m))} · ${esc(niaUnitLabel(u))}`)}<div class="chart-box h-260"><canvas id="chNiaGolBar" role="img" aria-label="kWh dan rupiah per golongan"></canvas></div></section>
    </div>
    <section class="card">${cardHead('Rincian per Tarif', `${esc(niaUnitLabel(u))} · ${esc(niaMonthLabel(m))} · pelanggan, daya, kWh, rupiah`, `<span class="small muted">${rows.filter(r => r.tipe === 'tarif').length} tarif aktif</span>`)}
      <div class="table-wrap"><table><thead><tr><th>Tarif</th><th class="num">Pelanggan</th><th class="num">Daya (VA)</th><th class="num">kWh</th><th class="num">Rupiah</th><th class="num">Rp/kWh</th><th class="num">kWh/plg</th><th style="min-width:110px">Porsi kWh</th></tr></thead><tbody>
        ${rows.map(r => r.tipe === 'sub'
          ? `<tr class="row-sub"><td>${niaDot(r.g)}<b>${esc(r.label)}</b></td><td class="num"><b>${fmt.num(r.plg)}</b></td><td class="num"><b>${fmt.num(r.va)}</b></td><td class="num"><b>${fmt.num(r.kwh)}</b></td><td class="num"><b>${fmt.num(r.rp)}</b></td><td class="num">${fmt.num(r.kwh ? r.rp / r.kwh : 0)}</td><td class="num">${fmt.num(r.plg ? r.kwh / r.plg : 0)}</td><td>${progressRow(r.kwh / (T.kwh || 1) * 100, NIA_GOL_COLOR[r.g])}</td></tr>`
          : `<tr><td class="muted" style="padding-left:24px">${esc(r.label)}</td><td class="num">${fmt.num(r.plg)}</td><td class="num">${fmt.num(r.va)}</td><td class="num">${fmt.num(r.kwh)}</td><td class="num">${fmt.num(r.rp)}</td><td class="num">${fmt.num(r.kwh ? r.rp / r.kwh : 0)}</td><td class="num">${fmt.num(r.plg ? r.kwh / r.plg : 0)}</td><td></td></tr>`).join('')}
        <tr class="row-total"><td><b>Jumlah ${esc(niaUnitLabel(u))}</b></td><td class="num"><b>${fmt.num(T.plg)}</b></td><td class="num"><b>${fmt.num(T.va)}</b></td><td class="num"><b>${fmt.num(T.kwh)}</b></td><td class="num"><b>${fmt.num(T.rp)}</b></td><td class="num">${fmt.num(T.rpkwh)}</td><td class="num">${fmt.num(T.plg ? T.kwh / T.plg : 0)}</td><td></td></tr>
      </tbody></table></div></section>
    <section class="card">${cardHead('Per Unit Layanan', `${esc(niaMonthLabel(m))} dan kumulatif ${niaYear()}`)}
      <div class="table-wrap"><table><thead><tr><th>Unit</th><th class="num">kWh bulan</th><th class="num">Rupiah bulan</th><th class="num">Rp/kWh</th><th class="num">Kum. GWh ${niaYear()}</th><th class="num">Kum. GWh ${niaYear() - 1}</th><th class="num">YoY</th><th class="num">Kum. Rupiah</th></tr></thead><tbody>
        ${niaUnitRows(m).map(({ x, up3, t }) => { const yy = niaYoy('jual', x), p = niaPct(yy[niaYear()][m], yy[niaYear() - 1][m]); return `<tr${up3 ? ' class="row-total"' : ''}><td><b>${esc(niaUnitLabel(x))}</b></td><td class="num">${fmt.num(t.kwh)}</td><td class="num">${fmt.rp(t.rp)}</td><td class="num">${fmt.num(t.rpkwh)}</td><td class="num"><b>${fmt.dec(yy[niaYear()][m], 2)}</b></td><td class="num muted">${fmt.dec(yy[niaYear() - 1][m], 2)}</td><td class="num ${p == null ? '' : p >= 0 ? 'c-green' : 'c-red'}">${niaPctTxt(p)}</td><td class="num">${fmt.rp(niaKum(x, m, 'rp'))}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
  mkChart($('#chNiaKum'), { type: 'line', data: { labels: MONTHS, datasets: [lineDs(String(niaYear() - 1), y[niaYear() - 1], C.orange, { fill: false, borderDash: [5, 4], borderWidth: 2 }), lineDs(String(niaYear()), y[niaYear()].map((v, i) => ms.includes(i) ? v : null), C.primary)] }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.y, 2)} GWh` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.dec(v, 0)) } } });
  mkChart($('#chNiaGolBar'), { type: 'bar', data: { labels: gol.map(g => g.nama), datasets: [barDs('kWh (ribu)', gol.map(g => Math.round(g.kwh / 1e3)), C.green, { yAxisID: 'y' }), barDs('Rupiah (juta)', gol.map(g => Math.round(g.rp / 1e6)), C.purple, { yAxisID: 'y1' })] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.num(c.parsed.y)}` } } }, scales: { x: scaleX(), y: scaleY(v => fmt.num(v)), y1: scaleY(v => fmt.num(v), { position: 'right', grid: { display: false } }) } } });
  niaBind(root);
  return { export: () => ({ name: `Niaga-Penjualan-${niaUnitLabel(u).replace(/\s+/g, '-')}-${NIA_BULAN[m]}-${niaYear()}`, headers: ['Tarif', 'Pelanggan', 'Daya (VA)', 'kWh', 'Rupiah'], rows: [...rows.map(r => [r.label, r.plg, r.va, r.kwh, r.rp]), ['Jumlah', T.plg, T.va, T.kwh, T.rp]] }) };
}

/* ======================= PANTAU PADAM ======================= */
function pagePadam(root) { return pagePadamLive(root); } // data demo Pantau Padam dihapus; selalu sumber live

/* ---------- Pantau Padam · mode LIVE (UP3 Masohi) ---------- */
let padLiveSt = 'all', padLiveUnit = 'all', padLiveQ = '';
/* Dari–Sampai di kepala halaman + preset cepat; apply() dipanggil setelah rentang berubah */
function bindLiveRange(apply) {
  const onChange = () => { const d = $('#liveDari').value, t = $('#liveTgl').value; if (d && t && liveSetRange(d, t)) apply(); };
  $('#liveDari').addEventListener('change', onChange); $('#liveTgl').addEventListener('change', onChange);
  const pre = $('[data-chips="livePreset"]'); if (pre) pre.addEventListener('chipchange', e => {
    const v = e.detail, Y = appYear(), today = liveToday(); let end = today; const start = v === 'bulan' ? end.slice(0, 8) + '01' : v === 'tahun' ? (end = Y < Number(today.slice(0, 4)) ? `${Y}-12-31` : today, `${Y}-01-01`) : shiftDate(end, -(Number(v) - 1));
    if (liveSetRange(start, end)) apply();
  });
}
function pagePadamLive(root) {
  const tgl = liveTanggal(), today = liveToday(), dari = liveDari(), isRange = liveIsRange(), nHari = dayDiff(dari, tgl) + 1;
  const periode = isRange ? `${fmt.date(dari + 'T00:00:00')} – ${fmt.date(tgl + 'T00:00:00')}` : tgl === today ? 'hari ini' : fmt.date(tgl + 'T00:00:00');
  const head = (sub) => `<div class="page-head"><div><h2>Pantau Padam</h2><p>${sub}</p></div>
    <div class="page-actions"><div class="range-tools" role="group" aria-label="Rentang tanggal pantauan"><label class="small muted" for="liveDari">Dari</label><input type="date" class="select" id="liveDari" value="${dari}" max="${today}" aria-label="Tanggal awal"><label class="small muted" for="liveTgl">Sampai</label><input type="date" class="select" id="liveTgl" value="${tgl}" max="${today}" aria-label="Tanggal akhir"></div>
      ${liveAuthed() ? `<button class="btn btn-outline" type="button" data-action="live-sync" ${LIVE.loading ? 'disabled' : ''}>${icon('refresh')} Sinkron</button>` : ''}
      <a class="btn btn-outline" href="${LIVE_APP_URL}" target="_blank" rel="noopener">${icon('zap')} Buka Aplikasi Sumber</a>
      <button class="btn btn-primary" type="button" data-action="export">${icon('download')} Unduh Laporan</button></div></div>`;

  /* --- menunggu hasil cek proxy server --- */
  if (!LIVE.probed) {
    root.innerHTML = `${head('Sumber data: <b>Pantau Padam UP3 Masohi</b> · memeriksa koneksi…')}<div class="empty">Menghubungkan ke sumber Pantau Padam…</div>`;
    const onProbe = () => navigate({ soft: true }); document.addEventListener('live:probe', onProbe, { once: true });
    return { teardown: () => document.removeEventListener('live:probe', onProbe) };
  }
  /* --- belum masuk (tanpa proxy server): kartu login --- */
  if (!liveAuthed()) {
    root.innerHTML = `${head('Sumber data: <b>Pantau Padam UP3 Masohi</b> · masuk dengan akun sistem tersebut untuk mulai memantau.')}
      <section class="card" style="max-width:480px;margin:12px auto;width:100%">
        <div class="row" style="gap:12px;margin-bottom:14px"><span class="kpi-icon bg-primary">${icon('zap')}</span><div><h3 style="font-size:17px">Masuk ke Pantau Padam</h3><div class="small muted">Monitoring Gangguan · UP3 Masohi</div></div></div>
        <form class="form" id="formLive" novalidate>
          <div class="field"><label for="lvUser">Username</label><input id="lvUser" name="username" autocomplete="username" required><div class="error">Username wajib diisi.</div></div>
          <div class="field"><label for="lvPass">Password</label><input id="lvPass" name="password" type="password" autocomplete="current-password" required><div class="error">Password wajib diisi.</div></div>
          <div class="field invalid" id="lvErr" style="display:none"><div class="error"></div></div>
          <div class="hint small muted">Kredensial dikirim langsung ke server sumber (<code>${esc(LIVE.base)}</code>). Token sesi disimpan di browser ini saja.</div>
          <div class="modal-foot"><button class="btn btn-primary" type="submit" id="lvSubmit">${icon('check')} Masuk & Sinkronkan</button></div>
        </form>
      </section>`;
    $('#formLive').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target; let ok = true;
      ['username', 'password'].forEach(n => { const w = f[n].closest('.field'); const bad = !f[n].value.trim(); w.classList.toggle('invalid', bad); ok = ok && !bad; });
      if (!ok) return;
      const btn = $('#lvSubmit'); btn.disabled = true; btn.textContent = 'Memproses…';
      try { await liveLogin(f.username.value.trim(), f.password.value); toast(`Masuk sebagai ${LIVE.user.nama || LIVE.user.username || 'pengguna'}.`); renderNav(); navigate(); await liveSync(); }
      catch (err) { const w = $('#lvErr'); w.style.display = 'block'; w.querySelector('.error').textContent = err.message; btn.disabled = false; btn.innerHTML = `${icon('check')} Masuk & Sinkronkan`; }
    });
    bindLiveRange(() => {});
    return {};
  }

  /* --- sudah masuk: data live --- */
  const list = LIVE.list, range = LIVE.range;
  const aktif = list.filter(o => !o.selesai), permanen = list.filter(o => o.jenis === 'Permanen'), temporer = list.filter(o => o.jenis === 'Temporer');
  const menit = o => Math.max(1, Math.floor(((o.selesai || Date.now()) - o.mulai) / 60000));
  const totalMenit = list.reduce((s, o) => s + menit(o), 0);
  const rata = permanen.length ? permanen.reduce((s, o) => s + menit(o), 0) / permanen.length : 0;
  const perJam = Array.from({ length: 24 }, () => 0); list.forEach(o => perJam[new Date(o.mulai).getHours()]++);
  const sebabMap = {}; (liveIsRange() ? list : range).forEach(o => { sebabMap[o.penyebab] = (sebabMap[o.penyebab] || 0) + 1; });
  let sebab = Object.entries(sebabMap).sort((a, b) => b[1] - a[1]).map(([nama, jumlah]) => ({ nama, jumlah }));
  if (sebab.length > 6) { const rest = sebab.slice(5).reduce((s, x) => s + x.jumlah, 0); sebab = [...sebab.slice(0, 5), { nama: 'Lainnya', jumlah: rest }]; }
  const sebabTotal = sebab.reduce((s, x) => s + x.jumlah, 0);
  const units = [...new Set(list.map(o => o.unit))].sort();
  const harian = liveHarian7();
  const syncTxt = LIVE.lastSync ? `sinkron <span id="liveSyncTime">${fmt.time(LIVE.lastSync)}</span>` : 'menyinkronkan…';
  const user = LIVE.proxy ? `terhubung otomatis via server${LIVE.proxyUser ? ' (' + esc(LIVE.proxyUser) + ')' : ''}` : LIVE.user ? esc(LIVE.user.nama || LIVE.user.username || '') : '';
  const SEB_COLORS = [C.primary, C.green, C.orange, C.purple, C.amber, C.teal];

  root.innerHTML = `
    ${head(`<span class="live"><i></i>LIVE</span>&nbsp; Sumber: <b>Pantau Padam UP3 Masohi</b> · ${syncTxt} · pembaruan otomatis tiap 20 dtk${user ? ` · <span class="muted">${user}</span>` : ''}${LIVE.proxy ? '' : ` <button class="btn btn-ghost btn-xs" type="button" data-action="live-logout">Keluar</button>`}`)}
    <div class="live-bar"><span class="small muted">Periode: <b>${periode}</b>${isRange ? ` (${nHari} hari)` : ''}</span>${chips('livePreset', [{ v: '1', label: 'Hari ini' }, { v: '7', label: '7 hari' }, { v: '30', label: '30 hari' }, { v: 'bulan', label: 'Bulan ini' }, { v: 'tahun', label: appYear() === APP_Y_NOW ? 'Tahun ini' : `Tahun ${appYear()}` }], isRange ? (dari === shiftDate(today, -6) && tgl === today ? '7' : dari === shiftDate(today, -29) && tgl === today ? '30' : dari === today.slice(0, 8) + '01' && tgl === today ? 'bulan' : dari === today.slice(0, 4) + '-01-01' && tgl === today ? 'tahun' : '') : (tgl === today ? '1' : ''))}</div>
    ${LIVE.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Sinkronisasi gagal</b>${esc(LIVE.error)} <button class="btn btn-xs btn-outline" type="button" data-action="live-sync" style="margin-left:8px">Coba lagi</button></div></div>` : ''}
    ${!LIVE.lastSync && !LIVE.error ? `<div class="empty">Mengambil data gangguan ${periode} dari server…</div>` : `
    <div class="grid grid-4">
      ${kpiCard({ icon: 'zapOff', color: 'red', label: 'Padam Berlangsung', value: fmt.num(aktif.length), unit: 'gangguan', delta: { val: aktif.length ? `${aktif.length} belum pulih` : 'semua pulih', good: aktif.length === 0, label: tgl === today ? '· saat ini' : '· pada periode dipilih' } })}
      ${kpiCard({ icon: 'activity', color: 'primary', label: isRange ? `Total Gangguan · ${nHari} Hari` : tgl === today ? 'Gangguan Hari Ini' : 'Gangguan Tanggal Dipilih', value: fmt.num(list.length), unit: 'kejadian', delta: { val: `${temporer.length} temporer`, good: true, label: `· ${permanen.length} permanen${isRange ? ` · ${fmt.dec(list.length / nHari)}/hari` : ''}` }, spark: isRange ? liveDays().map(d => list.filter(o => isoDate(o.mulai) === d).length) : harian })}
      ${kpiCard({ icon: 'clock', color: 'amber', label: 'Rata-rata Durasi', value: rata ? fmt.dur(rata) : '–', delta: { val: 'permanen selesai', good: rata <= 120, label: rata ? (rata <= 120 ? '· dalam SLA 120 mnt' : '· melebihi SLA 120 mnt') : '' } })}
      ${kpiCard({ icon: 'layers', color: 'blue', label: 'Total Menit Padam', value: fmt.dur(totalMenit), delta: { val: `${units.length} ULP`, good: true, label: '· akumulatif' } })}
    </div>
    <div class="grid grid-7-5">
      <section class="card">
        ${cardHead(isRange ? 'Gangguan per Hari' : 'Gangguan per Jam', isRange ? `Berdasarkan tanggal mulai · ${periode}` : `Berdasarkan jam mulai · ${periode}`)}
        <div class="chart-box h-220"><canvas id="chLiveJam" role="img" aria-label="${isRange ? 'Gangguan per hari' : 'Gangguan per jam'}"></canvas></div>
      </section>
      <section class="card">
        ${cardHead('Penyebab Gangguan', isRange ? periode : '7 hari terakhir')}
        ${sebabTotal ? `<div class="donut-row">
          <div class="donut-wrap" style="width:170px;height:170px"><canvas id="chLiveSebab" role="img" aria-label="Penyebab gangguan 7 hari"></canvas><div class="donut-center"><b>${fmt.num(sebabTotal)}</b><span>Kejadian</span></div></div>
          <div class="legend" style="gap:8px">${sebab.map((p, i) => legendItem(SEB_COLORS[i], p.nama, '', fmt.pct(p.jumlah / sebabTotal * 100, 0))).join('')}</div>
        </div>` : `<div class="empty">${isRange ? 'Belum ada data pada periode ini.' : 'Belum ada data 7 hari terakhir.'}</div>`}
      </section>
    </div>
    <section class="card">
      ${cardHead('Daftar Gangguan', `${list.length} laporan · ${aktif.length} berlangsung`, `<div class="table-tools"><input class="input" data-table-search placeholder="Cari penyulang / sistem / lokasi…" aria-label="Cari gangguan" value="${esc(padLiveQ)}">${selectHtml('padLiveUnit', [{ v: 'all', label: 'Semua ULP' }, ...units.map(u => ({ v: u, label: u }))], padLiveUnit)}${chips('padLiveSt', [{ v: 'all', label: 'Semua' }, { v: 'Berlangsung', label: 'Berlangsung' }, { v: 'Permanen', label: 'Permanen' }, { v: 'Temporer', label: 'Temporer' }], padLiveSt)}</div>`)}
      <div class="table-wrap"><table><thead><tr><th>Penyulang / Sistem</th><th>ULP</th><th>Penyebab</th><th>Mulai</th><th>Selesai</th><th class="num">Durasi</th><th>Jenis</th><th>Dicatat oleh</th><th>Lokasi</th></tr></thead><tbody id="padLiveTbody"></tbody></table></div>
    </section>`}`;

  bindLiveRange(() => { navigate({ soft: true }); liveSync(); });
  const offLive = liveListener();
  if (!LIVE.lastSync) return { teardown: offLive };

  let filtered = list;
  const tbody = $('#padLiveTbody');
  const draw = () => {
    filtered = list.filter(o => (padLiveSt === 'all' || o.jenis === padLiveSt) && (padLiveUnit === 'all' || o.unit === padLiveUnit) && (!padLiveQ || (o.penyulang + ' ' + o.sistem + ' ' + o.lokasi + ' ' + o.penyebab).toLowerCase().includes(padLiveQ)));
    tbody.innerHTML = filtered.length ? filtered.map(o => { const d = menit(o); return `<tr><td><b>${esc(o.penyulang)}</b><span class="sub">${esc(o.sistem)}${o.verifikasi === 'sesuai' ? ' · ✓ terverifikasi' : ''}</span></td><td>${esc(o.unit)}</td><td>${esc(o.penyebab)}</td><td>${isRange ? `<span class="small muted nowrap">${fmt.date(o.mulai)}</span><br>` : ''}${fmt.time(o.mulai)}</td><td>${o.selesai ? (isRange && isoDate(o.selesai) !== isoDate(o.mulai) ? `<span class="small muted nowrap">${fmt.date(o.selesai)}</span><br>` : '') + fmt.time(o.selesai) : '<span class="c-red">–</span>'}</td><td class="num ${!o.selesai && d > 120 ? 'c-red' : ''}" data-dur="${o.id}"><b>${fmt.dur(d)}</b></td><td>${badge(o.jenis)}</td><td>${esc(o.petugas)}</td><td class="small">${esc(o.lokasi)}${o.lat ? ` <a class="c-blue" href="https://www.google.com/maps?q=${o.lat},${o.lng}" target="_blank" rel="noopener">peta ↗</a>` : ''}</td></tr>`; }).join('') : `<tr><td colspan="9" class="empty">${list.length ? 'Tidak ada gangguan yang cocok.' : `Tidak ada gangguan tercatat ${isRange ? 'pada periode ini' : 'pada tanggal ini'}.`}</td></tr>`;
  };
  draw();
  $('[data-table-search]').addEventListener('input', e => { padLiveQ = e.target.value.trim().toLowerCase(); draw(); });
  $('#padLiveUnit').addEventListener('change', e => { padLiveUnit = e.target.value; draw(); });
  $('[data-chips="padLiveSt"]').addEventListener('chipchange', e => { padLiveSt = e.detail; draw(); });
  if (isRange) {
    const days = liveDays(); const perHari = {}; list.forEach(o => { const d = isoDate(o.mulai); perHari[d] = (perHari[d] || 0) + 1; }); const vals = days.map(d => perHari[d] || 0);
    mkChart($('#chLiveJam'), { type: 'bar', data: { labels: days, datasets: [barDs('Gangguan', vals, vals.map(v => v >= 5 ? C.red : v >= 3 ? C.orange : C.primaryLight), { maxBarThickness: 22 })] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { tooltip: { callbacks: { title: i => fmt.date(i[0].label + 'T00:00:00'), label: c => ` ${c.parsed.y} kejadian` } } },
        scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, autoSkip: true, maxTicksLimit: days.length > 31 ? 8 : 12, callback: (v, i) => days.length > 31 ? fmt.date(days[i] + 'T00:00:00').replace(/ \d{4}$/, '') : days[i].slice(8) } }), y: scaleY(v => v, { ticks: { stepSize: 1, color: C.axis, padding: 8, maxTicksLimit: 6 } }) } } });
  } else {
    mkChart($('#chLiveJam'), { type: 'bar', data: { labels: perJam.map((_, i) => String(i).padStart(2, '0')), datasets: [barDs('Gangguan', perJam, perJam.map((v, i) => tgl === today && i === new Date().getHours() ? C.red : v >= 3 ? C.primary : C.primaryLight), { maxBarThickness: 18 })] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { tooltip: { callbacks: { title: i => `Pukul ${i[0].label}:00`, label: c => ` ${c.parsed.y} kejadian` } } }, scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }), y: scaleY(v => v, { ticks: { stepSize: 1, color: C.axis, padding: 8 } }) } } });
  }
  if (sebabTotal) donut($('#chLiveSebab'), sebab.map(p => p.nama), sebab.map(p => p.jumlah), SEB_COLORS);
  const tick = setInterval(() => $$('[data-dur]').forEach(el => { const o = list.find(x => x.id === el.dataset.dur); if (o && !o.selesai) el.innerHTML = `<b>${fmt.dur(menit(o))}</b>`; }), 30000);
  return { teardown: () => { clearInterval(tick); offLive(); }, export: () => ({ name: `Pantau-Padam-Live-${dari}_${tgl}`, headers: ['ID', 'Tanggal', 'Penyulang/Sistem', 'ULP', 'Penyebab', 'Mulai', 'Selesai', 'Durasi (mnt)', 'Jenis', 'Dicatat oleh', 'Lokasi'], rows: filtered.map(o => [o.id, isoDate(o.mulai), o.penyulang, o.unit, o.penyebab, new Date(o.mulai).toLocaleString('id-ID'), o.selesai ? new Date(o.selesai).toLocaleString('id-ID') : '', menit(o), o.jenis, o.petugas, o.lokasi]) }) };
}

/* ======================= KINERJA (NKO UP3 & ULP Masohi 2026) ======================= */
Object.assign(BADGE, { 'Belum ada data': 'bg-blue' });
/* Gauge setengah lingkaran 0–110 (zona merah <95, kuning 95–100, hijau ≥100) dengan jarum */
function kinGaugeSvg(p, color) {
  const cx = 60, cy = 58, r = 46, MAX = 110;
  const pt = (v, rr = r) => { const t = Math.PI - Math.min(Math.max(v, 0), MAX) / MAX * Math.PI; return [cx + rr * Math.cos(t), cy - rr * Math.sin(t)]; };
  const arc = (a, b, col) => { const [x0, y0] = pt(a), [x1, y1] = pt(b); return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${col}" />`; };
  const has = kinHasVal(p);
  const [nx, ny] = pt(has ? p : 0, r - 14);
  return `<svg class="g-svg" viewBox="0 0 120 66" aria-hidden="true">
    <g fill="none" stroke-width="10" stroke-linecap="butt">${arc(0, 95, hexA(C.red, .85))}${arc(95, 100, hexA(C.amber, .9))}${arc(100, MAX, hexA(C.green, .85))}</g>
    <g fill="none" stroke="${C.card}" stroke-width="2">${arc(94.6, 95.4, C.card)}${arc(99.6, 100.4, C.card)}</g>
    ${has ? `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round"/>` : ''}
    <circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}" stroke="${C.card}" stroke-width="2"/>
    <text x="8" y="66" font-size="7" fill="${C.axis}">0</text><text x="112" y="66" font-size="7" fill="${C.axis}" text-anchor="end">110</text>
  </svg>`;
}
function kinerjaListener() {
  const onUpd = e => { if (!e.detail || e.detail.changed || e.type === 'kinerja:error') navigate({ soft: true }); else { const t = $('#kinSourceLabel'); if (t) t.textContent = kinSourceLabel(); } };
  document.addEventListener('kinerja:update', onUpd); document.addEventListener('kinerja:error', onUpd);
  return () => { document.removeEventListener('kinerja:update', onUpd); document.removeEventListener('kinerja:error', onUpd); };
}
/* Indikator pada "Grafik Realisasi vs Target" — dicocokkan lewat nama (penomoran UP3 dan ULP berbeda) */
const KIN_CHART_PICKS = [/^Penjualan Tenaga Listrik/i, /^Susut Distribusi/i, /^SAIDI/i, /^SAIFI/i, /^Jumlah Penambahan Pelanggan/i, /^Penambahan Daya Tersambung/i, /kWh P2TL/i, /^Gangguan TM/i, /Anggaran Investasi/i];
const KIN_UNIT_COLORS = [C.primary, C.green, C.orange, C.purple, C.amber, C.teal];
/* ---------- Editor data Kinerja (bulanan) ---------- */
function kinOpenEditor(unitKey, m) {
  const D = KIN.data, u = kinUnit(unitKey);
  const numIn = (cls, no, f, v, extra = '') => `<input class="kin-in ${cls}" type="text" inputmode="decimal" data-no="${esc(no)}" data-f="${f}" value="${v == null ? '' : esc(String(v))}"${extra}>`;
  const rowsHtml = u.kpi.map(k => {
    const b = kinNumBobot(k), isQ = !k.isGroup && b == null;
    if (k.isGroup) return `<tr class="kin-grp" data-no="${esc(k.no)}"><td>${esc(k.no)}</td><td colspan="4"><b>${esc(k.name)}</b></td><td class="num muted">${k.bobot ?? ''}</td><td class="num"><b class="kin-gnilai" data-no="${esc(k.no)}">${kinHasVal(k.nilai100[m]) ? fmt.dec(k.nilai100[m], 2) : '–'}</b></td></tr>`;
    return `<tr data-no="${esc(k.no)}" data-q="${isQ ? 1 : 0}">
      <td class="muted">${esc(k.no)}</td>
      <td><b>${esc(k.name)}</b><span class="sub">${esc(k.satuan || '')}${isQ ? ' · nilai diisi manual' : ` · arah: ${kinPolarity(k) === 'min' ? 'lebih kecil lebih baik' : 'lebih besar lebih baik'}`}</span></td>
      <td>${numIn('w-110', k.no, 'target', k.target[m], ' placeholder="angka / 95-100"')}</td>
      <td>${numIn('w-110', k.no, 'realisasi', k.realisasi[m])}</td>
      <td>${numIn('w-90', k.no, 'pencapaian', k.pencapaian[m], ' placeholder="auto"')}</td>
      <td class="num muted">${esc(String(k.bobot ?? ''))}</td>
      <td class="num">${isQ ? numIn('w-80 num', k.no, 'nilai100', k.nilai100[m]) : `<b class="kin-nilai" data-no="${esc(k.no)}">${kinHasVal(k.nilai100[m]) ? fmt.dec(k.nilai100[m], 2) : '–'}</b>`}</td>
    </tr>`;
  }).join('');
  openModal(`<div class="modal-head"><div><h3>Edit Data Kinerja</h3><div class="sub">${esc(u.label)} · <b id="kinEdMonth">${esc(D.months[m])} ${D.year}</b> · pencapaian & nilai dihitung otomatis, boleh ditimpa.</div></div><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="kin-ed-tools">
      ${selectHtml('kinEdUnit', kinUnits().map(x => ({ v: x.key, label: x.label })), u.key, 'select sm')}
      ${selectHtml('kinEdBulan', D.months.map((nm, i) => ({ v: String(i), label: `${nm} ${D.year}` })), String(m), 'select sm')}
      <button class="btn btn-outline btn-sm" type="button" id="kinEdAddMonth">${icon('plus')} Tambah bulan</button>
      <span class="kin-ed-nko">NKO <b id="kinEdNko">${kinHasVal(u.nko[m]) ? fmt.dec(u.nko[m], 2) : '–'}</b></span>
    </div>
    <div class="table-wrap kin-ed-wrap"><table class="kin-ed">
      <thead><tr><th>No</th><th>Indikator</th><th>Target</th><th>Realisasi</th><th>Pencapaian %</th><th class="num">Bobot</th><th class="num">Nilai</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table></div>
    <div class="modal-foot"><span class="muted small" style="margin-right:auto">Perubahan disimpan di browser ini. Unduh berkas lewat <b>Kelola Data</b> agar dipakai semua perangkat.</span><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-primary" type="button" id="kinEdSave">${icon('check')} Simpan ${esc(D.months[m])}</button></div>`, root => {
    root.querySelector('.modal').classList.add('wide');
    const parseNum = v => { const t = String(v ?? '').trim().replace(/\s/g, ''); if (t === '') return null; const n = Number(t.replace(',', '.')); return Number.isNaN(n) ? null : n; };
    const parseTarget = v => { const t = String(v ?? '').trim(); if (t === '') return null; const r = kinRange(t); return r ? (r.lo === r.hi ? r.lo : t.replace(/\s/g, '')) : null; };
    const rowVals = tr => {
      const g = f => tr.querySelector(`[data-f="${f}"]`);
      return { no: tr.dataset.no, target: parseTarget(g('target').value), realisasi: parseNum(g('realisasi').value), pencapaian: parseNum(g('pencapaian').value), nilai100: g('nilai100') ? parseNum(g('nilai100').value) : null };
    };
    const recalc = () => {
      const nil = {};
      root.querySelectorAll('tbody tr:not(.kin-grp)').forEach(tr => {
        const k = u.kpi.find(x => x.no === tr.dataset.no), v = rowVals(tr), b = kinNumBobot(k);
        let n = null;
        if (b == null) n = v.nilai100; else if (kinHasVal(v.pencapaian)) n = kinRound(b * Math.min(110, Math.max(0, v.pencapaian)) / 100, 2);
        nil[k.no] = n;
        const el = tr.querySelector('.kin-nilai'); if (el) el.textContent = n == null ? '–' : fmt.dec(n, 2);
        tr.querySelector('[data-f="pencapaian"]').classList.toggle('bad', kinHasVal(v.pencapaian) && v.pencapaian < 100);
      });
      u.kpi.filter(k => k.isGroup).forEach(g => { const vals = kinChildren(u, g).map(c => nil[c.no]).filter(kinHasVal); nil[g.no] = vals.length ? kinRound(vals.reduce((s, x) => s + x, 0), 2) : null; const el = root.querySelector(`.kin-gnilai[data-no="${CSS.escape(g.no)}"]`); if (el) el.textContent = nil[g.no] == null ? '–' : fmt.dec(nil[g.no], 2); });
      const tot = kinMains(u).map(k => nil[k.no]).filter(kinHasVal);
      root.querySelector('#kinEdNko').textContent = tot.length ? fmt.dec(tot.reduce((s, x) => s + x, 0), 2) : '–';
    };
    root.querySelector('tbody').addEventListener('input', e => {
      const inp = e.target.closest('.kin-in'); if (!inp) return;
      const tr = inp.closest('tr'), k = u.kpi.find(x => x.no === tr.dataset.no);
      if (inp.dataset.f === 'target' || inp.dataset.f === 'realisasi') {
        const v = rowVals(tr), p = kinCalcPencapaian(k, v.target, v.realisasi);
        const pin = tr.querySelector('[data-f="pencapaian"]'); pin.value = p == null ? '' : String(p); pin.classList.add('auto');
      } else if (inp.dataset.f === 'pencapaian') inp.classList.remove('auto');
      recalc();
    });
    const reopen = (uk, mi) => { closeModal(); kinOpenEditor(uk, mi); };
    root.querySelector('#kinEdUnit').addEventListener('change', e => reopen(e.target.value, m));
    root.querySelector('#kinEdBulan').addEventListener('change', e => reopen(u.key, Number(e.target.value)));
    root.querySelector('#kinEdAddMonth').addEventListener('click', () => { const r = kinAddMonth(); if (!r.ok) { toast(r.error, true); return; } toast(`Bulan ${r.month} ditambahkan. Isi target & realisasinya.`); KIN.month = r.index; kinSaveUi(); reopen(u.key, r.index); });
    root.querySelector('#kinEdSave').addEventListener('click', () => {
      const rows = Array.from(root.querySelectorAll('tbody tr:not(.kin-grp)')).map(rowVals);
      kinApplyEdits(u.key, m, rows);
      KIN.unit = u.key; KIN.month = m; kinSaveUi();
      closeModal(); toast(`Data ${u.label} · ${D.months[m]} disimpan. NKO ${fmt.dec(kinUnit(u.key).nko[m], 2)}.`);
    });
  });
}
/* ---------- Unggah Excel laporan kinerja ---------- */
function kinPickExcel() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xlsm,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  inp.addEventListener('change', () => { const f = inp.files[0]; if (f) kinOpenExcelPreview(f); });
  inp.click();
}
async function kinOpenExcelPreview(file) {
  if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `Excel kinerja · ${file.name} (${Math.round(file.size / 1024)} KB)`);
  let parsed;
  try { parsed = kxParseWorkbook(await file.arrayBuffer(), file.name); }
  catch (e) { openModal(`<div class="modal-head"><h3>Excel tidak bisa dibaca</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div><p class="c-red" style="white-space:pre-wrap">${esc(e.message)}</p><div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Tutup</button></div>`); return; }
  const render = last => {
    const months = KX_MONTHS.slice(0, last + 1).map(m => m[0].toUpperCase() + m.slice(1));
    const show = months.slice(-3);
    const idx = show.map(nm => months.indexOf(nm));
    return `<div class="table-wrap"><table class="kx-prev"><thead><tr><th>Unit</th><th class="num">Indikator</th>${show.map(nm => `<th class="num">NKO ${esc(nm)}</th>`).join('')}<th>Catatan</th></tr></thead><tbody>${parsed.units.map(u => {
      const leaf = u.kpi.filter(k => !k.isGroup).length, miss = u.kpi.filter(k => !k.isGroup && typeof k.bobot === 'number' && k.pencapaian[last] === null).length;
      return `<tr><td><b>${esc(u.label)}</b><span class="sub">sheet "${esc(u.sheet)}"</span></td><td class="num">${u.kpi.length}<span class="sub">${leaf} sub</span></td>${idx.map(i => `<td class="num"><b>${u.nko[i] == null ? '–' : fmt.dec(u.nko[i], 2)}</b></td>`).join('')}<td class="small ${miss ? 'c-amber' : 'muted'}">${miss ? `${miss} indikator tanpa pencapaian di ${esc(months[last])}` : 'lengkap'}</td></tr>`; }).join('')}</tbody></table></div>`;
  };
  let last = parsed.lastMonth;
  openModal(`<div class="modal-head"><div><h3>Pratinjau Unggahan Excel</h3><div class="sub">${esc(file.name)} · ${parsed.sheets} sheet · ${parsed.units.length} unit terbaca · tahun ${parsed.year}</div></div><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="kin-ed-tools"><label for="kxLast" class="small" style="font-weight:600">Data sampai dengan bulan</label>${selectHtml('kxLast', KX_MONTHS.map((m, i) => ({ v: String(i), label: m[0].toUpperCase() + m.slice(1) + ' ' + parsed.year })), String(last), 'select sm')}<span class="muted small">terdeteksi otomatis dari isi berkas${/s\.?\s*d/i.test(file.name) ? ' & nama file' : ''}; bulan sesudahnya diabaikan.</span></div>
    <div id="kxPrev">${render(last)}</div>
    ${parsed.warn.length ? `<details class="kx-warn"><summary>${parsed.warn.length} catatan pembacaan</summary><ul>${parsed.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}
    <p class="muted small" style="margin-top:12px">Menerapkan unggahan akan <b>mengganti seluruh data Kinerja</b> (semua bulan dan unit) dengan isi berkas ini. Nilai dibaca dari blok NILAI 110; NKO = jumlah nilai indikator utama. Data lama bisa dipulihkan lewat Kelola Data.</p>
    <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-primary" type="button" id="kxApply">${icon('check')} Terapkan ke Kinerja</button></div>`, root => {
    root.querySelector('.modal').classList.add('wide');
    root.querySelector('#kxLast').addEventListener('change', e => { last = Number(e.target.value); root.querySelector('#kxPrev').innerHTML = render(last); });
    root.querySelector('#kxApply').addEventListener('click', () => {
      const data = kxToKinData(parsed, last);
      kinReplaceData(data, `Unggah ${file.name} (s.d. ${data.months[data.months.length - 1]})`);
      closeModal(); toast(`Data kinerja diperbarui dari Excel: ${data.units.length} unit, s.d. ${data.months[data.months.length - 1]} ${data.year}.`);
    });
  });
}
function kinOpenManage() {
  const D = KIN.data;
  openModal(`<div class="modal-head"><h3>Kelola Data Kinerja</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="kv"><span>Periode</span><b>${esc(D.months[0])} – ${esc(D.months[D.months.length - 1])} ${D.year} (${D.months.length} bulan)</b></div>
    <div class="kv"><span>Unit</span><b>${kinUnits().map(x => esc(x.label)).join(', ')}</b></div>
    <div class="kv"><span>Status</span><b>${esc(kinSourceLabel())}${D.lastNote ? ` · ${esc(D.lastNote)}` : ''}</b></div>
    <div class="kin-manage">
      <button class="btn btn-primary" type="button" id="kmUpload">${icon('arrowUp')} Impor Data (Excel laporan kinerja)</button>
      <button class="btn btn-outline" type="button" id="kmAdd">${icon('plus')} Tambah bulan berikutnya</button>
      <button class="btn btn-outline" type="button" id="kmDel">${icon('minus')} Hapus bulan terakhir (${esc(D.months[D.months.length - 1])})</button>
      <button class="btn btn-outline" type="button" id="kmExport">${icon('download')} Unduh js/kinerja-data.js</button>
      <label class="btn btn-outline" for="kmImportFile">${icon('arrowUp')} Impor berkas data<input type="file" id="kmImportFile" accept=".js,.json,text/javascript,application/json" hidden></label>
      <button class="btn btn-danger" type="button" id="kmReset">${icon('undo')} Pulihkan data awal</button>
    </div>
    <p class="muted small">Berkas unduhan berisi seluruh data (semua bulan & unit). Ganti <code>js/kinerja-data.js</code> di repo dengan berkas itu, lalu push, agar pembaruan tampil di semua perangkat pengguna.</p>
    <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Tutup</button></div>`, root => {
    root.querySelector('#kmUpload').addEventListener('click', () => { closeModal(); kinOpenImport(); });
    root.querySelector('#kmAdd').addEventListener('click', () => { const r = kinAddMonth(); toast(r.ok ? `Bulan ${r.month} ditambahkan.` : r.error, !r.ok); if (r.ok) { KIN.month = r.index; kinSaveUi(); closeModal(); kinOpenEditor(KIN.unit, r.index); } });
    root.querySelector('#kmDel').addEventListener('click', () => { if (!confirm(`Hapus bulan ${D.months[D.months.length - 1]} beserta datanya untuk semua unit?`)) return; const r = kinRemoveLastMonth(); toast(r.ok ? `Bulan ${r.month} dihapus.` : r.error, !r.ok); closeModal(); });
    root.querySelector('#kmExport').addEventListener('click', () => { if (typeof AUDIT !== 'undefined') AUDIT.log('unduh', 'berkas data kinerja (kinerja-data.js)'); const blob = new Blob([kinExportJs()], { type: 'text/javascript' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'kinerja-data.js'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Berkas kinerja-data.js diunduh.'); });
    root.querySelector('#kmImportFile').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; if (typeof AUDIT !== 'undefined') AUDIT.log('unggah', `berkas data kinerja · ${f.name}`); f.text().then(t => { try { kinImportJs(t); closeModal(); toast('Data kinerja diimpor.'); } catch (err) { toast('Impor gagal: ' + err.message, true); } }); });
    root.querySelector('#kmReset').addEventListener('click', () => { if (!confirm('Buang semua editan di browser ini dan kembali ke data awal?')) return; kinResetData(); closeModal(); toast('Data kinerja dipulihkan ke data awal.'); });
  });
}

function pageKinerja(root) {
  kinEnsureYear();
  if (!kinHas()) {
    const Y = KIN_Y(), can = AUTH.can('data.edit');
    root.innerHTML = `${pageHead('Kinerja', `Nilai Kinerja Organisasi (NKO) UP3 & ULP Masohi tahun ${Y}.`, can ? `<button class="btn btn-outline" type="button" data-kin="upload">${icon('upload')} Unggah Excel</button>` : '')}
      ${yearEmpty('kinerja', kinYearPick(), { hint: `Unggah laporan kinerja ${Y} (Excel, blok NILAI 110 per unit) untuk mulai memantau NKO tahun ini. Data tahun lain tetap tersimpan terpisah.`, actions: can ? `<button class="btn btn-primary" type="button" data-kin="upload">${icon('upload')} Unggah Excel Kinerja ${Y}</button>` : '' })}`;
    root.querySelectorAll('[data-kin="upload"]').forEach(b => b.addEventListener('click', kinPickExcel));
    const off = kinerjaListener(); return { teardown: off };
  }
  const D = KIN.data, u = kinUnit(), m = kinMonthIdx(), months = D.months;
  const S = kinSummary(u, m);
  const rank = kinRanking(m);
  const nkoSt = kinStatus(S.nko);
  const mains = kinMains(u);
  const nilaiTotal = mains.reduce((s, k) => s + (kinHasVal(k.nilai100[m]) ? k.nilai100[m] : 0), 0);
  const chartKpis = KIN_CHART_PICKS.map(re => u.kpi.find(k => !k.isGroup && re.test(k.name))).filter(k => k && k.realisasi.some(kinHasVal));
  let gaugeFilter = root.dataset.kinFilter || 'all';
  const shortName = n => n.replace(/\s*\((sesuai kewenangan|diluar Clear Tamper|seluruh Pelanggan PLN)\)/gi, '').replace('Gangguan TM- Permanen', 'Gangguan TM Permanen');
  const unitOpts = kinUnits().map(x => ({ v: x.key, label: x.label }));
  const monthOpts = months.map((nm, i) => ({ v: String(i), label: `${nm} ${D.year}` }));

  root.innerHTML = `
    ${pageHead('Kinerja', `Nilai Kinerja Organisasi (NKO) ${esc(u.label)} s.d. ${esc(kinMonthName(m))} ${D.year} · ${S.total} sub-indikator terukur.`,
      selectHtml('kinUnit', unitOpts, u.key, 'select') + selectHtml('kinBulan', monthOpts, String(m), 'select') +
      (AUTH.can('data.edit') ? `<button class="btn btn-outline" type="button" data-kin="export" title="Unduh data kinerja (.xlsx) dalam format laporan">${icon('download')} Ekspor Data</button><button class="btn btn-outline" type="button" data-kin="upload" title="Unggah Laporan Pencapaian Kinerja (CSV/XLSX) untuk memperbarui semua data; template tersedia di dalamnya">${icon('arrowUp')} Impor Data</button><button class="btn btn-outline" type="button" data-kin="edit" title="Perbarui target & realisasi bulan ini">${icon('edit')} Edit Data</button><button class="btn btn-outline" type="button" data-kin="manage" title="Tambah bulan, unduh/impor berkas data, pulihkan">${icon('layers')} Kelola Data</button>` : ''))}
    <div class="live-bar">
      <span class="live"><i></i><span id="kinSourceLabel">${esc(kinSourceLabel())}</span></span>
      <span class="muted small">Data lengkap tersimpan di aplikasi ini (${months.length} bulan, ${kinUnits().length} unit) · data awal dari <a href="${KIN_SOURCE_URL}" target="_blank" rel="noopener">Dashboard Kinerja UP3 &amp; ULP Masohi 2026</a>${KIN.data.lastNote ? ` · terakhir: ${esc(KIN.data.lastNote)}` : ''}.</span>
    </div>

    <div class="grid grid-4">
      ${kpiCard({ icon: 'crown', color: nkoSt.zone === 'green' ? 'green' : nkoSt.zone === 'amber' ? 'amber' : 'red', label: `NKO ${u.label}`, value: fmt.dec(S.nko, 2), unit: '/ 110',
        delta: S.prev != null ? { val: `${S.nko - S.prev >= 0 ? '+' : ''}${fmt.dec(S.nko - S.prev, 2)}`, good: S.nko >= S.prev, label: `vs ${kinMonthName(m - 1)}` } : null, spark: u.nko.slice(0, m + 1) })}
      ${kpiCard({ icon: 'check', color: 'green', label: 'Sub-Indikator Tercapai', value: `${S.tercapai}<small>/ ${S.total}</small>`, delta: { val: `${S.below.length} indikator`, good: S.below.length === 0, label: 'di bawah 100%' }, spark: months.slice(0, m + 1).map((_, i) => kinSubs(u, i).filter(k => k.pencapaian[i] >= 100).length) })}
      ${kpiCard({ icon: 'activity', color: 'primary', label: 'Rata-rata Pencapaian', value: fmt.pct(S.avg), delta: S.avgSeries[m - 1] != null ? { val: `${S.avg - S.avgSeries[m - 1] >= 0 ? '+' : ''}${fmt.dec(S.avg - S.avgSeries[m - 1])} pp`, good: S.avg >= S.avgSeries[m - 1], label: 'vs bulan lalu' } : null, spark: S.avgSeries.slice(0, m + 1).map(v => v ?? 0) })}
      ${S.worst ? kpiCard({ icon: 'alert', color: kinStatus(S.worst.pencapaian[m]).zone === 'green' ? 'green' : 'red', label: 'Pencapaian Terendah', value: fmt.pct(S.worst.pencapaian[m]), foot: `<span title="${esc(S.worst.name)}">${esc(shortName(S.worst.name))}</span>`, spark: S.worst.pencapaian.slice(0, m + 1).map(v => kinHasVal(v) ? Math.max(0, v) : 0) }) : ''}
    </div>

    ${(() => { const low = S.subs.filter(k => kinHasVal(k.pencapaian[m]) && k.pencapaian[m] < 100).sort((a, b) => a.pencapaian[m] - b.pencapaian[m]); const unit = k => (k.satuan && k.satuan !== '%' ? ` ${esc(k.satuan)}` : '');
      return `<section class="card kin-warn${low.length ? '' : ' ok'}">
      <div class="kin-warn-head">${icon(low.length ? 'alert' : 'check')} ${low.length ? 'Perlu Perhatian' : 'Semua Indikator Tercapai'}</div>
      <div class="kin-warn-n"><b>${low.length}</b><span>indikator &lt; 100% <small>· ${esc(kinMonthName(m))} ${D.year} · ${esc(u.label)}</small></span></div>
      ${low.length ? `<div class="kin-warn-list">${low.map(k => { const pen = k.pencapaian[m], zone = kinStatus(pen).zone; return `<div class="kin-warn-item ${zone}" title="${esc(k.no)} · ${esc(k.name)}"><div class="kin-warn-row"><span class="nm">${esc(shortName(k.name))}</span><b class="pct">${fmt.dec(pen, 1)}%</b></div><div class="kin-warn-bar"><i style="width:${Math.max(2, Math.min(100, pen))}%"></i></div><div class="kin-warn-tr"><span>Target: <b>${kinVal(k.target[m], k.satuan)}${unit(k)}</b></span><span>Realisasi: <b>${kinVal(k.realisasi[m], k.satuan)}${unit(k)}</b></span></div></div>`; }).join('')}</div>` : `<p class="small muted" style="margin:0">Seluruh ${S.total} sub-indikator terukur mencapai ≥ 100% dari target.</p>`}
    </section>`; })()}
    <section class="card">
      ${cardHead('Infografis NKO · Peta Unit', `Klik titik unit untuk melihat foto kantor & NKO ${esc(kinMonthName(m))} ${D.year}`, `<button class="btn btn-outline btn-sm" type="button" id="kinMapToggle">${root.dataset.kinMap === 'hide' ? icon('eye') + ' Tampilkan' : icon('eyeOff') + ' Sembunyikan'}</button>`)}
      <div id="kinMapWrap"${root.dataset.kinMap === 'hide' ? ' hidden' : ''}>
        <div class="kin-map" id="kinMap" role="region" aria-label="Peta NKO unit UP3 & ULP Masohi"></div>
        <div class="kin-map-legend"><span><i style="background:${C.green}"></i>≥ 100 · Tercapai</span><span><i style="background:${C.amber}"></i>≥ 95 · Perlu perhatian</span><span><i style="background:${C.red}"></i>&lt; 95 · Di bawah target</span><span><i style="background:${C.muted}"></i>N/A</span></div>
      </div>
    </section>

    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Tren NKO Bulanan', `Skala maksimum 110 · garis putus-putus = nilai 100`, chips('kinTrend', [{ v: 'unit', label: u.label }, { v: 'all', label: 'Semua unit' }], root.dataset.kinTrend || 'unit'))}
        <div class="chart-box h-260"><canvas id="chKinNko" role="img" aria-label="Tren NKO bulanan"></canvas></div>
      </section>
      <section class="card">
        ${cardHead('Peringkat NKO Unit', `${esc(kinMonthName(m))} ${D.year}`)}
        <div class="ranked">${rank.map((r, i) => `<div class="ranked-item${r.key === u.key ? ' is-active' : ''}"><span class="rank ${i < 3 ? 'rank-' + (i + 1) : 'rank-n'}">${i + 1}</span><div class="ranked-text"><b>${esc(r.label)}${r.isUP3 ? ' <span class="small muted">(agregat)</span>' : ''}</b>${progress(r.nko / 110 * 100, kinStatus(r.nko).color, true)}</div><span class="ranked-val">${fmt.dec(r.nko, 2)}</span></div>`).join('')}</div>
        ${(() => { const ulp = rank.filter(r => !r.isUP3); if (!ulp.length) return ''; const best = ulp[0], low = ulp[ulp.length - 1]; return `<div class="note mt-4"><span class="ico">${icon('crown')}</span><div><b>${esc(best.label)} tertinggi</b>NKO ${fmt.dec(best.nko, 2)}; ${esc(low.label)} terendah dengan ${fmt.dec(low.nko, 2)}. ${ulp.filter(r => r.nko >= 100).length}/${ulp.length} ULP di atas nilai 100.</div></div>`; })()}
      </section>
    </div>

    <section class="card">
      ${cardHead('Pencapaian Sub-Indikator', `Jarum menunjukkan % pencapaian (skala 0–110) · ${esc(kinMonthName(m))} ${D.year}`, chips('kinGauge', [{ v: 'all', label: `Semua (${S.total})` }, { v: 'green', label: `Tercapai (${S.tercapai})` }, { v: 'amber', label: `Perlu Perhatian (${S.subs.filter(k => kinStatus(k.pencapaian[m]).zone === 'amber').length})` }, { v: 'red', label: `Di Bawah Target (${S.subs.filter(k => kinStatus(k.pencapaian[m]).zone === 'red').length})` }], gaugeFilter))}
      <div class="gauge-grid" id="kinGauges"></div>
    </section>

    <section class="card">
      ${cardHead('Grafik Realisasi vs Target', 'Garis penuh = realisasi kumulatif, garis putus-putus = target (pita abu-abu = rentang target) · Januari–' + esc(months[months.length - 1]) + ' ' + D.year)}
      <div class="legend-inline" style="margin-bottom:12px"><span><i style="background:${C.primary}"></i>Realisasi</span><span><i style="background:${C.muted}"></i>Target</span></div>
      <div class="grid grid-3 kin-charts">
        ${chartKpis.map((k, i) => { const st = kinStatus(k.pencapaian[m]); return `<div class="kin-mini">
          <div class="row between"><div class="kin-mini-title"><b title="${esc(k.name)}">${esc(shortName(k.name))}</b><small>${esc(k.satuan || '–')} · bobot ${esc(String(k.bobot ?? '–'))}</small></div><span class="badge ${st.cls}">${fmt.pct(k.pencapaian[m])}</span></div>
          <div class="chart-box h-150"><canvas id="chKin${i}" role="img" aria-label="Realisasi vs target ${esc(k.name)}"></canvas></div></div>`; }).join('')}
      </div>
    </section>

    <section class="card">
      ${cardHead(`Rekapitulasi Indikator Kinerja – ${esc(kinMonthName(m))} ${D.year}`, `Bobot, target, realisasi, pencapaian dan nilai (maks 110%) tiap indikator · total nilai KPI utama ${fmt.dec(nilaiTotal, 2)} = NKO ${fmt.dec(S.nko, 2)}`)}
      <div class="table-wrap"><table class="kin-flat"><thead><tr><th>No</th><th>Indikator Kinerja</th><th>Satuan</th><th class="num">Bobot</th><th class="num">Target</th><th class="num">Realisasi</th><th>Pencapaian</th><th class="num">Nilai 110</th><th style="min-width:120px">Status</th></tr></thead><tbody>
        ${u.kpi.map(k => { const b = kinNumBobot(k), bobotTxt = b != null ? fmt.dec(b, b % 1 ? 1 : 0) : esc(String(k.bobot ?? '–')), nilai = k.nilai100[m], nilaiTxt = kinHasVal(nilai) ? fmt.dec(nilai, 2) : '–', isSub = !!k.parent;
          if (k.isGroup) return `<tr class="kin-g"><td>${esc(k.no)}</td><td><b>${esc(shortName(k.name))}</b></td><td>–</td><td class="num"><b>${bobotTxt}</b></td><td class="num">–</td><td class="num">–</td><td>–</td><td class="num"><b>${nilaiTxt}</b></td><td>–</td></tr>`;
          const pen = k.pencapaian[m], st = kinStatus(kinHasVal(pen) ? pen : null), maxN = b ? b * 1.1 : null, pct = maxN && kinHasVal(nilai) ? nilai / maxN * 100 : null;
          return `<tr class="${isSub ? 'kin-s' : 'kin-m'}"><td class="muted">${esc(k.no)}</td><td>${isSub ? esc(shortName(k.name)) : `<b>${esc(shortName(k.name))}</b>`}</td><td>${esc(k.satuan || '–')}</td><td class="num">${bobotTxt}</td><td class="num">${esc(kinVal(k.target[m], k.satuan))}</td><td class="num">${esc(kinVal(k.realisasi[m], k.satuan))}</td><td>${kinHasVal(pen) ? `<span class="badge ${st.cls}">${fmt.pct(pen, 1)}</span>` : '<span class="muted">–</span>'}</td><td class="num"><b>${nilaiTxt}</b></td><td>${pct != null ? progressRow(pct, st.color) : `<span class="small muted">${b == null ? 'kualitatif' : 'belum dinilai'}</span>`}</td></tr>`; }).join('')}
      </tbody></table></div>
    </section>`;

  /* ---- gauge grid ---- */
  const drawGauges = () => {
    const list = S.subs.filter(k => gaugeFilter === 'all' || kinStatus(k.pencapaian[m]).zone === gaugeFilter);
    $('#kinGauges').innerHTML = list.length ? list.map(k => { const p = k.pencapaian[m], st = kinStatus(p); return `
      <article class="g-card" aria-label="${esc(k.name)} pencapaian ${fmt.pct(p)}">
        <div class="g-title"><span class="g-no">${esc(k.no)}</span><b title="${esc(k.name)}">${esc(shortName(k.name))}</b></div>
        <div class="g-body">${kinGaugeSvg(p, st.color)}<span class="g-val" style="background:${st.color}">${fmt.pct(p)}</span></div>
        <div class="g-boxes"><div><small>Target</small><b>${kinVal(k.target[m], k.satuan)}</b></div><div><small>Realisasi</small><b style="color:${ink(st.color)}">${kinVal(k.realisasi[m], k.satuan)}</b></div></div>
        <div class="g-foot"><span>${esc(k.satuan || '–')}</span><span>bobot ${esc(String(k.bobot ?? '–'))}</span></div>
      </article>`; }).join('') : `<div class="empty">Tidak ada sub-indikator pada kategori ini.</div>`;
  };
  drawGauges();
  $('[data-chips="kinGauge"]').addEventListener('chipchange', e => { gaugeFilter = e.detail; root.dataset.kinFilter = gaugeFilter; drawGauges(); });

  /* ---- tren NKO ---- */
  const nkoData = mode => {
    const base = mode === 'all'
      ? kinUnits().map((x, i) => lineDs(x.label, x.nko, KIN_UNIT_COLORS[i % KIN_UNIT_COLORS.length], { fill: false, borderWidth: x.key === u.key ? 3 : 1.75, borderDash: x.isUP3 ? [] : [] }))
      : [lineDs(u.label, u.nko, C.primary)];
    base.push({ label: 'Nilai 100', data: months.map(() => 100), borderColor: C.muted, borderDash: [6, 5], borderWidth: 1.5, pointRadius: 0, fill: false, tension: 0 });
    return { labels: months.map(x => x.slice(0, 3)), datasets: base };
  };
  const nko = mkChart($('#chKinNko'), { type: 'line', data: nkoData(root.dataset.kinTrend || 'unit'), options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: (root.dataset.kinTrend || 'unit') === 'all', position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, filter: it => it.text !== 'Nilai 100' } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.dec(c.parsed.y, 2)}` }, filter: it => it.dataset.label !== 'Nilai 100' } },
    scales: { x: scaleX(), y: scaleY(v => v, { beginAtZero: false, suggestedMin: 70, suggestedMax: 110 }) } } });
  $('[data-chips="kinTrend"]').addEventListener('chipchange', e => { root.dataset.kinTrend = e.detail; nko.data = nkoData(e.detail); nko.options.plugins.legend.display = e.detail === 'all'; nko.update(); });

  /* ---- realisasi vs target ---- */
  chartKpis.forEach((k, i) => {
    const rng = k.target.map(kinRange), banded = rng.some(r => r && r.lo !== r.hi);
    const targetDs = banded
      ? [{ label: 'Target atas', data: rng.map(r => r ? r.hi : null), borderColor: C.muted, borderDash: [6, 4], borderWidth: 1.5, pointRadius: 0, fill: false, tension: 0 },
         { label: 'Target bawah', data: rng.map(r => r ? r.lo : null), borderColor: C.muted, borderDash: [6, 4], borderWidth: 1.5, pointRadius: 0, fill: { target: '-1', above: hexA(C.muted, .14), below: hexA(C.muted, .14) }, tension: 0 }]
      : [{ label: 'Target', data: rng.map(r => r ? r.hi : null), borderColor: C.muted, borderDash: [6, 4], borderWidth: 1.75, pointRadius: 0, fill: false, tension: 0.35 }];
    mkChart($(`#chKin${i}`), { type: 'line', data: { labels: months.map(x => x.slice(0, 3)), datasets: [
      lineDs('Realisasi', k.realisasi, C.primary, { pointRadius: 2.5, pointBackgroundColor: C.primary, cubicInterpolationMode: 'monotone' }), ...targetDs] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${kinVal(c.parsed.y, k.satuan)}${k.satuan && k.satuan !== '%' ? ' ' + k.satuan : ''}` } } },
      scales: { x: scaleX({ ticks: { color: C.axis, maxRotation: 0, autoSkip: true, maxTicksLimit: 5 } }), y: scaleY(v => kinVal(v), { beginAtZero: false, ticks: { color: C.axis, padding: 6, maxTicksLimit: 4, callback: v => Math.abs(v) >= 10000 ? fmt.num(v) : fmt.dec(v, Number.isInteger(v) ? 0 : 1) } }) } } });
  });

  /* ---- peta infografis NKO (Leaflet) ---- */
  let kinMap = null;
  const buildMap = () => {
    if (kinMap || typeof L === 'undefined' || !$('#kinMap')) return;
    kinMap = L.map('kinMap', { scrollWheelZoom: false, attributionControl: true });
    mataTiles().addTo(kinMap);
    const pts = [];
    kinUnits().forEach(x => {
      const g = KIN_UNIT_GEO[x.key]; if (!g) return;
      const val = x.nko[m], st = kinStatus(val);
      const mk = L.circleMarker([g.lat, g.lng], { radius: x.isUP3 ? 11 : 9, color: '#fff', weight: 2.5, fillColor: st.color, fillOpacity: 1 }).addTo(kinMap);
      mk.bindTooltip(`<b>${esc(x.label.toUpperCase())}</b><span>NKO: ${kinHasVal(val) ? fmt.dec(val, 2) : 'N/A'}</span>`, { permanent: true, direction: g.labelDir || 'top', offset: [0, g.labelDir === 'bottom' ? 10 : -10], className: 'kin-map-label', opacity: 1 });
      mk.bindPopup(mapPop({ accent: st.color, img: g.foto, kicker: x.isUP3 ? 'Kantor UP3' : 'Unit layanan pelanggan', title: x.label, sub: `${esc(g.alamat || '')}`, status: { label: st.label, color: st.color },
        rows: [{ k: `NKO ${kinMonthName(m)} ${D.year}`, v: kinHasVal(val) ? fmt.dec(val, 2) : 'N/A', color: st.color, hi: true }, { k: 'Koordinat', v: `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}` }],
        action: x.key !== u.key ? `<button class="btn btn-sm btn-primary" type="button" data-kin-unit="${esc(x.key)}">${icon('arrowRight')} Lihat kinerja ${esc(x.label)}</button>` : '' }), MPOP_OPT);
      pts.push([g.lat, g.lng]);
    });
    if (pts.length) kinMap.fitBounds(pts, { padding: [40, 40] });
    kinMap.on('popupopen', e => { const b = e.popup.getElement().querySelector('[data-kin-unit]'); if (b) b.addEventListener('click', () => { KIN.unit = b.dataset.kinUnit; kinSaveUi(); navigate({ soft: true }); }); });
    setTimeout(() => kinMap && kinMap.invalidateSize(), 50);
  };
  if (root.dataset.kinMap !== 'hide') buildMap();
  $('#kinMapToggle').addEventListener('click', () => {
    const wrap = $('#kinMapWrap'); const hide = !wrap.hidden; wrap.hidden = hide; root.dataset.kinMap = hide ? 'hide' : 'show';
    $('#kinMapToggle').innerHTML = hide ? icon('eye') + ' Tampilkan' : icon('eyeOff') + ' Sembunyikan';
    if (!hide) { buildMap(); setTimeout(() => kinMap && kinMap.invalidateSize(), 50); }
  });

  /* ---- kontrol ---- */
  $('#kinUnit').addEventListener('change', e => { KIN.unit = e.target.value; kinSaveUi(); navigate({ soft: true }); });
  $('#kinBulan').addEventListener('change', e => { KIN.month = Number(e.target.value); kinSaveUi(); navigate({ soft: true }); });
  root.querySelectorAll('[data-kin]').forEach(b => b.addEventListener('click', () => { if (b.dataset.kin === 'edit') kinOpenEditor(u.key, m); else if (b.dataset.kin === 'upload') kinOpenImport(); else if (b.dataset.kin === 'export') { try { kxDownloadTemplate(); toast('Data kinerja diunduh (XLSX).'); } catch (e) { toast(e.message, true); } } else kinOpenManage(); }));
  const off = kinerjaListener();
  return { teardown: () => { off(); if (kinMap) { try { kinMap.remove(); } catch (e) { /* ignore */ } kinMap = null; } }, export: () => ({ name: `Kinerja-${u.label.replace(/\s+/g, '-')}-${kinMonthName(m)}`, headers: ['No', 'Indikator', 'Satuan', 'Bobot', 'Target', 'Realisasi', 'Pencapaian %', 'Nilai'],
    rows: u.kpi.map(k => [k.no, k.name, k.satuan, k.bobot ?? '', k.target[m] ?? '', k.realisasi[m] ?? '', k.pencapaian[m] ?? '', k.nilai100[m] ?? '']) }) };
}

/* ======================= MATERIAL MDU ======================= */
let mdUp3 = 'all', mdKr = 'all', mdQ = '';
function pageMaterial(root) {
  const head = (sub, extra = '') => `<div class="page-head"><div><h2>Monitoring Material MDU</h2><p>${sub}</p></div>
    <div class="page-actions">${extra}<a class="btn btn-outline" href="${LIS_APP_URL}" target="_blank" rel="noopener">${icon('zap')} Buka Aplikasi Sumber</a><button class="btn btn-primary" type="button" data-action="export">${icon('download')} Unduh Laporan</button></div></div>`;
  const offLive = lisdesListener();
  if (!lisConfigured()) {
    root.innerHTML = `${head('Material Distribusi Utama program Lisdes 2026 · sumber: <b>Monitoring Progres & MDU Lisdes 2026</b> (UPPK Maluku).')}
      <section class="card" style="max-width:560px;margin:12px auto;width:100%">
        <div class="row" style="gap:12px;margin-bottom:12px"><span class="kpi-icon bg-blue">${icon('package')}</span><div><h3 style="font-size:17px">Belum terhubung ke sumber data</h3><div class="small muted">Data demo sudah dihapus. Material MDU dibaca dari dokumen <code>sharedMaterialData/current</code> aplikasi sumber.</div></div></div>
        <p class="small muted">Sambungkan sekali di menu Lisdes (Project ID dan Web API Key), lalu halaman ini terisi otomatis.</p>
        <div class="modal-foot"><a class="btn btn-primary" href="#/lisdes">${icon('home')} Sambungkan di Lisdes</a></div>
      </section>`;
    return { teardown: offLive };
  }
  const Mt = lisMduSummary();
  const syncTxt = Mt && Mt.updatedAt ? `dipublikasikan ${new Date(Mt.updatedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : (LIS.lastSync ? `sinkron ${fmt.time(LIS.lastSync)}` : 'menghubungkan…');
  if (!Mt) {
    root.innerHTML = `${head(`Sumber: <b>Monitoring Progres & MDU Lisdes 2026</b> · ${syncTxt}`, `<button class="btn btn-outline" type="button" data-action="lisdes-sync">${icon('refresh')} Sinkron</button>`)}
      ${LIS.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Koneksi bermasalah</b>${esc(LIS.error)} <button class="btn btn-xs btn-outline" type="button" data-action="lisdes-sync" style="margin-left:8px">Coba lagi</button></div></div>` : `<div class="empty">Mengambil data material MDU dari Firestore…</div>`}`;
    return { teardown: offLive };
  }
  const rows = LIS.material.materialLocations.flatMap(l => (l.items || []).map(i => ({ lokasi: l.namaLokasiRaw || l.namaLokasi || '–', up3: lisTitle(l.up3), jenis: i.jenisMaterial || 'Lainnya', nama: i.namaMaterial || i.nama || i.jenisMaterial || '–', satuan: i.satuan || '', volume: lisNum(i.volume), diambil: lisNum(i.sudahDiambilVendor), belum: lisNum(i.belumDiambilVendor), kr: (i.progresKR && i.progresKR.status) || 'Belum ada KR', gudang: lisTitle(i.progresKR && i.progresKR.gudang) || 'BELUM DITENTUKAN' })));
  const up3s = [...new Set(rows.map(r => r.up3).filter(Boolean))].sort();
  const krKeys = Object.keys(Mt.kr);
  const belum = Math.max(0, Mt.totalVol - Mt.totalDiambil);
  let filtered = rows;
  root.innerHTML = `
    ${head(`<span class="live" style="color:var(--green);background:var(--green-soft)"><i style="background:var(--green)"></i>LIVE</span>&nbsp; Sumber: <b>Monitoring Progres & MDU Lisdes 2026</b> · ${syncTxt}`, `<button class="btn btn-outline" type="button" data-action="lisdes-sync">${icon('refresh')} Sinkron</button>`)}
    ${LIS.error ? `<div class="note" style="background:var(--red-soft)"><span class="ico" style="color:var(--red)">${icon('alert')}</span><div><b style="color:var(--red)">Koneksi bermasalah</b>${esc(LIS.error)} · menampilkan data terakhir yang tersimpan.</div></div>` : ''}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'package', color: 'blue', label: 'Item Material (KR)', value: fmt.num(Mt.items), unit: 'item', delta: { val: `${Mt.lokasi} lokasi`, good: true, label: `· ${Mt.perJenis.length} jenis material` } })}
      ${kpiCard({ icon: 'truck', color: 'green', label: 'Diambil Vendor', value: fmt.pct(Mt.pctDiambil), delta: { val: fmt.num(Mt.totalDiambil), good: Mt.pctDiambil >= 50, label: `dari ${fmt.num(Mt.totalVol)} satuan` }, spark: Mt.perJenis.map(j => j.volume ? j.diambil / j.volume * 100 : 0) })}
      ${kpiCard({ icon: 'box', color: 'amber', label: 'Belum Diambil', value: fmt.num(belum), unit: 'satuan', delta: { val: fmt.pct(100 - Mt.pctDiambil, 0), good: false, label: 'masih di gudang' } })}
      ${kpiCard({ icon: 'layers', color: 'primary', label: 'Gudang Penyimpanan', value: fmt.num(Object.keys(Mt.gudang).length), unit: 'gudang', delta: { val: `${Mt.kr['Selesai'] || Mt.kr['SELESAI'] || 0} KR selesai`, good: true, label: `· ${krKeys.length} status` } })}
    </div>
    <div class="grid grid-8-4">
      <section class="card">
        ${cardHead('Volume vs Diambil per Jenis Material', 'Seluruh lokasi program Lisdes 2026')}
        <div class="legend-inline" style="margin-bottom:10px"><span><i style="background:${C.primaryLight}"></i>Volume</span><span><i style="background:${C.green}"></i>Diambil vendor</span></div>
        <div class="chart-box h-260"><canvas id="chMatJenis" role="img" aria-label="Volume dan material diambil per jenis"></canvas></div>
        <div class="stat-strip">
          ${Object.entries(Mt.gudang).slice(0, 4).map(([g, n]) => `<div><span class="ico">${icon('box')}</span><div><small>${esc(g)}</small><b>${fmt.num(n)} item</b></div></div>`).join('')}
        </div>
      </section>
      <section class="card">
        ${cardHead('Status Progres KR', `${Mt.items} item`)}
        <div class="donut-wrap"><canvas id="chMatKr" role="img" aria-label="Status progres KR"></canvas><div class="donut-center"><b>${fmt.pct(Mt.pctDiambil, 0)}</b><span>Diambil</span></div></div>
        <div class="legend mt-4">${krKeys.map((k, i) => legendItem([C.primary, C.green, C.orange, C.purple, C.amber, C.teal][i % 6], k, '', `${Mt.kr[k]} item`)).join('')}</div>
      </section>
    </div>
    <section class="card">
      ${cardHead('Rincian Material per Lokasi', `${rows.length} baris`, `<div class="table-tools"><input class="input" data-table-search placeholder="Cari lokasi / material…" aria-label="Cari material" value="${esc(mdQ)}">${selectHtml('mdUp3', [{ v: 'all', label: 'Semua UP3' }, ...up3s.map(u => ({ v: u, label: 'UP3 ' + u }))], mdUp3)}${selectHtml('mdKr', [{ v: 'all', label: 'Semua Status KR' }, ...krKeys.map(k => ({ v: k, label: k }))], mdKr)}</div>`)}
      <div class="table-wrap"><table><thead><tr><th>Lokasi</th><th>Material</th><th class="num">Volume</th><th class="num">Diambil</th><th class="num">Belum</th><th style="min-width:120px">Progres</th><th>Gudang</th><th>Status KR</th></tr></thead><tbody id="matTbody"></tbody></table></div>
    </section>`;
  const tbody = $('#matTbody');
  const draw = () => {
    filtered = rows.filter(r => (mdUp3 === 'all' || r.up3 === mdUp3) && (mdKr === 'all' || r.kr === mdKr) && (!mdQ || [r.lokasi, r.up3, r.jenis, r.nama, r.gudang].join(' ').toLowerCase().includes(mdQ)));
    tbody.innerHTML = filtered.length ? filtered.map(r => { const p = r.volume ? r.diambil / r.volume * 100 : 0; return `<tr><td><b>${esc(r.lokasi)}</b><span class="sub">UP3 ${esc(r.up3)}</span></td><td><b>${esc(r.nama)}</b><span class="sub">${esc(r.jenis)}</span></td><td class="num">${fmt.num(r.volume)} <span class="small muted">${esc(r.satuan)}</span></td><td class="num">${fmt.num(r.diambil)}</td><td class="num">${fmt.num(r.belum)}</td><td>${progressRow(p, p >= 100 ? C.green : p > 0 ? C.primary : C.amber)}</td><td class="small">${esc(r.gudang)}</td><td>${badge(r.kr)}</td></tr>`; }).join('') : `<tr><td colspan="8" class="empty">Tidak ada material yang cocok.</td></tr>`;
  };
  draw();
  $('[data-table-search]').addEventListener('input', e => { mdQ = e.target.value.trim().toLowerCase(); draw(); });
  $('#mdUp3').addEventListener('change', e => { mdUp3 = e.target.value; draw(); });
  $('#mdKr').addEventListener('change', e => { mdKr = e.target.value; draw(); });
  mkChart($('#chMatJenis'), { type: 'bar', data: { labels: Mt.perJenis.map(j => j.nama), datasets: [barDs('Volume', Mt.perJenis.map(j => j.volume), C.primaryLight), barDs('Diambil vendor', Mt.perJenis.map(j => j.diambil), C.green)] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt.num(c.parsed.x)} ${Mt.perJenis[c.dataIndex].satuan || ''}` } } }, scales: { x: scaleY(v => fmt.num(v)), y: scaleX({ ticks: { color: C.axis, font: { size: 10 } } }) } } });
  donut($('#chMatKr'), krKeys, krKeys.map(k => Mt.kr[k]), krKeys.map((_, i) => [C.primary, C.green, C.orange, C.purple, C.amber, C.teal][i % 6]));
  return { teardown: offLive, export: () => ({ name: 'Material-MDU-Lisdes', headers: ['Lokasi', 'UP3', 'Jenis', 'Material', 'Satuan', 'Volume', 'Diambil Vendor', 'Belum Diambil', 'Gudang', 'Status KR'], rows: filtered.map(r => [r.lokasi, r.up3, r.jenis, r.nama, r.satuan, r.volume, r.diambil, r.belum, r.gudang, r.kr]) }) };
}

/* ======================= ROUTES & BOOT ======================= */
/* ======================= PENGGUNA & ROLE (Superadmin) ======================= */
let usrTab = 'pengguna'; // pengguna | role
const ROLE_COLORS = [{ v: 'bg-purple', label: 'Ungu' }, { v: 'bg-primary', label: 'Biru MATA' }, { v: 'bg-orange', label: 'Oranye' }, { v: 'bg-blue', label: 'Biru muda' }, { v: 'bg-green', label: 'Hijau' }, { v: 'bg-amber', label: 'Kuning' }, { v: 'bg-red', label: 'Merah' }];
const roleBadge = key => { const r = AUTH.roleOf(key); return `<span class="badge no-dot ${r ? r.color || 'bg-blue' : 'bg-blue'}">${esc(r ? r.label : key)}</span>`; };
const usrInitials = n => String(n || '?').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || '?';
const fmtWaktu = iso => iso ? new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–';
const permChecks = (sel, dis = false) => AUTH.PERMS.map(p => `<label class="perm"><input type="checkbox" name="perm" value="${p.k}"${sel.includes(p.k) ? ' checked' : ''}${dis || p.k === 'dashboard.view' ? ' disabled' : ''}><span><b>${esc(p.k)}</b><small>${esc(p.label)}</small></span></label>`).join('');
const fieldErr = (root, id, msg) => { const f = root.querySelector('#' + id).closest('.field'); f.classList.toggle('invalid', !!msg); const e = f.querySelector('.error'); if (e) { e.textContent = msg || ''; e.style.display = msg ? 'block' : 'none'; } };

function usrOpenUser(id) {
  const me = AUTH.session();
  const u = id ? AUTH.users().find(x => x.id === id) : null;
  const roles = AUTH.roles();
  openModal(`<div class="modal-head"><h3>${u ? 'Edit Pengguna' : 'Tambah Pengguna'}</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <form class="form" id="formUser" novalidate>
      <div class="form-row">
        <div class="field"><label for="uNama">Nama lengkap</label><input id="uNama" value="${u ? esc(u.name) : ''}" placeholder="cth. Andi Pratama" required><div class="error"></div></div>
        <div class="field"><label for="uEmail">E-mail</label><input id="uEmail" type="email" value="${u ? esc(u.email) : ''}" placeholder="nama@wilayah.id" required><div class="error"></div></div>
      </div>
      <div class="form-row">
        <div class="field"><label for="uRole">Role</label><select id="uRole">${roles.map(r => `<option value="${r.key}"${(u ? u.role : 'viewer') === r.key ? ' selected' : ''}>${esc(r.label)}</option>`).join('')}</select><div class="hint" id="uRoleHint"></div></div>
        ${u ? `<div class="field"><label for="uAktif">Status</label><select id="uAktif"${me && me.id === u.id ? ' disabled' : ''}><option value="1"${u.active ? ' selected' : ''}>Aktif</option><option value="0"${!u.active ? ' selected' : ''}>Nonaktif</option></select>${me && me.id === u.id ? '<div class="hint">Akun sendiri selalu aktif.</div>' : ''}</div>`
          : `<div class="field"><label for="uPass">Kata sandi awal</label><input id="uPass" type="password" autocomplete="new-password" placeholder="Minimal 6 karakter" required><div class="error"></div><div class="hint">Sampaikan ke pengguna, mereka bisa menggantinya nanti.</div></div>`}
      </div>
      <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-primary" type="submit">${icon('check')} ${u ? 'Simpan' : 'Buat Pengguna'}</button></div>
    </form>`, root => {
    const hint = root.querySelector('#uRoleHint'), sel = root.querySelector('#uRole');
    const upd = () => { const r = AUTH.roleOf(sel.value); hint.textContent = r ? r.desc : ''; }; sel.addEventListener('change', upd); upd();
    root.querySelector('#formUser').addEventListener('submit', async e => {
      e.preventDefault();
      const name = root.querySelector('#uNama').value, email = root.querySelector('#uEmail').value, role = sel.value;
      let r;
      if (u) {
        const aktifEl = root.querySelector('#uAktif');
        r = AUTH.updateUser(u.id, { name, email, role, active: aktifEl && !aktifEl.disabled ? aktifEl.value === '1' : undefined });
      } else r = await AUTH.createUser({ name, email, role, pass: root.querySelector('#uPass').value, createdBy: me ? me.id : null });
      if (!r.ok) { const low = r.error.toLowerCase(); fieldErr(root, low.includes('mail') ? 'uEmail' : low.includes('sandi') ? 'uPass' : 'uNama', r.error); if (low.includes('superadmin') || low.includes('sendiri')) { fieldErr(root, 'uRole', ''); toast(r.error, true); } return; }
      closeModal(); toast(u ? 'Pengguna diperbarui.' : `Pengguna ${r.user.name} dibuat.`);
      if (me && u && me.id === u.id) { renderNav(); }
      navigate({ soft: true });
    });
  });
}
function usrResetPass(id) {
  const u = AUTH.users().find(x => x.id === id); if (!u) return;
  openModal(`<div class="modal-head"><h3>Atur Ulang Kata Sandi</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <form class="form" id="formPass" novalidate>
      <p class="small" style="color:var(--text-2);margin-bottom:12px">Kata sandi baru untuk <b>${esc(u.name)}</b> (${esc(u.email)}).</p>
      <div class="form-row">
        <div class="field"><label for="pNew">Kata sandi baru</label><input id="pNew" type="password" autocomplete="new-password" placeholder="Minimal 6 karakter" required><div class="error"></div></div>
        <div class="field"><label for="pNew2">Ulangi</label><input id="pNew2" type="password" autocomplete="new-password" placeholder="Ketik ulang" required><div class="error"></div></div>
      </div>
      <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-primary" type="submit">${icon('check')} Simpan Sandi</button></div>
    </form>`, root => root.querySelector('#formPass').addEventListener('submit', async e => {
    e.preventDefault();
    const a = root.querySelector('#pNew').value, b = root.querySelector('#pNew2').value;
    if (a !== b) { fieldErr(root, 'pNew2', 'Kata sandi tidak sama.'); return; }
    const r = await AUTH.setPassword(u.id, a);
    if (!r.ok) { fieldErr(root, 'pNew', r.error); return; }
    closeModal(); toast('Kata sandi diperbarui.');
  }));
}
function usrConfirmDelete(id) {
  const u = AUTH.users().find(x => x.id === id); if (!u) return;
  openModal(`<div class="modal-head"><h3>Hapus Pengguna</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <p style="color:var(--text-2)">Hapus akun <b>${esc(u.name)}</b> (${esc(u.email)})? Tindakan ini tidak bisa dibatalkan. Untuk sementara, Anda bisa memilih <b>Nonaktifkan</b> saja.</p>
    <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>Batal</button><button class="btn btn-outline" type="button" id="btnNonaktif">Nonaktifkan</button><button class="btn btn-danger" type="button" id="btnHapus">${icon('trash')} Hapus</button></div>`, root => {
    root.querySelector('#btnNonaktif').addEventListener('click', () => { const r = AUTH.updateUser(u.id, { active: false }); closeModal(); toast(r.ok ? 'Akun dinonaktifkan.' : r.error, !r.ok); navigate({ soft: true }); });
    root.querySelector('#btnHapus').addEventListener('click', () => { const r = AUTH.removeUser(u.id); closeModal(); toast(r.ok ? 'Pengguna dihapus.' : r.error, !r.ok); navigate({ soft: true }); });
  });
}
function usrOpenRole(key) {
  const r = key ? AUTH.roles().find(x => x.key === key) : null;
  const locked = !!(r && r.locked);
  openModal(`<div class="modal-head"><h3>${r ? (locked ? 'Role Superadmin' : 'Edit Role') : 'Tambah Role'}</h3><button class="icon-btn" type="button" data-close aria-label="Tutup">${icon('x')}</button></div>
    <form class="form" id="formRole" novalidate>
      ${locked ? `<p class="small" style="color:var(--text-2);margin-bottom:12px">Role ini terkunci: selalu memiliki semua hak akses dan tidak bisa diubah atau dihapus.</p>` : ''}
      <div class="form-row">
        <div class="field"><label for="rNama">Nama role</label><input id="rNama" value="${r ? esc(r.label) : ''}" placeholder="cth. Analis Anggaran"${locked ? ' disabled' : ''} required><div class="error"></div></div>
        <div class="field"><label for="rWarna">Warna label</label><select id="rWarna"${locked ? ' disabled' : ''}>${ROLE_COLORS.map(c => `<option value="${c.v}"${(r ? r.color : 'bg-blue') === c.v ? ' selected' : ''}>${c.label}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="rDesc">Deskripsi</label><input id="rDesc" value="${r ? esc(r.desc) : ''}" placeholder="Ringkasan tanggung jawab role ini"${locked ? ' disabled' : ''}></div>
      <div class="field"><label>Hak akses</label><div class="perm-grid">${permChecks(r ? r.perms : ['dashboard.view', 'export'], locked)}</div><div class="hint">Hak <code>dashboard.view</code> selalu melekat pada setiap role.</div></div>
      <div class="modal-foot"><button class="btn btn-outline" type="button" data-close>${locked ? 'Tutup' : 'Batal'}</button>${locked ? '' : `<button class="btn btn-primary" type="submit">${icon('check')} ${r ? 'Simpan' : 'Buat Role'}</button>`}</div>
    </form>`, root => {
    if (locked) return;
    root.querySelector('#formRole').addEventListener('submit', e => {
      e.preventDefault();
      const d = { label: root.querySelector('#rNama').value, desc: root.querySelector('#rDesc').value, color: root.querySelector('#rWarna').value, perms: Array.from(root.querySelectorAll('input[name=perm]:checked')).map(i => i.value) };
      const res = r ? AUTH.updateRole(r.key, d) : AUTH.addRole(d);
      if (!res.ok) { fieldErr(root, 'rNama', res.error); return; }
      closeModal(); toast(r ? 'Role diperbarui.' : `Role ${res.role.label} dibuat.`); renderNav(); navigate({ soft: true });
    });
  });
}

function pageUsers(root) {
  const me = AUTH.session();
  const U = AUTH.users(), R = AUTH.roles();
  const aktif = U.filter(u => u.active).length;
  const tabs = chips('usrTab', [{ v: 'pengguna', label: `Pengguna (${U.length})` }, { v: 'role', label: `Role (${R.length})` }], usrTab);
  const addBtn = usrTab === 'pengguna'
    ? `<button class="btn btn-outline" type="button" data-usr="add-user">${icon('plus')} Tambah Pengguna</button>`
    : `<button class="btn btn-outline" type="button" data-usr="add-role">${icon('plus')} Tambah Role</button>`;
  root.innerHTML = `
    ${pageHead('Pengguna & Role', `Kelola siapa yang bisa masuk dan apa yang boleh mereka lakukan · ${U.length} pengguna, ${aktif} aktif · ${R.length} role.`, tabs + addBtn)}
    <div class="grid grid-4">
      ${kpiCard({ icon: 'users', color: 'primary', label: 'Total Pengguna', value: U.length, foot: `${aktif} aktif · ${U.length - aktif} nonaktif` })}
      ${kpiCard({ icon: 'crown', color: 'purple', label: 'Superadmin', value: U.filter(u => u.role === 'superadmin' && u.active).length, foot: 'akses penuh' })}
      ${kpiCard({ icon: 'layers', color: 'blue', label: 'Role Terdaftar', value: R.length, foot: `${R.filter(r => !r.locked).length} bisa diubah` })}
      ${kpiCard({ icon: 'clock', color: 'green', label: 'Login Terakhir', value: `<span class="small-val">${esc(fmtWaktu(U.map(u => u.lastLogin).filter(Boolean).sort().pop()))}</span>`, foot: 'aktivitas terbaru' })}
    </div>
    ${usrTab === 'pengguna' ? `
    <section class="card">
      ${cardHead('Daftar Pengguna', 'Edit nama, e-mail, role, status; atur ulang kata sandi; atau hapus.', `<label class="sr-only" for="usrQ">Cari pengguna</label><input class="input" id="usrQ" placeholder="Cari nama / e-mail…">`)}
      <div class="table-wrap"><table id="usrTable">
        <thead><tr><th>Pengguna</th><th>Role</th><th>Status</th><th>Dibuat</th><th>Login terakhir</th><th class="num">Aksi</th></tr></thead>
        <tbody>${U.map(u => `<tr data-row="${esc((u.name + ' ' + u.email).toLowerCase())}">
          <td><div class="usr-cell"><span class="avatar sm">${esc(usrInitials(u.name))}</span><span><b>${esc(u.name)}${me && me.id === u.id ? ' <span class="tag-edit">Anda</span>' : ''}</b><span class="sub">${esc(u.email)}</span></span></div></td>
          <td>${roleBadge(u.role)}</td>
          <td><span class="badge ${u.active ? 'bg-green' : 'bg-red'}">${u.active ? 'Aktif' : 'Nonaktif'}</span></td>
          <td class="nowrap">${esc(fmtWaktu(u.createdAt))}</td>
          <td class="nowrap">${esc(fmtWaktu(u.lastLogin))}</td>
          <td class="num"><span class="act-btns">
            <button class="act-btn" type="button" data-usr="edit" data-id="${u.id}" title="Edit" aria-label="Edit ${esc(u.name)}">${icon('edit')}</button>
            <button class="act-btn" type="button" data-usr="pass" data-id="${u.id}" title="Atur ulang kata sandi" aria-label="Atur ulang kata sandi ${esc(u.name)}">${icon('refresh')}</button>
            ${me && me.id === u.id ? '' : `<button class="act-btn" type="button" data-usr="toggle" data-id="${u.id}" title="${u.active ? 'Nonaktifkan' : 'Aktifkan'}" aria-label="${u.active ? 'Nonaktifkan' : 'Aktifkan'} ${esc(u.name)}">${icon(u.active ? 'x' : 'check')}</button>
            <button class="act-btn danger" type="button" data-usr="del" data-id="${u.id}" title="Hapus" aria-label="Hapus ${esc(u.name)}">${icon('trash')}</button>`}
          </span></td></tr>`).join('')}</tbody>
      </table></div>
    </section>` : `
    <div class="role-grid">${R.map(r => `
      <section class="card role-card" aria-label="${esc(r.label)}">
        <div class="role-head"><span class="badge no-dot ${r.color || 'bg-blue'}">${esc(r.label)}</span>${r.locked ? `<span class="role-lock" title="Terkunci">${icon('crown')}</span>` : ''}<span class="role-count">${r.users} pengguna</span></div>
        <p class="role-desc">${esc(r.desc || '–')}</p>
        <ul class="perm-list">${AUTH.PERMS.map(p => `<li class="${r.perms.includes(p.k) ? 'on' : ''}">${icon(r.perms.includes(p.k) ? 'check' : 'minus')}<span>${esc(p.label)}</span></li>`).join('')}</ul>
        <div class="role-foot"><button class="btn btn-outline btn-sm" type="button" data-usr="edit-role" data-key="${r.key}">${icon(r.locked ? 'info' : 'edit')} ${r.locked ? 'Lihat' : 'Edit'}</button>${r.locked ? '' : `<button class="btn btn-sm btn-danger" type="button" data-usr="del-role" data-key="${r.key}"${r.users ? ' disabled title="Masih dipakai pengguna"' : ''}>${icon('trash')} Hapus</button>`}</div>
      </section>`).join('')}</div>`}`;

  root.querySelector('[data-chips="usrTab"]').addEventListener('chipchange', e => { usrTab = e.detail; navigate({ soft: true }); });
  const q = root.querySelector('#usrQ');
  if (q) q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); root.querySelectorAll('#usrTable tbody tr').forEach(tr => { tr.style.display = !v || tr.dataset.row.includes(v) ? '' : 'none'; }); });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-usr]'); if (!b) return;
    const a = b.dataset.usr, id = b.dataset.id, key = b.dataset.key;
    if (a === 'add-user') usrOpenUser(null);
    if (a === 'edit') usrOpenUser(id);
    if (a === 'pass') usrResetPass(id);
    if (a === 'del') usrConfirmDelete(id);
    if (a === 'toggle') { const u = AUTH.users().find(x => x.id === id); const r = AUTH.updateUser(id, { active: !u.active }); toast(r.ok ? (u.active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan.') : r.error, !r.ok); navigate({ soft: true }); }
    if (a === 'add-role') usrOpenRole(null);
    if (a === 'edit-role') usrOpenRole(key);
    if (a === 'del-role') { const r = AUTH.removeRole(key); toast(r.ok ? 'Role dihapus.' : r.error, !r.ok); navigate({ soft: true }); }
  });
  return { export: () => ({ name: 'Pengguna-MATA', headers: ['Nama', 'E-mail', 'Role', 'Status', 'Dibuat', 'Login terakhir'], rows: U.map(u => [u.name, u.email, u.role, u.active ? 'Aktif' : 'Nonaktif', u.createdAt, u.lastLogin || '']) }) };
}

const ROUTES = {
  dashboard: { title: 'Dashboard', icon: 'grid', render: pageDashboard },
  anggaran: {
    title: 'Anggaran', icon: 'wallet', render: pageAnggaran, parentQuery: 'view=ringkasan',
    children: [{ v: 'ai', q: 'view=ai', title: 'Anggaran Investasi' }, { v: 'ao', q: 'view=ao', title: 'Anggaran Operasi' }],
    current: () => angView,
    applyQuery: q => { const v = q.get('view'); if (v && ['ringkasan', 'ai', 'ao'].includes(v)) angView = v; const f = q.get('fungsi'); if (f !== null) aiFgrp = AI_FGRP[f] ? f : 'all'; const t = q.get('tahun'); if (t !== null) aiTahun = /^(all|\d{4}(,\d{4})*)$/.test(t) ? t : 'all'; },
  },
  sistem: {
    title: 'Sistem', icon: 'layers', render: pageSistem, parentQuery: 'view=neraca',
    children: [{ v: 'neraca', q: 'view=neraca', title: 'Neraca Daya Sistem' }, { v: 'hop', q: 'view=hop', title: 'HOP BBM Sistem' }],
    current: () => sisView, count: () => { try { const N = sisNeraca(SIS.ui.neracaTgl); return N.rows.filter(r => r.status !== 'Aman').length; } catch (e) { return 0; } },
    applyQuery: q => { const v = q.get('view'); if (v && ['neraca', 'hop'].includes(v)) sisView = v; },
  },
  niaga: {
    title: 'Niaga & Pelanggan', icon: 'trendUp', render: pageNiaga, parentQuery: 'view=ringkasan',
    children: [{ v: 'ringkasan', q: 'view=ringkasan', title: 'Ringkasan Niaga' }, { v: 'pelanggan', q: 'view=pelanggan', title: 'Pelanggan & Daya' }, { v: 'penjualan', q: 'view=penjualan', title: 'Penjualan Tenaga Listrik' }],
    current: () => niaView,
    applyQuery: q => { const v = q.get('view'); if (v && ['ringkasan', 'pelanggan', 'penjualan'].includes(v)) niaView = v; },
  },
  lisdes: {
    title: 'Lisdes', icon: 'home', render: pageLisdes, parentQuery: 'view=rdb',
    children: [{ v: 'rdb', q: 'view=rdb', title: 'Rasio Desa Berlistrik' }, { v: 'konstruksi', q: 'view=konstruksi', title: 'Progres Konstruksi' }],
    current: () => lisView,
    applyQuery: q => { const v = q.get('view'); if (v && ['rdb', 'konstruksi', 'progres'].includes(v)) lisView = v; },
  },
  padam: { title: 'Pantau Padam', icon: 'zapOff', render: pagePadam, count: () => activeOutages().length },
  kinerja: { title: 'Kinerja', icon: 'activity', render: pageKinerja },
  material: { title: 'Material MDU', icon: 'package', render: pageMaterial },
  risiko: {
    title: 'Manajemen Risiko', icon: 'shield', render: pageRisiko, parentQuery: 'view=ringkasan',
    children: [{ v: 'ringkasan', q: 'view=ringkasan', title: 'Ringkasan & Peta Risiko' }, { v: 'register', q: 'view=register', title: 'Risk Register' }, { v: 'kri', q: 'view=kri', title: 'Pemantauan KRI' }, { v: 'perlakuan', q: 'view=perlakuan', title: 'Pemantauan Perlakuan' }, { v: 'dokumen', q: 'view=dokumen', title: 'Dokumen & Cetak' }],
    current: () => risView, count: () => { try { return risMonthStats().kri.red; } catch (e) { return 0; } },
    applyQuery: q => { const v = q.get('view'); if (v && ['ringkasan', 'register', 'kri', 'perlakuan', 'dokumen'].includes(v)) risView = v; },
  },
  master: { title: 'Data Master', icon: 'layers', render: pageMaster, hidden: () => !AUTH.can('master.edit'), group: true },
  pengguna: { title: 'Pengguna & Role', icon: 'users', render: pageUsers, hidden: () => !AUTH.can('users.manage'), group: true },
  log: { title: 'Log Aktivitas', icon: 'clock', render: pageLog, hidden: () => !AUTH.can('log.view') },
};
renderNav();
navigate();
