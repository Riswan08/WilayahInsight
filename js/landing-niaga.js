/* ============================================================
   MATA — Landing: seksi "Niaga & Pelanggan" dengan data langsung
   dari Google Sheets Laporan 309, tab RAW 309 DOWNLOAD (js/niaga-data.js). Tanpa login.
   ============================================================ */
'use strict';
(() => {
  const root = document.getElementById('niagaLive'); if (!root || typeof niaLiveFetch !== 'function') return;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => (v == null || Number.isNaN(Number(v))) ? '—' : Number(v).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rp = v => Math.abs(v) >= 1e12 ? `Rp ${num(v / 1e12, 2)} T` : Math.abs(v) >= 1e9 ? `Rp ${num(v / 1e9, 1)} M` : `Rp ${num(v / 1e6, 1)} Jt`;
  const pctTxt = v => v == null ? '—' : `${v >= 0 ? '+' : ''}${num(v, 1)}%`;
  const card = ({ cls = '', lbl, val, unit = '', sub = '', delta = '', deltaCls = 'up' }) => `<div class="pf-stat ${cls}"><div class="lbl">${lbl}</div><div class="val">${val}${unit ? `<small>${unit}</small>` : ''}</div>${sub ? `<div class="sub">${sub}</div>` : ''}${delta ? `<span class="delta ${deltaCls}">${delta}</span>` : ''}</div>`;
  const bar = (p, color) => `<div class="pf-bar"><div class="track"><div class="fill" style="width:${Math.max(0, Math.min(100, p || 0))}%;background:${color}"></div></div><span>${num(p, 0)}%</span></div>`;
  const COLOR = { 'ULP MASOHI': '#1F6FE0', 'ULP KAIRATU': '#33A04A', 'ULP PIRU': '#E04545', 'ULP KOBISONTA': '#7A58D9', 'ULP BULA': '#1A9BD7' };
  const ok = () => { try { return !!niaData() && niaMonths().length > 0; } catch (e) { return false; } };
  const skeleton = n => Array.from({ length: n }, () => `<div class="pf-stat is-skel"><div class="lbl">&nbsp;</div><div class="val">&nbsp;</div><div class="sub">&nbsp;</div></div>`).join('');

  function render() {
    const badge = $('#niagaBadge'), L = NIA.live;
    if (!ok()) {
      badge.className = 'pill-live' + (L.status === 'error' ? ' bad' : ' wait');
      badge.textContent = L.status === 'error' ? 'sumber tidak terbaca' : 'memuat data langsung…';
      $('#niagaKpi').innerHTML = skeleton(4);
      $('#niagaNote').textContent = L.status === 'error' ? `Google Sheets belum dapat dibaca (${L.error}). Angka lengkap tersedia di modul Niaga & Pelanggan setelah masuk.` : 'Menarik data dari Google Sheets…';
      return;
    }
    const ms = niaMonths(), m = ms[ms.length - 1], U = 'UP3 MASOHI', T = niaTotal(U, m), P = m > 0 ? niaTotal(U, m - 1) : null;
    const tb = niaSeri('plg', 'bulanan', U), tk = niaSeri('plg', 'kumulatif', U), yJ = niaYoy('jual', U), yP = niaYoy('plg', U);
    const pj = niaPct(yJ[niaYear()][m], yJ[niaYear() - 1][m]), pp = niaPct(yP[niaYear()][m], yP[niaYear() - 1][m]);
    badge.className = 'pill-live'; badge.textContent = `LIVE · posisi ${niaMonthLabel(m)}`;
    $('#niagaKpi').innerHTML = [
      card({ cls: 'blue', lbl: 'Jumlah pelanggan', val: num(T.plg), unit: 'plg', sub: `+${num(tb[m])} plg bulan ini · +${num(tk[m])} kumulatif ${niaYear()}`, delta: `${pctTxt(pp)} vs ${niaYear() - 1}`, deltaCls: pp >= 0 ? 'up' : 'warn' }),
      card({ cls: 'amber', lbl: 'Daya tersambung', val: num(T.va / 1e6, 2), unit: 'MVA', sub: `rata-rata ${num(T.vaplg, 0)} VA per pelanggan`, delta: P ? `${T.va - P.va >= 0 ? '+' : ''}${num((T.va - P.va) / 1e6, 2)} MVA` : '' }),
      card({ cls: 'green', lbl: 'Penjualan bulan ini', val: num(T.kwh / 1e6, 2), unit: 'GWh', sub: `kumulatif ${num(yJ[niaYear()][m], 2)} GWh ${niaYear()}`, delta: `${pctTxt(pj)} YoY`, deltaCls: pj >= 0 ? 'up' : 'warn' }),
      card({ cls: 'purple', lbl: 'Pendapatan penjualan', val: rp(T.rp), sub: `harga rata-rata Rp ${num(T.rpkwh, 0)}/kWh`, delta: P ? `${T.rp - P.rp >= 0 ? '+' : ''}${rp(T.rp - P.rp)}` : '' }),
    ].join('');
    const units = NIA_UNITS.filter(u => u !== U);
    $('#niagaCnt').textContent = `${units.length} ULP · ${niaMonthLabel(m)}`;
    $('#niagaTbl tbody').innerHTML = units.map(u => { const t = niaTotal(u, m), b = niaSeri('plg', 'bulanan', u)[m]; return `<tr><td><span class="dot" style="background:${COLOR[u] || '#74819A'}"></span><b>${esc(niaUnitLabel(u))}</b></td><td class="num">${num(t.plg)}</td><td class="num">${b >= 0 ? '+' : ''}${num(b)}</td><td class="num">${num(t.kwh)}</td><td class="num">${rp(t.rp)}</td><td>${bar(t.kwh / (T.kwh || 1) * 100, COLOR[u] || '#74819A')}</td></tr>`; }).join('')
      + `<tr class="total"><td>UP3 Masohi</td><td class="num">${num(T.plg)}</td><td class="num">+${num(tb[m])}</td><td class="num">${num(T.kwh)}</td><td class="num">${rp(T.rp)}</td><td></td></tr>`;
    $('#niagaNote').innerHTML = `Sumber: <a href="${NIA_GS.url}" target="_blank" rel="noopener">Google Sheets Laporan 309 UP3 Masohi</a> (tab RAW 309 DOWNLOAD) · diperbarui ${new Date(L.at || Date.now()).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · rincian per tarif, golongan, dan tren bulanan ada di modul Niaga &amp; Pelanggan.`;
    // angka statis di seksi lain ikut diperbarui
    const fv = $('#niagaFactVal'), fs = $('#niagaFactSub'), sv = $('#niagaStatVal'), ss = $('#niagaStatSub');
    if (fv) { fv.dataset.count = T.plg; if (fv.dataset.done) fv.textContent = num(T.plg); }
    if (fs) fs.textContent = `${num(T.va / 1e6, 2)} MVA tersambung · posisi ${niaMonthLabel(m)} (live)`;
    if (sv) { sv.dataset.count = T.plg; if (sv.dataset.done) sv.textContent = num(T.plg); }
    if (ss) ss.textContent = `Pelanggan dengan daya tersambung ${num(T.va / 1e6, 0)} MVA (${niaMonthLabel(m).replace(/^(\w{3})\w*/, '$1')})`;
  }
  render();
  document.addEventListener('niaga:update', render);
  try { niaLiveFetch(); } catch (e) { /* tetap tampilkan status */ }
})();
