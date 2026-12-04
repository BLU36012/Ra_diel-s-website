/* ------------------------------------------------------------------
   stage.js — the loading screen and its transition into the desktop.

   The stage is a phase machine. Each phase is one attribute write; all
   visual timing lives in stage.css. That split is what makes the thing
   skippable at any moment: jumping to a later phase can never leave a
   half-finished animation behind, because nothing is mid-flight that a
   phase change does not also resolve.

     loading -> idle -> play -> final -> open
     static                                    (reduced motion: straight to the end state)

   Advancing happens two ways:
     - the scheduled timeline, when the first canvas frame is up
     - any click / key, which fast-forwards to "open" and, once there, leaves

   runStage({ onEnter }) resolves when the desktop should mount.
   ------------------------------------------------------------------ */

import { startField } from './field.js';

const TIMELINE = [
  // [phase, ms after the field is ready]
  ['idle',  420],
  ['play',  1500],
  ['final', 3000],
  ['open',  4900],
];

const LIT_BY_PHASE = {
  loading: 1,
  idle: 1,
  play: 2,
  final: 3,
  open: 3,
  static: 3,
};

const LEAVE_MS = 700;

export function runStage({ onEnter } = {}) {
  const stage = document.getElementById('stage');
  const canvas = stage.querySelector('.stage__field');
  const marks = [...stage.querySelectorAll('.stage__mark')];
  const enterBtn = stage.querySelector('.stage__enter');
  const skipBtn = stage.querySelector('.stage__skip');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let phase = 'loading';
  let timers = [];
  let leaving = false;
  let field = null;
  let settle = null;

  function setPhase(next) {
    if (leaving || phase === next) return;
    phase = next;
    stage.dataset.phase = next;

    const lit = LIT_BY_PHASE[next] ?? 1;
    marks.forEach((m, i) => {
      if (i < lit) m.dataset.state = 'lit';
      else delete m.dataset.state;
    });

    if (next === 'open' || next === 'static') clearTimers();
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  /* Run the scheduled phases. Called once the field has painted. */
  function startTimeline() {
    if (reduced) { setPhase('static'); return; }
    for (const [name, at] of TIMELINE) {
      timers.push(setTimeout(() => setPhase(name), at));
    }
  }

  /* A click or key before "open" skips the rest of the intro. */
  function advance() {
    if (leaving) return;
    if (phase === 'open' || phase === 'static') { leave(); return; }
    clearTimers();
    setPhase(reduced ? 'static' : 'open');
  }

  function leave() {
    if (leaving) return;
    leaving = true;
    clearTimers();
    stage.dataset.leaving = '';
    detach();

    setTimeout(() => {
      field?.stop();
      stage.hidden = true;
      settle?.();
    }, reduced ? 0 : LEAVE_MS);
  }

  /* ---- input ------------------------------------------------------ */

  const onPointerDown = (e) => {
    if (e.target.closest('[data-skip]')) return; // its own handler fires
    advance();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Tab') return;                 // let focus move to Skip
    if (e.key === 'Escape') { advance(); advance(); return; }
    e.preventDefault();
    advance();
  };
  const onSkip = (e) => {
    e.stopPropagation();
    clearTimers();
    setPhase(reduced ? 'static' : 'open');
    leave();
  };
  const onEnterClick = (e) => {
    e.stopPropagation();
    advance();
  };

  function attach() {
    stage.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    skipBtn.addEventListener('click', onSkip);
    enterBtn.addEventListener('click', onEnterClick);
  }
  function detach() {
    stage.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
    skipBtn.removeEventListener('click', onSkip);
    enterBtn.removeEventListener('click', onEnterClick);
  }

  /* ---- go --------------------------------------------------------- */

  stage.hidden = false;
  stage.dataset.phase = 'loading';
  delete stage.dataset.leaving;
  marks.forEach((m, i) => (i === 0 ? (m.dataset.state = 'lit') : delete m.dataset.state));
  attach();

  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    // The field is painted; let the CSS opacity transition carry it in.
    stage.dataset.phase = 'loading';
    requestAnimationFrame(() => {
      canvas.style.opacity = '1';
      startTimeline();
    });
  };

  field = startField(canvas, {
    blobs: 6,
    motes: 58,
    speed: 1,
    intensity: 1,
    onFirstFrame: begin,
  });

  // Never let a canvas problem strand the visitor on a blank screen.
  setTimeout(begin, 1600);

  return new Promise((resolve) => {
    settle = () => {
      onEnter?.();
      resolve();
    };
  });
}
