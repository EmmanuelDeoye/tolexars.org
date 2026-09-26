/* =========================================================================
   TOLEXARS FOUNDATION — Motion & interaction engine (no dependencies)
   ========================================================================= */
(function () {
  'use strict';

  var doc = document.documentElement;
  var body = document.body;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(Math.max(v, a), b); };
  var store = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- Ready: preloader or curtain in ---------- */
  function ready() {
    body.classList.add('is-ready');
    document.dispatchEvent(new CustomEvent('tlx:ready'));
  }

  function runPreloader() {
    var pl = $('.preloader');
    if (!doc.classList.contains('first-visit') || !pl || reduced) {
      doc.classList.remove('first-visit');
      return false;
    }
    store.set('tlx-visited', '1');
    var bar = $('.preloader__ring .bar', pl);
    var count = $('.preloader__count', pl);
    var start = performance.now();
    var minTime = 2200;
    var loaded = document.readyState === 'complete';
    window.addEventListener('load', function () { loaded = true; });
    body.style.overflow = 'hidden';

    (function tick(now) {
      var t = clamp((now - start) / minTime, 0, loaded ? 1 : 0.9);
      var eased = 1 - Math.pow(1 - t, 3);
      if (bar) bar.style.strokeDashoffset = String(340 - 340 * eased);
      if (count) count.textContent = String(Math.round(eased * 100)).padStart(3, '0');
      if (t < 1) return requestAnimationFrame(tick);
      setTimeout(function () {
        pl.classList.add('is-done');
        body.style.overflow = '';
        setTimeout(ready, 350);
        setTimeout(function () { pl.remove(); doc.classList.remove('first-visit'); }, 1400);
      }, 200);
    })(start);
    return true;
  }

  function runCurtainIn() {
    var c = $('.curtain');
    if (!c) return;
    if (doc.classList.contains('pt-in')) {
      requestAnimationFrame(function () {
        c.classList.add('is-entering');
        doc.classList.remove('pt-in');
        setTimeout(ready, 250);
        setTimeout(function () { c.classList.remove('is-entering'); }, 1200);
      });
    } else {
      ready();
    }
  }

  if (!runPreloader()) runCurtainIn();
  store.set('tlx-visited', '1');

  /* ---------- Page transitions (curtain out) ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a || reduced || a.hasAttribute('data-lightbox') || a.hasAttribute('data-no-transition')) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || a.target === '_blank' || a.hasAttribute('download')) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (/^(mailto|tel|https?:|\/\/|javascript)/i.test(href) && a.host !== location.host) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return; // same page anchor
    e.preventDefault();
    var c = $('.curtain');
    store.set('tlx-pt', '1');
    if (c) c.classList.add('is-leaving');
    setTimeout(function () { location.href = a.href; }, 850);
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) { var c = $('.curtain'); if (c) c.classList.remove('is-leaving'); store.set('tlx-pt', ''); }
  });

  /* ---------- Header, progress, to-top ---------- */
  var header = $('.header');
  var progress = $('.progress');
  var toTop = $('.to-top');
  var toTopCircle = toTop && $('circle', toTop);
  var waFloat = $('.wa-float');
  var lastY = window.scrollY;

  function onScroll() {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - innerHeight;
    var p = max > 0 ? y / max : 0;
    if (progress) progress.style.transform = 'scaleX(' + p + ')';
    if (header && !body.classList.contains('menu-open')) {
      header.classList.toggle('is-scrolled', y > 40);
      var hide = y > lastY && y > 500;
      header.classList.toggle('is-hidden', hide);
      body.classList.toggle('header-hidden', hide);
    }
    if (waFloat) waFloat.classList.toggle('is-shown', y > 600);
    if (toTop) {
      toTop.classList.toggle('is-shown', y > 900);
      if (toTopCircle) toTopCircle.style.strokeDashoffset = String(157 - 157 * p);
    }
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (toTop) toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); });

  /* ---------- Mobile menu ---------- */
  var burger = $('.burger');
  var mobileMenu = $('.mobile-menu');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    if (burger) { burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
    if (mobileMenu) mobileMenu.setAttribute('aria-hidden', String(!open));
    if (header) header.classList.remove('is-hidden');
  }
  if (burger) burger.addEventListener('click', function () { setMenu(!body.classList.contains('menu-open')); });
  $$('.mobile-menu__top').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var g = btn.parentElement;
      if (!g.querySelector('.mobile-menu__sub')) return;
      var open = !g.classList.contains('is-open');
      $$('.mobile-menu__group').forEach(function (o) { o.classList.remove('is-open'); var b = $('.mobile-menu__top', o); if (b) b.setAttribute('aria-expanded', 'false'); });
      g.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  $$('.mobile-menu a').forEach(function (a) { a.addEventListener('click', function () { if (a.getAttribute('href').indexOf('#') !== -1) setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('menu-open')) setMenu(false); });
  window.addEventListener('resize', function () { if (innerWidth > 1100 && body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- Split text ---------- */
  $$('[data-split]').forEach(function (el) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'split-word';
            var inner = document.createElement('span'); inner.textContent = p; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    })(el);
  });

  /* ---------- Highlight-on-scroll words ---------- */
  var hlGroups = $$('[data-highlight]').map(function (el) {
    var words = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var s = document.createElement('span'); s.className = 'hl-word'; s.textContent = p; words.push(s); frag.appendChild(s);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1) walk(child);
      });
    })(el);
    return { el: el, words: words };
  });

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$('[data-reveal], [data-split], .steps, .tl-item, [data-count]');
  // Auto-stagger children of [data-stagger]
  $$('[data-stagger]').forEach(function (group) {
    var step = parseFloat(group.getAttribute('data-stagger')) || 0.1;
    $$('[data-reveal]', group).forEach(function (el, idx) { if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', (idx * step) + 's'); });
  });
  function revealNow(el) {
    el.classList.add('is-in');
    if (el.hasAttribute('data-count')) countUp(el);
  }
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        // Hero content waits for preloader/curtain
        if (el.closest('.hero') && !body.classList.contains('is-ready')) {
          document.addEventListener('tlx:ready', function () { revealNow(el); }, { once: true });
        } else revealNow(el);
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(revealNow);
  }

  /* ---------- Counters ---------- */
  function countUp(el) {
    if (el.dataset.done) return; el.dataset.done = '1';
    var target = parseFloat(el.getAttribute('data-count'));
    var decimals = (el.getAttribute('data-count').split('.')[1] || '').length;
    var dur = 2200, t0 = null;
    if (reduced) { el.textContent = target.toLocaleString(); return; }
    (function step(ts) {
      if (!t0) t0 = ts;
      var p = clamp((ts - t0) / dur, 0, 1);
      var v = target * (1 - Math.pow(1 - p, 4));
      el.textContent = decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
  }

  /* ---------- Hero slideshow ---------- */
  var hero = $('.hero');
  if (hero) {
    var slides = $$('.hero__slide', hero);
    var dots = $$('.hero__dot', hero);
    var cardNum = $('[data-hero-num]', hero);
    var cardText = $('[data-hero-text]', hero);
    var dur = 7000, idx = 0, timer;
    hero.style.setProperty('--dur', dur + 'ms');
    function go(n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); });
      dots.forEach(function (d, i) {
        d.classList.remove('is-active');
        d.classList.toggle('is-done', i < idx);
        d.setAttribute('aria-current', i === idx ? 'true' : 'false');
      });
      if (dots[idx]) { void dots[idx].offsetWidth; dots[idx].classList.add('is-active'); }
      var s = slides[idx];
      if (cardNum && s.dataset.num) cardNum.textContent = s.dataset.num;
      if (cardText && s.dataset.text) cardText.textContent = s.dataset.text;
      clearTimeout(timer);
      if (!reduced) timer = setTimeout(function () { go(idx + 1); }, dur);
    }
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); }); });
    if (slides.length) go(0);
    document.addEventListener('visibilitychange', function () { if (document.hidden) clearTimeout(timer); else go(idx); });
  }

  /* ---------- Parallax + horizontal scroll + highlight (single rAF loop) ---------- */
  var parallaxEls = $$('[data-parallax]');
  var hscrolls = $$('[data-hscroll]').map(function (sec) {
    return { sec: sec, track: $('.hscroll__track', sec), bar: $('.hscroll__progress i', sec), pinned: false };
  });
  var timelines = $$('.timeline').map(function (t) { return { el: t, fill: $('.timeline__fill', t) }; });

  function layoutHscroll() {
    hscrolls.forEach(function (h) {
      var should = innerWidth >= 1024 && !reduced;
      h.pinned = should;
      h.sec.classList.toggle('is-pinned', should);
      if (should) {
        h.track.style.transform = '';
        var dist = h.track.scrollWidth - innerWidth;
        h.dist = Math.max(dist, 0);
        h.sec.style.height = (h.dist + innerHeight) + 'px';
      } else {
        h.sec.style.height = '';
        h.track.style.transform = '';
      }
    });
  }
  layoutHscroll();
  window.addEventListener('resize', layoutHscroll);
  window.addEventListener('load', layoutHscroll);

  var ticking = false;
  function frame() {
    ticking = false;
    var vh = innerHeight;
    if (!reduced) {
      parallaxEls.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0.15;
        var center = r.top + r.height / 2 - vh / 2;
        el.style.transform = 'translate3d(0,' + (center * -speed).toFixed(1) + 'px,0)';
      });
    }
    hscrolls.forEach(function (h) {
      if (!h.pinned) return;
      var r = h.sec.getBoundingClientRect();
      var p = clamp(-r.top / (h.sec.offsetHeight - vh), 0, 1);
      h.track.style.transform = 'translate3d(' + (-p * h.dist).toFixed(1) + 'px,0,0)';
      if (h.bar) h.bar.style.transform = 'scaleX(' + p + ')';
    });
    hlGroups.forEach(function (g) {
      var r = g.el.getBoundingClientRect();
      var p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      var lit = Math.round(p * g.words.length);
      g.words.forEach(function (w, i) { w.classList.toggle('is-lit', i < lit); });
    });
    timelines.forEach(function (t) {
      if (!t.fill) return;
      var r = t.el.getBoundingClientRect();
      var p = clamp((vh * 0.6 - r.top) / r.height, 0, 1);
      t.fill.style.transform = 'translateX(-50%) scaleY(' + p + ')';
    });
  }
  function requestFrame() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('resize', requestFrame);
  frame();

  /* ---------- Testimonial slider ---------- */
  $$('[data-slider]').forEach(function (root) {
    var items = $$('.slide-t', root);
    var imgs = $$('.slider__visual img', root);
    var tag = $('.slider__tag span', root);
    var cur = $('.slider__count b', root);
    var bar = $('.slider__bar i', root);
    var d = 8000, i = 0, t;
    root.style.setProperty('--dur', d + 'ms');
    function show(n) {
      i = (n + items.length) % items.length;
      items.forEach(function (el, k) { el.classList.toggle('is-active', k === i); el.setAttribute('aria-hidden', String(k !== i)); });
      var imgIdx = parseInt(items[i].getAttribute('data-img') || i, 10) % (imgs.length || 1);
      imgs.forEach(function (im, k) { im.classList.toggle('is-active', k === imgIdx); });
      if (tag) tag.textContent = items[i].getAttribute('data-tag') || '';
      if (cur) cur.textContent = String(i + 1).padStart(2, '0');
      if (bar) { bar.classList.remove('run'); void bar.offsetWidth; if (!reduced) bar.classList.add('run'); }
      clearTimeout(t);
      if (!reduced) t = setTimeout(function () { show(i + 1); }, d);
    }
    var prev = $('[data-prev]', root), next = $('[data-next]', root);
    if (prev) prev.addEventListener('click', function () { show(i - 1); });
    if (next) next.addEventListener('click', function () { show(i + 1); });
    var sx = null;
    root.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) show(dx < 0 ? i + 1 : i - 1);
      sx = null;
    });
    root.addEventListener('mouseenter', function () { clearTimeout(t); if (bar) bar.style.animationPlayState = 'paused'; });
    root.addEventListener('mouseleave', function () { if (bar) bar.style.animationPlayState = ''; show(i); });
    show(0);
  });

  /* ---------- Tilt + spotlight cards ---------- */
  if (finePointer && !reduced) {
    $$('[data-tilt]').forEach(function (card) {
      var max = parseFloat(card.getAttribute('data-tilt')) || 6;
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', (x * 100) + '%');
        card.style.setProperty('--my', (y * 100) + '%');
        card.style.transform = 'perspective(1000px) rotateX(' + ((0.5 - y) * max) + 'deg) rotateY(' + ((x - 0.5) * max) + 'deg) translateY(-6px)';
      });
      card.addEventListener('mouseleave', function () { card.style.transform = ''; });
    });

    /* Magnetic buttons */
    $$('[data-magnetic]').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = 'translate(' + x * 0.25 + 'px,' + y * 0.35 + 'px)';
      });
      el.addEventListener('mouseleave', function () { el.style.transform = ''; });
    });

    /* Custom cursor */
    var cursor = $('.cursor'), dot = $('.cursor-dot');
    if (cursor && dot) {
      body.classList.add('has-cursor');
      var mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
      document.addEventListener('mousemove', function (e) {
        mx = e.clientX; my = e.clientY;
        dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      });
      (function loop() {
        cx += (mx - cx) * 0.18; cy += (my - cy) * 0.18;
        cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
        requestAnimationFrame(loop);
      })();
      document.addEventListener('mouseover', function (e) {
        var lbl = e.target.closest('[data-cursor]');
        var link = e.target.closest('a, button, [role="button"], input, select, textarea, label');
        cursor.classList.toggle('is-label', !!lbl);
        cursor.textContent = lbl ? lbl.getAttribute('data-cursor') : '';
        cursor.classList.toggle('is-link', !lbl && !!link);
      });
      document.addEventListener('mouseleave', function () { cursor.classList.add('is-hidden'); dot.classList.add('is-hidden'); });
      document.addEventListener('mouseenter', function () { cursor.classList.remove('is-hidden'); dot.classList.remove('is-hidden'); });
    }
  }

  /* ---------- Gallery filter + lightbox ---------- */
  var filterBtns = $$('[data-filter]');
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
      $$('.masonry__item').forEach(function (item) {
        var show = f === 'all' || (item.getAttribute('data-cat') || '').indexOf(f) !== -1;
        item.classList.toggle('is-hidden', !show);
      });
    });
  });

  var lb = $('.lightbox');
  if (lb) {
    var lbImg = $('img', lb), lbCap = $('figcaption', lb), lbCount = $('.lightbox__count', lb);
    var list = [], cur = 0, lastFocus;
    function visibleItems() { return $$('[data-lightbox]').filter(function (el) { return !el.classList.contains('is-hidden'); }); }
    function open(i) {
      list = visibleItems(); cur = i;
      render(); lastFocus = document.activeElement;
      lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false');
      body.style.overflow = 'hidden';
      $('.lightbox__close', lb).focus();
    }
    function render() {
      var el = list[cur]; if (!el) return;
      lbImg.style.opacity = 0;
      var src = el.getAttribute('data-lightbox') || $('img', el).src;
      var im = new Image();
      im.onload = function () { lbImg.src = src; lbImg.alt = $('img', el).alt; lbImg.style.opacity = 1; };
      im.src = src;
      lbCap.textContent = el.getAttribute('data-title') || $('img', el).alt;
      lbCount.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
    }
    function close() { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); body.style.overflow = ''; if (lastFocus) lastFocus.focus(); }
    document.addEventListener('click', function (e) {
      var item = e.target.closest('[data-lightbox]');
      if (!item) return;
      e.preventDefault();
      open(visibleItems().indexOf(item));
    });
    $('.lightbox__close', lb).addEventListener('click', close);
    $('.lightbox__prev', lb).addEventListener('click', function () { cur = (cur - 1 + list.length) % list.length; render(); });
    $('.lightbox__next', lb).addEventListener('click', function () { cur = (cur + 1) % list.length; render(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') $('.lightbox__prev', lb).click();
      if (e.key === 'ArrowRight') $('.lightbox__next', lb).click();
    });
  }

  /* ---------- Sub-nav scroll spy (programs page) ---------- */
  var subLinks = $$('.subnav a[href^="#"]');
  if (subLinks.length && 'IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        subLinks.forEach(function (l) { l.classList.toggle('is-active', l.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    subLinks.forEach(function (l) { var t = $(l.getAttribute('href')); if (t) spy.observe(t); });
  }

  /* ---------- Contact / enquiry forms: compose to email or WhatsApp ---------- */
  var ORG_EMAIL = 'tolexars@gmail.com';
  var ORG_WA = '2349065038786';
  $$('form[data-compose]').forEach(function (form) {
    var status = $('.form__status', form);
    function compose() {
      var fd = new FormData(form);
      var subject = (form.getAttribute('data-subject') || 'Enquiry') + (fd.get('name') ? ' — ' + fd.get('name') : '');
      var lines = [];
      fd.forEach(function (v, k) { if (v && k !== 'message') lines.push(k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' ') + ': ' + v); });
      lines.push('', String(fd.get('message') || ''));
      return { subject: subject, body: lines.join('\n') };
    }
    function valid() {
      if (form.checkValidity()) return true;
      form.reportValidity(); return false;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!valid()) return;
      var m = compose();
      location.href = 'mailto:' + ORG_EMAIL + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
      if (status) { status.textContent = 'Your email app is opening with your message ready to send. Prefer chat? Use the WhatsApp button.'; status.classList.add('is-shown'); }
    });
    var wa = $('[data-wa]', form);
    if (wa) wa.addEventListener('click', function () {
      if (!valid()) return;
      var m = compose();
      window.open('https://wa.me/' + ORG_WA + '?text=' + encodeURIComponent(m.subject + '\n\n' + m.body), '_blank', 'noopener');
      if (status) { status.textContent = 'WhatsApp is opening with your message. Thank you for reaching out!'; status.classList.add('is-shown'); }
    });
  });

  /* ---------- Keyboard support for div/span buttons + Escape for volunteer modals ---------- */
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('role') === 'button' && t.tagName !== 'BUTTON') { e.preventDefault(); t.click(); }
    if (e.key === 'Escape') {
      $$('.modal').forEach(function (m) { if (m.style.display === 'block') { var c = $('.close-modal', m); if (c) c.click(); } });
    }
  });

  /* ---------- Footer year ---------- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
