/* ------------------------------------------------------------------
   field.js: the drifting aurora drawn behind the stage and the desktop.

   A handful of large, soft, slowly-warping blobs composited in "lighter"
   mode, plus a sparse drift of points.

   Three things keep this cheap, and all three trade startup work for
   per-frame work, which is why the heavy part happens while the loading
   screen is still up:

     1. Every blob and mote is pre-rendered once into an offscreen sprite.
        The old version built a fresh radial gradient per blob per frame,
        which is the single most expensive call in a 2D canvas loop. Now a
        frame is just drawImage with a transform.
     2. The backing store is deliberately smaller than the element and the
        browser scales it up. The field is nothing but soft gradients, so
        the lost resolution is invisible, and a frame costs a quarter to a
        tenth of the pixels it used to.
     3. Frames are capped well below the display refresh rate. The motion
        is a slow drift; redrawing it 60 or 120 times a second spends the
        whole budget on frames nobody can tell apart.

   startField(canvas, opts) -> { stop(), setIntensity() }
   ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

/* Longest edge of the backing store, in device pixels. Everything is a
   soft gradient, so this is far below the element size on purpose. */
const TARGET_EDGE = 760;
const MAX_SCALE = 0.55;
const MIN_SCALE = 0.25;

const BLOB_SPRITE = 256;
const MOTE_SPRITE = 16;   /* motes draw at 2-7px; a bigger sprite is pure minify cost */
const FPS = 30;
const FRAME_SLOP = 4;   /* tolerance so the cap locks to the refresh rate */

const reduceMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function readPalette() {
  const s = getComputedStyle(document.documentElement);
  return [
    s.getPropertyValue('--accent').trim() || '#5fe3d0',
    s.getPropertyValue('--accent-2').trim() || '#9b7cf0',
    s.getPropertyValue('--accent-3').trim() || '#f07cb0',
    s.getPropertyValue('--field-c').trim() || '#2a3f6e',
  ];
}

/* One blob, baked at full strength. Per-blob opacity is applied at draw
   time with globalAlpha, so a single sprite serves every size and fade. */
function bakeBlob(color) {
  const c = document.createElement('canvas');
  c.width = c.height = BLOB_SPRITE;
  const g = c.getContext('2d');
  const r = BLOB_SPRITE / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, rgba(color, 1));
  grad.addColorStop(0.55, rgba(color, 0.3));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, BLOB_SPRITE, BLOB_SPRITE);
  return c;
}

function bakeMote(color) {
  const c = document.createElement('canvas');
  c.width = c.height = MOTE_SPRITE;
  const g = c.getContext('2d');
  const r = MOTE_SPRITE / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, rgba(color, 1));
  grad.addColorStop(0.4, rgba(color, 0.55));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, MOTE_SPRITE, MOTE_SPRITE);
  return c;
}

export function startField(canvas, {
  blobs = 5,
  motes = 46,
  speed = 1,
  intensity = 1,
  onFirstFrame = null,
} = {}) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return { stop() {}, setIntensity() {} };

  let w = 0, h = 0, scale = MAX_SCALE;
  let raf = 0, t = 0, last = -1e9;
  let running = true, announced = false;
  let gain = intensity;

  const still = reduceMotion();
  /* A hair under the true interval. At exactly 1000/FPS the comparison
     sits on a knife edge against a 60Hz display, where two frames are
     also exactly 33.333ms, so rounding alone decides whether a frame
     draws. That alternates 33ms and 50ms gaps, which reads as judder.
     The slack makes the cap land on a whole number of display frames. */
  const minDelta = 1000 / FPS - FRAME_SLOP;

  // ---- baked once, here, while the loading screen is still on top ----
  let palette = readPalette();
  let blobArt = palette.map(bakeBlob);
  let moteArt = bakeMote(palette[0]);

  const seeds = Array.from({ length: blobs }, (_, i) => ({
    hx: 0.15 + 0.7 * ((i * 0.37) % 1),
    hy: 0.2 + 0.6 * ((i * 0.61) % 1),
    r: 0.3 + 0.22 * ((i * 0.53) % 1),
    // independent drift frequencies keep the loop from feeling periodic
    fx: 0.00013 + i * 0.000051,
    fy: 0.00017 + i * 0.000043,
    px: i * 1.7,
    py: i * 2.3,
    color: i % 4,
    alpha: 0.2 + 0.1 * ((i * 0.29) % 1),
  }));

  const dust = Array.from({ length: motes }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.1 + Math.random() * 2.4,
    sp: 0.000018 + Math.random() * 0.000045,
    ph: Math.random() * TAU,
    a: 0.16 + Math.random() * 0.4,
  }));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));

    scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, TARGET_EDGE / Math.max(w, h)));

    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    // Draw in CSS pixels; the smaller backing store is scaled up for free.
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function draw(time) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    for (const s of seeds) {
      const x = (s.hx + 0.1 * Math.sin(time * s.fx + s.px)) * w;
      const y = (s.hy + 0.09 * Math.cos(time * s.fy + s.py)) * h;
      const r = s.r * Math.max(w, h) * (0.85 + 0.15 * Math.sin(time * s.fx * 1.7 + s.px));
      ctx.globalAlpha = s.alpha * gain;
      ctx.drawImage(blobArt[s.color], x - r, y - r, r * 2, r * 2);
    }

    for (const d of dust) {
      const y = ((d.y - time * d.sp) % 1 + 1) % 1;
      const x = d.x + 0.012 * Math.sin(time * 0.00022 + d.ph);
      const r = d.r;
      ctx.globalAlpha = d.a * gain * (0.6 + 0.4 * Math.sin(time * 0.0008 + d.ph));
      ctx.drawImage(moteArt, x * w - r, y * h - r, r * 2, r * 2);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    if (!announced) {
      announced = true;
      onFirstFrame?.();
    }
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (now - last < minDelta) return;   // hold the cap
    last = now;
    t = now * speed;
    draw(t);
  }

  const onResize = () => { resize(); if (still) draw(t); };

  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else if (running && !still) {
      last = -1e9;
      raf = requestAnimationFrame(frame);
    }
  };

  const onTheme = () => {
    palette = readPalette();
    blobArt = palette.map(bakeBlob);   // re-bake, not per-frame work
    moteArt = bakeMote(palette[0]);
    if (still) draw(t);
  };

  resize();
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('radiel:theme', onTheme);

  if (still) {
    t = 48000;                           // one representative frame
    draw(t);
  } else {
    raf = requestAnimationFrame(frame);
  }

  return {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('radiel:theme', onTheme);
    },
    setIntensity(n) {
      gain = n;
      if (still) draw(t);
    },
  };
}

/* #rrggbb -> rgba(). Falls back to the input for any other notation. */
function rgba(hex, a) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
