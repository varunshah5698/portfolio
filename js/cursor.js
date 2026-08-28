/* ============================================================
   cursor.js — custom cursor + magnetic buttons.

   The dot tracks the pointer 1:1; the ring trails behind with a
   lerp so it feels weighted. Hovering anything interactive swells
   the ring and, if the element carries data-cursor-label, prints
   that label inside it.

   Skipped entirely on coarse pointers and under reduced motion.
   ============================================================ */
(function (PF) {
  'use strict';

  function initCursor() {
    var root = PF.qs('[data-cursor]');
    if (!root || !PF.fine() || PF.reduced()) return;

    var dot   = PF.qs('.cursor__dot', root);
    var ring  = PF.qs('.cursor__ring', root);
    var label = PF.qs('[data-cursor-label]', root);

    var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    var slow    = { x: pointer.x, y: pointer.y };
    var seen = false;

    // Stay invisible until the pointer actually moves, so it never
    // flashes in the middle of the screen on load.
    root.style.opacity = '0';

    window.addEventListener('pointermove', function (e) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!seen) { seen = true; slow.x = pointer.x; slow.y = pointer.y; root.style.opacity = '1'; }
    }, { passive: true });

    // Hide when the pointer leaves the document entirely
    document.addEventListener('pointerleave', function () { root.style.opacity = '0'; });
    document.addEventListener('pointerenter', function () { root.style.opacity = '1'; });

    PF.tick(function () {
      slow.x = PF.lerp(slow.x, pointer.x, 0.16);
      slow.y = PF.lerp(slow.y, pointer.y, 0.16);
      dot.style.transform  = 'translate(' + pointer.x + 'px,' + pointer.y + 'px) translate(-50%,-50%)';
      ring.style.transform = 'translate(' + slow.x + 'px,' + slow.y + 'px) translate(-50%,-50%)';
    });

    /* Delegated hover state — works for elements added later too. */
    var HOT = 'a, button, [data-cursor-label], [data-scramble], .card, .grid li';

    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest ? e.target.closest(HOT) : null;
      if (!t) return;
      root.classList.add('is-hot');
      var withLabel = e.target.closest('[data-cursor-label]');
      label.textContent = withLabel ? (withLabel.getAttribute('data-cursor-label') || '') : '';
    }, { passive: true });

    document.addEventListener('pointerout', function (e) {
      var t = e.target.closest ? e.target.closest(HOT) : null;
      if (!t) return;
      // Ignore moves between children of the same hot element
      if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(HOT) === t) return;
      root.classList.remove('is-hot');
      label.textContent = '';
    }, { passive: true });
  }

  /* ---- magnetic buttons ---------------------------------
     Nudges the element toward the pointer while it is nearby. */
  function initMagnetic() {
    if (!PF.fine() || PF.reduced()) return;
    var els = PF.qsa('[data-magnetic]');
    if (!els.length) return;

    els.forEach(function (el) {
      var strength = parseFloat(el.getAttribute('data-magnetic')) || 0.28;
      var target = { x: 0, y: 0 };
      var current = { x: 0, y: 0 };
      var active = false;
      var stop = null;

      function loop() {
        current.x = PF.lerp(current.x, target.x, 0.14);
        current.y = PF.lerp(current.y, target.y, 0.14);
        el.style.transform = 'translate(' + current.x.toFixed(2) + 'px,' + current.y.toFixed(2) + 'px)';
        // Park the loop once we have settled back to rest
        if (!active && Math.abs(current.x) < 0.05 && Math.abs(current.y) < 0.05) {
          el.style.transform = '';
          if (stop) { stop(); stop = null; }
        }
      }

      function start() { if (!stop) stop = PF.tick(loop); }

      el.addEventListener('pointerenter', function () { active = true; start(); });

      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        target.x = (e.clientX - (r.left + r.width / 2)) * strength;
        target.y = (e.clientY - (r.top + r.height / 2)) * strength;
      }, { passive: true });

      el.addEventListener('pointerleave', function () {
        active = false;
        target.x = 0; target.y = 0;
        start();
      });
    });
  }

  PF.cursor = { init: function () { initCursor(); initMagnetic(); } };
})(window.PF);
