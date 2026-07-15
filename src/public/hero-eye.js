// Ducky Ledger — hero duck blink.
// Visual only: animates a small SVG eye overlay on the hero banner. Does NOT
// touch OCR, export, storage, Drive, or any app logic. Vanilla + lightweight.
(function () {
  function init() {
    var svg = document.querySelector('.hero-eye');
    if (!svg) return;

    // Supports one OR two eyes — every [data-eyewhite] blinks in sync, every
    // [data-pupil]/[data-highlight] fades with it.
    var eyes = Array.prototype.slice.call(svg.querySelectorAll('[data-eyewhite]'));
    var fades = Array.prototype.slice.call(svg.querySelectorAll('[data-pupil],[data-highlight]'));
    if (!eyes.length) return;

    // Respect reduced-motion: keep the eyes open, never animate.
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var openRy = eyes.map(function (e) { return e.getAttribute('ry'); }); // per-eye original ry
    var nextTimer = null;
    var reopenTimer = null;

    function close() {
      eyes.forEach(function (e) { e.setAttribute('ry', '0.8'); });   // squish each eye vertically
      fades.forEach(function (f) { f.style.opacity = '0'; });        // pupils/highlights fade out
      reopenTimer = setTimeout(open, 130);                           // restore after ~130ms
    }

    function open() {
      eyes.forEach(function (e, i) { e.setAttribute('ry', openRy[i]); });
      fades.forEach(function (f) { f.style.opacity = '1'; });
    }

    function blink() {
      close();
      if (Math.random() < 0.3) {                   // ~30% of blinks are a double blink
        setTimeout(close, 300);                    // second blink after the first reopens
      }
    }

    function schedule() {
      var delay = 2800 + Math.random() * 2800;     // randomized 2.8s–5.6s interval
      nextTimer = setTimeout(function () {
        blink();
        schedule();
      }, delay);
    }

    // Pause the loop while the tab is hidden (stay lightweight), resume on return.
    document.addEventListener('visibilitychange', function () {
      clearTimeout(nextTimer);
      clearTimeout(reopenTimer);
      open();
      if (!document.hidden) schedule();
    });

    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
