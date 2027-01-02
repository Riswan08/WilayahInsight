/* Efek teks partikel untuk halaman masuk (port vanilla dari ParticleTextEffect/21st.dev):
   ribuan titik berkumpul membentuk wordmark MATA (warna diambil dari piksel logo), lalu bergantian membentuk
   kata "Terintegrasi", "Aktual", "Terukur" dengan gradien merek, dan kembali ke logo. Kanvas transparan di atas
   panel terang; jejak gerak dibuat dengan memudarkan bingkai sebelumnya (destination-out). Menghormati
   prefers-reduced-motion (CSS menampilkan gambar statis) dan berhenti saat tab tidak terlihat. */
(function () {
  const canvas = document.getElementById('ptCanvas'); if (!canvas) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d', { alpha: true }); if (!ctx) return;
  const DPR = Math.min(window.devicePixelRatio || 1, 2), W = 1000, H = 420;
  canvas.width = W * DPR; canvas.height = H * DPR;
  const cw = canvas.width, ch = canvas.height, STEP = Math.round(4 * DPR), DOT = 2.2 * DPR;
  const SEQ = [
    { img: 'img/brand/mata-wordmark-v2.png', hold: 430 },
    { text: 'Terintegrasi', hold: 230 }, { text: 'Aktual', hold: 200 }, { text: 'Terukur', hold: 230 },
  ];
  const randomPos = (x, y, mag) => { const rx = Math.random() * cw, ry = Math.random() * ch; let dx = rx - x, dy = ry - y; const m = Math.hypot(dx, dy) || 1; return { x: x + dx / m * mag, y: y + dy / m * mag }; };
  class Particle {
    constructor() {
      const p = randomPos(cw / 2, ch / 2, (cw + ch) / 2);
      this.x = p.x; this.y = p.y; this.vx = 0; this.vy = 0; this.tx = p.x; this.ty = p.y;
      this.maxSpeed = (Math.random() * 6 + 4) * DPR; this.maxForce = this.maxSpeed * 0.05; this.close = 100 * DPR;
      this.c0 = { r: 31, g: 111, b: 224 }; this.c1 = this.c0; this.w = 1; this.rate = Math.random() * 0.0275 + 0.0025; this.dead = false;
    }
    retarget(x, y, color) { this.c0 = this.color(); this.c1 = color; this.w = 0; this.tx = x; this.ty = y; this.dead = false; }
    kill() { if (this.dead) return; const p = randomPos(cw / 2, ch / 2, (cw + ch) / 2); this.tx = p.x; this.ty = p.y; this.c0 = this.color(); this.w = 0; this.dead = true; }
    color() { const w = this.w; return { r: this.c0.r + (this.c1.r - this.c0.r) * w, g: this.c0.g + (this.c1.g - this.c0.g) * w, b: this.c0.b + (this.c1.b - this.c0.b) * w }; }
    move(mx, my) {
      let dx = this.tx - this.x, dy = this.ty - this.y; const d = Math.hypot(dx, dy); const prox = d < this.close ? d / this.close : 1;
      if (d > 0) { dx = dx / d * this.maxSpeed * prox; dy = dy / d * this.maxSpeed * prox; }
      let sx = dx - this.vx, sy = dy - this.vy; const sm = Math.hypot(sx, sy); if (sm > 0) { sx = sx / sm * this.maxForce; sy = sy / sm * this.maxForce; }
      this.vx += sx; this.vy += sy;
      if (mx != null) { const ex = this.x - mx, ey = this.y - my, ed = Math.hypot(ex, ey), R = 70 * DPR; if (ed < R && ed > 0) { const f = (1 - ed / R) * 1.6 * DPR; this.vx += ex / ed * f; this.vy += ey / ed * f; } }
      this.x += this.vx; this.y += this.vy;
    }
    draw() {
      if (this.w < 1) this.w = Math.min(this.w + this.rate, 1);
      const c = this.color(), a = this.dead ? 1 - this.w : 1;
      ctx.fillStyle = `rgba(${c.r | 0},${c.g | 0},${c.b | 0},${a.toFixed(3)})`; ctx.fillRect(this.x, this.y, DOT, DOT);
    }
  }
  const particles = []; let frame = 0, idx = 0, hold = SEQ[0].hold, raf = 0, mouse = null, imgEl = null;
  const off = document.createElement('canvas'); off.width = cw; off.height = ch; const octx = off.getContext('2d', { willReadFrequently: true });
  function brandGradient(x0, x1) { const g = octx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#1F6FE0'); g.addColorStop(.42, '#33A04A'); g.addColorStop(.72, '#F4D23A'); g.addColorStop(1, '#F28C28'); return g; }
  function build(item) {
    octx.clearRect(0, 0, cw, ch);
    if (item.img && imgEl) { const w = cw * .82, h = w * imgEl.height / imgEl.width; octx.drawImage(imgEl, (cw - w) / 2, (ch - h) / 2, w, h); }
    else { octx.font = `800 ${Math.round(ch * .34)}px Inter, system-ui, sans-serif`; octx.textAlign = 'center'; octx.textBaseline = 'middle'; const tw = octx.measureText(item.text).width; octx.fillStyle = brandGradient((cw - tw) / 2, (cw + tw) / 2); octx.fillText(item.text, cw / 2, ch / 2); }
    const px = octx.getImageData(0, 0, cw, ch).data; const coords = [];
    for (let y = 0; y < ch; y += STEP) for (let x = 0; x < cw; x += STEP) { const i = (y * cw + x) * 4; if (px[i + 3] > 110) coords.push(i); }
    for (let i = coords.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [coords[i], coords[j]] = [coords[j], coords[i]]; }
    let n = 0;
    for (const i of coords) { const x = (i / 4) % cw, y = Math.floor(i / 4 / cw); let p; if (n < particles.length) p = particles[n]; else { p = new Particle(); particles.push(p); } n++; p.retarget(x, y, { r: px[i], g: px[i + 1], b: px[i + 2] }); }
    for (let k = n; k < particles.length; k++) particles[k].kill();
  }
  function animate() {
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, 0, cw, ch); ctx.globalCompositeOperation = 'source-over';
    const mx = mouse ? mouse.x : null, my = mouse ? mouse.y : null;
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.move(mx, my); p.draw(); if (p.dead && (p.x < 0 || p.x > cw || p.y < 0 || p.y > ch)) particles.splice(i, 1); }
    if (++frame >= hold) { frame = 0; idx = (idx + 1) % SEQ.length; hold = SEQ[idx].hold; build(SEQ[idx]); }
    raf = requestAnimationFrame(animate);
  }
  const start = () => { if (!raf) raf = requestAnimationFrame(animate); }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
  canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mouse = { x: (e.clientX - r.left) / r.width * cw, y: (e.clientY - r.top) / r.height * ch }; });
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  imgEl = new Image(); imgEl.onload = () => { build(SEQ[0]); start(); }; imgEl.onerror = () => { idx = 1; hold = SEQ[1].hold; build(SEQ[1]); start(); }; imgEl.src = SEQ[0].img;
})();
