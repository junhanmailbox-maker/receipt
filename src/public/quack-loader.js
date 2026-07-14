// Ducky Ledger — QUACK! canvas loader.
// A self-playing Pong game erodes a pixel-art "QUACK!" wordmark, shown inside the
// processing overlay while receipts are being read/exported. Adapted from the
// reference "Pong canvas" block: same collision logic (update()), only the palette,
// the wordmark, and how the ball is drawn (a tiny duck face) are changed.
//
// Exposes window.QuackLoader.start()/stop() so app.js can run it only while the
// loading overlay is visible and cleanly cancel rAF + ResizeObserver when hidden.
(function () {
  const LETTER_SPACING = 1;

  // 5-row pixel font for QUACK! (U/A/C copied from the reference; Q/K/! added).
  const PIXEL_MAP = {
    Q: [[1,1,1,1],[1,0,0,1],[1,0,0,1],[1,0,1,1],[1,1,1,1]],
    U: [[1,0,0,1],[1,0,0,1],[1,0,0,1],[1,0,0,1],[1,1,1,1]],
    A: [[0,1,1,0],[1,0,0,1],[1,1,1,1],[1,0,0,1],[1,0,0,1]],
    C: [[1,1,1,1],[1,0,0,0],[1,0,0,0],[1,0,0,0],[1,1,1,1]],
    K: [[1,0,0,1],[1,0,1,0],[1,1,0,0],[1,0,1,0],[1,0,0,1]],
    '!': [[1],[1],[1],[0],[1]],
  };

  let canvas = null;
  let ctx = null;
  let colors = null;
  let pixels = [];
  let ball = { x: 0, y: 0, dx: 0, dy: 0, radius: 0 };
  let paddles = [];
  let scale = 1;
  let rafId = null;
  let ro = null;
  let running = false;
  let framesSinceHit = 0;   // anti-stall: frames since the ball last broke a block

  // Read the app's live Ducky Ledger design tokens; JS can't use CSS vars on a
  // canvas, so resolve them here with safe fallbacks matching :root.
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const tok = (name, fallback) => (cs.getPropertyValue(name).trim() || fallback);
    return {
      bg:       tok('--white', '#ffffff'),
      pixel:    tok('--black', '#1a1a1a'),        // unhit QUACK! pixels
      pixelHit: tok('--yellow-soft', '#fff3c4'),  // eroded pixels fade to pale yellow
      paddle:   tok('--yellow-strong', '#f5b800'),
      duckBody: tok('--yellow', '#ffcf33'),
      beak:     tok('--yellow-strong', '#f5b800'),
      outline:  tok('--black', '#1a1a1a'),
      eye:      tok('--white', '#ffffff'),
    };
  }

  function calculateWordWidth(word, pixelSize) {
    return word.split('').reduce((width, letter) => {
      const map = PIXEL_MAP[letter];
      const w = map ? map[0].length : 0;
      return width + w * pixelSize + LETTER_SPACING * pixelSize;
    }, 0) - LETTER_SPACING * pixelSize;
  }

  function resize() {
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    canvas.width = Math.round(rect.width);
    canvas.height = Math.round(rect.height);
    scale = Math.min(canvas.width / 1000, canvas.height / 1000);
    initialize();
  }

  // Build the QUACK! pixel field + ball + 4 paddles. Ball/paddle shape is kept
  // identical to the reference so the collision math in update() is unchanged.
  function initialize() {
    const BASE_PIXEL_SIZE = 8 * scale;
    pixels = [];

    const word = 'QUACK!';
    const baseWidth = calculateWordWidth(word, BASE_PIXEL_SIZE) || 1;
    const scaleFactor = (canvas.width * 0.8) / baseWidth;
    const adj = BASE_PIXEL_SIZE * scaleFactor;

    const wordWidth = calculateWordWidth(word, adj);
    const wordH = 5 * adj;
    let startX = (canvas.width - wordWidth) / 2;
    const startY = (canvas.height - wordH) / 2;

    word.split('').forEach((letter) => {
      const map = PIXEL_MAP[letter];
      if (!map) return;
      for (let i = 0; i < map.length; i++) {
        for (let j = 0; j < map[i].length; j++) {
          if (map[i][j]) {
            pixels.push({ x: startX + j * adj, y: startY + i * adj, size: adj, hit: false });
          }
        }
      }
      startX += (map[0].length + LETTER_SPACING) * adj;
    });

    // Speed derived from the on-screen pixel size (not the tiny window-scale), so
    // the duck stays lively inside the compact loading card. Kept gentle/slow.
    const speed = Math.max(1.2, adj * 0.38);
    // Asymmetric dx/dy so the ball does NOT trace a fixed 45° lattice (which would
    // leave some blocks forever unreachable). Combined with the anti-stall steer
    // in update(), the whole wordmark always gets eroded.
    ball = {
      x: canvas.width * 0.9,
      y: canvas.height * 0.15,
      dx: -speed,
      dy: speed * 0.72,
      radius: adj / 2,
    };
    framesSinceHit = 0;

    const pw = adj;            // paddle thickness (short side)
    const pl = 6 * adj;        // paddle length (long side) — compact for a small card
    paddles = [
      { x: 0,                     y: canvas.height/2 - pl/2, width: pw, height: pl, targetY: canvas.height/2 - pl/2, isVertical: true  },
      { x: canvas.width - pw,     y: canvas.height/2 - pl/2, width: pw, height: pl, targetY: canvas.height/2 - pl/2, isVertical: true  },
      { x: canvas.width/2 - pl/2, y: 0,                      width: pl, height: pw, targetY: canvas.width/2 - pl/2,  isVertical: false },
      { x: canvas.width/2 - pl/2, y: canvas.height - pw,     width: pl, height: pw, targetY: canvas.width/2 - pl/2,  isVertical: false },
    ];
  }

  // Aim the ball at a still-standing block (with a little random spread) so it can
  // never orbit forever without breaking anything — guarantees full erosion.
  function steerToUnhit() {
    const remaining = pixels.filter((px) => !px.hit);
    if (!remaining.length) return;
    const target = remaining[Math.floor(Math.random() * remaining.length)];
    const tx = target.x + target.size / 2;
    const ty = target.y + target.size / 2;
    const ang = Math.atan2(ty - ball.y, tx - ball.x) + (Math.random() - 0.5) * 0.5;
    const spd = Math.hypot(ball.dx, ball.dy) || ball.radius || 3;
    ball.dx = Math.cos(ang) * spd;
    ball.dy = Math.sin(ang) * spd;
  }

  // Last-resort guarantee: erode the block nearest the ball. Used only when a
  // block resists for a long time (e.g. a paddle keeps deflecting the ball away),
  // so the wordmark always finishes eroding.
  function breakNearestUnhit() {
    let best = null;
    let bestDist = Infinity;
    for (const px of pixels) {
      if (px.hit) continue;
      const dx = px.x + px.size/2 - ball.x;
      const dy = px.y + px.size/2 - ball.y;
      const d = dx*dx + dy*dy;
      if (d < bestDist) { bestDist = d; best = px; }
    }
    if (best) best.hit = true;
  }

  function update() {
    ball.x += ball.dx;
    ball.y += ball.dy;

    // Clamped wall bounce — keeps the ball on-screen (a plain velocity flip could
    // let a fast step escape the canvas and appear to vanish / freeze).
    if (ball.x < ball.radius)                    { ball.x = ball.radius;                    ball.dx =  Math.abs(ball.dx); }
    else if (ball.x > canvas.width - ball.radius){ ball.x = canvas.width - ball.radius;     ball.dx = -Math.abs(ball.dx); }
    if (ball.y < ball.radius)                    { ball.y = ball.radius;                    ball.dy =  Math.abs(ball.dy); }
    else if (ball.y > canvas.height - ball.radius){ ball.y = canvas.height - ball.radius;   ball.dy = -Math.abs(ball.dy); }

    // Paddle collisions (unchanged)
    paddles.forEach((p) => {
      if (p.isVertical) {
        if (ball.x - ball.radius < p.x + p.width &&
            ball.x + ball.radius > p.x &&
            ball.y > p.y && ball.y < p.y + p.height) {
          ball.dx = -ball.dx;
        }
      } else {
        if (ball.y - ball.radius < p.y + p.height &&
            ball.y + ball.radius > p.y &&
            ball.x > p.x && ball.x < p.x + p.width) {
          ball.dy = -ball.dy;
        }
      }
    });

    // Paddle AI — track the ball with easing (unchanged)
    paddles.forEach((p) => {
      if (p.isVertical) {
        p.targetY = Math.max(0, Math.min(canvas.height - p.height, ball.y - p.height/2));
        p.y += (p.targetY - p.y) * 0.1;
      } else {
        p.targetY = Math.max(0, Math.min(canvas.width - p.width, ball.x - p.width/2));
        p.x += (p.targetY - p.x) * 0.1;
      }
    });

    // Pixel collisions (overlap test + bounce — unchanged)
    let hitThisFrame = false;
    pixels.forEach((px) => {
      if (!px.hit &&
          ball.x + ball.radius > px.x &&
          ball.x - ball.radius < px.x + px.size &&
          ball.y + ball.radius > px.y &&
          ball.y - ball.radius < px.y + px.size) {
        px.hit = true;
        hitThisFrame = true;
        const cx = px.x + px.size/2;
        const cy = px.y + px.size/2;
        if (Math.abs(ball.x - cx) > Math.abs(ball.y - cy)) ball.dx = -ball.dx;
        else                                                ball.dy = -ball.dy;
      }
    });

    framesSinceHit = hitThisFrame ? 0 : framesSinceHit + 1;

    if (pixels.some((px) => !px.hit)) {
      // Periodically steer the ball at a surviving block so the whole wordmark erodes.
      if (framesSinceHit > 0 && framesSinceHit % 70 === 0) steerToUnhit();
      // If a block still resists after repeated steers, erode the nearest one
      // directly — guarantees the text always fully clears (no mid-way stall).
      if (framesSinceHit > 160) { breakNearestUnhit(); framesSinceHit = 0; }
    }

    // All blocks broken but still loading -> reform the wordmark and start over.
    if (pixels.length && pixels.every((px) => px.hit)) initialize();
  }

  // ---- Duck-face ball. Only the DRAWING changes; position/radius are the same. ----
  function drawBall() {
    const r = ball.radius;
    const dir = ball.dx >= 0 ? 1 : -1;   // beak/eye face the travel direction

    // Head — yellow with a black outline
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
    ctx.fillStyle = colors.duckBody;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.2);
    ctx.strokeStyle = colors.outline;
    ctx.stroke();

    // Beak — small triangle on the leading side
    ctx.beginPath();
    ctx.fillStyle = colors.beak;
    const bx = ball.x + dir * r * 0.7;
    ctx.moveTo(bx, ball.y - r * 0.3);
    ctx.lineTo(bx + dir * r * 0.85, ball.y);
    ctx.lineTo(bx, ball.y + r * 0.3);
    ctx.closePath();
    ctx.fill();

    // Eye — drawn only when the ball is big enough to read (else: fallback to a
    // plain yellow circle + beak, per the noise guideline)
    if (r >= 5) {
      const ex = ball.x + dir * r * 0.15;
      const ey = ball.y - r * 0.28;
      ctx.beginPath();
      ctx.fillStyle = colors.eye;
      ctx.arc(ex, ey, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = colors.outline;
      ctx.arc(ex + dir * r * 0.06, ey, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw() {
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    pixels.forEach((px) => {
      ctx.fillStyle = px.hit ? colors.pixelHit : colors.pixel;
      ctx.fillRect(px.x, px.y, px.size, px.size);
    });

    ctx.fillStyle = colors.paddle;
    paddles.forEach((p) => ctx.fillRect(p.x, p.y, p.width, p.height));

    drawBall();
  }

  function loop() {
    if (!running) return;
    update();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (running) return;
    canvas = document.getElementById('quackCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    colors = readColors();
    running = true;
    // Defer one frame so the overlay has laid out and the canvas has real size.
    requestAnimationFrame(() => {
      if (!running) return;
      resize();
      if (typeof ResizeObserver !== 'undefined' && !ro) {
        ro = new ResizeObserver(resize);
        ro.observe(canvas.parentElement);
      }
      loop();
    });
  }

  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (ro) { ro.disconnect(); ro = null; }
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  window.QuackLoader = { start, stop };
})();
