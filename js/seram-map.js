/* ============================================================
   MATA — Peta Pulau Seram (wilayah kerja UP3 Masohi), 3 lapisan:
   unit (ULP & KP) · sistem kelistrikan · desa/dusun belum berlistrik.
   Dipakai bersama oleh profil.html (bagian Wilayah kerja) dan Dashboard
   aplikasi (js/pages.js). Membutuhkan Leaflet, PROFIL (profil-data.js),
   map-pop.js; opsional sistem-data.js (neraca daya) dan lisdes-rdb.js (desa).
   opt: { legend: id elemen legenda, seg: id tombol lapisan, layer: lapisan awal,
          tiles: () => L.tileLayer, onLayer: lay => {} }
   ============================================================ */
'use strict';
function seramMap(elId, opt = {}) {
  const el = typeof elId === 'string' ? document.getElementById(elId) : elId;
  if (!el || typeof L === 'undefined' || typeof PROFIL === 'undefined') return null;
  const P = PROFIL;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => (v == null || Number.isNaN(Number(v))) ? '–' : Number(v).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const C = Object.assign({ primary: '#1F6FE0', orange: '#F28C28', green: '#33A04A', amber: '#E0A312', red: '#E04545', blue: '#1A9BD7', purple: '#7A58D9', muted: '#74819A' }, window.C || {});
  const legendEl = opt.legend ? document.getElementById(opt.legend) : null;
  const seg = opt.seg ? document.getElementById(opt.seg) : null;
  const ulpOf = n => P.indukNer[n] || n;
  const ulpList = P.neraca.filter(r => r.t === 'ULP').map(r => r.n);
  /* Pembangkitan: data langsung modul Sistem (Google Sheets) → cadangan dokumen profil */
  const sisRows = opt.sisRows || (() => {
    let live = { tgl: null, rows: [] }; try { if (typeof sisNeraca === 'function') live = sisNeraca(null); } catch (e) { /* modul sistem tidak tersedia */ }
    if (live.rows.length) return { src: typeof SIS !== 'undefined' && SIS.live && (SIS.live.status === 'ok' || SIS.live.status === 'cache' || SIS.live.status === 'partial') && live.rows.some(r => r.src) ? 'live' : 'app', tgl: live.tgl, rows: live.rows.map(r => ({ ...r, cad: r.cad != null ? r.cad : (r.dm || 0) - (r.bp || 0) })) };
    return { src: 'doc', tgl: P.pembangkitFallback && P.pembangkitFallback.tgl, rows: Object.entries(P.sistemKoor).map(([n, s]) => ({ sistem: n, ulp: s.ulp, status: s.st, dp: s.dp, dm: s.dm, bp: s.bp, cad: +(s.dm - s.bp).toFixed(2) })) };
  });

  const map = L.map(el, { scrollWheelZoom: false, attributionControl: false, zoomSnap: 0 }).setView([-3.35, 129.6], 8); // zoomSnap 0: fitBounds memakai zoom pecahan sehingga Pulau Seram memenuhi peta
  (opt.tiles ? opt.tiles() : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 })).addTo(map);
  const attr = L.control.attribution({ prefix: false }).addTo(map); if (!opt.tiles) attr.addAttribution('© OpenStreetMap'); // tile layer kustom (mataTiles) sudah membawa atribusinya sendiri
  /* Pandangan tetap: seluruh wilayah kerja (Pulau Seram & kepulauan SBT) untuk ketiga lapisan */
  const SERAM_PTS = [...Object.values(P.koorNer), ...Object.values(P.sistemKoor).map(x => x.c)];
  const fitSeram = () => map.fitBounds(SERAM_PTS, { padding: [18, 18], animate: false });
  const warnaPeta = { ...P.warnaUlp, 'ULP Bula': '#8B5A2B', 'ULP Kobisonta': '#E64A9B' }; // khusus titik peta lapisan Unit (grafik/tabel tetap warna ULP standar)
  let layerGroup = null, mapLayer = opt.layer || 'unit';

  function draw(lay) {
    mapLayer = lay;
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
        L.circleMarker(s.c, { radius: Math.max(6, Math.min(18, Math.sqrt(r.dm || 1) * 4)) * rs, color: '#fff', weight: 2, fillColor: color, fillOpacity: .9 }).bindPopup(mapPop({ accent: color, kicker: `ULP ${esc(s.ulp)}`, title: n, status: { label: r.status, color }, note: R.src === 'live' ? 'Angka langsung dari modul Sistem MATA.' : R.src === 'app' ? 'Angka dari modul Sistem MATA.' : 'Angka dari dokumen profil.',
          rows: [{ k: 'DP / DM', v: mpPair(num(r.dp, 2), num(r.dm, 2)), raw: true, unit: 'MW' }, { k: 'Beban puncak', v: num(r.bp, 2), unit: 'MW' }, { k: 'Cadangan', v: num(r.cad, 2), unit: 'MW', color, hi: true }] }), MPOP_OPT).addTo(layerGroup); });
      legend.push(`<span><i style="background:${C.green}"></i>Aman</span><span><i style="background:${C.orange}"></i>Siaga</span><span><i style="background:${C.red}"></i>Defisit</span><span><i style="background:#999;width:12px;height:12px"></i>ukuran titik = daya mampu</span>`);
    } else if (lay === 'desa') {
      /* Lapisan desa/dusun belum berlistrik: sama dengan peta Lisdes MATA (adapter lisdes-rdb.js → Lisdes Monitor) */
      const rdbOk = typeof rdbMapPoints === 'function' && typeof RDB !== 'undefined' && RDB.base;
      if (!rdbOk) {
        legend.push(`<span>${typeof RDB !== 'undefined' && RDB.error ? esc(RDB.error) : 'Memuat data desa dari Lisdes Monitor…'}</span>`);
      } else {
        const MP = rdbMapPoints(), latest = rdbLatest(), S = rdbSummary(latest.key);
        const tahapOf = id => RDB_DUSUN_TAHAP.find(t => t.id === id) || RDB_DUSUN_TAHAP[0];
        const ring = col => `<i style="background:#fff;border:3px solid ${col};width:7px;height:7px"></i>`;
        MP.dusun.forEach(d => {
          const t = tahapOf(d.tahap);
          L.circleMarker([d.lat, d.lng], { radius: 7 * rs, color: '#fff', weight: 2, fillColor: t.color, fillOpacity: .95 })
            .bindTooltip(`<b>${esc(d.dusun)}</b><span>Desa ${esc(d.desa)} · ${esc(d.pasokan || '')}</span>`, { direction: 'top', offset: [0, -7 * rs], className: 'kin-map-label', opacity: 1 })
            .bindPopup(mapPop({ accent: t.color, kicker: `Dusun belum berlistrik · ${esc(d.kab)}`, title: `Dusun ${d.dusun}`, sub: `Desa ${esc(d.desa)}, Kec. ${esc(d.kec)}`, status: { label: t.label, color: t.color },
              rows: [{ k: 'Pasokan', v: d.pasokan || '–' }, { k: 'Tahun roadmap', v: String(d.tahun || '–') }, d.targetEnergize && { k: 'Target energize', v: d.targetEnergize, wrap: true }, d.pic && { k: 'PIC', v: d.pic, wrap: true }],
              note: d.catatan ? esc(d.catatan) : '', action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/dusun/${encodeURIComponent(d.id)}" target="_blank" rel="noopener">Buka di Lisdes Monitor →</a>` }), MPOP_OPT).addTo(layerGroup);
        });
        MP.desa.forEach(d => {
          const st = RDB_STATUS[d.latest] || RDB_STATUS['-'];
          L.circleMarker([d.lat, d.lng], { radius: 11 * rs, color: st.color, weight: 3.5 * rs, fillColor: '#fff', fillOpacity: .9 })
            .bindTooltip(`<b>${esc(d.nama)}</b><span>${esc(st.label)}</span>`, { direction: 'top', offset: [0, -11 * rs], className: 'kin-map-label', opacity: 1 })
            .bindPopup(mapPop({ accent: st.color, kicker: `${esc(d.jenis || 'Desa')} · ${esc(d.kode)}`, title: d.nama, sub: `Kec. ${esc(d.kec)}, ${esc(d.kab)}`, status: { label: st.label, color: st.color },
              rows: [{ k: `Status ${esc(latest.label)}`, v: st.short || st.label, color: st.color }, { k: 'Sejak', v: rdbSince(d).label }, (d.progres || d.catatan) && { k: 'Progres', v: d.progres || d.catatan, wrap: true }],
              note: `Koordinat dari ${esc(d.src)}`, action: `<a class="btn btn-sm btn-outline" href="${RDB_URL}/#/rdb/${encodeURIComponent(d.kode)}" target="_blank" rel="noopener">Buka di Lisdes Monitor →</a>` }), MPOP_OPT).addTo(layerGroup);
        });
        const nB = MP.desa.filter(d => d.latest === 'B').length, nL = MP.desa.filter(d => d.latest === 'L').length, nN = MP.desa.filter(d => d.latest === 'N').length;
        if (nB || !(nL || nN)) legend.push(`<span>${ring(C.red)}Desa tanpa listrik (${nB})</span>`);
        if (nL) legend.push(`<span>${ring(C.blue)}Desa LTSHE (${nL})</span>`);
        if (nN) legend.push(`<span>${ring(C.amber)}Desa listrik non-PLN (${nN})</span>`);
        RDB_DUSUN_TAHAP.forEach(t => { const n = MP.dusun.filter(d => d.tahap === t.id).length; if (n) legend.push(`<span><i style="background:${t.color}"></i>Dusun ${esc(t.id === 'slo' ? 'SLO' : t.label.toLowerCase())} (${n})</span>`); });
        /* titik dengan koordinat sumber keliru (di luar Pulau Seram) tetap digambar, tetapi pandangan peta tetap Pulau Seram */
        const inArea = ([la, ln]) => la > -5.3 && la < -2.2 && ln > 127.3 && ln < 132.5;
        const outNames = [...MP.desa.filter(d => !inArea([d.lat, d.lng])).map(d => d.nama), ...MP.dusun.filter(d => !inArea([d.lat, d.lng])).map(d => 'Dusun ' + d.dusun)];
        const sync = typeof rdbAuthed === 'function' && rdbAuthed() ? `pembaruan server rev ${RDB.rev}${RDB.lastSync ? ' · sinkron ' + new Date(RDB.lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}` : 'data dasar publik';
        legend.push(`<span class="pf-legend-note">Sumber Lisdes Monitor UP3 Masohi · status ${esc(latest.label)} · <b>${S.total - S.P} desa belum berlistrik PLN</b> dari ${S.total} (${S.L} LTSHE · ${S.N} non-PLN · ${S.B} tanpa listrik) · ${MP.dusun.length} dusun belum berlistrik dalam roadmap${MP.desaTanpaKoordinat ? ` · ${MP.desaTanpaKoordinat} desa belum punya koordinat` : ''}${outNames.length ? ` · ${outNames.length} titik di luar Pulau Seram (koordinat sumber perlu dikoreksi: ${esc([...new Set(outNames)].join(', '))})` : ''} · ${sync} · klik titik untuk detail.</span>`);
      }
    }
    fitSeram();
    if (legendEl) legendEl.innerHTML = legend.join('');
    if (seg) seg.querySelectorAll('button').forEach(b => { const on = b.dataset.lay === lay; b.classList.toggle('on', on); b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (opt.onLayer) opt.onLayer(lay);
  }
  const onSeg = e => { const b = e.target.closest('button[data-lay]'); if (b) draw(b.dataset.lay); };
  if (seg) seg.addEventListener('click', onSeg);
  const onRdb = () => { if (mapLayer === 'desa') draw('desa'); }; // data dasar/pembaruan Lisdes Monitor tiba → gambar ulang lapisan desa
  document.addEventListener('lisdesrdb:update', onRdb);
  draw(mapLayer);
  return { map, draw, layer: () => mapLayer, destroy: () => { document.removeEventListener('lisdesrdb:update', onRdb); if (seg) seg.removeEventListener('click', onSeg); map.remove(); } };
}
