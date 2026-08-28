/* ============================================================
   main.js — boot sequence. Loaded last.

   1. Start sampling scroll position (must be first so every other
      per-frame subscriber reads fresh values in the same frame).
   2. Spin up the WebGL hero background.
   3. Wire the cursor and all motion modules.
   4. Run the loader; when it lifts, play the hero entrance.
   ============================================================ */
(function (PF) {
  'use strict';

  if (!PF) return;

  function boot() {
    PF.motion.initScrollState();

    var shader = PF.shader.create(PF.qs('[data-shader]'));

    PF.cursor.init();
    PF.motion.init(shader);

    PF.motion.initLoader(function () {
      PF.motion.revealHero();
    });

    // Web fonts change text metrics, which changes the width of the
    // horizontal track and the height of the document. Re-measure.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        window.dispatchEvent(new Event('resize'));
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.PF);
