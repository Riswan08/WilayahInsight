/* Laporan Anggaran Investasi untuk grup WhatsApp — satu halaman.
   Sama seperti laporan WA lainnya: (1) teks siap tempel berformat WA dan (2) kartu PNG 1080 px (dirender 2×) berisi
   Nilai AI, Terkontrak, Nilai AKI, Terbayar, dan Luncuran 2027 untuk Fungsi Pemasaran dan Fungsi Dalefi
   (Keandalan, Efisiensi, Peningkatan Keandalan Jaringan). Data dari ringkasan PRK yang sama dengan halaman Anggaran
   Investasi (aiPrkAll: LKAI + edit/impor pengguna; Luncuran 2027 = Terkontrak − Terbayar). Memakai helper kanvas
   sisWaRR/sisWaTxt/sisWaImg/sisWaBlob/sisWaDownload/sisWaCopyText (js/sis-wa.js) dan waPdfFromCanvas (js/kons-wa.js). */
const AI_WA_SCALE = 2;
const AI_WA_KEYS = ['nilaiAI', 'terkontrak', 'nilaiAKI', 'terbayar', 'lanjutan2027'];
const aiWaRp = v => 'Rp ' + fmt.num(Math.round(v || 0)); // digit penuh, tanpa pembulatan Jt/M
const aiWaPct = (a, b) => fmt.pct(aiPct(a, b), 1);
const aiWaRp0 = v => (v || 0) > 1000 ? aiWaRp(v) : 'Rp 0'; // residu pembulatan (< Rp 1.000) = nol
const aiWaHari = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '–';
const aiWaTgl = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '–';
const AI_WA_GRP = [{ id: 'pemasaran', judul: 'FUNGSI PEMASARAN', emoji: '🛒', color: C.primary }, { id: 'dalefi', judul: 'FUNGSI DALEFI (KEANDALAN & EFISIENSI)', emoji: '⚡', color: C.green }];

/* ---------- data ---------- */
function aiWaSum(rows) { const t = {}; AI_WA_KEYS.forEach(k => { t[k] = rows.reduce((a, r) => a + (r[k] || 0), 0); }); t.n = rows.length; return t; }
function aiWaData() {
  const D = aiBase(), P = aiPrkAll(), K = aiKontrakAll();
  const G = AI_WA_GRP.map(g => { const f = AI_FGRP[g.id].fungsi; const rows = P.filter(r => f.includes(r.fungsi)).sort((a, b) => b.nilaiAI - a.nilaiAI); return { ...g, label: AI_FGRP[g.id].label, fungsi: f, rows, T: aiWaSum(rows), perFungsi: f.map(nm => ({ nama: nm, ...aiWaSum(rows.filter(r => r.fungsi === nm)) })).filter(x => x.n) }; });
  const all = P.filter(r => G.some(g => g.fungsi.includes(r.fungsi)));
  const kerja = K.filter(k => !k.pajak && all.some(r => r.prk === k.prk)).length;
  return { D, P, G, T: aiWaSum(all), lain: P.length - all.length, kerja };
}

/* ---------- teks WhatsApp ---------- */
function aiWaLines(T) {
  return [`▫️ Nilai AI : *${aiWaRp(T.nilaiAI)}*`, `▫️ Terkontrak : *${aiWaRp(T.terkontrak)}* (${aiWaPct(T.terkontrak, T.nilaiAI)} dari AI)`, `▫️ Nilai AKI : *${aiWaRp(T.nilaiAKI)}* (${aiWaPct(T.nilaiAKI, T.nilaiAI)} dari AI)`, `▫️ Terbayar : *${aiWaRp(T.terbayar)}* (${aiWaPct(T.terbayar, T.nilaiAKI)} dari AKI)`, `▫️ Luncuran 2027 : *${aiWaRp0(T.lanjutan2027)}* (${aiWaPct(T.lanjutan2027, T.terkontrak)} dari terkontrak)`];
}
function aiWaText(W, opt) {
  const { D, G, T } = W; const L = [];
  L.push(`💰 *LAPORAN ANGGARAN INVESTASI ${D.tahun}*`, '🏢 *PLN UP3 MASOHI*', `📅 ${aiWaHari(opt.tgl)}`, '');
  L.push(`📊 *RINGKASAN PEMASARAN + DALEFI* · ${T.n} PRK · ${W.kerja} pekerjaan terkontrak`, ...aiWaLines(T), '');
  G.forEach(g => {
    L.push(`${g.emoji} *${g.judul}* · ${g.T.n} PRK`, ...aiWaLines(g.T));
    if (g.perFungsi.length > 1) g.perFungsi.forEach(f => L.push(`   ▪️ ${f.nama} (${f.n} PRK): AI ${aiWaRp(f.nilaiAI)} · terbayar ${aiWaRp(f.terbayar)} · luncuran ${aiWaRp0(f.lanjutan2027)}`));
    if (opt.prk) g.rows.forEach((r, i) => L.push(`   ${i + 1}. ${r.uraian} (${r.prk}): AI ${aiWaRp(r.nilaiAI)} · terbayar ${aiWaRp(r.terbayar)} · luncuran ${aiWaRp0(r.lanjutan2027)}`));
    L.push('');
  });
  if (opt.catatan) L.push('📝 *Catatan:* ' + opt.catatan.trim(), '');
  L.push('_Luncuran 2027 = Terkontrak − Terbayar (nilai kontrak yang belum terbayar) · AKI = Anggaran Kas Investasi_', `_Sumber: Menu Anggaran – Anggaran Investasi (${D.sumber}) Aplikasi MATA_`, `_Dibuat otomatis oleh MATA UP3 Masohi · ${location.origin}${location.pathname}#/anggaran?view=ai_`);
  return L.join('\n');
}

/* ---------- kanvas: kartu satu halaman ---------- */
async function aiWaCard(W, opt) {
  const { D, G, T } = W; const S2 = AI_WA_SCALE;
  try { await document.fonts.ready; await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 16px Inter`))); } catch (e) { /* font sistem */ }
  const [logo, pln, dnt, wm] = await Promise.all([sisWaImg('img/brand/mata-app-icon.png'), sisWaImg('img/brand/pln-wide.png'), sisWaImg('img/brand/danantara.png'), sisWaImg('img/brand/mata-wordmark-v2.png')]);
  const Wd = 1080, PAD = 40, IW = Wd - PAD * 2;
  /* isi kolom: metrik (5 baris) + tabel rincian; tinggi kolom = yang terpanjang agar sejajar */
  const MET = [{ k: 'nilaiAI', l: 'Nilai AI', c: C.navy, base: null }, { k: 'terkontrak', l: 'Terkontrak', c: C.primary, base: 'nilaiAI' }, { k: 'nilaiAKI', l: 'Nilai AKI', c: C.blue, base: 'nilaiAI' }, { k: 'terbayar', l: 'Terbayar', c: C.green, base: 'nilaiAKI' }, { k: 'lanjutan2027', l: 'Luncuran 2027', c: C.amber, base: 'terkontrak' }];
  const MRH = 46, HDR = 46, TBH = 30, TRH = 28, MAXPRK = 8;
  const tbl = G.map(g => { const rows = []; if (g.perFungsi.length > 1) { rows.push({ t: 'sub', s: 'Per fungsi' }); g.perFungsi.forEach(f => rows.push({ t: 'row', nama: f.nama, sub: `${f.n} PRK`, v: f, dot: AI_FCOL[f.nama] })); rows.push({ t: 'sub', s: 'PRK luncuran terbesar' }); [...g.rows].sort((a, b) => b.lanjutan2027 - a.lanjutan2027).slice(0, Math.max(0, MAXPRK - g.perFungsi.length - 1)).forEach(r => rows.push({ t: 'row', nama: r.uraian, sub: `${r.prk} · ${r.fungsi}`, v: r })); } else { rows.push({ t: 'sub', s: 'Per PRK' }); g.rows.slice(0, MAXPRK).forEach(r => rows.push({ t: 'row', nama: r.uraian, sub: r.prk, v: r })); if (g.rows.length > MAXPRK) rows.push({ t: 'more', s: `+${g.rows.length - MAXPRK} PRK lain` }); } return rows; });
  const tblH = rows => rows.reduce((a, r) => a + (r.t === 'row' ? TRH : r.t === 'sub' ? TBH : 22), 0);
  const colH = HDR + 12 + MET.length * MRH + 10 + Math.max(...tbl.map(tblH)) + 12;
  const yHead = 176, yKpi = yHead + 26, kpiH = 112, yGrpT = yKpi + kpiH + 30, yGrp = yGrpT + 30, yNoteT = yGrp + colH + 22, noteH = 44, yFoot = yNoteT + noteH + 22, footH = 100, H = yFoot + footH;
  const cv = document.createElement('canvas'); cv.width = Wd * S2; cv.height = H * S2; const ctx = cv.getContext('2d'); ctx.scale(S2, S2); ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, Wd, H);
  /* kepala (pola yang sama dengan laporan WA lain) */
  const g = ctx.createLinearGradient(0, 0, Wd, yHead); g.addColorStop(0, '#0B1B3A'); g.addColorStop(1, '#163A7A'); ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, yHead);
  ctx.fillStyle = '#FFD66B'; ctx.fillRect(0, yHead - 5, Wd, 5);
  const LS = 108, LX = PAD, LY = (yHead - 5 - LS) / 2;
  if (logo) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; sisWaRR(ctx, LX, LY, LS, LS, LS * .22); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); ctx.save(); sisWaRR(ctx, LX, LY, LS, LS, LS * .22); ctx.clip(); ctx.drawImage(logo, LX, LY, LS, LS); ctx.restore(); }
  const TX = LX + LS + 24;
  const dH = 34, dW = dnt ? dH * dnt.width / dnt.height : 0, pH = 40, pW = pln ? pH * pln.width / pln.height : 0, PP = 16, GAP = 16;
  const plateW = PP + dW + (dnt && pln ? GAP * 2 + 1 : 0) + pW + PP, plateH = 76, plateX = Wd - PAD - plateW, plateY = (yHead - 5 - plateH) / 2;
  const headW = (dnt || pln ? plateX : Wd - PAD) - TX - 18;
  const fit = (txt, w0, s0, smin, weight) => { let s = s0; ctx.font = `${weight} ${s}px Inter, system-ui, sans-serif`; while (s > smin && ctx.measureText(txt).width > w0) { s -= .5; ctx.font = `${weight} ${s}px Inter, system-ui, sans-serif`; } return s; };
  const judul = `LAPORAN ANGGARAN INVESTASI ${D.tahun}`; sisWaTxt(ctx, judul, TX, 79, { size: fit(judul, headW, 30, 20, 800), weight: 800, color: '#fff', max: headW });
  const sub = `PLN ${D.unit || 'UP3 Masohi'} · LKAI ${D.tahun} · per ${aiWaTgl(opt.tgl)}`; sisWaTxt(ctx, sub, TX, 112, { size: fit(sub, headW, 17, 13, 500), weight: 500, color: 'rgba(255,255,255,.86)', max: headW });
  ctx.font = '700 12.5px Inter, system-ui, sans-serif'; const pt = `FUNGSI PEMASARAN & DALEFI · ${T.n} PRK · ${W.kerja} PEKERJAAN TERKONTRAK`; const pw = Math.min(headW, ctx.measureText(pt).width + 28);
  sisWaRR(ctx, TX, 128, pw, 26, 13); ctx.fillStyle = 'rgba(255,214,107,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,214,107,.5)'; ctx.lineWidth = 1; ctx.stroke();
  sisWaTxt(ctx, pt, TX + pw / 2, 146, { size: 12.5, weight: 700, color: '#FFD66B', align: 'center', max: pw - 20 });
  if (dnt || pln) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5; sisWaRR(ctx, plateX, plateY, plateW, plateH, 18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    let lx = plateX + PP;
    if (dnt) { ctx.drawImage(dnt, lx, plateY + (plateH - dH) / 2, dW, dH); lx += dW + GAP; }
    if (dnt && pln) { ctx.fillStyle = 'rgba(20,33,61,.16)'; ctx.fillRect(lx, plateY + 16, 1, plateH - 32); lx += 1 + GAP; }
    if (pln) ctx.drawImage(pln, lx, plateY + (plateH - pH) / 2, pW, pH);
  }
  /* KPI total 5 ubin */
  const tiles = [
    { l: 'NILAI AI', v: aiWaRp(T.nilaiAI), f: `${T.n} PRK · Pemasaran + Dalefi`, c: C.navy },
    { l: 'TERKONTRAK', v: aiWaRp(T.terkontrak), f: `${aiWaPct(T.terkontrak, T.nilaiAI)} dari AI · sisa ${aiWaRp0(T.nilaiAI - T.terkontrak)}`.replace('Rp ', ''), c: C.primary },
    { l: 'NILAI AKI', v: aiWaRp(T.nilaiAKI), f: `${aiWaPct(T.nilaiAKI, T.nilaiAI)} dari nilai AI`, c: C.blue },
    { l: 'TERBAYAR', v: aiWaRp(T.terbayar), f: `${aiWaPct(T.terbayar, T.nilaiAKI)} dari AKI · sisa ${aiWaRp0(T.nilaiAKI - T.terbayar)}`.replace('Rp ', ''), c: C.green },
    { l: 'LUNCURAN 2027', v: aiWaRp0(T.lanjutan2027), f: `${aiWaPct(T.lanjutan2027, T.terkontrak)} dari terkontrak`, c: C.amber },
  ];
  const tw = (IW - 12 * 4) / 5;
  tiles.forEach((t, i) => {
    const x = PAD + i * (tw + 12); sisWaRR(ctx, x, yKpi, tw, kpiH, 16); ctx.fillStyle = '#F4F7FC'; ctx.fill(); ctx.fillStyle = t.c; sisWaRR(ctx, x, yKpi, 6, kpiH, 3); ctx.fill();
    sisWaTxt(ctx, t.l, x + 18, yKpi + 28, { size: 12, weight: 700, color: C.muted, max: tw - 28 });
    sisWaTxt(ctx, t.v, x + 18, yKpi + 66, { size: fit(t.v, tw - 30, 24, 13, 800), weight: 800, color: C.text, max: tw - 30 });
    sisWaTxt(ctx, t.f, x + 18, yKpi + 92, { size: 11.5, weight: 500, color: C.muted, max: tw - 28 });
  });
  /* dua kolom fungsi */
  sisWaTxt(ctx, 'PER FUNGSI · PEMASARAN DAN DALEFI', PAD, yGrpT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'batang = porsi terhadap nilai AI fungsi (terbayar: AKI · luncuran: terkontrak)', Wd - PAD, yGrpT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  const cw = (IW - 20) / 2;
  G.forEach((grp, ci) => {
    const x = PAD + ci * (cw + 20); let y = yGrp;
    sisWaRR(ctx, x, y, cw, colH, 18); ctx.fillStyle = '#F7F9FD'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,33,61,.1)'; ctx.stroke();
    ctx.save(); sisWaRR(ctx, x, y, cw, colH, 18); ctx.clip(); ctx.fillStyle = grp.color; ctx.fillRect(x, y, cw, HDR); ctx.restore();
    sisWaTxt(ctx, grp.judul, x + 18, y + 29, { size: 15, weight: 800, color: '#fff', max: cw - 150 });
    sisWaTxt(ctx, `${grp.T.n} PRK`, x + cw - 18, y + 29, { size: 13, weight: 700, color: 'rgba(255,255,255,.9)', align: 'right' });
    y += HDR + 12;
    MET.forEach(m => {
      const v = grp.T[m.k], base = m.base ? grp.T[m.base] : v; const pct = m.base ? aiPct(v, base) : 100;
      sisWaTxt(ctx, m.l, x + 18, y + 17, { size: 13.5, weight: 700, color: C.text });
      sisWaTxt(ctx, m.k === 'lanjutan2027' ? aiWaRp0(v) : aiWaRp(v), x + cw - 18, y + 17, { size: 13.5, weight: 800, color: m.c, align: 'right' });
      const bx = x + 18, bw = cw - 36 - 88; sisWaRR(ctx, bx, y + 25, bw, 9, 4.5); ctx.fillStyle = 'rgba(20,33,61,.08)'; ctx.fill();
      if (pct > 0) { sisWaRR(ctx, bx, y + 25, Math.max(9, bw * Math.min(100, pct) / 100), 9, 4.5); ctx.fillStyle = m.c; ctx.fill(); }
      sisWaTxt(ctx, m.base ? `${fmt.pct(pct, 1)} ${m.base === 'nilaiAKI' ? 'AKI' : m.base === 'terkontrak' ? 'kontrak' : 'AI'}` : '100%', x + cw - 18, y + 34, { size: 11, weight: 600, color: C.muted, align: 'right' });
      y += MRH;
    });
    y += 10; ctx.fillStyle = 'rgba(20,33,61,.12)'; ctx.fillRect(x + 14, y - 6, cw - 28, 1);
    const CX = [cw - 236, cw - 126, cw - 16]; // tepi kanan kolom Nilai AI, Terbayar, Luncuran 2027 (digit penuh)
    tbl[ci].forEach(r => {
      if (r.t === 'sub') { sisWaTxt(ctx, r.s.toUpperCase(), x + 18, y + 19, { size: 11, weight: 800, color: C.muted, max: CX[0] - 120 }); ['NILAI AI', 'TERBAYAR', 'LUNCURAN 27'].forEach((h, i) => sisWaTxt(ctx, h, x + CX[i], y + 19, { size: 10.5, weight: 800, color: C.muted, align: 'right' })); y += TBH; return; }
      if (r.t === 'more') { sisWaTxt(ctx, r.s, x + 18, y + 14, { size: 11, weight: 500, color: C.muted }); y += 22; return; }
      let nx = x + 18; if (r.dot) { ctx.beginPath(); ctx.arc(nx + 5, y + 13, 5, 0, Math.PI * 2); ctx.fillStyle = r.dot; ctx.fill(); nx += 16; }
      sisWaTxt(ctx, r.nama, nx, y + 12, { size: 11.5, weight: 700, color: C.text, max: x + CX[0] - 104 - nx });
      sisWaTxt(ctx, r.sub, nx, y + 24, { size: 9.5, weight: 500, color: C.muted, max: x + CX[0] - 104 - nx });
      sisWaTxt(ctx, aiWaRp(r.v.nilaiAI), x + CX[0], y + 18, { size: 10.5, weight: 600, color: C.text, align: 'right' });
      sisWaTxt(ctx, aiWaRp(r.v.terbayar), x + CX[1], y + 18, { size: 10.5, weight: 600, color: '#1F6A32', align: 'right' });
      sisWaTxt(ctx, r.v.lanjutan2027 > 1000 ? aiWaRp(r.v.lanjutan2027) : '–', x + CX[2], y + 18, { size: 10.5, weight: 700, color: r.v.lanjutan2027 > 1000 ? '#9A6B00' : C.muted, align: 'right' });
      ctx.fillStyle = 'rgba(20,33,61,.06)'; ctx.fillRect(x + 14, y + TRH - 1, cw - 28, 1); y += TRH;
    });
  });
  /* catatan / rumus */
  sisWaRR(ctx, PAD, yNoteT, IW, noteH, 12); ctx.fillStyle = '#FFF8E6'; ctx.fill(); ctx.strokeStyle = 'rgba(224,163,18,.35)'; ctx.lineWidth = 1; ctx.stroke();
  sisWaTxt(ctx, opt.catatan ? `Catatan: ${opt.catatan.trim()}` : 'Luncuran 2027 = Terkontrak − Terbayar (nilai kontrak yang belum terbayar sampai akhir tahun) · AKI = Anggaran Kas Investasi · Terkontrak = Σ nilai kontrak PRK', PAD + 20, yNoteT + 27, { size: 13, weight: 600, color: '#5B4300', max: IW - 40 });
  /* kaki */
  ctx.fillStyle = '#F4F7FC'; ctx.fillRect(0, yFoot, Wd, H - yFoot); ctx.fillStyle = '#FFD66B'; ctx.fillRect(0, yFoot, Wd, 3);
  const fMid = yFoot + footH / 2;
  sisWaTxt(ctx, `Sumber: Menu Anggaran – Anggaran Investasi Aplikasi MATA · ${D.sumber}`, PAD, fMid - 4, { size: 13.5, weight: 600, color: C.text, max: 600 });
  sisWaTxt(ctx, `Dibuat otomatis oleh MATA · ${location.host} · ${new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, PAD, fMid + 18, { size: 13, weight: 500, color: C.muted });
  { let fx = Wd - PAD;
    if (wm) { const tag = 'Manajemen Aktivitas Terintegrasi & Aktual', ts = 6.8, bh = 36, bw = bh * wm.width / wm.height; ctx.font = `700 ${ts}px Inter, system-ui, sans-serif`; const tagW = ctx.measureText(tag).width;
      const blkW = Math.max(bw, tagW), bx = fx - blkW / 2 - bw / 2, by = fMid - (bh + 3 + ts) / 2;
      ctx.drawImage(wm, bx, by, bw, bh); sisWaTxt(ctx, tag, bx + bw / 2, by + bh + 3 + ts * .78, { size: ts, weight: 700, color: C.navy, align: 'center' }); fx -= blkW + 22;
      ctx.fillStyle = 'rgba(20,33,61,.14)'; ctx.fillRect(fx + 4, fMid - 18, 1, 36); fx -= 14; }
    if (pln) { const h2 = 30, w2 = h2 * pln.width / pln.height; fx -= w2; ctx.drawImage(pln, fx, fMid - h2 / 2, w2, h2); fx -= 18; }
    if (dnt) { const h2 = 24, w2 = h2 * dnt.width / dnt.height; fx -= w2; ctx.drawImage(dnt, fx, fMid - h2 / 2, w2, h2); }
  }
  return cv;
}

/* ---------- modal ---------- */
function aiWaOpen() {
  let W; try { W = aiWaData(); } catch (e) { W = null; }
  if (!W || !W.T.n) { toast('Belum ada data PRK Pemasaran / Dalefi untuk dilaporkan.', true); return; }
  if (typeof AUDIT !== 'undefined') AUDIT.log('wa', 'Anggaran Investasi · buka');
  const today = new Date(); const opt = { tgl: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, prk: false, catatan: '', mode: 'foto' };
  let card = null, busy = false, tmr = null;
  const name = ext => `Anggaran-Investasi-UP3-Masohi-${opt.tgl}.${ext || 'png'}`;
  const judul = () => `Laporan Anggaran Investasi ${W.D.tahun} UP3 Masohi ${aiWaTgl(opt.tgl)}`;
  openModal(`
    <div class="modal-head"><div><h3>Laporan Anggaran Investasi · WhatsApp</h3><div class="sub">Kartu satu halaman + teks siap tempel · Fungsi Pemasaran & Dalefi · ${W.T.n} PRK · Nilai AI <b>${esc(aiWaRp(W.T.nilaiAI))}</b> · terbayar <span class="c-green">${esc(aiWaRp(W.T.terbayar))}</span> · luncuran 2027 <span class="c-amber">${esc(aiWaRp(W.T.lanjutan2027))}</span>${W.lain ? ` · <span class="muted">${W.lain} PRK fungsi lain tidak disertakan</span>` : ''}</div></div><button class="btn btn-ghost btn-sm" type="button" id="awClose" aria-label="Tutup">${icon('x')}</button></div>
    <div class="wa-opts"><label>Tanggal laporan <input id="awTgl" class="input" type="date" value="${esc(opt.tgl)}"></label>
      <label class="wa-check"><input type="checkbox" id="awPrk"> Rincian per PRK di teks</label>
      <label>Catatan <input id="awCat" class="input" type="text" placeholder="opsional, tampil di kartu & teks" maxlength="140" style="width:260px"></label>
      <label>Bagikan sebagai ${selectHtml('awMode', [{ v: 'foto', label: 'Foto PNG 2160 px (pilih HD di WA agar tidak dikompresi)' }, { v: 'pdf', label: 'Dokumen PDF · resolusi penuh tanpa kompresi' }], opt.mode, 'select')}</label>
      <button class="btn btn-ghost btn-sm" type="button" id="awRedo" title="Susun ulang kartu">${icon('refresh')} Susun ulang kartu</button></div>
    <div class="wa-grid">
      <div class="wa-prev"><div class="wa-img" id="awImg"><div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu…</div></div>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="awDl" disabled>${icon('download')} Unduh kartu PNG</button><button class="btn btn-outline btn-sm" type="button" id="awDlPdf" disabled>${icon('download')} Unduh PDF</button><button class="btn btn-outline btn-sm" type="button" id="awCopyImg" disabled>${icon('copy')} Salin gambar</button></div></div>
      <div class="wa-text"><textarea id="awTxt" class="input" spellcheck="false" aria-label="Teks laporan WhatsApp"></textarea>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="awCopy">${icon('copy')} Salin teks</button><button class="btn btn-primary btn-sm" type="button" id="awShare">${icon('share')} Bagikan ke WhatsApp</button></div>
        <p class="small muted wa-help"><b>Di HP:</b> Bagikan ke WhatsApp → pilih grup → gambar terkirim dengan teks sebagai keterangan (bila WhatsApp tidak membawa teksnya, tempel dari Salin teks). <b>Di laptop:</b> Salin gambar lalu tempel (Ctrl+V) di kolom chat WhatsApp Web, Salin teks untuk keterangannya, atau unduh PNG dan lampirkan. <b>Kualitas:</b> kartu dirender 2160 px; pilih HD saat mengirim (atau atur WhatsApp: Penyimpanan &amp; data → Kualitas unggahan media → Kualitas HD). Angka mengikuti halaman Anggaran Investasi saat ini (termasuk edit/impor pengguna).</p></div>
    </div>`, root => {
    root.querySelector('.modal').classList.add('modal-wa');
    const q = id => root.querySelector('#' + id); const ta = q('awTxt');
    const refreshText = () => { ta.value = aiWaText(W, opt); };
    refreshText(); q('awClose').addEventListener('click', closeModal);
    const setBusy = b => { busy = b; ['awDl', 'awDlPdf', 'awCopyImg', 'awShare'].forEach(id => { const el = q(id); if (el) el.disabled = b || (id === 'awCopyImg' && !window.ClipboardItem); }); };
    const build = async () => {
      setBusy(true); const box = q('awImg'); if (!box) return; box.innerHTML = '<div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu…</div>';
      try { card = await aiWaCard(W, opt); } catch (e) { card = null; }
      if (!root.isConnected || !q('awImg')) return;
      if (!card) { q('awImg').innerHTML = '<div class="wa-loading c-red">Kartu gagal disusun. Coba Susun ulang.</div>'; setBusy(false); return; }
      const im = new Image(); im.alt = 'Kartu laporan anggaran investasi'; im.src = card.toDataURL('image/png'); im.title = 'Ketuk untuk melihat ukuran penuh'; im.style.cursor = 'zoom-in';
      im.addEventListener('click', async () => { const b = await sisWaBlob(card); if (!b) return; const u = URL.createObjectURL(b); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); });
      q('awImg').innerHTML = ''; q('awImg').appendChild(im); setBusy(false);
    };
    build();
    const rebuild = () => { clearTimeout(tmr); tmr = setTimeout(() => { if (!busy) build(); }, 500); };
    q('awTgl').addEventListener('change', () => { const v = q('awTgl').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return; opt.tgl = v; refreshText(); rebuild(); });
    q('awPrk').addEventListener('change', e => { opt.prk = e.target.checked; refreshText(); });
    q('awCat').addEventListener('input', e => { opt.catatan = e.target.value; refreshText(); rebuild(); });
    q('awMode').addEventListener('change', e => { opt.mode = e.target.value; });
    q('awRedo').addEventListener('click', () => { if (!busy) { W = aiWaData(); refreshText(); build(); } });
    /* data master tiba/berubah saat modal terbuka (mis. disimpan dari perangkat lain) → kartu & teks disusun ulang dari data terbaru */
    const onMaster = e => { if (!q('awImg')) { document.removeEventListener('master:update', onMaster); return; } if (!e.detail || !e.detail.changed) return; W = aiWaData(); refreshText(); rebuild(); toast('Data Anggaran Investasi terbaru diterima; kartu & teks disusun ulang.'); };
    document.addEventListener('master:update', onMaster);
    q('awDl').addEventListener('click', () => { if (card) { sisWaDownload(card, name()); toast('Kartu PNG diunduh.'); } });
    q('awDlPdf').addEventListener('click', () => { if (card) { waDownloadBlob(waPdfFromCanvas(card, judul()), name('pdf')); toast('PDF resolusi penuh diunduh.'); } });
    q('awCopyImg').addEventListener('click', async () => { if (!card) return; try { const b = await sisWaBlob(card); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Gambar disalin. Tempel (Ctrl+V) di kolom chat WhatsApp.'); } catch (e) { toast('Browser menolak menyalin gambar; gunakan Unduh kartu PNG.', true); } });
    q('awCopy').addEventListener('click', async () => { const ok = await sisWaCopyText(ta.value); toast(ok ? 'Teks laporan disalin.' : 'Gagal menyalin; pilih teks lalu salin manual.', !ok); });
    q('awShare').addEventListener('click', async () => {
      if (typeof AUDIT !== 'undefined') AUDIT.log('wa', 'Anggaran Investasi · bagikan');
      const text = ta.value; const title = judul(); const pdf = opt.mode === 'pdf';
      let file = null; if (card) { try { file = pdf ? new File([waPdfFromCanvas(card, title)], name('pdf'), { type: 'application/pdf' }) : new File([await sisWaBlob(card)], name(), { type: 'image/png' }); } catch (e) { file = null; } }
      if (file && navigator.canShare) { try { if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } }
      await sisWaCopyText(text); if (file) waDownloadBlob(file, file.name);
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      toast(`Teks disalin & kartu ${pdf ? 'PDF' : 'PNG'} diunduh. Lampirkan di WhatsApp.`);
    });
  });
}
