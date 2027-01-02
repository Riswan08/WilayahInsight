/* Laporan HOP BBM Pembangkit untuk grup WhatsApp.
   Menyusun (1) teks siap tempel berformat WA dan (2) kartu gambar PNG 1080px berisi ringkasan stok, grafik batang HOP
   per pembangkit dengan garis ambang, pembangkit yang perlu perhatian, rincian per pembangkit, dan catatan.
   Patokan tanggal: laporan HOP selalu H-1. Tabel HOP bertanggal T memuat stok akhir hari T dan pemakaian hari itu,
   sehingga dilaporkan pada hari T+1 (tanggal laporan). Berbeda dengan laporan beban puncak yang bertanggal hari itu juga.
   Memakai helper kanvas dan kepala/kaki kartu dari js/sis-wa.js (sisWaRR, sisWaTxt, sisWaDrawHead, sisWaDrawFoot, dll). */
const HOP_WA_EM = { Defisit: '🔴', Kritis: '🟠', Siaga: '🟡', Aman: '🟢' };
const hopWaEm = st => HOP_WA_EM[st] || '⚪';
const hopWaColor = r => r && r.stColor ? r.stColor : (C.muted || '#74819A');
const hopWaD1 = v => v == null ? '–' : fmt.dec(v, 1);
const hopWaD2 = v => v == null ? '–' : fmt.dec(v, 2);
const hopWaIsoPlus = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hopWaAmbang = () => SIS_HOP_AMBANG.map(a => `${a.id} ${a.hint}`).join(' · ');

/* ---------- data ---------- */
function hopWaData() {
  const ym = sisCurMonth(); const datesH = sisDates('hop', ym), datesN = sisDates('neraca', ym);
  const tglH = SIS.ui.hopTgl && datesH.includes(SIS.ui.hopTgl) ? SIS.ui.hopTgl : datesH[datesH.length - 1];
  const H = sisHop(tglH), S = sisHopSummary(H);
  const tglN = datesN.filter(d => d <= (H.tgl || '9')).pop() || datesN[datesN.length - 1];
  const N = tglN ? sisNeraca(tglN) : { rows: [] };
  const rows = H.rows.map(r => { const m = N.rows.find(x => sisMatchHop(x.sistem, [r])); return { ...r, ulp: m ? m.ulp : '', sistem: m ? m.sistem : '' }; });
  const P = H.prev ? sisHopSummary(sisHop(H.prev)) : null;
  const snap = (sisSnaps('hop') || []).find(x => x.tgl === H.tgl) || {};
  const perhatian = rows.filter(r => r.status === 'Defisit' || r.status === 'Kritis');
  return { H, S, P, rows, perhatian, snap, lapor: H.tgl ? hopWaIsoPlus(H.tgl, 1) : null };
}

/* ---------- teks WhatsApp ---------- */
function hopWaText(D, opt) {
  const { H, S, P, rows, perhatian, snap } = D; const L = [];
  L.push('⛽ *LAPORAN HOP BBM PEMBANGKIT*', '🏢 *PLN UP3 MASOHI*', `📅 ${sisWaHari(opt.lapor || D.lapor)}`, `🗓️ Posisi stok H-1: ${sisWaHari(H.tgl)}`, '');
  L.push('📊 *RINGKASAN UP3 MASOHI*');
  L.push(`▫️ Pembangkit dipantau : *${S.n} unit*`);
  const dSt = P ? S.stock - P.stock : null;
  L.push(`▫️ Stock BBM : *${hopWaD1(S.stock)} KL* · ${fmt.pct(S.isiPct, 0)} dari kapasitas ${fmt.num(S.kap)} KL${dSt != null ? ` · ${dSt >= 0 ? '▲' : '▼'} ${hopWaD1(Math.abs(dSt))} KL vs ${sisTglLabel(H.prev)}` : ''}`);
  L.push(`▫️ Pemakaian rata-rata : *${hopWaD2(S.avg)} KL/hari*`);
  L.push(`▫️ HOP agregat : *${S.hopAgregat != null ? hopWaD1(S.hopAgregat) : '–'} hari* (stock total ÷ pemakaian total)`);
  L.push(`▫️ Status : 🔴 ${S.Defisit} Defisit · 🟠 ${S.Kritis} Kritis · 🟡 ${S.Siaga} Siaga · 🟢 ${S.Aman} Aman${S.tanpa ? ` · ⚪ ${S.tanpa} tanpa data` : ''}`, '');
  if (perhatian.length) {
    L.push('⚠️ *PERLU PERHATIAN* (HOP ≤ 7 hari)');
    perhatian.forEach(r => L.push(`${hopWaEm(r.status)} ${r.pembangkit}${r.ulp ? ` (ULP ${r.ulp})` : ''}: HOP *${r.hop} hari* · stock ${hopWaD1(r.stock)} KL · pakai ${hopWaD2(r.avg)} KL/hari`));
    L.push('');
  } else L.push('✅ Tidak ada pembangkit berstatus kritis/defisit.', '');
  if (opt.semua) {
    L.push('⛽ *PER PEMBANGKIT* · stock (KL) / pakai (KL/hari) · HOP');
    rows.forEach(r => L.push(`${hopWaEm(r.status)} ${r.pembangkit} · ${hopWaD1(r.stock)} / ${hopWaD2(r.avg)} · ${r.hop != null ? `${r.hop} hari` : 'tanpa data'}`));
    L.push('');
  }
  L.push(`ℹ️ HOP = stock ÷ rata-rata pemakaian harian (dibulatkan ke bawah). Ambang: ${hopWaAmbang()}.`);
  if (snap.catatan) L.push('📝 *Catatan:* ' + String(snap.catatan).trim());
  L.push('', '_Sumber: Menu Sistem – HOP BBM Aplikasi MATA_', `_Dibuat otomatis oleh MATA UP3 Masohi · ${location.origin}${location.pathname}#/sistem?view=hop_`);
  return L.join('\n');
}

/* ---------- kanvas: kartu laporan ---------- */
async function hopWaCard(D, opt) {
  const { H, S, P, rows, perhatian, snap } = D;
  try { await document.fonts.ready; await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 16px Inter`))); } catch (e) { /* font sistem */ }
  const img = await sisWaBrand();
  const W = 1080, PAD = 40, IW = W - PAD * 2;
  const withHop = rows.filter(r => r.hop != null); // sudah urut HOP terendah
  /* susunan tabel dua kolom */
  let split = Math.ceil(rows.length / 2); const cols = [rows.slice(0, split), rows.slice(split)]; const RH = 30, HH = 30;
  const tblH = Math.max(cols[0].length, cols[1].length) * RH + HH + 16;
  const barRH = 26, chartH = withHop.length ? 36 + withHop.length * barRH + 34 : 80;
  const riskN = Math.min(perhatian.length, 5); const riskH = perhatian.length ? 50 + riskN * 28 + (perhatian.length > riskN ? 24 : 0) : 56;
  const cv0 = document.createElement('canvas'); const ctx0 = cv0.getContext('2d');
  const noteLines = snap.catatan ? sisWaWrap(ctx0, 'Catatan: ' + String(snap.catatan).trim(), IW - 48, '500 15px Inter, system-ui, sans-serif').slice(0, 4) : [];
  const noteH = noteLines.length ? 28 + noteLines.length * 22 + 20 : 0;
  const yHead = 176, yKpi = yHead + 26, kpiH = 118, yChT = yKpi + kpiH + 30, yCh = yChT + 30, yRiskT = yCh + chartH + 30, yRisk = yRiskT + 28, yTblT = yRisk + riskH + 30, yTbl = yTblT + 30, yNote = yTbl + tblH + 18, yFoot = yNote + noteH + 10, footH = 100, Hc = yFoot + footH;
  const S2 = SIS_WA_SCALE; const cv = document.createElement('canvas'); cv.width = W * S2; cv.height = Hc * S2; const ctx = cv.getContext('2d'); ctx.scale(S2, S2);
  ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, Hc);
  sisWaDrawHead(ctx, W, PAD, yHead, img, { title: 'LAPORAN HOP BBM PEMBANGKIT', sub: `PLN UP3 Masohi · ${sisWaHari(opt.lapor || D.lapor)}`, pill: `POSISI STOK H-1 · ${sisTglLabel(H.tgl).toUpperCase()} · ${S.n} PEMBANGKIT` });
  /* KPI 4 ubin */
  const worstAll = S.Defisit ? C.red : S.Kritis ? C.orange : S.Siaga ? C.amber : C.green;
  const tiles = [
    { l: 'STOCK BBM', v: hopWaD1(S.stock), u: 'KL', f: `isi ${fmt.pct(S.isiPct, 0)} dari ${fmt.num(S.kap)} KL${P ? ` · ${S.stock - P.stock >= 0 ? '▲' : '▼'} ${hopWaD1(Math.abs(S.stock - P.stock))} vs ${sisWaTglPendek(H.prev)}` : ''}`, c: C.primary },
    { l: 'PEMAKAIAN RATA-RATA', v: hopWaD2(S.avg), u: 'KL/hari', f: `jumlah ${S.n} pembangkit`, c: C.navy },
    { l: 'HOP AGREGAT', v: S.hopAgregat != null ? hopWaD1(S.hopAgregat) : '–', u: 'hari', f: 'stock total ÷ pemakaian total', c: S.hopAgregat == null ? C.muted : S.hopAgregat <= 7 ? C.red : S.hopAgregat <= 14 ? C.orange : C.green },
    { l: 'STATUS PEMBANGKIT', v: `${S.Aman}/${S.n}`, u: 'aman', f: null, c: worstAll },
  ];
  const tw = (IW - 14 * 3) / 4;
  tiles.forEach((t, i) => {
    const x = PAD + i * (tw + 14); sisWaRR(ctx, x, yKpi, tw, kpiH, 16); ctx.fillStyle = '#F4F7FC'; ctx.fill();
    ctx.fillStyle = t.c; sisWaRR(ctx, x, yKpi, 6, kpiH, 3); ctx.fill();
    sisWaTxt(ctx, t.l, x + 20, yKpi + 30, { size: 12.5, weight: 700, color: C.muted });
    const vw = sisWaTxt(ctx, t.v, x + 20, yKpi + 72, { size: 36, weight: 800, color: C.text });
    sisWaTxt(ctx, t.u, x + 20 + vw + 8, yKpi + 72, { size: 15, weight: 600, color: C.muted });
    if (t.f) sisWaTxt(ctx, t.f, x + 20, yKpi + 98, { size: 12, weight: 500, color: C.muted, max: tw - 32 });
    else { // rincian status empat bagian: kecilkan huruf & jarak sampai muat
      const parts = [[S.Defisit, '#B42318', 'defisit'], [S.Kritis, C.red, 'kritis'], [S.Siaga, C.yellow, 'siaga'], [S.Aman, C.green, 'aman']]; const maxW = tw - 34; let sz = 12, gap = 9;
      const need = () => { ctx.font = `600 ${sz}px Inter, system-ui, sans-serif`; return parts.reduce((a, [n, , lab]) => a + 12 + ctx.measureText(`${n} ${lab}`).width, 0) + gap * 3; };
      while (need() > maxW && sz > 9) { sz -= .5; gap = Math.max(6, gap - 1); }
      let lx = x + 18; parts.forEach(([n, col, lab]) => { ctx.beginPath(); ctx.arc(lx + 4, yKpi + 94, 4, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); lx += 12; lx += sisWaTxt(ctx, `${n} ${lab}`, lx, yKpi + 98, { size: sz, weight: 600, color: C.text }) + gap; });
    }
  });
  /* grafik batang HOP per pembangkit dengan garis ambang 7 & 14 hari */
  sisWaTxt(ctx, 'HOP PER PEMBANGKIT · HARI OPERASI PERSEDIAAN', PAD, yChT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'urut terendah · warna batang = status HOP', W - PAD, yChT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  sisWaRR(ctx, PAD, yCh, IW, chartH, 16); ctx.fillStyle = '#F7F9FD'; ctx.fill();
  if (!withHop.length) sisWaTxt(ctx, 'Belum ada nilai HOP pada tanggal ini.', W / 2, yCh + chartH / 2 + 5, { size: 14, weight: 500, color: C.muted, align: 'center' });
  else {
    const LBL = 250, x0 = PAD + 20 + LBL, barW = IW - 20 - LBL - 92, maxHop = Math.max(...withHop.map(r => r.hop));
    const cap = Math.min(Math.max(21, Math.ceil(maxHop / 7) * 7), 56); const sx = v => x0 + Math.min(v, cap) / cap * barW;
    /* garis ambang */
    [[7, 'Kritis ≤ 7 hari', C.red], [14, 'Siaga ≤ 14 hari', C.orange]].forEach(([d, lab, col]) => {
      if (d > cap) return; const gx = sx(d); ctx.save(); ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2; ctx.strokeStyle = hexA(col, .6); ctx.beginPath(); ctx.moveTo(gx, yCh + 28); ctx.lineTo(gx, yCh + chartH - 30); ctx.stroke(); ctx.restore();
      sisWaTxt(ctx, lab, d === 7 ? gx - 5 : gx + 5, yCh + 22, { size: 11, weight: 700, color: col, align: d === 7 ? 'right' : 'left' }); // label Kritis di kiri garisnya, Siaga di kanan agar tidak bertumpuk
    });
    withHop.forEach((r, i) => {
      const cy = yCh + 36 + i * barRH + barRH / 2; const col = hopWaColor(r);
      ctx.beginPath(); ctx.arc(PAD + 22, cy, 5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
      sisWaTxt(ctx, r.pembangkit, PAD + 34, cy + 4.5, { size: 12.5, weight: 600, color: C.text, max: LBL - 24 });
      sisWaRR(ctx, x0, cy - 8, barW, 16, 8); ctx.fillStyle = 'rgba(20,33,61,.06)'; ctx.fill();
      const bw = Math.max(4, sx(r.hop) - x0); sisWaRR(ctx, x0, cy - 8, bw, 16, 8); ctx.fillStyle = col; ctx.fill();
      if (r.hop > cap) sisWaTxt(ctx, '›', x0 + bw - 9, cy + 4.5, { size: 13, weight: 800, color: '#fff' });
      sisWaTxt(ctx, `${r.hop} hari`, x0 + bw + 8, cy + 4.5, { size: 12.5, weight: 700, color: C.text });
    });
    sisWaTxt(ctx, `skala batang dipotong pada ${cap} hari · ambang: ${hopWaAmbang()}`, PAD + 20, yCh + chartH - 12, { size: 11.5, weight: 500, color: C.muted });
  }
  /* perlu perhatian */
  sisWaTxt(ctx, 'PERLU PERHATIAN', PAD, yRiskT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'pembangkit berstatus defisit / kritis (HOP ≤ 7 hari)', W - PAD, yRiskT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  const rc = perhatian.length ? hopWaColor(perhatian[0]) : C.green;
  sisWaRR(ctx, PAD, yRisk, IW, riskH, 16); ctx.fillStyle = hexA(rc, .09); ctx.fill(); ctx.strokeStyle = hexA(rc, .35); ctx.lineWidth = 1; ctx.stroke();
  if (!perhatian.length) { ctx.beginPath(); ctx.arc(PAD + 30, yRisk + 28, 9, 0, Math.PI * 2); ctx.fillStyle = C.green; ctx.fill(); sisWaTxt(ctx, 'Tidak ada pembangkit berstatus kritis/defisit.', PAD + 50, yRisk + 34, { size: 16, weight: 700, color: '#1F6A32' }); }
  else perhatian.slice(0, riskN).forEach((r, i) => {
    const ry = yRisk + 22 + i * 28; const col = hopWaColor(r);
    ctx.beginPath(); ctx.arc(PAD + 28, ry + 6, 7, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    sisWaTxt(ctx, `${r.pembangkit}${r.ulp ? ` · ULP ${r.ulp}` : ''}`, PAD + 46, ry + 12, { size: 15.5, weight: 700, color: C.text, max: 430 });
    sisWaTxt(ctx, `stock ${hopWaD1(r.stock)} KL · pakai ${hopWaD2(r.avg)} KL/hari`, PAD + 520, ry + 12, { size: 14.5, weight: 500, color: C.text });
    sisWaTxt(ctx, `${r.status} · HOP ${r.hop} hari`, W - PAD - 22, ry + 12, { size: 14.5, weight: 700, color: col, align: 'right' });
  });
  if (perhatian.length > riskN) sisWaTxt(ctx, `+${perhatian.length - riskN} pembangkit lain · lihat rincian di bawah`, PAD + 46, yRisk + 22 + riskN * 28 + 10, { size: 13, weight: 500, color: C.muted });
  /* rincian per pembangkit, dua kolom */
  sisWaTxt(ctx, 'RINCIAN PER PEMBANGKIT', PAD, yTblT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'KAP = kapasitas tangki (KL) · STOCK (KL) · PAKAI (KL/hari) · HOP (hari)', W - PAD, yTblT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  const cw = (IW - 20) / 2, CX = [cw - 178, cw - 120, cw - 62, cw - 16]; // tepi kanan kolom KAP, STOCK, PAKAI, HOP
  cols.forEach((col, ci) => {
    const x = PAD + ci * (cw + 20); let cy = yTbl;
    sisWaRR(ctx, x, yTbl, cw, tblH, 16); ctx.fillStyle = '#F7F9FD'; ctx.fill(); cy += 8;
    sisWaTxt(ctx, 'PEMBANGKIT', x + 38, cy + 19, { size: 11.5, weight: 800, color: C.muted });
    ['KAP', 'STOCK', 'PAKAI', 'HOP'].forEach((hd, i) => sisWaTxt(ctx, hd, x + CX[i], cy + 19, { size: 11.5, weight: 800, color: C.muted, align: 'right' }));
    ctx.fillStyle = 'rgba(20,33,61,.16)'; ctx.fillRect(x + 14, cy + HH - 3, cw - 28, 1.5); cy += HH;
    col.forEach(r => {
      const c2 = hopWaColor(r);
      ctx.beginPath(); ctx.arc(x + 24, cy + 15, 6, 0, Math.PI * 2); ctx.fillStyle = c2; ctx.fill();
      sisWaTxt(ctx, r.pembangkit, x + 38, cy + 20, { size: 13.5, weight: 600, color: C.text, max: CX[0] - 58 - 38 });
      sisWaTxt(ctx, r.kap != null ? fmt.num(r.kap) : '–', x + CX[0], cy + 20, { size: 13, weight: 500, color: C.text, align: 'right' });
      sisWaTxt(ctx, hopWaD1(r.stock), x + CX[1], cy + 20, { size: 13, weight: 700, color: C.text, align: 'right' });
      sisWaTxt(ctx, hopWaD2(r.avg), x + CX[2], cy + 20, { size: 13, weight: 500, color: C.text, align: 'right' });
      sisWaTxt(ctx, r.hop != null ? String(r.hop) : '–', x + CX[3], cy + 20, { size: 13, weight: 700, color: r.status === 'Defisit' || r.status === 'Kritis' ? C.red : r.status === 'Siaga' ? C.orange : '#1F6A32', align: 'right' });
      ctx.fillStyle = 'rgba(20,33,61,.07)'; ctx.fillRect(x + 14, cy + RH - 1, cw - 28, 1); cy += RH;
    });
  });
  /* catatan */
  if (noteLines.length) { sisWaRR(ctx, PAD, yNote, IW, noteH, 14); ctx.fillStyle = '#FFF8E6'; ctx.fill(); ctx.strokeStyle = 'rgba(224,163,18,.35)'; ctx.stroke(); noteLines.forEach((ln, i) => sisWaTxt(ctx, ln, PAD + 24, yNote + 32 + i * 22, { size: 15, weight: i ? 500 : 600, color: '#5B4300' })); }
  sisWaDrawFoot(ctx, W, PAD, yFoot, footH, Hc, img, 'Sumber: Menu Sistem – HOP BBM Aplikasi MATA');
  return cv;
}

/* ---------- modal ---------- */
function hopWaOpen() {
  let D = hopWaData(); if (!D.H.tgl || !D.rows.length) { toast('Belum ada data HOP BBM untuk dilaporkan.', true); return; }
  if (SIS.live.status === 'loading') toast('Data Google Sheets masih dimuat; kartu memakai data tersimpan terakhir. Buka ulang Laporan WA setelah selesai.', true);
  if (typeof AUDIT !== 'undefined') AUDIT.log('wa', `HOP BBM ${D.H.tgl} · buka`);
  const opt = { lapor: D.lapor, semua: true }; const stamp = D.H.tgl; let card = null, busy = false;
  const name = () => `HOP-BBM-UP3-Masohi-${opt.lapor || stamp}.png`;
  const st = D.S.Defisit + D.S.Kritis ? `<span class="c-red">${D.S.Defisit} defisit · ${D.S.Kritis} kritis</span>` : D.S.Siaga ? `<span class="c-amber">${D.S.Siaga} siaga</span>` : '<span class="c-green">semua aman</span>';
  openModal(`
    <div class="modal-head"><div><h3>Laporan HOP BBM · WhatsApp</h3><div class="sub">Kartu gambar + teks siap tempel untuk grup WA · posisi stok <b>${esc(sisTglLabel(D.H.tgl))}</b> (H-1) · ${D.S.n} pembangkit · ${st}</div></div><button class="btn btn-ghost btn-sm" type="button" id="waClose" aria-label="Tutup">${icon('x')}</button></div>
    <div class="wa-opts"><label>Tanggal laporan <input id="waLapor" class="input" type="date" value="${esc(opt.lapor || '')}"></label><span class="small muted">data HOP bertanggal ${esc(sisTglLabel(D.H.tgl))} dilaporkan H+1</span><label class="wa-check"><input type="checkbox" id="waSemua" checked> Sertakan rincian semua pembangkit di teks</label><button class="btn btn-ghost btn-sm" type="button" id="waRedo" title="Susun ulang kartu dari data terbaru">${icon('refresh')} Susun ulang kartu</button></div>
    <div class="wa-grid">
      <div class="wa-prev"><div class="wa-img" id="waImg"><div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu…</div></div>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="waDl" disabled>${icon('download')} Unduh kartu PNG</button><button class="btn btn-outline btn-sm" type="button" id="waCopyImg" disabled>${icon('copy')} Salin gambar</button></div></div>
      <div class="wa-text"><textarea id="waTxt" class="input" spellcheck="false" aria-label="Teks laporan WhatsApp"></textarea>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="waCopy">${icon('copy')} Salin teks</button><button class="btn btn-primary btn-sm" type="button" id="waShare">${icon('share')} Bagikan ke WhatsApp</button></div>
        <p class="small muted wa-help"><b>Di HP:</b> Bagikan ke WhatsApp → pilih grup → gambar terkirim dengan teks sebagai keterangan (bila WhatsApp tidak membawa teksnya, tempel dari Salin teks). <b>Di laptop:</b> Salin gambar lalu tempel (Ctrl+V) di kolom chat WhatsApp Web, Salin teks untuk keterangannya, atau unduh PNG dan lampirkan.</p></div>
    </div>`, root => {
    root.querySelector('.modal').classList.add('modal-wa');
    const q = id => root.querySelector('#' + id); const ta = q('waTxt');
    const refreshText = () => { opt.lapor = q('waLapor').value || D.lapor; opt.semua = q('waSemua').checked; ta.value = hopWaText(D, opt); };
    refreshText(); q('waLapor').addEventListener('change', () => { refreshText(); if (!busy) build(); }); q('waSemua').addEventListener('change', refreshText);
    q('waClose').addEventListener('click', closeModal);
    const setBusy = b => { busy = b; ['waDl', 'waCopyImg', 'waShare'].forEach(id => { const el = q(id); if (el) el.disabled = b || (id === 'waCopyImg' && !window.ClipboardItem); }); };
    const build = async () => {
      setBusy(true); const box = q('waImg'); if (!box) return;
      D = hopWaData(); refreshText(); // susun ulang selalu dari tabel HOP & status terbaru
      box.innerHTML = '<div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu…</div>';
      try { card = await hopWaCard(D, opt); } catch (e) { card = null; }
      if (!q('waImg')) return;
      if (!card) { q('waImg').innerHTML = '<div class="wa-loading c-red">Kartu gagal disusun. Coba Susun ulang.</div>'; setBusy(false); return; }
      const im = new Image(); im.alt = 'Kartu laporan HOP BBM'; im.src = card.toDataURL('image/png'); im.title = 'Ketuk untuk melihat ukuran penuh'; im.style.cursor = 'zoom-in';
      im.addEventListener('click', async () => { const b = await sisWaBlob(card); if (!b) return; const u = URL.createObjectURL(b); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); });
      q('waImg').innerHTML = ''; q('waImg').appendChild(im);
      setBusy(false);
    };
    build();
    q('waRedo').addEventListener('click', () => { if (!busy) build(); });
    if (SIS.live.status === 'loading') {
      const w = setInterval(() => {
        if (!q('waImg')) { clearInterval(w); return; }
        if (SIS.live.status === 'loading') return;
        if (busy) return; clearInterval(w); build(); toast('Data terbaru diterima; kartu & teks disusun ulang.');
      }, 800);
    }
    q('waDl').addEventListener('click', () => { if (card) { sisWaDownload(card, name()); toast('Kartu PNG diunduh.'); } });
    q('waCopyImg').addEventListener('click', async () => { if (!card) return; try { const b = await sisWaBlob(card); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Gambar disalin. Tempel (Ctrl+V) di kolom chat WhatsApp.'); } catch (e) { toast('Browser menolak menyalin gambar; gunakan Unduh kartu PNG.', true); } });
    q('waCopy').addEventListener('click', async () => { const ok = await sisWaCopyText(ta.value); toast(ok ? 'Teks laporan disalin.' : 'Gagal menyalin; pilih teks lalu salin manual.', !ok); });
    q('waShare').addEventListener('click', async () => {
      const text = ta.value; const title = `Laporan HOP BBM ${sisTglLabel(opt.lapor || D.lapor)}`; if (typeof AUDIT !== 'undefined') AUDIT.log('wa', `HOP BBM ${D.H.tgl} · bagikan`);
      if (card && navigator.canShare) {
        try { const b = await sisWaBlob(card); const file = new File([b], name(), { type: 'image/png' }); if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      await sisWaCopyText(text); if (card) sisWaDownload(card, name());
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      toast('Teks disalin & kartu diunduh. Lampirkan kartu PNG di WhatsApp.');
    });
  });
}
