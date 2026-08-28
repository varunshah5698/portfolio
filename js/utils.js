/* ============================================================
   utils.js — shared helpers, exposed on the global `PF` namespace.
   Loaded first. No build step, no dependencies.
   ============================================================ */
window.PF = (function () {
  'use strict';

  var qs  = function (sel, root) { return (root || document).querySelector(sel); };
  var qsa = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  var clamp = function (v, min, max) { return v < min ? min : v > max ? max : v; };
  var lerp  = function (a, b, t) { return a + (b - a) * t; };

  var reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fineQuery    = window.matchMedia('(pointer: fine)');

  var reduced = function () { return reducedQuery.matches; };
  var fine    = function () { return fineQuery.matches; };

  /* ---- one shared rAF loop -------------------------------
     Every animated module subscribes here rather than starting
     its own loop, so we only ever have a single frame callback. */
  var subs = [];
  var running = false;

  function frame(now) {
    for (var i = 0; i < subs.length; i++) {
      try { subs[i](now); } catch (e) { /* keep the loop alive */ }
    }
    if (running) requestAnimationFrame(frame);
  }

  function tick(fn) {
    subs.push(fn);
    if (!running) { running = true; requestAnimationFrame(frame); }
    return function off() {
      var i = subs.indexOf(fn);
      if (i > -1) subs.splice(i, 1);
    };
  }

  /* ---- resize / scroll, throttled to a frame ------------- */
  function onResize(fn) {
    var pending = false;
    function handler() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; fn(); });
    }
    window.addEventListener('resize', handler, { passive: true });
    window.addEventListener('orientationchange', handler, { passive: true });
    return handler;
  }

  /* ---- colour ------------------------------------------- */
  // "#ccff00" -> [0.8, 1, 0] (normalised, for GLSL uniforms)
  function hexToRgbNorm(hex) {
    var h = String(hex).trim().replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n) || h.length !== 6) return [1, 1, 1];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  /* ---- text splitting ------------------------------------
     Wraps each character (or word) in a span and sets --i so
     CSS can stagger the transitions. Preserves spaces.

     Accessibility: split text reads badly letter-by-letter, so the
     split element is marked aria-hidden and a visually-hidden copy
     of the original string is inserted beside it for screen readers. */
  function srCopy(el, text) {
    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    if (el.parentNode) el.parentNode.insertBefore(sr, el);
    el.setAttribute('aria-hidden', 'true');
  }

  function splitChars(el) {
    if (el.dataset.split === 'done') return;
    var text = el.textContent;
    var frag = document.createDocumentFragment();
    var index = 0;

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === ' ') { frag.appendChild(document.createTextNode(' ')); continue; }
      var span = document.createElement('span');
      span.className = 'char';
      span.textContent = ch;
      span.style.setProperty('--i', index++);
      frag.appendChild(span);
    }

    srCopy(el, text);
    el.textContent = '';
    el.appendChild(frag);
    el.dataset.split = 'done';
    return index;
  }

  function splitWords(el) {
    if (el.dataset.splitWords === 'done') return;
    var text = el.textContent.trim();
    var words = text.split(/\s+/);
    var frag = document.createDocumentFragment();

    for (var i = 0; i < words.length; i++) {
      var outer = document.createElement('span');
      outer.className = 'word';
      var inner = document.createElement('span');
      inner.textContent = words[i];
      inner.style.setProperty('--i', i);
      outer.appendChild(inner);
      frag.appendChild(outer);
      if (i < words.length - 1) frag.appendChild(document.createTextNode(' '));
    }

    srCopy(el, words.join(' '));
    el.textContent = '';
    el.appendChild(frag);
    el.dataset.splitWords = 'done';
    return words.length;
  }

  /* ---- viewport observer -------------------------------- */
  function inView(els, cb, opts) {
    var options = Object.assign({ threshold: 0.2, rootMargin: '0px 0px -8% 0px', once: true }, opts || {});

    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { cb(el); });
      return null;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        cb(entry.target);
        if (options.once) io.unobserve(entry.target);
      });
    }, { threshold: options.threshold, rootMargin: options.rootMargin });

    els.forEach(function (el) { io.observe(el); });
    return io;
  }

  return {
    qs: qs, qsa: qsa,
    clamp: clamp, lerp: lerp,
    reduced: reduced, fine: fine,
    tick: tick, onResize: onResize,
    hexToRgbNorm: hexToRgbNorm, cssVar: cssVar,
    splitChars: splitChars, splitWords: splitWords,
    inView: inView
  };
})();
