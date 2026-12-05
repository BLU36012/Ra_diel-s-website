/* ------------------------------------------------------------------
   main.js: wiring.

   Intro -> desktop -> windows. The intro plays once per browser session;
   "Replay intro" and the terminal's `reboot` put it back.
   ------------------------------------------------------------------ */

import { runStage } from './stage.js';
import { createWallpaper } from './wallpaper.js';
import { WindowManager } from './wm.js';
import { makeApps } from './apps.js';
import { icon, NAV } from './icons.js';

const BOOT_KEY = 'radiel.booted';
const THEME_KEY = 'radiel.theme';
const FACE_KEY = 'radiel.face';
const THEMES = ['aurora', 'ember', 'slate'];

/* ---- storage that survives private mode -------------------------- */

const safeGet = (store, key) => { try { return store.getItem(key); } catch { return null; } };
const safeSet = (store, key, val) => { try { store.setItem(key, val); } catch { /* ignore */ } };

/* ---- theme -------------------------------------------------------- */

function getTheme() {
  return document.documentElement.dataset.theme || 'aurora';
}

function setTheme(name) {
  if (!THEMES.includes(name)) return;
  document.documentElement.dataset.theme = name;
  safeSet(localStorage, THEME_KEY, name);
  // field.js listens for this to re-read the palette.
  document.dispatchEvent(new CustomEvent('radiel:theme', { detail: name }));
}

setTheme(safeGet(localStorage, THEME_KEY) || 'aurora');

/* ---- typeface ------------------------------------------------------
   Eight Wuthering Waves display faces, each Latin-only and most without
   punctuation. Choosing one puts it first in every stack; characters it
   has no glyph for fall through to the family behind it.
   ------------------------------------------------------------------ */

const FACES = [
  'solaris-universal', 'lahai-roi', 'rinascita-ribbon', 'federation',
  'ragunna', 'septimont', 'old-font', 'digital-tube',
];

function getFace() {
  return document.documentElement.dataset.face || '';
}

function setFace(name) {
  const next = FACES.includes(name) ? name : '';
  if (next) document.documentElement.dataset.face = next;
  else delete document.documentElement.dataset.face;
  safeSet(localStorage, FACE_KEY, next);
  document.dispatchEvent(new CustomEvent('radiel:face', { detail: next }));
  return next;
}

setFace(safeGet(localStorage, FACE_KEY) || '');

/* ---- elements ----------------------------------------------------- */

const shell = document.getElementById('shell');
const desktop = document.getElementById('desktop');
const startBtn = document.getElementById('start');
const startMenu = document.getElementById('startmenu');
const clock = document.getElementById('clock');

const wm = new WindowManager({
  root: document.getElementById('windows'),
  taskbar: document.getElementById('tasks'),
});

const wallpaper = createWallpaper(desktop);

/* ---- apps --------------------------------------------------------- */

const APPS = makeApps({
  getTheme,
  setTheme,
  getFace,
  setFace,
  FACES,
  wallpaper,
  reboot: () => replayIntro(),
  openApp: (name) => openApp(name),
});

function openApp(name) {
  const spec = APPS[name];
  if (!spec) return;
  closeStartMenu();
  wm.open(name, spec);
}

/* ---- nav: one list, two surfaces ---------------------------------- */

document.querySelector('.desktop__icons').innerHTML = NAV.map(({ id, label }) => `
  <button class="dicon" role="listitem" type="button" data-open="${id}">
    ${icon(id, { size: 44 })}<span>${label}</span>
  </button>`).join('');

startMenu.querySelector('.startmenu__list').innerHTML = NAV.map(({ id, label }) => `
  <button type="button" data-open="${id}">${icon(id, { size: 20 })} ${label}</button>`).join('');

/* ---- start menu --------------------------------------------------- */

function openStartMenu() {
  startMenu.hidden = false;
  startBtn.setAttribute('aria-expanded', 'true');
  startMenu.querySelector('button')?.focus({ preventScroll: true });
}

function closeStartMenu() {
  startMenu.hidden = true;
  startBtn.setAttribute('aria-expanded', 'false');
}

startBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  startMenu.hidden ? openStartMenu() : closeStartMenu();
});

startMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.open) openApp(btn.dataset.open);
  else if (btn.dataset.action === 'replay-intro') replayIntro();
});

document.addEventListener('pointerdown', (e) => {
  if (startMenu.hidden) return;
  if (e.target.closest('#startmenu') || e.target.closest('#start')) return;
  closeStartMenu();
});

/* ---- desktop icons ------------------------------------------------ */

desktop.addEventListener('click', (e) => {
  const icon = e.target.closest('[data-open]');
  if (icon) openApp(icon.dataset.open);
});

/* ---- global keys -------------------------------------------------- */

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!startMenu.hidden) { closeStartMenu(); startBtn.focus(); }
    return;
  }
  // Ctrl+` opens a terminal, the way most editors do it.
  if (e.ctrlKey && (e.key === '`' || e.code === 'Backquote')) {
    e.preventDefault();
    openApp('terminal');
  }
});

/* ---- clock -------------------------------------------------------- */

function tickClock() {
  const d = new Date();
  clock.textContent =
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  clock.title = d.toDateString();
}
tickClock();
setInterval(tickClock, 15_000);

/* ---- mount / unmount the desktop ---------------------------------- */

function mountDesktop({ firstRun }) {
  shell.hidden = false;
  requestAnimationFrame(() => shell.setAttribute('data-mounted', ''));

  wallpaper.start();

  if (firstRun) {
    // Something should be on screen on arrival, not an empty desktop.
    openApp('about');
  }
}

function replayIntro() {
  closeStartMenu();
  wm.closeAll();
  shell.removeAttribute('data-mounted');

  setTimeout(() => {
    shell.hidden = true;
    wallpaper.stop();
    runStage({}).then(() => {
      safeSet(sessionStorage, BOOT_KEY, '1');
      mountDesktop({ firstRun: false });
    });
  }, 320);
}

/* ---- go ----------------------------------------------------------- */

const alreadyBooted = safeGet(sessionStorage, BOOT_KEY) === '1';

if (alreadyBooted) {
  document.getElementById('stage').hidden = true;
  mountDesktop({ firstRun: false });
} else {
  runStage({}).then(() => {
    safeSet(sessionStorage, BOOT_KEY, '1');
    mountDesktop({ firstRun: true });
  });
}
