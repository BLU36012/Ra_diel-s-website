/* ------------------------------------------------------------------
   field.js — the drifting aurora drawn behind the stage and the desktop.

   A handful of large, soft, slowly-warping radial blobs composited in
   "lighter" mode, plus a sparse drift of points. Cheap enough to run on
   two canvases at once; pauses when the tab is hidden.

   startField(canvas, opts) -> { stop(), setIntensity(n) }
   ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

const reduceMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function readPalette() {
  const s = getComputedStyle(document.documentElement);
  return [
    s.getPropertyValue('--accent').trim()   || '#5fe3d0',
    s.getPropertyValue('--accent-2').trim() || '#9b7cf0',
    s.getPropertyValue('--accent-3').trim() || '#f07cb0',
    s.getPropertyValue('--field-c').trim()  || '#2a3f6e',
  ];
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

  let w = 0, h = 0, dpr = 1;
  let raf = 0, t = 0, running = true, announced = false;
  let palette = readPalette();
  let gain = intensity;

  const still = reduceMotion();

  const seeds = Array.from({ length: blobs }, (_, i) => ({
    // normalised home position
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

  const dust = Array.from({ length: motes }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.4 + Math.random() * 1.5,
    sp: 0.000018 + Math.random() * 0.000045,
    ph: Math.random() * TAU,
    a: 0.16 + Math.random() * 0.4,
  }));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function blobAt(s, time) {
    const x = (s.hx + 0.1 * Math.sin(time * s.fx + s.px)) * w;
    const y = (s.hy + 0.09 * Math.cos(time * s.fy + s.py)) * h;
    const r = s.r * Math.max(w, h) * (0.85 + 0.15 * Math.sin(time * s.fx * 1.7 + s.px));
    return { x, y, r };
  }

  function draw(time) {
    ctx.clearRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'lighter';
    for (const s of seeds) {
      const { x, y, r } = blobAt(s, time);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const col = palette[s.color];
      g.addColorStop(0, hexA(col, s.alpha * gain));
      g.addColorStop(0.55, hexA(col, s.alpha * 0.3 * gain));
      g.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }

    for (const d of dust) {
      const y = ((d.y - time * d.sp) % 1 + 1) % 1;
      const x = d.x + 0.012 * Math.sin(time * 0.00022 + d.ph);
      ctx.fillStyle = hexA(palette[0], d.a * gain * (0.6 + 0.4 * Math.sin(time * 0.0008 + d.ph)));
      ctx.beginPath();
      ctx.arc(x * w, y * h, d.r, 0, TAU);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';

    if (!announced) {
      announced = true;
      onFirstFrame?.();
    }
  }

  function frame(now) {
    if (!running) return;
    t = now * speed;
    draw(t);
    raf = requestAnimationFrame(frame);
  }

  const onResize = () => { resize(); if (still) draw(t); };
  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else if (running && !still) {
      raf = requestAnimationFrame(frame);
    }
  };
  const onTheme = () => { palette = readPalette(); if (still) draw(t); };

  resize();
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('radiel:theme', onTheme);

  if (still) {
    // One representative frame, then nothing moves.
    t = 48000;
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
function hexA(hex, a) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a.toFixed(3)})`;
}
