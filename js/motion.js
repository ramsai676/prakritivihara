/* ============================================================
   Prakriti Vihara: motion layer (both pages)
   Hero video, split-word headings, image wipes, directional
   reveals, floating leaves, scroll-linked effects, magnetic
   buttons, hide-on-scroll nav.  Respects prefers-reduced-motion.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const conn = navigator.connection || {};
  const saveData = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');

  /* ---------- hero video ---------- */
  const vid = $('#heroVideo'), pauseBtn = $('#heroPause');
  if (vid) {
    if (reduce || saveData) {
      // poster only: a still photo, no download
    } else {
      vid.src = innerWidth < 768 ? vid.dataset.srcMobile : vid.dataset.src;
      vid.autoplay = true;
      vid.addEventListener('playing', () => { vid.classList.add('is-playing'); if (pauseBtn) pauseBtn.hidden = false; }, { once: true });
      const tryPlay = () => { const p = vid.play(); if (p && p.catch) p.catch(() => {}); };
      tryPlay();
      if (pauseBtn) {
        pauseBtn.addEventListener('click', () => {
          if (vid.paused) { tryPlay(); pauseBtn.classList.remove('is-paused'); pauseBtn.setAttribute('aria-label', 'Pause background video'); }
          else { vid.pause(); pauseBtn.classList.add('is-paused'); pauseBtn.setAttribute('aria-label', 'Play background video'); }
        });
      }
      // stop decoding when the hero is off-screen
      new IntersectionObserver((es) => es.forEach((e) => {
        if (pauseBtn && pauseBtn.classList.contains('is-paused')) return;
        if (e.isIntersecting) tryPlay(); else vid.pause();
      })).observe(vid);
    }
  }

  if (reduce) return;
  document.documentElement.classList.add('motion');

  /* ---------- split headings into words ---------- */
  function split(el) {
    if (el.dataset.split) return;
    el.dataset.split = '1';
    let i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = p; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && n.tagName !== 'svg') walk(n);
      });
    })(el);
    el.classList.add('split');
  }
  const heads = $$('.hero__title, .section__head h2, .about__text h2, .model__text h2, .food__text h2, .visit h2, .cta-band h2, .reg__cal h2, .reviews h2, .faq h2');
  heads.forEach(split);

  /* ---------- image wipes ---------- */
  const wipeSel = '.about__img img, .prog__img img, .day__steps figure img, .food__media > img, .model__frame img, .tile img, .g img, .ev__img img, .why__ic';
  $$(wipeSel).forEach((im) => im.classList.add('wipe'));

  /* ---------- directional reveals ---------- */
  const dir = [
    ['.about__media, .model__media', 'left'], ['.about__text, .model__text', 'right'],
    ['.food__media', 'right'], ['.food__text', 'left'],
    ['.reg__cal', 'left'], ['.reg__form', 'right'],
    ['.prog__card, .tile, .why__card, .ev', 'zoom']
  ];
  dir.forEach(([sel, d]) => $$(sel).forEach((el) => { el.dataset.anim = d; }));
  // more things fade up one after another
  $$('.layers li, .food__tags li, .more__list li, .more__list span, .faq__list details, .how__steps li, .cal__legend li, .footer__col a, .hero__pills li').forEach((el) => el.classList.add('reveal'));
  window.PV && window.PV.observeReveals && window.PV.observeReveals(document);

  /* ---------- one observer for headings, wipes, and late content ---------- */
  // a fully clipped element has no visible area, so wipes are watched through their frame
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    (e.target._wipes || [e.target]).forEach((el) => el.classList.add('is-on'));
    io.unobserve(e.target);
  }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  const watch = (root) => {
    $$('.split:not(.is-on)', root).forEach((el) => io.observe(el));
    $$('.wipe:not(.is-on)', root).forEach((el) => {
      const f = el.parentElement;
      if (!f._wipes) { f._wipes = []; io.observe(f); }
      if (f._wipes.indexOf(el) < 0) f._wipes.push(el);
    });
  };
  watch(document);
  // hero title animates straight away
  const ht = $('.hero__title'); if (ht) requestAnimationFrame(() => setTimeout(() => ht.classList.add('is-on'), 150));
  // content added later from the Sheet (events, gallery)
  document.addEventListener('pv:live', () => setTimeout(() => {
    $$(wipeSel).forEach((im) => im.classList.add('wipe'));
    $$('.ev').forEach((el) => { el.dataset.anim = 'zoom'; });
    watch(document);
  }, 50));

  /* ---------- floating leaves ---------- */
  const LEAF = '<svg viewBox="0 0 24 24"><path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15Zm0 0 7-7"/></svg>';
  function leaves(host, n, light) {
    if (!host) return;
    const box = document.createElement('div'); box.className = 'leaves' + (light ? ' leaves--light' : ''); box.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < n; k++) {
      const l = document.createElement('i');
      l.innerHTML = LEAF;
      l.style.left = (Math.random() * 96).toFixed(1) + '%';
      l.style.setProperty('--d', (11 + Math.random() * 10).toFixed(1) + 's');
      l.style.setProperty('--delay', (-Math.random() * 20).toFixed(1) + 's');
      l.style.setProperty('--s', (0.6 + Math.random() * 0.9).toFixed(2));
      l.style.setProperty('--x', (Math.random() * 120 - 60).toFixed(0) + 'px');
      box.appendChild(l);
    }
    host.appendChild(box);
  }
  const small = innerWidth < 700;
  leaves($('.hero'), small ? 6 : 12, true);
  leaves($('.cta-band'), small ? 4 : 8, true);
  leaves($('.about'), small ? 3 : 6);
  leaves($('.food'), small ? 2 : 5);
  leaves($('.why'), small ? 3 : 6);
  leaves($('.reg'), small ? 2 : 5);

  /* ---------- scroll-linked: nav hide, timeline fill, marquee skew, hero fade ---------- */
  const nav = $('#nav'), steps = $('.day__steps'), heroIn = $('.hero__inner'), hero = $('.hero');
  const marq = $$('.marquee__track, .river__track');
  let lastY = scrollY, vel = 0, raf = 0;
  function frame() {
    raf = 0;
    const y = scrollY, dy = y - lastY; lastY = y;
    if (nav && !$('.nav__links.is-open')) {
      if (dy > 6 && y > 400) nav.classList.add('nav--hidden');
      else if (dy < -6 || y < 200) nav.classList.remove('nav--hidden');
    }
    if (steps) {
      const r = steps.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3)));
      steps.style.setProperty('--p', p.toFixed(3));
    }
    if (hero && heroIn) {
      const h = hero.offsetHeight, k = Math.min(1, Math.max(0, y / h));
      heroIn.style.transform = 'translate3d(0,' + (k * 120).toFixed(1) + 'px,0)';
      heroIn.style.opacity = (1 - k * 1.2).toFixed(3);
    }
    vel += (Math.max(-30, Math.min(30, dy)) - vel) * 0.2;
    marq.forEach((m) => { m.style.setProperty('--skew', (vel * -0.25).toFixed(2) + 'deg'); });
  }
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
  frame();
  // let skew settle back to zero after scrolling stops
  setInterval(() => { if (Math.abs(vel) > 0.05) { vel *= 0.7; marq.forEach((m) => m.style.setProperty('--skew', (vel * -0.25).toFixed(2) + 'deg')); } }, 80);

  /* ---------- magnetic buttons ---------- */
  if (fine) {
    $$('.btn, .wa__btn, .nav__cta').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.22, y = (e.clientY - r.top - r.height / 2) * 0.3;
        b.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  }
})();
