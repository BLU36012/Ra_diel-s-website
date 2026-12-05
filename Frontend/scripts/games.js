/* ------------------------------------------------------------------
   games.js: Tetris and Snake.

   Both run on one canvas with one loop shape: a fixed-step accumulator
   driven by requestAnimationFrame, so speed is wall-clock and not
   frame-rate. Both letterbox a fixed grid into whatever size the
   window happens to be, so resizing never changes the rules.

   Keys are bound to the pane, not the document: the terminal in the
   next window keeps its own keystrokes.
   ------------------------------------------------------------------ */

const BEST_KEY = 'radiel.games.best';

const readBest = () => {
  try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; }
};
const writeBest = (all) => {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch { /* private mode */ }
};

/* Theme colours, re-read whenever the theme changes. */
function palette(el) {
  const s = getComputedStyle(el);
  const v = (n, fallback) => (s.getPropertyValue(n) || '').trim() || fallback;
  return {
    void: v('--void', '#04060d'),
    ink: v('--ink', '#0e1526'),
    ink2: v('--ink-2', '#141d33'),
    line: v('--line', '#243253'),
    lineSoft: v('--line-soft', '#1b2440'),
    text: v('--text', '#e7edfb'),
    dim: v('--text-mute', '#6c789a'),
    accent: v('--accent', '#5fe3d0'),
    accent2: v('--accent-2', '#9b7cf0'),
    accent3: v('--accent-3', '#f07cb0'),
  };
}

/* A rounded, top-lit cell: the same light-from-above rule the icons use. */
function cell(ctx, x, y, size, fill, { inset = 1, radius = 0.18 } = {}) {
  const s = size - inset * 2;
  if (s <= 0) return;
  const r = Math.max(1, s * radius);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, s, s, r);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y + inset, 0, y + inset + s);
  g.addColorStop(0, 'rgba(255,255,255,.22)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, s, s, r);
  ctx.fill();
}

/* ==================================================================
   Tetris
   ================================================================== */

const COLS = 10;
const ROWS = 20;

/* Rotation states written out rather than computed: at four cells a
   piece it is less code than a matrix rotate, and the I and O kicks
   come out right without special-casing them. */
const PIECES = {
  I: { color: '#49c9d6', spawn: 3, cells: [
    [[0, 1], [1, 1], [2, 1], [3, 1]], [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]], [[1, 0], [1, 1], [1, 2], [1, 3]]] },
  J: { color: '#5b8dd9', spawn: 3, cells: [
    [[0, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]], [[1, 0], [1, 1], [0, 2], [1, 2]]] },
  L: { color: '#e09a52', spawn: 3, cells: [
    [[2, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]], [[0, 0], [1, 0], [1, 1], [1, 2]]] },
  O: { color: '#e3c766', spawn: 4, cells: [
    [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]] },
  S: { color: '#6cc273', spawn: 3, cells: [
    [[1, 0], [2, 0], [0, 1], [1, 1]], [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]], [[0, 0], [0, 1], [1, 1], [1, 2]]] },
  T: { color: '#a97ad6', spawn: 3, cells: [
    [[1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]], [[1, 0], [0, 1], [1, 1], [1, 2]]] },
  Z: { color: '#d4717f', spawn: 3, cells: [
    [[0, 0], [1, 0], [1, 1], [2, 1]], [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]], [[1, 0], [0, 1], [1, 1], [0, 2]]] },
};
const KEYS = Object.keys(PIECES);

/* Gravity per level, in milliseconds per row. */
const FALL_MS = [800, 717, 633, 550, 467, 383, 300, 217, 133, 100, 83, 83, 83, 67, 67, 67, 50];
const LINE_SCORE = [0, 100, 300, 500, 800];

function tetris(host, onStatus) {
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let pal = palette(host);

  let grid, piece, nextQueue, bag, score, lines, level, over, paused, dropTimer, raf, last;

  /* A 7-bag: every piece arrives once before any repeats. */
  function refill() {
    if (bag.length) return;
    bag = [...KEYS];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  function pull() { refill(); return bag.pop(); }

  function spawn() {
    const key = nextQueue.shift();
    nextQueue.push(pull());
    piece = { key, rot: 0, x: PIECES[key].spawn, y: -1 };
    if (collides(piece)) { over = true; status(); }
  }

  const cellsOf = (p) => PIECES[p.key].cells[p.rot].map(([cx, cy]) => [p.x + cx, p.y + cy]);

  function collides(p) {
    return cellsOf(p).some(([x, y]) =>
      x < 0 || x >= COLS || y >= ROWS || (y >= 0 && grid[y][x]));
  }

  function lock() {
    for (const [x, y] of cellsOf(piece)) {
      if (y < 0) { over = true; status(); return; }
      grid[y][x] = PIECES[piece.key].color;
    }
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (grid[y].every(Boolean)) {
        grid.splice(y, 1);
        grid.unshift(Array(COLS).fill(null));
        cleared++;
        y++;
      }
    }
    if (cleared) {
      lines += cleared;
      score += LINE_SCORE[cleared] * level;
      level = Math.floor(lines / 10) + 1;
    }
    spawn();
    status();
  }

  function move(dx, dy) {
    const t = { ...piece, x: piece.x + dx, y: piece.y + dy };
    if (collides(t)) return false;
    piece = t;
    return true;
  }

  /* Try the rotation in place, then nudged one or two columns aside --
     enough to turn against a wall without a full SRS kick table. */
  function rotate(dir) {
    const rot = (piece.rot + (dir > 0 ? 1 : 3)) % 4;
    for (const dx of [0, -1, 1, -2, 2]) {
      const t = { ...piece, rot, x: piece.x + dx };
      if (!collides(t)) { piece = t; return; }
    }
  }

  function ghost() {
    const g = { ...piece };
    while (!collides({ ...g, y: g.y + 1 })) g.y++;
    return g;
  }

  function hardDrop() {
    let d = 0;
    while (move(0, 1)) d++;
    score += d * 2;
    lock();
  }

  function reset() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    bag = [];
    nextQueue = [pull(), pull(), pull()];
    score = 0; lines = 0; level = 1;
    over = false; paused = false; dropTimer = 0;
    spawn();
    status();
  }

  function status() {
    onStatus({
      score, lines, level, over, paused,
      next: nextQueue.slice(0, 3).map((k) => PIECES[k].color),
      hint: over ? 'Enter to play again'
          : paused ? 'P to resume'
          : 'Arrows move · Up rotates · Space drops · P pauses',
    });
  }

  /* ---- paint ------------------------------------------------------ */

  /* The board is 10 wide and 20 tall, so a landscape window always
     leaves a gutter. When it is wide enough to hold the queue, board
     and queue are centred together; otherwise the board centres alone
     and the queue is dropped. */
  function geometry() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const size = Math.max(6, Math.floor(Math.min(w / COLS, h / ROWS)));
    const boardW = size * COLS;
    const gutter = Math.floor(size * 0.62) * 4 + 36;
    const withQueue = w - boardW >= gutter + 24;
    return {
      size,
      ox: Math.floor((w - boardW - (withQueue ? gutter : 0)) / 2),
      oy: Math.floor((h - size * ROWS) / 2),
      withQueue,
    };
  }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { size, ox, oy, withQueue } = geometry();

    ctx.fillStyle = pal.void;
    ctx.beginPath();
    ctx.roundRect(ox, oy, size * COLS, size * ROWS, 6);
    ctx.fill();

    ctx.strokeStyle = pal.lineSoft;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(ox + x * size + 0.5, oy);
      ctx.lineTo(ox + x * size + 0.5, oy + size * ROWS);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(ox, oy + y * size + 0.5);
      ctx.lineTo(ox + size * COLS, oy + y * size + 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (grid[y][x]) cell(ctx, ox + x * size, oy + y * size, size, grid[y][x]);
      }
    }

    if (!over) {
      const g = ghost();
      ctx.globalAlpha = 0.22;
      for (const [x, y] of cellsOf(g)) {
        if (y >= 0) cell(ctx, ox + x * size, oy + y * size, size, PIECES[piece.key].color);
      }
      ctx.globalAlpha = 1;
      for (const [x, y] of cellsOf(piece)) {
        if (y >= 0) cell(ctx, ox + x * size, oy + y * size, size, PIECES[piece.key].color);
      }
    }

    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(ox + 0.5, oy + 0.5, size * COLS - 1, size * ROWS - 1, 6);
    ctx.stroke();

    if (withQueue) drawNext(ox + size * COLS, oy, size);

    if (over || paused) {
      ctx.fillStyle = 'rgba(4,6,13,.78)';
      ctx.beginPath();
      ctx.roundRect(ox, oy, size * COLS, size * ROWS, 6);
      ctx.fill();
      ctx.fillStyle = pal.text;
      ctx.textAlign = 'center';
      ctx.font = `600 ${Math.round(size * 0.9)}px system-ui, sans-serif`;
      ctx.fillText(over ? 'Game over' : 'Paused', ox + size * COLS / 2, oy + size * ROWS / 2);
    }
  }

  /* The queue, in the gutter the 10-wide board leaves beside itself.
     Skipped outright when the window is too narrow to hold it. */
  function drawNext(x, y, size) {
    const mini = Math.floor(size * 0.62);
    const left = x + 22;
    ctx.fillStyle = pal.dim;
    ctx.textAlign = 'left';
    ctx.font = `700 ${Math.max(9, Math.round(mini * 0.62))}px system-ui, sans-serif`;
    ctx.fillText('NEXT', left, y + mini);

    nextQueue.slice(0, 3).forEach((key, i) => {
      const { color, cells } = PIECES[key];
      const shape = cells[0];
      const xs = shape.map(([cx]) => cx);
      const ys = shape.map(([, cy]) => cy);
      const wCells = Math.max(...xs) - Math.min(...xs) + 1;
      const top = y + mini * 1.9 + i * mini * 3.4;
      const indent = left + (4 - wCells) * mini / 2 - Math.min(...xs) * mini;
      for (const [cx, cy] of shape) {
        cell(ctx, indent + cx * mini, top + (cy - Math.min(...ys)) * mini, mini, color);
      }
    });
  }

  /* ---- loop ------------------------------------------------------- */

  function step(now) {
    raf = requestAnimationFrame(step);
    const dt = Math.min(100, now - last);
    last = now;
    if (!over && !paused) {
      dropTimer += dt;
      const speed = FALL_MS[Math.min(level - 1, FALL_MS.length - 1)];
      while (dropTimer >= speed) {
        dropTimer -= speed;
        if (!move(0, 1)) { lock(); break; }
      }
    }
    draw();
  }

  function key(e) {
    if (over) {
      if (e.key === 'Enter') { e.preventDefault(); reset(); }
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault(); paused = !paused; status(); return;
    }
    if (paused) return;
    switch (e.key) {
      case 'ArrowLeft': e.preventDefault(); move(-1, 0); break;
      case 'ArrowRight': e.preventDefault(); move(1, 0); break;
      case 'ArrowDown': e.preventDefault(); if (move(0, 1)) { score += 1; status(); } break;
      case 'ArrowUp': case 'x': case 'X': e.preventDefault(); rotate(1); break;
      case 'z': case 'Z': e.preventDefault(); rotate(-1); break;
      case ' ': e.preventDefault(); hardDrop(); break;
      default: break;
    }
  }

  reset();
  last = performance.now();
  raf = requestAnimationFrame(step);

  return {
    key,
    retheme() { pal = palette(host); },
    reset,
    get score() { return score; },
    stop() { cancelAnimationFrame(raf); },
  };
}

/* ==================================================================
   Snake
   ================================================================== */

const SCOLS = 22;
const SROWS = 16;
const START_MS = 150;
const FLOOR_MS = 62;

function snake(host, onStatus) {
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let pal = palette(host);

  let body, dir, queued, food, score, over, paused, tick, raf, last, grow;

  function placeFood() {
    const free = [];
    for (let y = 0; y < SROWS; y++) {
      for (let x = 0; x < SCOLS; x++) {
        if (!body.some((s) => s.x === x && s.y === y)) free.push({ x, y });
      }
    }
    food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function reset() {
    body = [{ x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 }];
    dir = { x: 1, y: 0 };
    queued = [];
    score = 0; grow = 0;
    over = false; paused = false; tick = 0;
    placeFood();
    status();
  }

  const speed = () => Math.max(FLOOR_MS, START_MS - (body.length - 3) * 3.5);

  function advance() {
    if (queued.length) {
      const d = queued.shift();
      // No reversing into your own neck.
      if (d.x !== -dir.x || d.y !== -dir.y) dir = d;
    }
    const head = { x: body[0].x + dir.x, y: body[0].y + dir.y };

    if (head.x < 0 || head.x >= SCOLS || head.y < 0 || head.y >= SROWS) { die(); return; }
    // The tail cell clears this step unless we are growing, so it is safe.
    const limit = grow > 0 ? body.length : body.length - 1;
    if (body.slice(0, limit).some((s) => s.x === head.x && s.y === head.y)) { die(); return; }

    body.unshift(head);
    if (food && head.x === food.x && head.y === food.y) {
      score += 10;
      grow += 2;
      placeFood();
      status();
    }
    if (grow > 0) grow--; else body.pop();
  }

  function die() {
    over = true;
    const best = readBest();
    if (score > (best.snake || 0)) { best.snake = score; writeBest(best); }
    status();
  }

  function status() {
    onStatus({
      score, length: body.length, over, paused,
      best: readBest().snake || 0,
      hint: over ? 'Enter to play again'
          : paused ? 'P to resume'
          : 'Arrows or WASD steer · P pauses',
    });
  }

  function geometry() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const size = Math.max(6, Math.floor(Math.min(w / SCOLS, h / SROWS)));
    return { size, ox: Math.floor((w - size * SCOLS) / 2), oy: Math.floor((h - size * SROWS) / 2) };
  }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { size, ox, oy } = geometry();

    ctx.fillStyle = pal.void;
    ctx.beginPath();
    ctx.roundRect(ox, oy, size * SCOLS, size * SROWS, 6);
    ctx.fill();

    ctx.fillStyle = pal.lineSoft;
    ctx.globalAlpha = 0.55;
    for (let y = 0; y < SROWS; y++) {
      for (let x = 0; x < SCOLS; x++) {
        if ((x + y) % 2) continue;
        ctx.fillRect(ox + x * size, oy + y * size, size, size);
      }
    }
    ctx.globalAlpha = 1;

    if (food) {
      const cx = ox + food.x * size + size / 2;
      const cy = oy + food.y * size + size / 2;
      ctx.fillStyle = pal.accent3;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    body.forEach((s, i) => {
      const t = i / Math.max(1, body.length - 1);
      ctx.globalAlpha = 1 - t * 0.45;
      cell(ctx, ox + s.x * size, oy + s.y * size, size,
           i === 0 ? pal.accent2 : pal.accent, { inset: 1.5, radius: 0.3 });
    });
    ctx.globalAlpha = 1;

    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(ox + 0.5, oy + 0.5, size * SCOLS - 1, size * SROWS - 1, 6);
    ctx.stroke();

    if (over || paused) {
      ctx.fillStyle = 'rgba(4,6,13,.78)';
      ctx.beginPath();
      ctx.roundRect(ox, oy, size * SCOLS, size * SROWS, 6);
      ctx.fill();
      ctx.fillStyle = pal.text;
      ctx.textAlign = 'center';
      ctx.font = `600 ${Math.round(size * 0.9)}px system-ui, sans-serif`;
      ctx.fillText(over ? 'Game over' : 'Paused', ox + size * SCOLS / 2, oy + size * SROWS / 2);
    }
  }

  function step(now) {
    raf = requestAnimationFrame(step);
    const dt = Math.min(200, now - last);
    last = now;
    if (!over && !paused) {
      tick += dt;
      while (tick >= speed()) { tick -= speed(); advance(); if (over) break; }
    }
    draw();
  }

  const TURN = {
    ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 }, s: { x: 0, y: 1 }, a: { x: -1, y: 0 }, d: { x: 1, y: 0 },
    W: { x: 0, y: -1 }, S: { x: 0, y: 1 }, A: { x: -1, y: 0 }, D: { x: 1, y: 0 },
  };

  function key(e) {
    if (over) {
      if (e.key === 'Enter') { e.preventDefault(); reset(); }
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault(); paused = !paused; status(); return;
    }
    const turn = TURN[e.key];
    if (turn) {
      e.preventDefault();
      // Buffer two turns so a fast corner is never swallowed.
      if (queued.length < 2) queued.push(turn);
    }
  }

  reset();
  last = performance.now();
  raf = requestAnimationFrame(step);

  return {
    key,
    retheme() { pal = palette(host); },
    reset,
    get score() { return score; },
    stop() { cancelAnimationFrame(raf); },
  };
}

/* ==================================================================
   The window
   ================================================================== */

const GAMES = {
  tetris: { label: 'Tetris', start: tetris },
  snake: { label: 'Snake', start: snake },
};

export function mountGames(body) {
  body.innerHTML = `
    <div class="games">
      <div class="games__bar" role="tablist" aria-label="Game">
        ${Object.entries(GAMES).map(([id, g], i) => `
          <button class="games__tab" type="button" role="tab" data-game="${id}"
                  aria-selected="${i === 0}">${g.label}</button>`).join('')}
        <dl class="games__score">
          <div><dt>Score</dt><dd data-f="score">0</dd></div>
          <div><dt>Level</dt><dd data-f="level">1</dd></div>
          <div><dt>Lines</dt><dd data-f="lines">0</dd></div>
          <div hidden><dt>Best</dt><dd data-f="best">0</dd></div>
        </dl>
      </div>
      <div class="games__stage" tabindex="0" role="application" aria-label="Game board">
        <canvas></canvas>
      </div>
      <p class="games__hint" aria-live="polite"></p>
    </div>`;

  const root = body.querySelector('.games');
  const stage = root.querySelector('.games__stage');
  const hint = root.querySelector('.games__hint');
  const tabs = [...root.querySelectorAll('.games__tab')];
  const fields = Object.fromEntries(
    [...root.querySelectorAll('[data-f]')].map((el) => [el.dataset.f, el]));

  let active = null;
  let activeId = null;

  function show(name, value) {
    const el = fields[name];
    if (!el) return;
    el.textContent = value;
    el.parentElement.hidden = false;
  }

  function onStatus(s) {
    hint.textContent = s.hint;
    show('score', s.score);
    if (activeId === 'tetris') {
      show('level', s.level);
      show('lines', s.lines);
      fields.best.parentElement.hidden = true;
    } else {
      show('best', s.best);
      fields.level.parentElement.hidden = true;
      fields.lines.parentElement.hidden = true;
    }
  }

  function start(id) {
    active?.stop();
    activeId = id;
    active = GAMES[id].start(stage, onStatus);
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.game === id)));
    stage.focus({ preventScroll: true });
  }

  tabs.forEach((t) => t.addEventListener('click', () => start(t.dataset.game)));

  const onKey = (e) => active?.key(e);
  stage.addEventListener('keydown', onKey);

  // Clicking the board hands keys back to it.
  const refocus = () => stage.focus({ preventScroll: true });
  stage.addEventListener('pointerdown', refocus);

  const retheme = () => active?.retheme();
  document.addEventListener('radiel:theme', retheme);

  /* `games snake` from the terminal reaches an already-open window. */
  const onPick = (e) => { if (GAMES[e.detail]) start(e.detail); };
  document.addEventListener('radiel:game', onPick);

  start('tetris');

  return () => {
    active?.stop();
    stage.removeEventListener('keydown', onKey);
    stage.removeEventListener('pointerdown', refocus);
    document.removeEventListener('radiel:theme', retheme);
    document.removeEventListener('radiel:game', onPick);
  };
}
