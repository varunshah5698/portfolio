/* ============================================================
   motion.js — every scroll-driven and interaction animation.

   Modules, in order of appearance on the page:
     loader        preloader counter + curtain lift
     menu          mobile overlay
     splits        per-character / per-word text reveals
     reveals       IntersectionObserver stagger
     progress      top scroll-progress bar
     marquee       infinite strip, reacts to scroll velocity
     counters      count-up stats
     scramble      glyph shuffle on hover
     horizontal    scroll-pinned DSA topics section
     tilt          card parallax tilt
     accents       accent-colour switcher
     copy          copy-to-clipboard button
     clock         live local time in the footer
   ============================================================ */
(function (PF) {
  'use strict';

  /* ---- shared scroll state, sampled once per frame -------
     Registered first so every other tick() reads fresh values. */
  var S = { y: 0, prev: 0, vel: 0, max: 1, vh: 0 };

  function measure() {
    S.vh = window.innerHeight;
    S.max = Math.max(1, document.documentElement.scrollHeight - S.vh);
  }

  function initScrollState() {
    S.y = S.prev = window.scrollY || window.pageYOffset || 0;
    measure();
    PF.onResize(measure);
    window.addEventListener('load', measure);

    PF.tick(function () {
      S.prev = S.y;
      S.y = window.scrollY || window.pageYOffset || 0;
      S.vel = S.y - S.prev;
    });
  }

  /* ---- loader -------------------------------------------- */
  function initLoader(onDone) {
    var loader = PF.qs('[data-loader]');
    var countEl = PF.qs('[data-loader-count]');
    var fillEl = PF.qs('[data-loader-fill]');

    function finish() {
      document.body.classList.remove('is-loading');
      if (loader) loader.classList.add('is-done');
      if (onDone) onDone();
      window.setTimeout(function () {
        if (loader && loader.parentNode) loader.parentNode.removeChild(loader);
      }, 1200);
    }

    if (!loader || !countEl || !fillEl) { finish(); return; }

    var duration = PF.reduced() ? 250 : 1450;
    var start = performance.now();
    var loaded = document.readyState === 'complete';
    var shown = -1;

    window.addEventListener('load', function () { loaded = true; });
    // Never let a slow font or image hold the page hostage.
    window.setTimeout(function () { loaded = true; }, 3500);

    var stop = PF.tick(function (now) {
      var t = PF.clamp((now - start) / duration, 0, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      var p = loaded ? eased : Math.min(eased, 0.92);

      var pct = Math.round(p * 100);
      if (pct !== shown) {
        shown = pct;
        countEl.textContent = pct < 10 ? '0' + pct : String(pct);
        fillEl.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      }

      if (p >= 1) {
        stop();
        window.setTimeout(finish, PF.reduced() ? 0 : 280);
      }
    });
  }

  /* ---- mobile menu --------------------------------------- */
  function initMenu() {
    var btn = PF.qs('[data-menu-toggle]');
    var menu = PF.qs('[data-menu]');
    if (!btn || !menu) return;

    var links = PF.qsa('a', menu);
    links.forEach(function (a, i) { a.style.setProperty('--i', i); });

    function setOpen(open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menu.hidden = !open;
      document.body.classList.toggle('is-locked', open);
    }

    btn.addEventListener('click', function () {
      setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });

    links.forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        btn.focus();
      }
    });
  }

  /* ---- text splitting ------------------------------------ */
  function initSplits() {
    PF.qsa('[data-split]').forEach(PF.splitChars);
    PF.qsa('[data-split-words]').forEach(PF.splitWords);

    // Re-index characters across each group so multi-line headings
    // stagger continuously instead of restarting per line.
    ['.hero__title', '.contact__shout'].forEach(function (sel) {
      var group = PF.qs(sel);
      if (!group) return;
      PF.qsa('.char', group).forEach(function (c, i) { c.style.setProperty('--i', i); });
    });

    // The big contact heading animates when it scrolls into view.
    var shout = PF.qs('.contact__shout');
    if (shout) PF.inView([shout], function (el) { el.classList.add('is-in'); }, { threshold: 0.35 });

    var lead = PF.qs('.about__lead');
    if (lead) PF.inView([lead], function (el) { el.classList.add('is-in'); }, { threshold: 0.25 });
  }

  function revealHero() {
    var title = PF.qs('.hero__title');
    if (title) title.classList.add('is-in');
    PF.qsa('.hero [data-reveal]').forEach(function (el, i) {
      el.style.setProperty('--d', i + 4);
      el.classList.add('is-in');
    });
  }

  /* ---- generic reveals ----------------------------------- */
  function initReveals() {
    var els = PF.qsa('[data-reveal]').filter(function (el) { return !el.closest('.hero'); });

    // Stagger siblings that share a parent.
    var seen = new Map();
    els.forEach(function (el) {
      var n = seen.get(el.parentNode) || 0;
      el.style.setProperty('--d', n);
      seen.set(el.parentNode, n + 1);
    });

    PF.inView(els, function (el) { el.classList.add('is-in'); });
  }

  /* ---- scroll progress ----------------------------------- */
  function initProgress() {
    var bar = PF.qs('[data-progress-bar]');
    if (!bar) return;
    var last = -1;
    PF.tick(function () {
      var p = PF.clamp(S.y / S.max, 0, 1);
      if (Math.abs(p - last) < 0.0008) return;
      last = p;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    });
  }

  /* ---- marquee ------------------------------------------- */
  function initMarquee() {
    var wrap = PF.qs('[data-marquee]');
    var track = PF.qs('[data-marquee-track]');
    if (!wrap || !track) return;

    var group = PF.qs('.marquee__group', track);
    if (!group) return;

    if (PF.reduced()) return; // leave it static

    var groupWidth = 0;
    var x = 0;
    var vel = 0;
    var visible = true;

    function build() {
      // Remove clones, measure the original, then clone enough to
      // cover the viewport twice over so the wrap is never visible.
      PF.qsa('.marquee__group', track).forEach(function (g, i) {
        if (i > 0) track.removeChild(g);
      });
      groupWidth = group.getBoundingClientRect().width;
      if (!groupWidth) return;
      var needed = Math.ceil((window.innerWidth * 2) / groupWidth) + 1;
      for (var i = 1; i < needed; i++) {
        var clone = group.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      }
    }

    build();
    PF.onResize(build);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }, { threshold: 0 }).observe(wrap);
    }

    PF.tick(function () {
      if (!visible || !groupWidth) return;

      // Scroll velocity gives the strip a shove; it decays back to base.
      vel = PF.lerp(vel, 0, 0.08);
      if (Math.abs(S.vel) > Math.abs(vel)) vel = PF.clamp(S.vel * 0.9, -60, 60);

      x -= 0.85 + vel;
      while (x <= -groupWidth) x += groupWidth;
      while (x > 0) x -= groupWidth;

      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    });
  }

  /* ---- count-up stats ------------------------------------ */
  function initCounters() {
    var els = PF.qsa('[data-count]');
    if (!els.length) return;

    PF.inView(els, function (el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-count-suffix') || '';

      if (PF.reduced()) { el.textContent = target + suffix; return; }

      var start = performance.now();
      var dur = 1500;
      var stop = PF.tick(function (now) {
        var t = PF.clamp((now - start) / dur, 0, 1);
        var eased = 1 - Math.pow(1 - t, 4);
        el.textContent = Math.round(target * eased) + (t >= 1 ? suffix : '');
        if (t >= 1) stop();
      });
    }, { threshold: 0.6 });
  }

  /* ---- hover scramble ------------------------------------ */
  function initScramble() {
    if (PF.reduced()) return;
    var GLYPHS = '!<>-_\\/[]{}—=+*^?#________';

    PF.qsa('[data-scramble]').forEach(function (el) {
      var original = el.textContent;
      var busy = false;

      el.addEventListener('pointerenter', function () {
        if (busy) return;
        busy = true;

        var start = performance.now();
        var dur = 420;
        var chars = original.split('');

        var stop = PF.tick(function (now) {
          var t = PF.clamp((now - start) / dur, 0, 1);
          // Characters resolve left to right.
          var settled = Math.floor(t * chars.length * 1.25);
          var out = '';
          for (var i = 0; i < chars.length; i++) {
            if (i < settled || chars[i] === ' ') out += chars[i];
            else out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
          el.textContent = out;
          if (t >= 1) { el.textContent = original; busy = false; stop(); }
        });
      });
    });
  }

  /* ---- pinned horizontal DSA topics section -------------- */
  function initHorizontal() {
    var section = PF.qs('[data-horizontal]');
    if (!section) return;

    var track = PF.qs('[data-horizontal-track]', section);
    var viewport = PF.qs('.topics__viewport', section);
    var rail = PF.qs('[data-horizontal-rail]', section);
    var hint = PF.qs('[data-horizontal-hint]', section);
    if (!track || !viewport) return;

    var small = window.matchMedia('(max-width: 760px)');
    var active = false;
    var top = 0;
    var span = 1;
    var distance = 0;
    var current = 0;
    var targetX = 0;

    function teardown() {
      active = false;
      section.style.height = '';
      track.style.transform = '';
      if (rail) rail.style.transform = '';
      current = targetX = 0;
    }

    function layout() {
      if (small.matches || PF.reduced()) { teardown(); measure(); return; }

      section.style.height = '';
      distance = Math.max(0, track.scrollWidth - viewport.clientWidth);

      if (distance < 40) { teardown(); measure(); return; }

      section.style.height = (window.innerHeight + distance) + 'px';
      var rect = section.getBoundingClientRect();
      top = rect.top + (window.scrollY || window.pageYOffset || 0);
      span = Math.max(1, section.offsetHeight - window.innerHeight);
      active = true;
      measure();
    }

    layout();
    PF.onResize(layout);
    window.addEventListener('load', layout);
    if (small.addEventListener) small.addEventListener('change', layout);

    PF.tick(function () {
      if (!active) return;

      var progress = PF.clamp((S.y - top) / span, 0, 1);
      targetX = -distance * progress;
      current = PF.lerp(current, targetX, 0.12);

      track.style.transform = 'translate3d(' + current.toFixed(2) + 'px,0,0)';
      if (rail) rail.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
      if (hint) hint.classList.toggle('is-gone', progress > 0.03);
    });
  }

  /* ---- card tilt ----------------------------------------- */
  function initTilt() {
    if (!PF.fine() || PF.reduced()) return;

    PF.qsa('[data-tilt]').forEach(function (el) {
      el.addEventListener('pointerenter', function () { el.style.transition = 'transform 0.15s linear'; });

      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5;
        var ny = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform =
          'perspective(1000px) rotateY(' + (nx * 7).toFixed(2) + 'deg) rotateX(' +
          (-ny * 7).toFixed(2) + 'deg) translateZ(0)';
      }, { passive: true });

      el.addEventListener('pointerleave', function () {
        el.style.transition = '';
        el.style.transform = '';
      });
    });
  }

  /* ---- accent switcher ----------------------------------- */
  function initAccents(shader) {
    var btns = PF.qsa('[data-accent-set]');
    if (!btns.length) return;

    function apply(name, persist) {
      document.documentElement.setAttribute('data-accent', name);
      btns.forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-accent-set') === name);
      });
      // Let the CSS variables settle before the shader re-reads them.
      requestAnimationFrame(function () {
        if (shader && shader.syncColours) shader.syncColours();
      });
      if (persist) { try { localStorage.setItem('pf-accent', name); } catch (e) {} }
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        apply(b.getAttribute('data-accent-set'), true);
      });
    });

    var saved = null;
    try { saved = localStorage.getItem('pf-accent'); } catch (e) {}
    if (saved) apply(saved, false);
  }

  /* ---- copy to clipboard --------------------------------- */
  function initCopy() {
    PF.qsa('[data-copy]').forEach(function (btn) {
      var textEl = PF.qs('[data-copy-text]', btn) || btn;
      var original = textEl.textContent;
      var value = btn.getAttribute('data-copy');
      var timer = null;

      function done(ok) {
        textEl.textContent = ok ? 'copied to clipboard' : value;
        btn.classList.add('is-copied');
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          textEl.textContent = original;
          btn.classList.remove('is-copied');
        }, 1800);
      }

      btn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(function () { done(true); }, function () { done(false); });
          return;
        }
        // Fallback for non-secure contexts (e.g. opened from file://)
        try {
          var ta = document.createElement('textarea');
          ta.value = value;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          done(ok);
        } catch (e) { done(false); }
      });
    });
  }

  /* ---- footer clock -------------------------------------- */
  function initClock() {
    var el = PF.qs('[data-clock]');
    if (!el) return;

    function pad(n) { return n < 10 ? '0' + n : String(n); }
    function paint() {
      var d = new Date();
      el.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + ' local';
    }
    paint();
    window.setInterval(paint, 1000);
  }

  PF.motion = {
    initScrollState: initScrollState,
    initLoader: initLoader,
    revealHero: revealHero,
    init: function (shader) {
      initMenu();
      initSplits();
      initReveals();
      initProgress();
      initMarquee();
      initCounters();
      initScramble();
      initHorizontal();
      initTilt();
      initAccents(shader);
      initCopy();
      initClock();
    }
  };
})(window.PF);
