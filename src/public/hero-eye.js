// Ducky Ledger — hero duck blink.
// Visual only: animates a small SVG eye overlay on the hero banner. Does NOT
// touch OCR, export, storage, Drive, or any app logic. Vanilla + lightweight.
(function () {
  function init() {
    var svg = document.querySelector('.hero-eye');
    if (!svg) return;

    var eyewhite = svg.querySelector('[data-eyewhite]');
    var pupil = svg.querySelector('[data-pupil]');
    var highlight = svg.querySelector('[data-highlight]');
    if (!eyewhite) return;

    // Respect reduced-motion: keep the eye open, never animate.
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var openRy = eyewhite.getAttribute('ry'); // store original ry (restore target)
    var nextTimer = null;
    var reopenTimer = null;

    function close() {
      eyewhite.setAttribute('ry', '0.8');          // squish eye white vertically
      if (pupil) pupil.style.opacity = '0';        // pupil/highlight briefly fade out
      if (highlight) highlight.style.opacity = '0';
      reopenTimer = setTimeout(open, 130);         // restore after ~130ms
    }

    function open() {
      eyewhite.setAttribute('ry', openRy);
      if (pupil) pupil.style.opacity = '1';
      if (highlight) highlight.style.opacity = '1';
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
