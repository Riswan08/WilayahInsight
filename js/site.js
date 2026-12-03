/* Wilayah Insight — animasi & interaksi halaman publik (landing + login) */
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SESSION_KEY = 'wilayah-session-v1';

  /* ---------- Sesi (demo, localStorage) ---------- */
  const readSession = () => { try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); return s && s.email && s.role ? s : null; } catch (_) { return null; } };
  const prettyName = s => (s.name || s.email.split('@')[0]).replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const initialsOf = n => n.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  const safeNext = v => (v && /^app\.html(#.*)?$/.test(v)) ? v : 'app.html';
  const session = readSession();

  /* Gerbang tautan dashboard: belum masuk → login dulu, sudah masuk → langsung */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-gate],[data-gate-login]');
    if (!a) return;
    e.preventDefault();
    const target = a.hasAttribute('data-gate') ? a.getAttribute('href') : 'app.html';
    if (readSession()) location.href = target;
    else location.href = 'login.html?next=' + encodeURIComponent(target);
  });

  /* Navbar landing: tampilkan profil bila sudah masuk */
  const navCta = $('#navCta');
  if (navCta && session) {
    const nm = prettyName(session);
    navCta.innerHTML = `<a class="btn btn-ghost-orange" href="index.html" data-logout>Keluar</a>
      <a class="nav-user" href="app.html" title="Buka dashboard sebagai ${nm}"><span class="av" aria-hidden="true">${initialsOf(nm)}</span><span class="nm">${nm}<small>Buka dashboard</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></a>`;
    const m = $('.nav-masuk'); if (m) { m.textContent = 'Keluar dari ' + nm; m.setAttribute('href', 'index.html'); m.removeAttribute('data-gate-login'); m.setAttribute('data-logout', ''); }
    document.addEventListener('click', e => { if (e.target.closest('[data-logout]')) localStorage.removeItem(SESSION_KEY); });
  }

  /* ---------- Judul: pecah per kata agar muncul bergantian ---------- */
  $$('[data-split]').forEach(h => {
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w'; w.textContent = part; frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(h);
    $$('.w', h).forEach((w, i) => w.style.setProperty('--i', i));
  });

  /* ---------- Angka berjalan ---------- */
  const fmtNum = (v, dec) => v.toLocaleString('id-ID', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const countUp = el => {
    if (el.dataset.done) return; el.dataset.done = '1';
    const target = parseFloat(el.dataset.count), dec = Number(el.dataset.dec || 0);
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduced) { el.textContent = pre + fmtNum(target, dec) + suf; return; }
    const dur = 1400, t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + fmtNum(target * e, dec) + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* ---------- Reveal saat scroll ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      $$('[data-count]', en.target).forEach(countUp);
      if (en.target.dataset.count !== undefined) countUp(en.target);
      io.unobserve(en.target);
    });
  }, { threshold: .2, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => io.observe(el));
  $$('[data-count]').forEach(el => { if (!el.closest('.reveal')) setTimeout(() => io.observe(el), 900); });

  /* ---------- Parallax kartu melayang mengikuti kursor ---------- */
  const hv = $('#heroVisual');
  if (hv && !reduced && window.matchMedia('(pointer: fine)').matches) {
    const items = $$('[data-depth]', hv);
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
    const loop = () => {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      items.forEach(el => { const d = Number(el.dataset.depth) / 10; el.style.transform = `translate(${cx * d}px, ${cy * d}px)`; });
      if (Math.abs(tx - cx) > .1 || Math.abs(ty - cy) > .1) raf = requestAnimationFrame(loop); else raf = null;
    };
    hv.addEventListener('pointermove', e => {
      const r = hv.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - .5) * 24; ty = ((e.clientY - r.top) / r.height - .5) * 16;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    hv.addEventListener('pointerleave', () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); });
  }

  /* ---------- Menu ponsel ---------- */
  const menuBtn = $('#menuBtn'), topnav = $('.topnav');
  if (menuBtn && topnav) {
    const setOpen = on => { topnav.classList.toggle('open', on); menuBtn.setAttribute('aria-expanded', String(on)); menuBtn.setAttribute('aria-label', on ? 'Tutup menu' : 'Buka menu'); };
    menuBtn.addEventListener('click', () => setOpen(!topnav.classList.contains('open')));
    $$('#siteNav a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('click', e => { if (!topnav.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    window.matchMedia('(min-width: 981px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
  }

  /* ---------- Login / daftar / penyiapan superadmin (akun lokal via AUTH) ---------- */
  const stepEmail = $('#stepEmail');
  if (!stepEmail || typeof AUTH === 'undefined') return;

  const toastEl = $('#toast'); let toastT;
  const toast = msg => { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 3000); };

  const params = new URLSearchParams(location.search);
  const nextUrl = safeNext(params.get('next'));
  let mode = params.get('mode') === 'daftar' ? 'daftar' : 'masuk';
  if (session && mode === 'masuk') { location.replace(nextUrl); return; } // sudah masuk: langsung ke dashboard
  const title = $('#authTitle'), foot = $('#authFoot'), fName = $('#fName'), extra = $('#signupExtra'),
    submitLbl = $('#submitLbl'), socialLbl = $('#socialLbl'), orLbl = $('#orLbl'), stepPass = $('#stepPass'), stepDone = $('#stepDone'),
    stepSetup = $('#stepSetup'), socialBox = $('#socialBox');

  const show = (step, back) => {
    $$('.step').forEach(s => { s.classList.remove('on', 'back-anim'); });
    if (back) step.classList.add('back-anim');
    step.classList.add('on');
    const f = $('input:not([type=checkbox]):not([hidden])', step); if (f && !f.closest('[hidden]')) setTimeout(() => f.focus(), 80);
  };
  const setErr = (field, bad, msg) => { field.classList.toggle('err', !!bad); const inp = $('input', field); if (inp) inp.setAttribute('aria-invalid', bad ? 'true' : 'false'); if (msg) { const h = $('.hint', field); if (h) h.textContent = msg; } };
  const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const initials = s => s.trim().split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || '?';
  const finish = (btn, cb) => { btn.classList.add('loading'); btn.disabled = true; setTimeout(async () => { try { await cb(); } finally { btn.classList.remove('loading'); btn.disabled = false; } }, reduced ? 50 : 600); };
  const complete = label => { $('#doneTitle').textContent = label; show(stepDone); setTimeout(() => { location.href = nextUrl; }, reduced ? 200 : 1300); };

  const applyMode = () => {
    const daftar = mode === 'daftar';
    document.title = (daftar ? 'Daftar' : 'Masuk') + ' — Wilayah Insight';
    title.textContent = daftar ? 'Daftar' : 'Masuk';
    socialLbl.textContent = daftar ? 'Daftar dengan Google' : 'Masuk dengan Google';
    orLbl.textContent = daftar ? 'Atau daftar dengan e-mail:' : 'Atau gunakan e-mail:';
    fName.hidden = !daftar; extra.hidden = !daftar; $('#fRegPass').hidden = !daftar;
    submitLbl.textContent = daftar ? 'Buat Akun' : 'Lanjutkan';
    foot.innerHTML = daftar ? 'Sudah punya akun? <button type="button" id="btnToggleMode">Masuk</button>' : 'Belum punya akun? <button type="button" id="btnToggleMode">Daftar</button>';
    $('#btnToggleMode').addEventListener('click', () => { mode = daftar ? 'masuk' : 'daftar'; history.replaceState(null, '', mode === 'daftar' ? '?mode=daftar' : location.pathname + location.search.replace(/[?&]mode=daftar/, '')); show(stepEmail, true); applyMode(); });
  };

  /* --- Pertama kali: belum ada Superadmin → wizard penyiapan --- */
  const applySetup = () => {
    document.title = 'Siapkan Superadmin — Wilayah Insight';
    title.textContent = 'Siapkan Superadmin';
    foot.innerHTML = 'Akun pertama otomatis menjadi <b>Superadmin</b> dan bisa mengelola pengguna &amp; role.';
    show(stepSetup);
  };
  if (stepSetup) stepSetup.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#suName').value.trim(), email = $('#suEmail').value.trim(), p1 = $('#suPass').value, p2 = $('#suPass2').value;
    let ok = true;
    setErr($('#fSuName'), !name); if (!name) ok = false;
    setErr($('#fSuEmail'), !validEmail(email)); if (!validEmail(email)) ok = false;
    setErr($('#fSuPass'), p1.length < 8, 'Kata sandi Superadmin minimal 8 karakter.'); if (p1.length < 8) ok = false;
    setErr($('#fSuPass2'), p1 !== p2, 'Ulangi kata sandi dengan benar.'); if (p1 !== p2) ok = false;
    if (!ok) return;
    finish($('.btn-submit', stepSetup), async () => {
      const r = await AUTH.setupSuperadmin({ name, email, pass: p1 });
      if (!r.ok) { toast(r.error); return; }
      await AUTH.login(email, p1);
      complete('Superadmin siap');
    });
  });

  /* --- Langkah e-mail --- */
  stepEmail.addEventListener('submit', e => {
    e.preventDefault();
    const email = $('#email').value.trim(), name = $('#name').value.trim();
    let ok = true;
    if (mode === 'daftar' && !name) { setErr(fName, true); ok = false; } else setErr(fName, false);
    if (!validEmail(email)) { setErr($('#fEmail'), true, 'Masukkan alamat e-mail yang valid.'); ok = false; } else setErr($('#fEmail'), false);
    if (mode === 'daftar' && !$('#agree').checked) { toast('Centang persetujuan Syarat & Ketentuan dulu.'); ok = false; }
    if (!ok) return;
    finish($('.btn-submit', stepEmail), async () => {
      if (mode === 'daftar') {
        const pw = $('#regPass').value;
        if (pw.length < 6) { setErr($('#fRegPass'), true); return; }
        setErr($('#fRegPass'), false);
        const r = await AUTH.register({ name, email, pass: pw });
        if (!r.ok) { setErr($('#fEmail'), true, r.error); return; }
        await AUTH.login(email, pw);
        complete('Akun dibuat · role Viewer');
        return;
      }
      const u = AUTH.lookup(email);
      if (!u.exists) { setErr($('#fEmail'), true, 'E-mail belum terdaftar. Daftar dulu atau minta superadmin membuatkan akun.'); return; }
      if (!u.active) { setErr($('#fEmail'), true, 'Akun ini dinonaktifkan. Hubungi superadmin.'); return; }
      $('#whoEmail').textContent = email; $('#whoAv').textContent = initials(u.name || email); $('#whoName').textContent = u.name || '';
      show(stepPass);
    });
  });

  $('#btnChangeEmail').addEventListener('click', () => show(stepEmail, true));
  $$('[data-eye]').forEach(b => b.addEventListener('click', e => {
    const inp = $('#' + b.dataset.eye), on = inp.type === 'password';
    inp.type = on ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.setAttribute('aria-label', on ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  }));

  /* --- Langkah sandi --- */
  stepPass.addEventListener('submit', e => {
    e.preventDefault();
    const pass = $('#password').value;
    if (pass.length < 6) { setErr($('#fPass'), true, 'Kata sandi minimal 6 karakter.'); return; }
    setErr($('#fPass'), false);
    const email = $('#whoEmail').textContent;
    finish($('.btn-submit', stepPass), async () => {
      const r = await AUTH.login(email, pass);
      if (!r.ok) { setErr($('#fPass'), true, r.error); $('#password').select(); return; }
      complete('Berhasil masuk');
    });
  });

  document.addEventListener('click', e => {
    const s = e.target.closest('[data-social]');
    if (s) { toast(`Masuk dengan ${s.dataset.social} belum dihubungkan. Gunakan e-mail untuk saat ini.`); return; }
    const i = e.target.closest('[data-info]');
    if (i) { e.preventDefault(); toast(`${i.dataset.info} akan tersedia saat aplikasi terhubung ke server.`); }
  });

  if (!AUTH.isSetup()) applySetup(); else applyMode();
})();
