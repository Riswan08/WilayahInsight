/* Laporan Beban Puncak Malam untuk grup WhatsApp.
   Menyusun (1) teks siap tempel dengan format WA (*tebal*, _miring_) dan (2) kartu gambar PNG 1080px
   berisi ringkasan UP3, potret peta sistem kelistrikan (ubin OpenStreetMap + titik status), sistem yang
   perlu perhatian, rincian per sistem, dan catatan. Data diambil dari neraca daya tanggal yang sedang
   dipilih di modul Sistem (SIS.ui.neracaTgl) sehingga selalu mengikuti data terbaru. */
const SIS_WA_TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const SIS_WA_EM = { Aman: '🟢', Siaga: '🟡', Defisit: '🔴' };
const sisWaColor = st => st === 'Defisit' ? C.red : st === 'Siaga' ? C.orange : C.green;
const sisWaNama = s => String(s || '').replace(/^PLT(MG|D|S|U|M)\s*/i, '').replace(/\s*\(.*\)\s*$/, '').replace(/\/.*$/, '').trim();
const sisWaHari = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '–';
const sisWaD2 = v => v == null ? '–' : fmt.dec(v, 2);
const sisWaTglPendek = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '–';

/* ---------- data ---------- */
function sisWaData() {
  const datesN = sisDates('neraca', sisCurMonth());
  const tglN = SIS.ui.neracaTgl && datesN.includes(SIS.ui.neracaTgl) ? SIS.ui.neracaTgl : datesN[datesN.length - 1];
  const N = sisNeraca(tglN), S = sisNeracaSummary(N);
  const rows = N.rows.map(r => ({ ...r }));
  const P = N.prev ? sisNeracaSummary(sisNeraca(N.prev)) : null;
  const snap = SIS.data.neraca.find(x => x.tgl === N.tgl) || {};
  const margin = sisMargin;
  const risky = sisRiskyRows(rows); // aturan bersama: hanya status Siaga/Defisit
  return { N, S, P, rows, risky, snap, margin };
}
/* titik peta: koordinat dari dokumen profil, angka dari neraca (padanan nama seperti peta modul Sistem) */
function sisWaPoints(D) {
  if (typeof PROFIL === 'undefined' || !PROFIL.sistemKoor) return [];
  const norm = s => String(s).toUpperCase().replace(/[^A-Z]/g, ''), strip = k => k.replace('PLTD', '').replace('PLTMG', '').slice(0, 6);
  const byKey = new Map(D.rows.map(r => [norm(r.sistem), r]));
  return Object.entries(PROFIL.sistemKoor).map(([n, s]) => {
    const key = norm(n);
    const r = byKey.get(key) || [...byKey.values()].find(x => { const a = norm(x.sistem); return a.includes(strip(key)) || key.includes(strip(a)); }) || { sistem: n, status: s.st, dp: s.dp, dm: s.dm, bp: s.bp, cad: +(s.dm - s.bp).toFixed(2), dok: true };
    return { c: s.c, ulp: s.ulp, sistem: r.sistem || n, nama: sisWaNama(r.sistem || n), status: r.status, dm: r.dm || 0, bp: r.bp || 0, cad: r.cad || 0, color: sisWaColor(r.status) };
  }).sort((a, b) => b.dm - a.dm);
}

/* ---------- teks WhatsApp ---------- */
function sisWaText(D, opt) {
  const { N, S, P, rows, risky, snap } = D; const d2 = sisWaD2; const L = [];
  L.push('⚡ *LAPORAN BEBAN PUNCAK MALAM*', '🏢 *PLN UP3 MASOHI*', `📅 ${sisWaHari(N.tgl)}${opt.jam ? ' · ⏰ ' + opt.jam : ''}`, '');
  L.push('📊 *RINGKASAN SISTEM UP3 MASOHI*');
  L.push(`▫️ Daya Mampu : *${d2(S.dm)} MW* (DP ${d2(S.dp)} MW)`);
  const dBp = P ? S.bp - P.bp : null;
  L.push(`▫️ Beban Puncak : *${d2(S.bp)} MW* · ${fmt.pct(S.bebanPct, 0)} dari DM${dBp != null ? ` · ${dBp >= 0 ? '▲' : '▼'} ${d2(Math.abs(dBp))} MW vs ${sisTglLabel(N.prev)}` : ''}`);
  L.push(`▫️ Cadangan : *${d2(S.cad)} MW*`);
  L.push(`▫️ Sistem : ${S.n} · 🟢 ${S.Aman} Normal · 🟡 ${S.Siaga} Siaga · 🔴 ${S.Defisit} Defisit`, '');
  if (risky.length) {
    L.push('⚠️ *PERLU PERHATIAN*');
    risky.forEach(r => L.push(`${SIS_WA_EM[r.status] || '⚪'} ${r.sistem} (ULP ${r.ulp}): BP ${d2(r.bp)} / DM ${d2(r.dm)} MW · CAD ${d2(r.cad)} (${fmt.pct(D.margin(r) || 0, 0)})`));
    L.push('');
  } else L.push('✅ Semua sistem normal dengan cadangan memadai.', '');
  if (opt.semua) {
    L.push('🗺️ *PER SISTEM* · DP / DM / BP (MW) · CAD');
    S.ulp.forEach(u => {
      L.push(`*ULP ${u.ulp}* · ${d2(u.dp)} / ${d2(u.dm)} / ${d2(u.bp)} · ${d2(u.cad)}`);
      rows.filter(r => r.ulp === u.ulp).forEach(r => L.push(`${SIS_WA_EM[r.status] || '⚪'} ${r.sistem} · ${d2(r.dp)} / ${d2(r.dm)} / ${d2(r.bp)} · ${r.cad < 0 ? '−' : ''}${d2(Math.abs(r.cad || 0))}`));
    });
    L.push('');
  }
  if (snap.catatan) L.push('📝 *Catatan:* ' + String(snap.catatan).trim(), '');
  L.push('_Sumber: Menu Sistem – Neraca Daya 2026 Aplikasi MATA_', `_Dibuat otomatis oleh MATA UP3 Masohi · ${location.origin}${location.pathname}#/sistem_`);
  return L.join('\n');
}

/* ---------- kanvas: helper ---------- */
const sisWaRR = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
function sisWaTxt(ctx, s, x, y, o = {}) {
  ctx.font = `${o.weight || 500} ${o.size || 16}px Inter, system-ui, sans-serif`; ctx.fillStyle = o.color || C.text; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
  let t = String(s == null ? '' : s);
  if (o.max && ctx.measureText(t).width > o.max) { while (t.length > 1 && ctx.measureText(t + '…').width > o.max) t = t.slice(0, -1); t += '…'; }
  ctx.fillText(t, x, y); return ctx.measureText(t).width;
}
function sisWaWrap(ctx, s, maxW, font) { ctx.font = font; const out = []; String(s).split(/\n/).forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; }
const sisWaBrand = () => Promise.all([sisWaImg('img/brand/mata-app-icon.png'), sisWaImg('img/brand/pln-wide.png'), sisWaImg('img/brand/danantara.png'), sisWaImg('img/brand/mata-wordmark-v2.png')]).then(([logo, pln, dnt, wm]) => ({ logo, pln, dnt, wm }));
const sisWaImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

/* ---------- kanvas: potret peta (ubin OSM + titik status + label) ---------- */
const SIS_WA_SCALE = 2; // kartu & peta dirender 2× (2160 px) agar tetap tajam setelah dikompresi WhatsApp
function sisWaMap(D, w, h, S) {
  S = S || SIS_WA_SCALE; const SW = w * S, SH = h * S; // peta Leaflet dibuat sebesar SW×SH (zoom lebih dalam → ubin asli, tidak diperbesar)
  return new Promise(resolve => {
    const pts = sisWaPoints(D);
    if (typeof L === 'undefined' || !pts.length) return resolve(null);
    const div = document.createElement('div'); div.style.cssText = `position:fixed;left:-${SW + 200}px;top:0;width:${SW}px;height:${SH}px;z-index:-1;pointer-events:none`;
    document.body.appendChild(div);
    const map = L.map(div, { zoomControl: false, attributionControl: false, zoomSnap: .25, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false });
    const tiles = L.tileLayer(SIS_WA_TILE, { maxZoom: 19, crossOrigin: 'anonymous' }).addTo(map);
    map.fitBounds(L.latLngBounds(pts.map(p => p.c)).pad(0.1));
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
      /* titik sistem (besar dulu agar label kecil tidak tertutup) */
      const P = pts.map(p => { const q = map.latLngToContainerPoint(p.c); return { ...p, x: q.x / S, y: q.y / S, r: Math.max(7, Math.min(22, Math.sqrt(p.dm || 1) * 4.2)) }; });
      P.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y + 1.5, p.r + 1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,40,.25)'; ctx.fill(); });
      P.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke(); });
      /* label: nama sistem saja dengan garis penunjuk; semua sistem diberi label, posisi dicari melingkar
         (8–16 arah × beberapa jarak) agar tidak menutup label atau titik lain */
      const used = P.map(p => ({ x: p.x - p.r - 2, y: p.y - p.r - 2, w: p.r * 2 + 4, h: p.r * 2 + 4 }));
      const hit = a => used.some(b => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) || a.x < 4 || a.y < 44 || a.x + a.w > w - 4 || a.y + a.h > h - 48;
      const LF = '600 12px Inter, system-ui, sans-serif'; ctx.font = LF; const th = 20;
      const labels = [];
      P.forEach(p => {
        const t = p.nama; const tw = ctx.measureText(t).width + 14;
        const angles = [0, 180, -40, 40, -140, 140, -90, 90, -20, 20, -65, 65, -115, 115, -160, 160];
        let box = null;
        outer: for (const d of [p.r + 7, p.r + 22, p.r + 40, p.r + 60, p.r + 84]) {
          for (const ang of angles) {
            const a = ang * Math.PI / 180, ax = p.x + Math.cos(a) * d, ay = p.y + Math.sin(a) * d, cx = Math.cos(a), cy = Math.sin(a);
            const bx = cx > .35 ? ax : cx < -.35 ? ax - tw : ax - tw / 2, by = cy > .35 ? ay : cy < -.35 ? ay - th : ay - th / 2;
            const c = { x: bx, y: by, w: tw, h: th, ax, ay };
            if (!hit(c)) { box = c; break outer; }
          }
        }
        if (!box) return; used.push(box); labels.push({ p, box, t });
      });
      /* garis penunjuk dulu (di bawah pil), dari tepi titik ke titik sentuh pil */
      labels.forEach(({ p, box }) => {
        const dx = box.ax - p.x, dy = box.ay - p.y, L2 = Math.hypot(dx, dy) || 1; if (L2 <= p.r + 3) return;
        ctx.beginPath(); ctx.moveTo(p.x + dx / L2 * (p.r + 1), p.y + dy / L2 * (p.r + 1)); ctx.lineTo(box.ax, box.ay);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#2B3A55'; ctx.stroke();
        ctx.beginPath(); ctx.arc(box.ax, box.ay, 2, 0, Math.PI * 2); ctx.fillStyle = '#2B3A55'; ctx.fill();
      });
      labels.forEach(({ p, box, t }) => {
        sisWaRR(ctx, box.x, box.y, box.w, box.h, 10); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = hexA(p.color, .9); ctx.stroke();
        sisWaTxt(ctx, t, box.x + box.w / 2, box.y + th / 2 + 4.2, { size: 12, weight: 600, color: C.text, align: 'center' });
      });
      /* keterangan kiri-bawah + atribusi OSM kanan-bawah (wajib lisensi) */
      const lg = [['Normal', C.green], ['Siaga', C.orange], ['Defisit', C.red]]; let lx = 14; const ly = h - 36;
      sisWaRR(ctx, 8, ly - 8, 352, 32, 10); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill();
      lg.forEach(([n, col]) => { ctx.beginPath(); ctx.arc(lx + 8, ly + 8, 6, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); lx += 20; lx += sisWaTxt(ctx, n, lx, ly + 12.5, { size: 12.5, weight: 600 }) + 14; });
      sisWaTxt(ctx, '· ukuran titik = daya mampu', lx - 4, ly + 12.5, { size: 12, weight: 500, color: C.muted });
      ctx.font = '500 11px Inter, system-ui, sans-serif'; const at = '© OpenStreetMap contributors'; const aw = ctx.measureText(at).width + 14;
      sisWaRR(ctx, w - aw - 8, h - 26, aw, 18, 6); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(); sisWaTxt(ctx, at, w - 15, h - 13, { size: 11, weight: 500, color: '#3B4A63', align: 'right' });
      /* judul kiri-atas */
      const tt = `Neraca daya ${sisTglLabel(D.N.tgl)} · ${D.S.n} sistem`; ctx.font = '700 13px Inter, system-ui, sans-serif'; const ttw = ctx.measureText(tt).width + 24;
      sisWaRR(ctx, 10, 10, ttw, 30, 10); ctx.fillStyle = 'rgba(22,58,122,.92)'; ctx.fill(); sisWaTxt(ctx, tt, 22, 30, { size: 13, weight: 700, color: '#fff' });
      return cv;
    };
    const finish = () => { if (done) return; done = true; let cv = null; try { cv = draw(); } catch (e) { cv = null; } try { map.remove(); } catch (e) { /* abaikan */ } div.remove(); resolve(cv); };
    tiles.on('load', () => setTimeout(finish, 250));
    setTimeout(finish, 9000);
  });
}

/* ---------- kanvas: kartu laporan ---------- */
async function sisWaCard(D, opt, mapCv) {
  const { N, S, P, rows, risky, snap } = D; const d2 = sisWaD2;
  try { await document.fonts.ready; await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 16px Inter`))); } catch (e) { /* font sistem */ }
  const [logo, pln, dnt, wm] = await Promise.all([sisWaImg('img/brand/mata-app-icon.png'), sisWaImg('img/brand/pln-wide.png'), sisWaImg('img/brand/danantara.png'), sisWaImg('img/brand/mata-wordmark-v2.png')]);
  const W = 1080, PAD = 40, IW = W - PAD * 2, mapH = mapCv ? 480 : 120;
  /* susunan baris tabel dua kolom */
  const items = []; S.ulp.forEach(u => { items.push({ t: 'ulp', u }); rows.filter(r => r.ulp === u.ulp).forEach(r => items.push({ t: 'row', r })); });
  let split = Math.ceil(items.length / 2); if (items[split] && items[split].t === 'row' && items[split - 1] && items[split - 1].t === 'ulp') split -= 1;
  const cols = [items.slice(0, split), items.slice(split)]; const RH = 30, UH = 34;
  const HH = 30; const colH = c => c.reduce((a, it) => a + (it.t === 'ulp' ? UH : RH), 0); const tblH = Math.max(colH(cols[0]), colH(cols[1])) + HH + 16;
  const riskN = Math.min(risky.length, 4); const riskH = risky.length ? 50 + riskN * 28 + (risky.length > riskN ? 24 : 0) : 56;
  const cv0 = document.createElement('canvas'); const ctx0 = cv0.getContext('2d');
  const noteLines = snap.catatan ? sisWaWrap(ctx0, 'Catatan: ' + String(snap.catatan).trim(), IW - 48, '500 15px Inter, system-ui, sans-serif').slice(0, 4) : [];
  const noteH = noteLines.length ? 28 + noteLines.length * 22 + 20 : 0;
  let y = 0; const yHead = 176, yKpi = yHead + 26, kpiH = 118, yMapT = yKpi + kpiH + 30, yMap = yMapT + 30, yRiskT = yMap + mapH + 30, yRisk = yRiskT + 28, yTblT = yRisk + riskH + 30, yTbl = yTblT + 30, yNote = yTbl + tblH + 18, yFoot = yNote + noteH + 10, footH = 100, H = yFoot + footH;
  const S2 = SIS_WA_SCALE; const cv = document.createElement('canvas'); cv.width = W * S2; cv.height = H * S2; const ctx = cv.getContext('2d'); ctx.scale(S2, S2); // piksel 2×, koordinat logis 1080
  ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  sisWaDrawHead(ctx, W, PAD, yHead, { logo, pln, dnt }, { title: 'LAPORAN BEBAN PUNCAK MALAM', sub: `PLN UP3 Masohi · ${sisWaHari(N.tgl)}${opt.jam ? ' · ' + opt.jam : ''}`, pill: `NERACA DAYA SISTEM · ${S.n} SISTEM PEMBANGKIT` });
  /* KPI 4 ubin */
  const tiles = [
    { l: 'DAYA MAMPU (DM)', v: d2(S.dm), u: 'MW', f: `Daya Pasang (DP) ${d2(S.dp)} MW`, c: C.primary },
    { l: 'BEBAN PUNCAK (BP)', v: d2(S.bp), u: 'MW', f: `${fmt.pct(S.bebanPct, 0)} dari DM${P ? ` · ${S.bp - P.bp >= 0 ? '▲' : '▼'} ${d2(Math.abs(S.bp - P.bp))} vs ${sisWaTglPendek(N.prev)}` : ''}`, c: S.bebanPct > 90 ? C.red : S.bebanPct > 75 ? C.orange : C.navy },
    { l: 'CADANGAN (CAD)', v: d2(S.cad), u: 'MW', f: 'CAD = DM − BP', c: S.cad > 0 ? C.green : C.red },
    { l: 'STATUS SISTEM', v: `${S.Aman}/${S.n}`, u: 'normal', f: null, c: S.Defisit ? C.red : S.Siaga ? C.orange : C.green },
  ];
  const tw = (IW - 14 * 3) / 4;
  tiles.forEach((t, i) => {
    const x = PAD + i * (tw + 14); sisWaRR(ctx, x, yKpi, tw, kpiH, 16); ctx.fillStyle = '#F4F7FC'; ctx.fill();
    ctx.fillStyle = t.c; sisWaRR(ctx, x, yKpi, 6, kpiH, 3); ctx.fill();
    sisWaTxt(ctx, t.l, x + 20, yKpi + 30, { size: 12.5, weight: 700, color: C.muted });
    const vw = sisWaTxt(ctx, t.v, x + 20, yKpi + 72, { size: 36, weight: 800, color: C.text });
    sisWaTxt(ctx, t.u, x + 20 + vw + 8, yKpi + 72, { size: 15, weight: 600, color: C.muted });
    if (t.f) sisWaTxt(ctx, t.f, x + 20, yKpi + 98, { size: 12, weight: 500, color: C.muted, max: tw - 32 });
    else { // rincian status: kecilkan huruf & jarak sampai muat di dalam ubin
      const parts = [[S.Aman, C.green, 'normal'], [S.Siaga, C.orange, 'siaga'], [S.Defisit, C.red, 'defisit']]; const maxW = tw - 34; let sz = 12.5, gap = 12;
      const need = () => { ctx.font = `600 ${sz}px Inter, system-ui, sans-serif`; return parts.reduce((a, [n, , lab]) => a + 13 + ctx.measureText(`${n} ${lab}`).width, 0) + gap * 2; };
      while (need() > maxW && sz > 10) { sz -= .5; gap = Math.max(8, gap - 1); }
      let lx = x + 18; parts.forEach(([n, col, lab]) => { ctx.beginPath(); ctx.arc(lx + 4.5, yKpi + 94, 4.5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); lx += 13; lx += sisWaTxt(ctx, `${n} ${lab}`, lx, yKpi + 98, { size: sz, weight: 600, color: C.text }) + gap; });
    }
  });
  /* peta */
  sisWaTxt(ctx, 'PETA SISTEM KELISTRIKAN · PULAU SERAM & SEKITARNYA', PAD, yMapT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'warna titik = status neraca · ukuran = daya mampu', W - PAD, yMapT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  ctx.save(); sisWaRR(ctx, PAD, yMap, IW, mapH, 18); ctx.clip();
  if (mapCv) ctx.drawImage(mapCv, PAD, yMap, IW, mapH); else { ctx.fillStyle = '#F4F7FC'; ctx.fillRect(PAD, yMap, IW, mapH); sisWaTxt(ctx, 'Peta tidak dapat dipotret (ubin peta tidak termuat). Coba lagi saat koneksi stabil.', W / 2, yMap + mapH / 2 + 5, { size: 14, weight: 500, color: C.muted, align: 'center' }); }
  ctx.restore(); sisWaRR(ctx, PAD, yMap, IW, mapH, 18); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,33,61,.14)'; ctx.stroke();
  /* perlu perhatian */
  sisWaTxt(ctx, 'PERLU PERHATIAN', PAD, yRiskT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'sistem berstatus siaga / defisit menurut neraca', W - PAD, yRiskT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  const worst = risky[0]; const rc = worst ? sisWaColor(worst.status === 'Aman' ? 'Siaga' : worst.status) : C.green;
  sisWaRR(ctx, PAD, yRisk, IW, riskH, 16); ctx.fillStyle = hexA(rc, .09); ctx.fill(); ctx.strokeStyle = hexA(rc, .35); ctx.lineWidth = 1; ctx.stroke();
  if (!risky.length) { ctx.beginPath(); ctx.arc(PAD + 30, yRisk + 28, 9, 0, Math.PI * 2); ctx.fillStyle = C.green; ctx.fill(); sisWaTxt(ctx, 'Semua sistem normal dengan cadangan memadai.', PAD + 50, yRisk + 34, { size: 16, weight: 700, color: '#1F6A32' }); }
  else risky.slice(0, riskN).forEach((r, i) => {
    const ry = yRisk + 22 + i * 28; const col = sisWaColor(r.status === 'Aman' ? 'Siaga' : r.status);
    ctx.beginPath(); ctx.arc(PAD + 28, ry + 6, 7, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    sisWaTxt(ctx, `${r.sistem} · ULP ${r.ulp}`, PAD + 46, ry + 12, { size: 15.5, weight: 700, color: C.text, max: 470 });
    sisWaTxt(ctx, `BP ${d2(r.bp)} / DM ${d2(r.dm)} MW`, PAD + 560, ry + 12, { size: 14.5, weight: 500, color: C.text });
    sisWaTxt(ctx, `CAD ${d2(r.cad)} MW (${fmt.pct(D.margin(r) || 0, 0)})`, W - PAD - 22, ry + 12, { size: 14.5, weight: 700, color: col, align: 'right' });
  });
  if (risky.length > riskN) sisWaTxt(ctx, `+${risky.length - riskN} sistem lain · lihat rincian di bawah`, PAD + 46, yRisk + 22 + riskN * 28 + 10, { size: 13, weight: 500, color: C.muted });
  /* rincian per sistem, dua kolom */
  sisWaTxt(ctx, 'RINCIAN PER SISTEM', PAD, yTblT + 10, { size: 13, weight: 800, color: C.muted });
  sisWaTxt(ctx, 'DP = daya pasang · DM = daya mampu · BP = beban puncak · CAD = DM − BP (MW)', W - PAD, yTblT + 10, { size: 12.5, weight: 500, color: C.muted, align: 'right' });
  const cw = (IW - 20) / 2, CX = [cw - 190, cw - 132, cw - 74, cw - 16]; // tepi kanan kolom DP, DM, BP, CAD
  cols.forEach((col, ci) => {
    const x = PAD + ci * (cw + 20); let cy = yTbl;
    sisWaRR(ctx, x, yTbl, cw, tblH, 16); ctx.fillStyle = '#F7F9FD'; ctx.fill(); cy += 8;
    /* judul kolom */
    sisWaTxt(ctx, 'SISTEM', x + 38, cy + 19, { size: 11.5, weight: 800, color: C.muted });
    ['DP', 'DM', 'BP', 'CAD'].forEach((hd, i) => sisWaTxt(ctx, hd, x + CX[i], cy + 19, { size: 11.5, weight: 800, color: C.muted, align: 'right' }));
    ctx.fillStyle = 'rgba(20,33,61,.16)'; ctx.fillRect(x + 14, cy + HH - 3, cw - 28, 1.5); cy += HH;
    col.forEach(it => {
      if (it.t === 'ulp') { sisWaRR(ctx, x + 8, cy + 3, cw - 16, UH - 6, 9); ctx.fillStyle = '#E6EEFB'; ctx.fill(); sisWaTxt(ctx, `ULP ${it.u.ulp}`, x + 20, cy + 23, { size: 13.5, weight: 800, color: C.navy }); [it.u.dp, it.u.dm, it.u.bp, it.u.cad].forEach((v, i) => sisWaTxt(ctx, d2(v), x + CX[i], cy + 23, { size: 12.5, weight: 700, color: C.navy, align: 'right' })); cy += UH; return; }
      const r = it.r; const col2 = sisWaColor(r.status);
      ctx.beginPath(); ctx.arc(x + 24, cy + 15, 6, 0, Math.PI * 2); ctx.fillStyle = col2; ctx.fill();
      sisWaTxt(ctx, r.sistem, x + 38, cy + 20, { size: 13.5, weight: 600, color: C.text, max: CX[0] - 58 - 38 });
      [r.dp, r.dm].forEach((v, i) => sisWaTxt(ctx, d2(v), x + CX[i], cy + 20, { size: 13, weight: 500, color: C.text, align: 'right' }));
      sisWaTxt(ctx, d2(r.bp), x + CX[2], cy + 20, { size: 13, weight: 700, color: C.text, align: 'right' });
      sisWaTxt(ctx, r.cad < 0 ? `−${d2(Math.abs(r.cad))}` : d2(r.cad), x + CX[3], cy + 20, { size: 13, weight: 700, color: r.cad < 0 ? C.red : r.status === 'Siaga' ? C.orange : '#1F6A32', align: 'right' });
      ctx.fillStyle = 'rgba(20,33,61,.07)'; ctx.fillRect(x + 14, cy + RH - 1, cw - 28, 1); cy += RH;
    });
  });
  /* catatan */
  if (noteLines.length) { sisWaRR(ctx, PAD, yNote, IW, noteH, 14); ctx.fillStyle = '#FFF8E6'; ctx.fill(); ctx.strokeStyle = 'rgba(224,163,18,.35)'; ctx.stroke(); noteLines.forEach((ln, i) => sisWaTxt(ctx, ln, PAD + 24, yNote + 32 + i * 22, { size: 15, weight: i ? 500 : 600, color: '#5B4300' })); }
  sisWaDrawFoot(ctx, W, PAD, yFoot, footH, H, { pln, dnt, wm }, 'Sumber: Menu Sistem – Neraca Daya 2026 Aplikasi MATA');
  return cv;
}

/* ---------- kanvas: kepala & kaki bersama (dipakai laporan Beban Puncak dan HOP BBM) ---------- */
/* kepala: pita navy, ikon aplikasi MATA, judul, pelat putih berisi logo Danantara + PLN sejajar */
function sisWaDrawHead(ctx, W, PAD, yHead, img, o) {
  const { logo, pln, dnt } = img;
  const g = ctx.createLinearGradient(0, 0, W, yHead); g.addColorStop(0, '#0B1B3A'); g.addColorStop(1, '#163A7A'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, yHead);
  ctx.fillStyle = '#FFD66B'; ctx.fillRect(0, yHead - 5, W, 5);
  const LS = 108, LX = PAD, LY = (yHead - 5 - LS) / 2; // ikon MATA (kotak, sudut membulat) dengan bayangan lembut
  if (logo) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; sisWaRR(ctx, LX, LY, LS, LS, LS * .22); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); ctx.save(); sisWaRR(ctx, LX, LY, LS, LS, LS * .22); ctx.clip(); ctx.drawImage(logo, LX, LY, LS, LS); ctx.restore(); }
  const TX = LX + LS + 24;
  sisWaTxt(ctx, o.title, TX, 79, { size: 30, weight: 800, color: '#fff' });
  sisWaTxt(ctx, o.sub, TX, 112, { size: 18, weight: 500, color: 'rgba(255,255,255,.86)' });
  ctx.font = '700 12.5px Inter, system-ui, sans-serif'; const pw = ctx.measureText(o.pill).width + 28;
  sisWaRR(ctx, TX, 128, pw, 26, 13); ctx.fillStyle = 'rgba(255,214,107,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,214,107,.5)'; ctx.lineWidth = 1; ctx.stroke();
  sisWaTxt(ctx, o.pill, TX + pw / 2, 146, { size: 12.5, weight: 700, color: '#FFD66B', align: 'center' });
  /* pelat logo mitra: Danantara (kiri) dan PLN (kanan), dipisah garis tipis, latar putih agar logo hitam/biru terbaca */
  const dH = 34, dW = dnt ? dH * dnt.width / dnt.height : 0, pH = 40, pW = pln ? pH * pln.width / pln.height : 0, PP = 16, GAP = 16;
  const plateW = PP + dW + (dnt && pln ? GAP * 2 + 1 : 0) + pW + PP, plateH = 76, plateX = W - PAD - plateW, plateY = (yHead - 5 - plateH) / 2;
  if (dnt || pln) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5; sisWaRR(ctx, plateX, plateY, plateW, plateH, 18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    let lx = plateX + PP;
    if (dnt) { ctx.drawImage(dnt, lx, plateY + (plateH - dH) / 2, dW, dH); lx += dW + GAP; }
    if (dnt && pln) { ctx.fillStyle = 'rgba(20,33,61,.16)'; ctx.fillRect(lx, plateY + 16, 1, plateH - 32); lx += 1 + GAP; }
    if (pln) ctx.drawImage(pln, lx, plateY + (plateH - pH) / 2, pW, pH);
  }
}
/* kaki: sumber + cap waktu di kiri; logo MATA, PLN, Danantara di kanan */
function sisWaDrawFoot(ctx, W, PAD, yFoot, footH, H, img, src) {
  const { pln, dnt, wm } = img;
  ctx.fillStyle = '#F4F7FC'; ctx.fillRect(0, yFoot, W, H - yFoot); ctx.fillStyle = '#FFD66B'; ctx.fillRect(0, yFoot, W, 3);
  const fMid = yFoot + footH / 2;
  sisWaTxt(ctx, src, PAD, fMid - 4, { size: 13.5, weight: 600, color: C.text });
  sisWaTxt(ctx, `Dibuat otomatis oleh MATA · ${location.host} · ${new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, PAD, fMid + 18, { size: 13, weight: 500, color: C.muted });
  let fx = W - PAD; // kaki kanan: logo horizontal MATA (wordmark + tagline), lalu PLN dan Danantara di kirinya
  if (wm) { const tag = 'Manajemen Aktivitas Terintegrasi & Aktual', ts = 6.8, bh = 36, bw = bh * wm.width / wm.height; ctx.font = `700 ${ts}px Inter, system-ui, sans-serif`; const tagW = ctx.measureText(tag).width;
    const blkW = Math.max(bw, tagW), bx = fx - blkW / 2 - bw / 2, by = fMid - (bh + 3 + ts) / 2;
    ctx.drawImage(wm, bx, by, bw, bh); sisWaTxt(ctx, tag, bx + bw / 2, by + bh + 3 + ts * .78, { size: ts, weight: 700, color: C.navy, align: 'center' }); fx -= blkW + 22;
    ctx.fillStyle = 'rgba(20,33,61,.14)'; ctx.fillRect(fx + 4, fMid - 18, 1, 36); fx -= 14; }
  if (pln) { const h2 = 30, w2 = h2 * pln.width / pln.height; fx -= w2; ctx.drawImage(pln, fx, fMid - h2 / 2, w2, h2); fx -= 18; }
  if (dnt) { const h2 = 24, w2 = h2 * dnt.width / dnt.height; fx -= w2; ctx.drawImage(dnt, fx, fMid - h2 / 2, w2, h2); }
}

/* ---------- modal ---------- */
const sisWaBlob = cv => new Promise(r => cv.toBlob(r, 'image/png'));
function sisWaDownload(cv, name) { if (typeof AUDIT !== 'undefined') AUDIT.log('unduh', name); const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
async function sisWaCopyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand && document.execCommand('copy'); ta.remove(); return !!ok; } }
function sisWaOpen() {
  let D = sisWaData(); if (!D.N.tgl || !D.rows.length) { toast('Belum ada data neraca daya untuk dilaporkan.', true); return; }
  if (SIS.live.status === 'loading') toast('Data Google Sheets masih dimuat; kartu memakai data tersimpan terakhir. Buka ulang Laporan WA setelah selesai.', true);
  if (typeof AUDIT !== 'undefined') AUDIT.log('wa', `Beban Puncak ${D.N.tgl} · buka`);
  const opt = { jam: '19.00 WIT', semua: true }; const stamp = D.N.tgl; let card = null, mapCv = null, busy = false;
  const name = suf => `Beban-Puncak-UP3-Masohi-${stamp}${suf || ''}.png`;
  openModal(`
    <div class="modal-head"><div><h3>Laporan Beban Puncak · WhatsApp</h3><div class="sub">Kartu gambar + teks siap tempel untuk grup WA · neraca daya <b>${esc(sisTglLabel(D.N.tgl))}</b> · ${D.S.n} sistem · ${D.S.Siaga + D.S.Defisit ? `<span class="c-red">${D.S.Siaga} siaga · ${D.S.Defisit} defisit</span>` : '<span class="c-green">semua normal</span>'}</div></div><button class="btn btn-ghost btn-sm" type="button" id="waClose" aria-label="Tutup">${icon('x')}</button></div>
    <div class="wa-opts"><label>Jam beban puncak <input id="waJam" class="input" type="text" value="${esc(opt.jam)}" maxlength="16"></label><label class="wa-check"><input type="checkbox" id="waSemua" checked> Sertakan rincian semua sistem di teks</label><button class="btn btn-ghost btn-sm" type="button" id="waRedo" title="Susun ulang kartu & potret peta">${icon('refresh')} Susun ulang kartu</button></div>
    <div class="wa-grid">
      <div class="wa-prev"><div class="wa-img" id="waImg"><div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu & memotret peta sistem…</div></div>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="waDl" disabled>${icon('download')} Unduh kartu PNG</button><button class="btn btn-outline btn-sm" type="button" id="waCopyImg" disabled>${icon('copy')} Salin gambar</button><button class="btn btn-outline btn-sm" type="button" id="waDlMap" disabled>${icon('image')} Peta saja</button></div></div>
      <div class="wa-text"><textarea id="waTxt" class="input" spellcheck="false" aria-label="Teks laporan WhatsApp"></textarea>
        <div class="wa-btns"><button class="btn btn-outline btn-sm" type="button" id="waCopy">${icon('copy')} Salin teks</button><button class="btn btn-primary btn-sm" type="button" id="waShare">${icon('share')} Bagikan ke WhatsApp</button></div>
        <p class="small muted wa-help"><b>Di HP:</b> Bagikan ke WhatsApp → pilih grup → gambar terkirim dengan teks sebagai keterangan (bila WhatsApp tidak membawa teksnya, tempel dari Salin teks). <b>Di laptop:</b> Salin gambar lalu tempel (Ctrl+V) di kolom chat WhatsApp Web, Salin teks untuk keterangannya, atau unduh PNG dan lampirkan. <b>Kualitas:</b> kartu dirender 2160 px; pilih HD saat mengirim (atau atur WhatsApp: Penyimpanan &amp; data → Kualitas unggahan media → Kualitas HD) agar tidak dikompresi.</p></div>
    </div>`, root => {
    root.querySelector('.modal').classList.add('modal-wa');
    const q = id => root.querySelector('#' + id); const ta = q('waTxt');
    const refreshText = () => { opt.jam = q('waJam').value.trim(); opt.semua = q('waSemua').checked; ta.value = sisWaText(D, opt); };
    refreshText(); q('waJam').addEventListener('input', refreshText); q('waSemua').addEventListener('change', refreshText);
    q('waClose').addEventListener('click', closeModal);
    const setBusy = b => { busy = b; ['waDl', 'waCopyImg', 'waDlMap', 'waShare'].forEach(id => { const el = q(id); if (el) el.disabled = b || (id === 'waDlMap' && !mapCv) || (id === 'waCopyImg' && !window.ClipboardItem); }); };
    const build = async () => {
      setBusy(true); const box = q('waImg'); if (!box) return;
      D = sisWaData(); refreshText(); // susun ulang selalu dari neraca & status terbaru
      box.innerHTML = '<div class="wa-loading"><span class="wa-spin"></span>Menyusun kartu & memotret peta sistem…</div>';
      try { mapCv = await sisWaMap(D, 1000, 480); card = await sisWaCard(D, opt, mapCv); } catch (e) { card = null; }
      if (!q('waImg')) return;
      if (!card) { q('waImg').innerHTML = '<div class="wa-loading c-red">Kartu gagal disusun. Coba Susun ulang.</div>'; setBusy(false); return; }
      const im = new Image(); im.alt = 'Kartu laporan beban puncak'; im.src = card.toDataURL('image/png'); im.title = 'Ketuk untuk melihat ukuran penuh'; im.style.cursor = 'zoom-in';
      im.addEventListener('click', async () => { const b = await sisWaBlob(card); if (!b) return; const u = URL.createObjectURL(b); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); });
      q('waImg').innerHTML = ''; q('waImg').appendChild(im);
      if (!mapCv) toast('Peta tidak dapat dipotret; kartu dibuat tanpa peta.', true);
      setBusy(false);
    };
    build();
    q('waRedo').addEventListener('click', () => { if (!busy) build(); });
    /* dibuka saat Google Sheets masih dimuat → susun ulang otomatis begitu data terbaru tiba */
    if (SIS.live.status === 'loading') {
      const w = setInterval(() => {
        if (!q('waImg')) { clearInterval(w); return; } // modal sudah ditutup
        if (SIS.live.status === 'loading') return;
        if (busy) return; clearInterval(w); build(); toast('Data terbaru diterima; kartu & teks disusun ulang.');
      }, 800);
    }
    q('waDl').addEventListener('click', () => { if (card) { sisWaDownload(card, name()); toast('Kartu PNG diunduh.'); } });
    q('waDlMap').addEventListener('click', () => { if (mapCv) { sisWaDownload(mapCv, name('-peta')); toast('Peta PNG diunduh.'); } });
    q('waCopyImg').addEventListener('click', async () => { if (!card) return; try { const b = await sisWaBlob(card); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Gambar disalin. Tempel (Ctrl+V) di kolom chat WhatsApp.'); } catch (e) { toast('Browser menolak menyalin gambar; gunakan Unduh kartu PNG.', true); } });
    q('waCopy').addEventListener('click', async () => { const ok = await sisWaCopyText(ta.value); toast(ok ? 'Teks laporan disalin.' : 'Gagal menyalin; pilih teks lalu salin manual.', !ok); });
    q('waShare').addEventListener('click', async () => {
      const text = ta.value; const title = `Laporan Beban Puncak ${sisTglLabel(D.N.tgl)}`; if (typeof AUDIT !== 'undefined') AUDIT.log('wa', `Beban Puncak ${D.N.tgl} · bagikan`);
      if (card && navigator.canShare) {
        try { const b = await sisWaBlob(card); const file = new File([b], name(), { type: 'image/png' }); if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      await sisWaCopyText(text); if (card) sisWaDownload(card, name());
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
      toast('Teks disalin & kartu diunduh. Lampirkan kartu PNG di WhatsApp.');
    });
  });
}
