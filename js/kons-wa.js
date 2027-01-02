/* Laporan Progres Konstruksi Lisdes untuk grup WhatsApp.
   Sama seperti Laporan Beban Puncak (js/sis-wa.js): (1) teks siap tempel berformat WA mengikuti format laporan
   yang biasa dikirim ke grup (salam, tujuan, rekap tahap/total/selesai, rincian per lokasi, penutup) dan (2) kartu
   gambar PNG 1080px: ringkasan, potret peta lokasi konstruksi bernomor, rekap material, Kurva S, rincian per lokasi.
   Data dari adapter Lisdes Monitor (js/lisdes-rdb.js): data dasar konstruksi.js + pembaruan server. Memakai helper
   kanvas sisWaRR/sisWaTxt/sisWaImg/sisWaBlob/sisWaDownload/sisWaCopyText dari js/sis-wa.js (dimuat sebelumnya). */
const konsWaTgl = iso => { const d = kDate(iso); return d ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'; };
const konsWaTglPendek = d => d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
const konsWaNum = (v, dec) => Number(v || 0).toLocaleString('id-ID', { maximumFractionDigits: dec });
const konsWaSep = '==================================';
const konsWaWarna = l => (RDB_KSTATUS[l.status] || RDB_KSTATUS.belum).color;

/* ---------- data ---------- */
function konsWaData(tgl) {
  const list = rdbKonstruksiList(); const S = rdbKonstruksiSummary(list); const lap = rdbKonstruksiLaporan(); const K = rdbKonstruksiKurva(list); const pts = rdbKonstruksiPoints(list);
  const selesai = S.selesai + S.selesaiFisik, belum = S.n - selesai, pct = v => S.n ? Math.round(v / S.n * 100) : 0;
  const kecs = [...new Set(list.map(l => l.kec).filter(Boolean))], pics = [...new Set(list.map(l => l.pic).filter(Boolean))];
  return { list, S, lap, K, pts, tgl, selesai, belum, pctSelesai: pct(selesai), pctBelum: pct(belum), kecs, pics };
}
/* baris "Tahap n: x Lokasi": dari data tahap paket bila lengkap, bila tidak dari teks statis laporan (hanya bila jumlahnya cocok) */
function konsWaTahap(D) {
  const { S, lap } = D; const st = String(lap.tahapTeks || '').split('\n').map(s => s.trim()).filter(Boolean); const sum = st.reduce((a, s) => a + (Number((s.match(/:\s*(\d+)/) || [])[1]) || 0), 0);
  if (S.tahapLengkap) return Object.keys(S.tahap).sort((a, b) => Number(a) - Number(b)).map(t => `Tahap ${t}: ${S.tahap[t]} Lokasi`);
  return sum === S.n ? st : [];
}

/* ---------- teks WhatsApp (format laporan grup) ---------- */
function konsWaItem(l, it) {
  const v = l.item[it.id]; const p = rdbKonstruksiItemPct(v); const pct = v.rencana > 0 ? Math.round(v.realisasi / v.rencana * 100) : (v.selesai ? 100 : 0); const done = v.selesai || (p !== null && p >= 100);
  const proses = (p !== null && p > 0) || ((l.status === 'selesai' || l.status === 'fisik') && v.rencana > 0);
  return `    • ${it.label} : ${konsWaNum(v.rencana, it.dec)} / ${konsWaNum(v.realisasi, it.dec)} (${pct}%)${done ? ' ✅' : proses ? ' ⏳' : ''}`;
}
function konsWaBlock(l, no) {
  const K = RDB_KSTATUS[l.status] || RDB_KSTATUS.belum; const mark = l.status === 'selesai' ? '✅' : l.status === 'fisik' ? '✅ (SLO ⏳)' : '⏳';
  return [`${no}. *Dusun ${l.dusun}, Desa ${l.desa}, Kec. ${l.kec}* ${mark}`, ...RDB_KITEMS.map(it => konsWaItem(l, it)), `    • TARGET SELESAI : ${l.target ? konsWaTgl(l.target) : '-'}`, `    • PIC : ${l.pic || '-'}`, `    • STATUS : ${K.label}`].join('\n');
}
function konsWaText(D, opt) {
  const { list, S, lap } = D; const L = [];
  L.push(lap.salam || 'Assalamualaikum wr wb', '', `Yth. ${lap.kepada || '-'}`, '');
  L.push(lap.pembuka || `Berikut kami laporkan progres ${lap.program || 'Lisdes APBN 2026'}`, `Tanggal ${konsWaTgl(D.tgl)}`, '');
  L.push(konsWaSep, ...konsWaTahap(D), `Total: ${S.n} Lokasi`, `Selesai: ${D.selesai} Lokasi (${D.pctSelesai}%)`, `Belum selesai: ${D.belum} Lokasi (${D.pctBelum}%)`);
  if (opt.status) L.push(`▫️ SLO terbit: ${S.selesai} · Selesai fisik (SLO proses): ${S.selesaiFisik}`, `▫️ On progress: ${S.progres} · Belum mulai: ${S.belum}`);
  L.push(konsWaSep, '');
  const grup = l => (RDB_KSTATUS[l.status] || RDB_KSTATUS.belum).grup;
  const rows = opt.rinci === 'belum' ? list.filter(l => grup(l) !== 'selesai' && grup(l) !== 'fisik') : opt.rinci === 'tidak' ? [] : list;
  rows.forEach(l => L.push(konsWaBlock(l, list.indexOf(l) + 1), ''));
  if (opt.rinci === 'belum' && rows.length && D.selesai) L.push(`_${D.selesai} lokasi yang sudah selesai tidak dirinci._`, '');
  L.push(lap.penutup || 'Demikian laporan kami sampaikan, mohon arahan lebih lanjut. Terima kasih.');
  if (opt.sumber) L.push('', '_Sumber: Menu Lisdes – Progres Konstruksi Aplikasi MATA (data Lisdes Monitor UP3 Masohi)_', `_Dibuat otomatis oleh MATA UP3 Masohi · ${location.origin}${location.pathname}#/lisdes?view=konstruksi_`);
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* ---------- kanvas: potret peta lokasi konstruksi (ubin OSM + titik bernomor) ---------- */
const KONS_WA_SCALE = 2; // kartu & peta dirender 2× (2160 px) agar tetap tajam setelah dikompresi WhatsApp
function konsWaMap(D, w, h, S) {
  S = S || KONS_WA_SCALE; const SW = w * S, SH = h * S; // peta Leaflet dibuat sebesar SW×SH (zoom lebih dalam → ubin asli, tidak diperbesar)
  return new Promise(resolve => {
    const pts = D.pts;
    if (typeof L === 'undefined' || !pts.length) return resolve(null);
    const div = document.createElement('div'); div.style.cssText = `position:fixed;left:-${SW + 200}px;top:0;width:${SW}px;height:${SH}px;z-index:-1;pointer-events:none`;
    document.body.appendChild(div);
    const map = L.map(div, { zoomControl: false, attributionControl: false, zoomSnap: .25, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false });
    const tiles = L.tileLayer(SIS_WA_TILE, { maxZoom: 19, crossOrigin: 'anonymous' }).addTo(map);
    map.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lng])).pad(0.14));
    let done = false;
    const draw = () => {
      const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; const ctx = cv.getContext('2d');
      ctx.fillStyle = '#DCE6EF'; ctx.fillRect(0, 0, SW, SH);
      Object.values(tiles._tiles || {}).forEach(t => {
        if (!t.current || !t.loaded || !t.el || !t.el.complete || !t.el.naturalWidth) return; const c = t.coords;
        const nw = map.latLngToContainerPoint(map.unproject(L.point(c.x * 256, c.y * 256), c.z)), se = map.latLngToContainerPoint(map.unproject(L.point((c.x + 1) * 256, (c.y + 1) * 256), c.z));
        try { ctx.drawImage(t.el, Math.round(nw.x), Math.round(nw.y), Math.ceil(se.x - nw.x), Math.ceil(se.y - nw.y)); } catch (e) { /* ubin tanpa CORS dilewati */ }
      });
      try { ctx.getImageData(0, 0, 1, 1); } catch (e) { return null; } // kanvas tercemar → peta tidak dipakai
      ctx.scale(S, S); // selanjutnya koordinat logis w×h
      /* titik bernomor (nomor = urutan lokasi di teks & tabel); titik yang bertumpuk didorong saling menjauh,
         posisi aslinya ditandai titik kecil + garis penunjuk */
      const R = 13;
      const P = pts.map(p => { const q = map.latLngToContainerPoint([p.lat, p.lng]); return { p, ox: q.x / S, oy: q.y / S, x: q.x / S, y: q.y / S, no: D.list.indexOf(p.l) + 1, color: konsWaWarna(p.l) }; });
      for (let it = 0; it < 80; it++) {
        let moved = false;
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const a = P[i], b = P[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const min = R * 2 + 4;
          if (d < min) { if (d < .01) { dx = 1; dy = 0; d = 1; } const push = (min - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push; moved = true; }
        }
        if (!moved) break;
      }
      P.forEach(q => { q.x = Math.max(R + 4, Math.min(w - R - 4, q.x)); q.y = Math.max(R + 48, Math.min(h - R - 52, q.y)); });
      P.forEach(q => {
        if (Math.hypot(q.x - q.ox, q.y - q.oy) < 3) return;
        ctx.beginPath(); ctx.moveTo(q.ox, q.oy); ctx.lineTo(q.x, q.y); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#2B3A55'; ctx.stroke();
        ctx.beginPath(); ctx.arc(q.ox, q.oy, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#2B3A55'; ctx.fill();
      });
      P.forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y + 1.5, R + 1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,40,.25)'; ctx.fill(); });
      P.forEach(q => {
        ctx.beginPath(); ctx.arc(q.x, q.y, R, 0, Math.PI * 2); ctx.fillStyle = q.color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
        sisWaTxt(ctx, q.no, q.x, q.y + 4.5, { size: 12.5, weight: 800, color: '#fff', align: 'center' });
      });
      /* keterangan kiri-bawah + atribusi OSM kanan-bawah (wajib lisensi) */
      ctx.font = '600 12.5px Inter, system-ui, sans-serif'; const lgW = RDB_KGRUP.reduce((a, g) => a + 20 + ctx.measureText(g.label).width + 14, 0) + 14 + ctx.measureText('· angka = nomor lokasi').width + 12;
      let lx = 14; const ly = h - 36; sisWaRR(ctx, 8, ly - 8, lgW, 32, 10); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill();
      RDB_KGRUP.forEach(g => { ctx.beginPath(); ctx.arc(lx + 8, ly + 8, 6, 0, Math.PI * 2); ctx.fillStyle = g.color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); lx += 20; lx += sisWaTxt(ctx, g.label, lx, ly + 12.5, { size: 12.5, weight: 600 }) + 14; });
      sisWaTxt(ctx, '· angka = nomor lokasi', lx - 4, ly + 12.5, { size: 12, weight: 500, color: C.muted });
      ctx.font = '500 11px Inter, system-ui, sans-serif'; const at = '© OpenStreetMap contributors'; const aw = ctx.measureText(at).width + 14;
      sisWaRR(ctx, w - aw - 8, h - 26, aw, 18, 6); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); sisWaTxt(ctx, at, w - 15, h - 13, { size: 11, weight: 500, color: '#3B4A63', align: 'right' });
      /* judul kiri-atas */
      const tt = `Lokasi konstruksi ${D.lap.program || 'Lisdes APBN 2026'} · ${pts.length} titik`; ctx.font = '700 13px Inter, system-ui, sans-serif'; const ttw = ctx.measureText(tt).width + 24;
      sisWaRR(ctx, 10, 10, ttw, 30, 10); ctx.fillStyle = 'rgba(22,58,122,.92)'; ctx.fill(); sisWaTxt(ctx, tt, 22, 30, { size: 13, weight: 700, color: '#fff' });
      return cv;
    };
    const finish = () => { if (done) return; done = true; let cv = null; try { cv = draw(); } catch (e) { cv = null; } try { map.remove(); } catch (e) { /* abaikan */ } div.remove(); resolve(cv); };
    tiles.on('load', () => setTimeout(finish, 250));
    setTimeout(finish, 9000);
  });
}

/* ---------- kanvas: Kurva S kecil (rencana putus-putus vs realisasi) ---------- */
function konsWaKurva(ctx, K, x, y, w, h) {
  const padL = 40, padR = 14, padT = 12, padB = 44; const ix = x + padL, iy = y + padT, iw = w - padL - padR, ih = h - padT - padB; const n = Math.max(1, K.n);
  const X = wk => ix + wk / n * iw, Y = p => iy + ih - Math.max(0, Math.min(100, p)) / 100 * ih;
  [0, 25, 50, 75, 100].forEach(p => { ctx.beginPath(); ctx.moveTo(ix, Y(p)); ctx.lineTo(ix + iw, Y(p)); ctx.strokeStyle = 'rgba(20,33,61,.09)'; ctx.lineWidth = 1; ctx.stroke(); sisWaTxt(ctx, p + '%', ix - 7, Y(p) + 4, { size: 10.5, weight: 500, color: C.muted, align: 'right' }); });
  const step = n > 24 ? 6 : n > 12 ? 3 : n > 6 ? 2 : 1;
  K.weeks.forEach(wk => { if (wk.w % step) return; sisWaTxt(ctx, 'M-' + wk.w, X(wk.w), iy + ih + 15, { size: 10.5, weight: 500, color: C.muted, align: 'center' }); });
  ctx.save(); ctx.setLineDash([6, 4]); ctx.beginPath(); K.weeks.forEach((wk, i) => i ? ctx.lineTo(X(wk.w), Y(wk.rencana)) : ctx.moveTo(X(wk.w), Y(wk.rencana))); ctx.strokeStyle = C.primary; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  const real = K.weeks.filter(wk => wk.realisasi != null);
  if (real.length) {
    ctx.beginPath(); real.forEach((wk, i) => i ? ctx.lineTo(X(wk.w), Y(wk.realisasi)) : ctx.moveTo(X(wk.w), Y(wk.realisasi))); ctx.lineTo(X(real[real.length - 1].w), Y(0)); ctx.lineTo(X(real[0].w), Y(0)); ctx.closePath(); ctx.fillStyle = hexA(C.green, .14); ctx.fill();
    ctx.beginPath(); real.forEach((wk, i) => i ? ctx.lineTo(X(wk.w), Y(wk.realisasi)) : ctx.moveTo(X(wk.w), Y(wk.realisasi))); ctx.strokeStyle = C.green; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    if (K.cutoff) {
      const last = real[real.length - 1], cx = X(last.w), cy = Y(K.cutoff.realisasi);
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fillStyle = C.red; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      const t = `${Math.round(K.cutoff.realisasi)}% · rencana ${Math.round(K.cutoff.rencana)}%`; ctx.font = '700 11.5px Inter, system-ui, sans-serif'; const tw = ctx.measureText(t).width + 16; const left = cx + 12 + tw > ix + iw;
      const bx = left ? cx - 12 - tw : cx + 12, by = Math.max(iy, Math.min(iy + ih - 22, cy - 11));
      sisWaRR(ctx, bx, by, tw, 22, 8); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = hexA(C.red, .8); ctx.stroke();
      sisWaTxt(ctx, t, bx + tw / 2, by + 15, { size: 11.5, weight: 700, color: C.red, align: 'center' });
    }
  }
  /* legenda */
  let lx = ix; const ly = y + h - 10;
  ctx.save(); ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx + 22, ly - 4); ctx.strokeStyle = C.primary; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); lx += 28; lx += sisWaTxt(ctx, 'Rencana kumulatif (baseline)', lx, ly, { size: 11.5, weight: 500, color: C.text }) + 18;
  ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx + 22, ly - 4); ctx.strokeStyle = C.green; ctx.lineWidth = 2.5; ctx.stroke(); lx += 28; lx += sisWaTxt(ctx, 'Realisasi aktual', lx, ly, { size: 11.5, weight: 500, color: C.text }) + 18;
  if (K.cutoff) { ctx.beginPath(); ctx.arc(lx + 6, ly - 4, 5, 0, Math.PI * 2); ctx.fillStyle = C.red; ctx.fill(); lx += 18; sisWaTxt(ctx, `Cut-off ${konsWaTglPendek(K.cutoff.date)}`, lx, ly, { size: 11.5, weight: 500, color: C.text }); }
}

/* ---------- kanvas: kartu laporan ---------- */
async function konsWaCard(D, opt, mapCv) {
  const { list, S, lap, K } = D;
  try { await document.fonts.ready; await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 16px Inter`))); } catch (e) { /* font sistem */ }
  const [logo, pln, dnt, wm] = await Promise.all([sisWaImg('img/brand/mata-app-icon.png'), sisWaImg('img/brand/pln-wide.png'), sisWaImg('img/brand/danantara.png'), sisWaImg('img/brand/mata-wordmark-v2.png')]);
  const W = 1080, PAD = 40, IW = W - PAD * 2, mapH = mapCv ? 480 : 120;
  /* tabel per lokasi dua kolom */
  const split = Math.ceil(list.length / 2); const cols = [list.slice(0, split), list.slice(split)]; const RH = 40, HH = 30; const tblH = HH + 10 + Math.max(cols[0].length, cols[1].length) * RH + 8;
  const midH = 300;
  const yHead = 176, yKpi = yHead + 26, kpiH = 118, yMapT = yKpi + kpiH + 30, yMap = yMapT + 30, yMidT = yMap + mapH + 30, yMid = yMidT + 30, yTblT = yMid + midH + 30, yTbl = yTblT + 30, yFoot = yTbl + tblH + 24, footH = 100, H = yFoot + footH;
  const S2 = KONS_WA_SCALE; const cv = document.createElement('canvas'); cv.width = W * S2; cv.height = H * S2; const ctx = cv.getContext('2d'); ctx.scale(S2, S2); // piksel 2×, koordinat logis 1080
  ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  /* kepala: pita navy, ikon MATA, judul, pelat putih logo Danantara + PLN (sama dengan laporan beban puncak) */
  const g = ctx.createLinearGradient(0, 0, W, yHead); g.addColorStop(0, '#0B1B3A'); g.addColorStop(1, '#163A7A'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, yHead);
  ctx.fillStyle = '#FFD66B'; ctx.fillRect(0, yHead - 5, W, 5);
  const LS = 108, LX = PAD, LY = (yHead - 5 - LS) / 2;
  if (logo) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; sisWaRR(ctx, LX, LY, LS, LS, LS * .22); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); ctx.save(); sisWaRR(ctx, LX, LY, LS, LS, LS * .22); ctx.clip(); ctx.drawImage(logo, LX, LY, LS, LS); ctx.restore(); }
  const TX = LX + LS + 24;
  const dH = 34, dW = dnt ? dH * dnt.width / dnt.height : 0, pH = 40, pW = pln ? pH * pln.width / pln.height : 0, PP = 16, GAP = 16;
  const plateW = PP + dW + (dnt && pln ? GAP * 2 + 1 : 0) + pW + PP, plateH = 76, plateX = W - PAD - plateW, plateY = (yHead - 5 - plateH) / 2;
  const headW = (dnt || pln ? plateX : W - PAD) - TX - 18; // ruang judul di kiri pelat logo
  const judul = 'LAPORAN PROGRES KONSTRUKSI LISDES'; let js = 30; ctx.font = `800 ${js}px Inter, system-ui, sans-serif`; while (js > 20 && ctx.measureText(judul).width > headW) { js -= .5; ctx.font = `800 ${js}px Inter, system-ui, sans-serif`; }
  sisWaTxt(ctx, judul, TX, 79, { size: js, weight: 800, color: '#fff', max: headW });
  const sub = `PLN ${lap.unit || 'UP3 Masohi'} · ${lap.uiw || 'UIW Maluku dan Maluku Utara'} · ${konsWaTgl(D.tgl)}`; let ss = 17; ctx.font = `500 ${ss}px Inter, system-ui, sans-serif`; while (ss > 13 && ctx.measureText(sub).width > headW) { ss -= .5; ctx.font = `500 ${ss}px Inter, system-ui, sans-serif`; }
  sisWaTxt(ctx, sub, TX, 112, { size: ss, weight: 500, color: 'rgba(255,255,255,.86)', max: headW });
  ctx.font = '700 12.5px Inter, system-ui, sans-serif'; const pt = `${String(lap.program || 'LISDES APBN 2026').toUpperCase()} · ${S.n} LOKASI · ${D.selesai} SELESAI · ${D.belum} BELUM SELESAI`; const pw = Math.min(headW, ctx.measureText(pt).width + 28);
  sisWaRR(ctx, TX, 128, pw, 26, 13); ctx.fillStyle = 'rgba(255,214,107,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,214,107,.5)'; ctx.lineWidth = 1; ctx.stroke();
  sisWaTxt(ctx, pt, TX + pw / 2, 146, { size: 12.5, weight: 700, color: '#FFD66B', align: 'center', max: pw - 20 });
  if (dnt || pln) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5; sisWaRR(ctx, plateX, plateY, plateW, plateH, 18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    let lx = plateX + PP;
    if (dnt) { ctx.drawImage(dnt, lx, plateY + (plateH - dH) / 2, dW, dH); lx += dW + GAP; }
    if (dnt && pln) { ctx.fillStyle = 'rgba(20,33,61,.16)'; ctx.fillRect(lx, plateY + 16, 1, plateH - 32); lx += 1 + GAP; }
    if (pln) ctx.drawImage(pln, lx, plateY + (plateH - pH) / 2, pW, pH);
  }
  /* KPI 4 ubin */
  const rencCut = K.cutoff ? Math.round(K.cutoff.rencana) : null, fisik = Math.round(S.fisik);
  const tiles = [
    { l: 'TOTAL LOKASI', v: String(S.n), u: 'lokasi', f: `${D.kecs.length} kecamatan · PIC ${D.pics.join(', ') || '-'}`, c: C.primary },
    { l: 'SELESAI', v: String(D.selesai), u: `lokasi · ${D.pctSelesai}%`, f: `${S.selesai} SLO terbit · ${S.selesaiFisik} SLO dalam proses`, c: C.green },
    { l: 'BELUM SELESAI', v: String(D.belum), u: `lokasi · ${D.pctBelum}%`, f: `${S.progres} on progress · ${S.belum} belum mulai${S.overdue ? ` · ${S.overdue} lewat target` : ''}`, c: S.overdue ? C.red : C.orange },
    { l: 'PROGRES FISIK', v: `${fisik}%`, u: 'rata-rata', f: `${rencCut !== null ? `rencana ${rencCut}% · ` : ''}target ${konsWaTglPendek(K.target)}`, c: rencCut !== null && fisik < rencCut ? C.red : C.navy },
  ];
  const tw = (IW - 14 * 3) / 4;
  tiles.forEach((t, i) => {
    const x = PAD + i * (tw + 14); sisWaRR(ctx, x, yKpi, tw, kpiH, 16); ctx.fillStyle = '#F4F7FC'; ctx.fill();
    ctx.fillStyle = t.c; sisWaRR(ctx, x, yKpi, 6, kpiH, 3); ctx.fill();
    sisWaTxt(ctx, t.l, x + 20, yKpi + 30, { size: 12.5, weight: 700, color: C.muted });
    const vw = sisWaTxt(ctx, t.v, x + 20, yKpi + 72, { size: 36, weight: 800, color: C.text });
    sisWaTxt(ctx, t.u, x + 20 + vw + 8, yKpi + 72, { size: 15, weight: 600, color: C.muted, max: tw - 40 - vw });
    sisWaTxt(ctx, t.f, x + 20, yKpi + 98, { size: 12, weight: 500, color: C.muted, max: tw - 32 });
  });
  /* peta */
  sisWaTxt(ctx, 'PETA LOKASI KONSTRUKSI · PULAU SERAM', PAD, yMapT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'warna titik = status pekerjaan · angka = nomor lokasi di rincian', W - PAD, yMapT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  ctx.save(); sisWaRR(ctx, PAD, yMap, IW, mapH, 18); ctx.clip();
  if (mapCv) ctx.drawImage(mapCv, PAD, yMap, IW, mapH); else { ctx.fillStyle = '#F4F7FC'; ctx.fillRect(PAD, yMap, IW, mapH); sisWaTxt(ctx, 'Peta tidak dapat dipotret (ubin peta tidak termuat). Coba lagi saat koneksi stabil.', W / 2, yMap + mapH / 2 + 5, { size: 14, weight: 500, color: C.muted, align: 'center' }); }
  ctx.restore(); sisWaRR(ctx, PAD, yMap, IW, mapH, 18); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,33,61,.14)'; ctx.stroke();
  /* rekap material (kiri) + Kurva S (kanan) */
  const matW = 430, kurW = IW - matW - 20, kx = PAD + matW + 20;
  sisWaTxt(ctx, 'REKAP MATERIAL & PEKERJAAN', PAD, yMidT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'realisasi / rencana', PAD + matW, yMidT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  sisWaTxt(ctx, 'KURVA S · RENCANA VS REALISASI', kx, yMidT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, `M-0 ${konsWaTglPendek(K.mulai)} · target ${konsWaTglPendek(K.target)} (M-${K.n})`, W - PAD, yMidT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  sisWaRR(ctx, PAD, yMid, matW, midH, 16); ctx.fillStyle = '#F7F9FD'; ctx.fill();
  sisWaRR(ctx, kx, yMid, kurW, midH, 16); ctx.fillStyle = '#F7F9FD'; ctx.fill();
  const mrH = (midH - 24) / RDB_KITEMS.length;
  RDB_KITEMS.forEach((it, i) => {
    const m = S.mat[it.id]; const ry = yMid + 12 + i * mrH; const bx = PAD + 20, bw = matW - 40; const pct = Math.round(m.pct);
    sisWaTxt(ctx, it.label, bx, ry + 20, { size: 14, weight: 700, color: C.text });
    sisWaTxt(ctx, `${konsWaNum(m.realisasi, it.dec)} / ${konsWaNum(m.rencana, it.dec)} ${it.satuan}`, bx + bw, ry + 20, { size: 13, weight: 600, color: C.text, align: 'right' });
    sisWaRR(ctx, bx, ry + 30, bw, 10, 5); ctx.fillStyle = 'rgba(20,33,61,.08)'; ctx.fill();
    if (pct > 0) { sisWaRR(ctx, bx, ry + 30, Math.max(10, bw * Math.min(100, pct) / 100), 10, 5); ctx.fillStyle = pct >= 100 ? C.green : pct >= 50 ? C.primary : C.orange; ctx.fill(); }
    sisWaTxt(ctx, `${pct}%`, bx, ry + 54, { size: 12, weight: 700, color: pct >= 100 ? '#1F6A32' : pct >= 50 ? C.primary : C.orange });
    sisWaTxt(ctx, `${m.lokasiSelesai}/${m.lokasi} lokasi selesai`, bx + bw, ry + 54, { size: 11.5, weight: 500, color: C.muted, align: 'right' });
  });
  konsWaKurva(ctx, K, kx + 10, yMid + 10, kurW - 20, midH - 20);
  /* rincian per lokasi, dua kolom */
  sisWaTxt(ctx, 'RINCIAN PER LOKASI', PAD, yTblT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'per item: realisasi (atas) / rencana (bawah) · ✓ = item tuntas · Fisik = rata-rata progres item', W - PAD, yTblT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  const cw = (IW - 20) / 2, ITX = 196, ITW = 50, FX = cw - 12;
  cols.forEach((col, ci) => {
    const x = PAD + ci * (cw + 20); let cy = yTbl + 8;
    sisWaRR(ctx, x, yTbl, cw, tblH, 16); ctx.fillStyle = '#F7F9FD'; ctx.fill();
    sisWaTxt(ctx, 'LOKASI', x + 40, cy + 19, { size: 11.5, weight: 800, color: C.muted });
    RDB_KITEMS.forEach((it, i) => sisWaTxt(ctx, it.label.toUpperCase(), x + ITX + ITW * i + ITW / 2, cy + 19, { size: 11, weight: 800, color: C.muted, align: 'center' }));
    sisWaTxt(ctx, 'FISIK', x + FX, cy + 19, { size: 11.5, weight: 800, color: C.muted, align: 'right' });
    ctx.fillStyle = 'rgba(20,33,61,.16)'; ctx.fillRect(x + 14, cy + HH - 3, cw - 28, 1.5); cy += HH + 2;
    col.forEach(l => {
      const no = list.indexOf(l) + 1, col2 = konsWaWarna(l), pr = rdbKonstruksiProgress(l);
      ctx.beginPath(); ctx.arc(x + 24, cy + 19, 10, 0, Math.PI * 2); ctx.fillStyle = col2; ctx.fill();
      sisWaTxt(ctx, no, x + 24, cy + 23, { size: 10.5, weight: 800, color: '#fff', align: 'center' });
      sisWaTxt(ctx, `Dusun ${l.dusun}`, x + 40, cy + 16, { size: 12.5, weight: 700, color: C.text, max: ITX - 48 });
      sisWaTxt(ctx, `${l.desa} · ${l.kec}`, x + 40, cy + 31, { size: 10.5, weight: 500, color: C.muted, max: ITX - 48 });
      RDB_KITEMS.forEach((it, i) => {
        const v = l.item[it.id]; const p = rdbKonstruksiItemPct(v); const cxm = x + ITX + ITW * i + ITW / 2;
        if (!(v.rencana > 0) && !v.selesai) { sisWaTxt(ctx, '–', cxm, cy + 24, { size: 12, weight: 500, color: 'rgba(20,33,61,.3)', align: 'center' }); return; }
        const done = p !== null && p >= 100; const colr = done ? '#1F6A32' : p > 0 ? C.orange : C.muted;
        sisWaTxt(ctx, `${konsWaNum(v.realisasi, it.dec)}${done ? ' ✓' : ''}`, cxm, cy + 17, { size: 12, weight: 700, color: colr, align: 'center', max: ITW - 4 });
        sisWaTxt(ctx, `/ ${konsWaNum(v.rencana, it.dec)}`, cxm, cy + 31, { size: 10, weight: 500, color: C.muted, align: 'center', max: ITW - 4 });
      });
      const fz = Math.round(pr.fisik); sisWaTxt(ctx, `${fz}%`, x + FX, cy + 24, { size: 12.5, weight: 800, color: fz >= 100 ? '#1F6A32' : fz > 0 ? C.orange : C.muted, align: 'right' });
      ctx.fillStyle = 'rgba(20,33,61,.07)'; ctx.fillRect(x + 14, cy + RH - 1, cw - 28, 1); cy += RH;
    });
  });
  /* kaki (sama dengan laporan beban puncak) */
  ctx.fillStyle = '#F4F7FC'; ctx.fillRect(0, yFoot, W, H - yFoot); ctx.fillStyle = '#FFD66B'; ctx.fillRect(0, yFoot, W, 3);
  const fMid = yFoot + footH / 2;
  sisWaTxt(ctx, 'Sumber: Menu Lisdes – Progres Konstruksi Aplikasi MATA · data Lisdes Monitor UP3 Masohi', PAD, fMid - 4, { size: 13.5, weight: 600, color: C.text });
  sisWaTxt(ctx, `Dibuat otomatis oleh MATA · ${location.host} · ${new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, PAD, fMid + 18, { size: 13, weight: 500, color: C.muted });
  { let fx = W - PAD;
    if (wm) { const tag = 'Manajemen Aktivitas Terintegrasi & Aktual', ts = 6.8, bh = 36, bw = bh * wm.width / wm.height; ctx.font = `700 ${ts}px Inter, system-ui, sans-serif`; const tagW = ctx.measureText(tag).width;
      const blkW = Math.max(bw, tagW), bx = fx - blkW / 2 - bw / 2, by = fMid - (bh + 3 + ts) / 2;
      ctx.drawImage(wm, bx, by, bw, bh); sisWaTxt(ctx, tag, bx + bw / 2, by + bh + 3 + ts * .78, { size: ts, weight: 700, color: C.navy, align: 'center' }); fx -= blkW + 22;
      ctx.fillStyle = 'rgba(20,33,61,.14)'; ctx.fillRect(fx + 4, fMid - 18, 1, 36); fx -= 14; }
    if (pln) { const h2 = 30, w2 = h2 * pln.width / pln.height; fx -= w2; ctx.drawImage(pln, fx, fMid - h2 / 2, w2, h2); fx -= 18; }
    if (dnt) { const h2 = 24, w2 = h2 * dnt.width / dnt.height; fx -= w2; ctx.drawImage(dnt, fx, fMid - h2 / 2, w2, h2); }
  }
  return cv;
}

/* ---------- PDF satu halaman berisi kartu (JPEG kualitas tinggi, DCTDecode) tanpa pustaka ----------
   WhatsApp mengompresi foto (kecuali pengguna memilih HD tiap kali kirim), tetapi dokumen dikirim apa adanya,
   jadi kartu yang dibagikan sebagai PDF selalu tampil resolusi penuh. */
function waPdfFromCanvas(cv, title) {
  const b64 = cv.toDataURL('image/jpeg', .92).split(',')[1]; const bin = atob(b64); const img = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
  const W = cv.width, H = cv.height, pw = +(W / 2).toFixed(2), ph = +(H / 2).toFixed(2); const enc = new TextEncoder();
  const parts = []; let len = 0; const offs = []; const push = s => { const u = typeof s === 'string' ? enc.encode(s) : s; parts.push(u); len += u.length; };
  const pdfStr = s => String(s || '').replace(/[\\()]/g, m => '\\' + m).replace(/[^\x20-\x7e]/g, '');
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>`);
  offs[4] = len; push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`); push(img); push('\nendstream\nendobj\n');
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im1 Do Q`; obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(6, `<< /Title (${pdfStr(title)}) /Producer (MATA UP3 Masohi) /CreationDate (D:${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z) >>`);
  const xref = len; push(`xref\n0 7\n0000000000 65535 f \n${[1, 2, 3, 4, 5, 6].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
function waDownloadBlob(blob, name) { if (typeof AUDIT !== 'undefined') AUDIT.log('unduh', name); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

/* ---------- modal ---------- */
function konsWaOpen() {
  if (!rdbKonstruksiOk()) { toast('Data progres konstruksi belum termuat. Coba lagi sebentar.', true); return; }
  if (typeof AUDIT !== 'undefined') AUDIT.log('wa', 'Progres Konstruksi · buka');
  const lap0 = rdbKonstruksiLaporan(); const opt = { tgl: kValidT(lap0.tanggal) ? lap0.tanggal : kISO(new Date()), rinci: 'semua', status: false, sumber: false, mode: 'foto' };
  let D = konsWaData(opt.tgl), card = null, mapCv = null, busy = false, tmr = null;
  if (!D.list.length) { toast('Belum ada lokasi konstruksi untuk dilaporkan.', true); return; }
  const name = (suf, ext) => `Progres-Konstruksi-Lisdes-UP3-Masohi-${opt.tgl}${suf || ''}.${ext || 'png'}`;
  const judulPdf = () => `Laporan Progres Konstruksi Lisdes UP3 Masohi ${konsWaTgl(opt.tgl)}`;
  openModal(`
    <div class="modal-head"><div><h3>Laporan Progres Konstruksi · WhatsApp</h3><div class="sub">Kartu gambar + teks siap tempel untuk grup WA · ${esc(D.lap.program || 'Lisdes APBN 2026')} · ${D.S.n} lokasi · <span class="c-green">${D.selesai} selesai</span> · <span class="${D.S.overdue ? 'c-red' : 'c-orange'}">${D.belum} belum selesai</span></div></div><button class="btn btn-ghost btn-sm" type="button" id="kwClose" aria-label="Tutup">${icon('x')}</button></div>
    <div class="wa-opts"><label>Tanggal laporan <input id="kwTgl" class="input" type="date" value="${esc(opt.tgl)}"></label>
      <label>Rincian lokasi ${selectHtml('kwRinci', [{ v: 'semua', label: 'Semua lokasi' }, { v: 'belum', label: 'Hanya yang belum selesai' }, { v: 'tidak', label: 'Tanpa rincian' }], opt.rinci, 'select')}</label>
      <label class="wa-check"><input type="checkbox" id="kwStatus"> Rincian status di rekap</label>
      <label class="wa-check"><input type="checkbox" id="kwSumber"> Baris sumber MATA</label>
      <label>Bagikan sebagai ${selectHtml('kwMode', [{ v: 'foto', label: 'Foto PNG 2160 px (pilih HD di WA agar tidak dikompresi)' }, { v: 'pdf', label: 'Dokumen PDF · resolusi penuh tanpa kompresi' }], opt.mode, 'select')}</label>
      <button class="btn btn-ghost btn-sm" type="button" id="kwRedo" title="Susun ulang kartu & potret peta">${icon('refresh')} Susun ulang kartu</button></div>
    <div class="wa-grid">
      <div class="wa-prev"><div class="wa-img" id="kwImg"><div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu & memotret peta lokasi…</div></div>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="kwDl" disabled>${icon('download')} Unduh kartu PNG</button><button class="btn btn-outline btn-sm" type="button" id="kwDlPdf" disabled>${icon('download')} Unduh PDF</button><button class="btn btn-outline btn-sm" type="button" id="kwCopyImg" disabled>${icon('copy')} Salin gambar</button><button class="btn btn-outline btn-sm" type="button" id="kwDlMap" disabled>${icon('image')} Peta saja</button></div></div>
      <div class="wa-text"><textarea id="kwTxt" class="input" spellcheck="false" aria-label="Teks laporan WhatsApp"></textarea>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="kwCopy">${icon('copy')} Salin teks</button><button class="btn btn-primary btn-sm" type="button" id="kwShare">${icon('share')} Bagikan ke WhatsApp</button></div>
        <p class="small muted wa-help"><b>Di HP:</b> Bagikan ke WhatsApp → pilih grup → gambar terkirim dengan teks sebagai keterangan (bila WhatsApp tidak membawa teksnya, tempel dari Salin teks). <b>Di laptop:</b> Salin gambar lalu tempel (Ctrl+V) di kolom chat WhatsApp Web, Salin teks untuk keterangannya, atau unduh PNG dan lampirkan. <b>Kualitas:</b> kartu dirender 2160 px. WhatsApp mengompresi <i>foto</i> kecuali Anda memilih HD tiap kirim (atau mengubah pengaturan WA: Penyimpanan &amp; data → Kualitas unggahan media → <b>Kualitas HD</b>). Alternatif <b>Dokumen PDF</b> dikirim apa adanya sehingga selalu resolusi penuh, tetapi di grup tampil sebagai dokumen.</p></div>
    </div>`, root => {
    root.querySelector('.modal').classList.add('modal-wa');
    const q = id => root.querySelector('#' + id); const ta = q('kwTxt');
    const refreshText = () => { ta.value = konsWaText(D, opt); };
    refreshText(); q('kwClose').addEventListener('click', closeModal);
    const setBusy = b => { busy = b; ['kwDl', 'kwDlPdf', 'kwCopyImg', 'kwDlMap', 'kwShare'].forEach(id => { const el = q(id); if (el) el.disabled = b || (id === 'kwDlMap' && !mapCv) || (id === 'kwCopyImg' && !window.ClipboardItem); }); };
    const show = () => {
      if (!root.isConnected || !q('kwImg')) return;
      if (!card) { q('kwImg').innerHTML = '<div class="wa-loading c-red">Kartu gagal disusun. Coba Susun ulang.</div>'; setBusy(false); return; }
      const im = new Image(); im.alt = 'Kartu laporan progres konstruksi'; im.src = card.toDataURL('image/png'); im.title = 'Ketuk untuk melihat ukuran penuh'; im.style.cursor = 'zoom-in';
      im.addEventListener('click', async () => { const b = await sisWaBlob(card); if (!b) return; const u = URL.createObjectURL(b); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); });
      q('kwImg').innerHTML = ''; q('kwImg').appendChild(im); setBusy(false);
    };
    const build = async (ulangPeta) => {
      setBusy(true); const box = q('kwImg'); if (!box) return;
      box.innerHTML = `<div class="wa-loading"><span class="wa-spin"></span>${ulangPeta ? 'Menyusun kartu & memotret peta lokasi…' : 'Menyusun ulang kartu…'}</div>`;
      try { if (ulangPeta) mapCv = await konsWaMap(D, 1000, 480); card = await konsWaCard(D, opt, mapCv); } catch (e) { card = null; }
      if (ulangPeta && !mapCv && root.isConnected) toast('Peta tidak dapat dipotret; kartu dibuat tanpa peta.', true);
      show();
    };
    build(true);
    q('kwTgl').addEventListener('change', () => { const v = q('kwTgl').value; if (!kValidT(v)) return; opt.tgl = v; D = konsWaData(v); refreshText(); clearTimeout(tmr); tmr = setTimeout(() => { if (!busy) build(false); }, 400); });
    q('kwRinci').addEventListener('change', e => { opt.rinci = e.target.value; refreshText(); });
    q('kwStatus').addEventListener('change', e => { opt.status = e.target.checked; refreshText(); });
    q('kwSumber').addEventListener('change', e => { opt.sumber = e.target.checked; refreshText(); });
    q('kwMode').addEventListener('change', e => { opt.mode = e.target.value; });
    q('kwDlPdf').addEventListener('click', () => { if (card) { waDownloadBlob(waPdfFromCanvas(card, judulPdf()), name('', 'pdf')); toast('PDF resolusi penuh diunduh.'); } });
    q('kwRedo').addEventListener('click', () => { if (!busy) { D = konsWaData(opt.tgl); refreshText(); build(true); } });
    /* pembaruan dari server Lisdes Monitor tiba saat modal terbuka → data, tanggal laporan (bila belum diubah pengguna), kartu & teks disusun ulang */
    const sigRdb = () => { try { return JSON.stringify([rdbKonstruksiLaporan(), rdbKonstruksiList().map(l => [l.id, l.status, l.target, l.pic, l.item])]); } catch (e) { return String(Math.random()); } };
    let tglAuto = opt.tgl, sig0 = sigRdb(); const onRdb = () => { if (!q('kwImg')) { document.removeEventListener('lisdesrdb:update', onRdb); return; }
      const sg = sigRdb(); if (sg === sig0) return; sig0 = sg; // event juga dipicu health check/pull tanpa perubahan → abaikan
      const lap = rdbKonstruksiLaporan(); if (kValidT(lap.tanggal) && lap.tanggal !== tglAuto && q('kwTgl').value === tglAuto) { tglAuto = opt.tgl = lap.tanggal; q('kwTgl').value = lap.tanggal; }
      D = konsWaData(opt.tgl); refreshText(); clearTimeout(tmr); tmr = setTimeout(() => { if (!busy) build(true); }, 400); toast('Data progres konstruksi terbaru diterima; kartu & teks disusun ulang.'); };
    document.addEventListener('lisdesrdb:update', onRdb);
    q('kwDl').addEventListener('click', () => { if (card) { sisWaDownload(card, name()); toast('Kartu PNG diunduh.'); } });
    q('kwDlMap').addEventListener('click', () => { if (mapCv) { sisWaDownload(mapCv, name('-peta')); toast('Peta PNG diunduh.'); } });
    q('kwCopyImg').addEventListener('click', async () => { if (!card) return; try { const b = await sisWaBlob(card); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Gambar disalin. Tempel (Ctrl+V) di kolom chat WhatsApp.'); } catch (e) { toast('Browser menolak menyalin gambar; gunakan Unduh kartu PNG.', true); } });
    q('kwCopy').addEventListener('click', async () => { const ok = await sisWaCopyText(ta.value); toast(ok ? 'Teks laporan disalin.' : 'Gagal menyalin; pilih teks lalu salin manual.', !ok); });
    q('kwShare').addEventListener('click', async () => {
      if (typeof AUDIT !== 'undefined') AUDIT.log('wa', 'Progres Konstruksi · bagikan');
      const text = ta.value; const title = judulPdf(); const pdf = opt.mode === 'pdf';
      let file = null; if (card) { try { file = pdf ? new File([waPdfFromCanvas(card, title)], name('', 'pdf'), { type: 'application/pdf' }) : new File([await sisWaBlob(card)], name(), { type: 'image/png' }); } catch (e) { file = null; } }
      if (file && navigator.canShare) {
        try { if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      await sisWaCopyText(text); if (file) waDownloadBlob(file, file.name);
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      toast(`Teks disalin & kartu ${pdf ? 'PDF' : 'PNG'} diunduh. Lampirkan ${pdf ? 'sebagai dokumen' : 'kartunya'} di WhatsApp.`);
    });
  });
}
