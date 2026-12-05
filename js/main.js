/* ============================================================
   Prakriti Vihara: shared interactions (all pages)
   ============================================================ */
(function () {
  'use strict';
  const CFG = window.PV_CONFIG || {};
  const WA = CFG.whatsapp || '916303147436';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const waLink = (text) => 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (ymd, opts) => {
    if (!ymd) return '';
    const d = new Date(ymd + 'T00:00:00');
    return isNaN(d) ? ymd : d.toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'short', year: 'numeric' });
  };

  /* ---------- live content from the Google Sheet ----------
     Cached for 5 minutes so repeat page views are instant.   */
  const CACHE_KEY = 'pv-live-v1', CACHE_MS = 5 * 60 * 1000;
  function fetchLive(force) {
    if (!CFG.sheetApi) return Promise.resolve(null);
    if (!force) {
      try {
        const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (c && Date.now() - c.t < CACHE_MS) return Promise.resolve(c.d);
      } catch (e) { /* ignore */ }
    }
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 9000);
    return fetch(CFG.sheetApi + (CFG.sheetApi.indexOf('?') > -1 ? '&' : '?') + 'action=content', { signal: ctrl && ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        clearTimeout(timer);
        if (!d || !d.ok) return null;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* ignore */ }
        return d;
      })
      .catch(() => { clearTimeout(timer); return null; });
  }
  window.PV = { cfg: CFG, waLink, esc, fmtDate, fetchLive, clearCache: () => { try { localStorage.removeItem(CACHE_KEY); } catch (e) {} } };

  /* ---------- announcement bar ---------- */
  function renderAnnouncements(list) {
    const bar = $('#announce');
    if (!bar || !list || !list.length) return;
    let i = 0;
    const show = () => {
      const a = list[i % list.length];
      const msg = '<span class="announce__dot"></span>' + esc(a.message);
      bar.querySelector('.announce__text').innerHTML = a.link
        ? '<a href="' + esc(a.link) + '">' + msg + ' <b>→</b></a>' : msg;
      bar.querySelector('.announce__text').classList.remove('is-swap'); void bar.offsetWidth;
      bar.querySelector('.announce__text').classList.add('is-swap');
      i++;
    };
    show();
    bar.hidden = false;
    document.body.classList.add('has-announce');
    if (list.length > 1 && !reduceMotion) setInterval(show, 6000);
    $('#announceClose') && $('#announceClose').addEventListener('click', () => {
      bar.hidden = true; document.body.classList.remove('has-announce');
    });
  }

  /* ---------- upcoming events ---------- */
  function renderEvents(list) {
    const wrap = $('#events'), grid = $('#eventsGrid');
    if (!wrap || !grid || !list || !list.length) return;
    grid.innerHTML = list.slice(0, 6).map((e) => {
      const d = e.date ? new Date(e.date + 'T00:00:00') : null;
      const badge = d && !isNaN(d)
        ? '<div class="ev__date"><b>' + d.getDate() + '</b><span>' + d.toLocaleDateString('en-IN', { month: 'short' }) + '</span></div>'
        : '<div class="ev__date ev__date--soon"><span>Coming</span><b>soon</b></div>';
      const when = e.date ? fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'long' }) + (e.endDate && e.endDate !== e.date ? ' – ' + fmtDate(e.endDate, { day: 'numeric', month: 'long' }) : '') : '';
      const msg = 'Hello Prakriti Vihara! I would like to join "' + e.title + '"' + (e.date ? ' on ' + fmtDate(e.date) : '') + '. Please share the details.';
      return '<article class="ev reveal">' +
        (e.image ? '<div class="ev__img"><img src="' + esc(e.image) + '" alt="" loading="lazy" /></div>' : '') +
        '<div class="ev__body">' + badge +
          '<div>' + (e.type ? '<span class="ev__type">' + esc(e.type) + '</span>' : '') +
          '<h3>' + esc(e.title) + '</h3>' +
          (when ? '<p class="ev__when">' + esc(when) + '</p>' : '') +
          (e.description ? '<p>' + esc(e.description) + '</p>' : '') +
          '<a class="ev__btn" target="_blank" rel="noopener" href="' + waLink(msg) + '">' + esc(e.button || 'Ask on WhatsApp') + ' →</a></div>' +
        '</div></article>';
    }).join('');
    wrap.hidden = false;
    observeReveals(grid);
  }

  /* ---------- extra gallery photos ---------- */
  function renderGallery(list) {
    const grid = $('#galleryGrid');
    if (!grid || !list || !list.length) return;
    list.slice(0, 12).forEach((g) => {
      const b = document.createElement('button');
      b.className = 'g'; b.dataset.full = g.image;
      b.innerHTML = '<img src="' + esc(g.image) + '" alt="' + esc(g.caption || 'Photo from Prakriti Vihara') + '" loading="lazy" />' +
        (g.caption ? '<span class="g__cap">' + esc(g.caption) + '</span>' : '');
      grid.appendChild(b);
    });
    // keep the grid tidy: fill complete rows of 4 on desktop
    bindLightbox();
  }

  /* ---------- lightbox ---------- */
  const lightbox = $('#lightbox'), lbImg = $('#lbImg');
  function openLb(src, alt) { lbImg.src = src; lbImg.alt = alt || ''; lightbox.hidden = false; document.body.style.overflow = 'hidden'; }
  function closeLb() { lightbox.hidden = true; lbImg.src = ''; document.body.style.overflow = ''; }
  function bindLightbox() {
    $$('#galleryGrid .g:not([data-bound])').forEach((b) => {
      b.dataset.bound = '1';
      b.addEventListener('click', () => { const i = b.querySelector('img'); openLb(b.dataset.full, i && i.alt); });
    });
  }
  if (lightbox) {
    bindLightbox();
    $('#letterBtn') && $('#letterBtn').addEventListener('click', () => openLb('assets/ig/munchkins-letter.jpg', 'Letter of gratitude from Munchkins School of Excellence'));
    $('#lbClose').addEventListener('click', closeLb);
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLb(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lightbox.hidden) closeLb(); });
  }

  /* ---------- nav state, progress bar ---------- */
  const nav = $('#nav'), progress = $('#progress');
  let ticking = false;
  function onScroll() {
    const y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    nav && nav.classList.toggle('is-scrolled', y > 40 || nav.dataset.solid === '1');
    if (progress) progress.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    if (!reduceMotion) parallax();
    $('#waWidget') && $('#waWidget').classList.toggle('is-visible', y > 500 || document.body.dataset.page === 'schools');
    ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- parallax (images marked data-parallax) ---------- */
  const pItems = $$('[data-parallax]');
  function parallax() {
    pItems.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const k = parseFloat(el.dataset.parallax) || 0.08;
      el.style.transform = 'translate3d(0,' + ((r.top + r.height / 2 - innerHeight / 2) * -k).toFixed(1) + 'px,0) scale(1.08)';
    });
  }

  /* ---------- mobile menu ---------- */
  const toggle = $('#navToggle'), links = $('#navLinks');
  if (toggle && links) {
    const setMenu = (open) => { links.classList.toggle('is-open', open); toggle.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
    toggle.addEventListener('click', () => setMenu(!links.classList.contains('is-open')));
    $$('a', links).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  }

  /* ---------- hero slideshow ---------- */
  const slides = $$('.hero__slide'), dots = $$('.hero__dots button');
  if (slides.length > 1) {
    let cur = 0, timer;
    const go = (n) => {
      slides[cur].classList.remove('is-on'); dots[cur] && dots[cur].classList.remove('is-on');
      cur = (n + slides.length) % slides.length;
      slides[cur].classList.add('is-on'); dots[cur] && dots[cur].classList.add('is-on');
    };
    const play = () => { clearInterval(timer); if (!reduceMotion) timer = setInterval(() => go(cur + 1), 6500); };
    dots.forEach((d, i) => d.addEventListener('click', () => { go(i); play(); }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearInterval(timer); else play(); });
    play();
  }

  /* ---------- reveal on scroll (staggered) ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      const sibs = Array.prototype.filter.call(el.parentElement.children, (c) => c.classList.contains('reveal'));
      el.style.transitionDelay = Math.min(sibs.indexOf(el), 6) * 80 + 'ms';
      el.classList.add('is-in');
      io.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  function observeReveals(root) { $$('.reveal:not(.is-in)', root).forEach((el) => io.observe(el)); }
  observeReveals(document);
  window.PV.observeReveals = observeReveals;

  /* ---------- counters ---------- */
  const co = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target, target = parseInt(el.dataset.count, 10), t0 = performance.now();
      (function tick(t) {
        const p = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * e);
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
      co.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => co.observe(el));

  /* ---------- tilt on hover (desktop only) ---------- */
  if (finePointer && !reduceMotion) {
    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(900px) rotateX(' + (-y * 5).toFixed(2) + 'deg) rotateY(' + (x * 6).toFixed(2) + 'deg) translateY(-4px)';
        el.style.setProperty('--gx', (x + 0.5) * 100 + '%'); el.style.setProperty('--gy', (y + 0.5) * 100 + '%');
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- WhatsApp query widget ---------- */
  const w = $('#waWidget');
  if (w) {
    const panel = $('.wa__panel', w), btn = $('.wa__btn', w);
    const setOpen = (o) => { w.classList.toggle('is-open', o); btn.setAttribute('aria-expanded', String(o)); panel.setAttribute('aria-hidden', String(!o)); if (o) setTimeout(() => $('.wa__input', w).focus({ preventScroll: true }), 250); };
    btn.addEventListener('click', () => setOpen(!w.classList.contains('is-open')));
    $('.wa__x', w).addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    $$('.wa__topic', w).forEach((t) => t.addEventListener('click', () => {
      window.open(waLink('Hello Prakriti Vihara! I have a question about ' + t.dataset.topic + '.'), '_blank', 'noopener');
    }));
    $('.wa__form', w).addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('.wa__input', w).value.trim();
      window.open(waLink('Hello Prakriti Vihara! ' + (q || 'I have a question.')), '_blank', 'noopener');
    });
    // every plain WhatsApp link on the page uses the configured number
    $$('a[data-wa]').forEach((a) => { a.href = waLink(a.dataset.wa || 'Hello Prakriti Vihara!'); });
  }

  /* ---------- home-page booking form -> Google Sheet + WhatsApp ---------- */
  const form = $('#bookingForm');
  if (form) {
    const note = $('#formNote'), typeSel = $('#type'), btn = form.querySelector('button[type=submit]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const v = (id) => ($('#' + id).value || '').trim();
      if (v('phone').replace(/\D/g, '').length < 10) { $('#phone').setCustomValidity('Please enter a 10-digit mobile number'); form.reportValidity(); $('#phone').setCustomValidity(''); return; }
      const lines = ['Hello Prakriti Vihara! I would like to book a visit.', '',
        'Name: ' + v('name'), 'Phone: ' + v('phone'), 'Visit type: ' + v('type')];
      if (v('people')) lines.push('Guests: ' + v('people'));
      if (v('date')) lines.push('Preferred date: ' + fmtDate(v('date'), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));
      if (v('msg')) lines.push('Message: ' + v('msg'));
      // WhatsApp first, inside the tap, so phones don't block it
      window.open(waLink(lines.join('\n')), '_blank', 'noopener');
      note.hidden = false;
      note.textContent = 'WhatsApp opened with your request. Just press send.';
      if (!CFG.sheetApi) return;
      btn.disabled = true;
      fetch(CFG.sheetApi, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, keepalive: true,
        body: JSON.stringify({ action: 'booking', name: v('name'), phone: v('phone'), guests: v('people'),
          date: v('date'), type: v('type'), message: v('msg'), website: v('bk_website') })
      }).then((r) => r.json()).then((r) => {
        if (r.ok) note.innerHTML = '<b>Request saved</b> (ref ' + esc(r.id) + '). WhatsApp opened too; press send there for the quickest reply.';
      }).catch(() => { /* WhatsApp already has the details */ })
        .finally(() => { btn.disabled = false; });
    });
    $$('a[data-type]').forEach((a) => a.addEventListener('click', () => {
      Array.prototype.forEach.call(typeSel.options, (o) => { if (o.text === a.dataset.type) typeSel.value = o.value; });
    }));
  }

  /* ---------- "swipe" hint under side-scrolling rows (phones) ---------- */
  function addSwipeHints() {
    $$('.prog__grid, .day__steps, .bento, .why__grid, .gallery__grid, .events__grid').forEach((g) => {
      if (g.nextElementSibling && g.nextElementSibling.classList.contains('swipe-hint')) return;
      if (g.children.length < 2) return;
      g.insertAdjacentHTML('afterend', '<p class="swipe-hint" aria-hidden="true">Swipe <i></i></p>');
    });
  }
  addSwipeHints();
  document.addEventListener('pv:live', addSwipeHints);

  const yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();
  onScroll();

  /* ---------- pull live content ---------- */
  fetchLive().then((d) => {
    if (!d) return;
    renderAnnouncements(d.announcements);
    renderEvents(d.events);
    renderGallery(d.gallery);
    document.dispatchEvent(new CustomEvent('pv:live', { detail: d }));
  });
})();
