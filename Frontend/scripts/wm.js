/* ------------------------------------------------------------------
   wm.js: window manager.

   One window per id. Opening an id that already exists restores and
   focuses it instead of making a second copy, which is what makes the
   desktop icons and the taskbar agree with each other for free.

   Windows are positioned absolutely and cascade on spawn; drag and
   resize use pointer events with capture so they survive the pointer
   leaving the element.
   ------------------------------------------------------------------ */

import { icon } from './icons.js';

const CASCADE_STEP = 28;
const CASCADE_WRAP = 6;

export class WindowManager {
  constructor({ root, taskbar }) {
    this.root = root;
    this.taskbar = taskbar;
    this.windows = new Map();
    this.zTop = 100;
    this.spawn = 0;

    // Clicking bare desktop drops focus highlight from every window.
    document.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.window') || e.target.closest('.taskbar')) return;
      this.blurAll();
    });
  }

  has(id) { return this.windows.has(id); }

  /**
   * open(id, { title, width, height, render, onClose })
   * `render` receives the body element and may return a cleanup function.
   */
  open(id, { title, width = 660, height = 460, render, onClose } = {}) {
    const existing = this.windows.get(id);
    if (existing) {
      existing.el.classList.remove('minimized');
      this.focus(id);
      return existing;
    }

    const el = document.createElement('section');
    el.className = 'window';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', title);

    const vw = this.root.clientWidth;
    const vh = this.root.clientHeight;
    const w = Math.min(width, Math.max(300, vw - 48));
    const h = Math.min(height, Math.max(190, vh - 48));
    const off = this.spawn * CASCADE_STEP;
    this.spawn = (this.spawn + 1) % CASCADE_WRAP;

    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.left = `${clamp((vw - w) / 2 - 70 + off, 8, Math.max(8, vw - w - 8))}px`;
    el.style.top = `${clamp((vh - h) / 2 - 50 + off, 8, Math.max(8, vh - h - 8))}px`;

    el.innerHTML = `
      <header class="window__bar">
        <span class="window__dot" aria-hidden="true"></span>
        <span class="window__title"></span>
        <button class="window__btn is-min" type="button" aria-label="Minimize">${icon('minimize', { size: 15 })}</button>
        <button class="window__btn is-max" type="button" aria-label="Maximize">${icon('maximize', { size: 15 })}</button>
        <button class="window__btn is-close" type="button" aria-label="Close">${icon('close', { size: 15 })}</button>
      </header>
      <div class="window__body"></div>
      <div class="window__grip" aria-hidden="true"></div>`;

    el.querySelector('.window__title').textContent = title;
    const body = el.querySelector('.window__body');

    const task = document.createElement('button');
    task.className = 'task';
    task.type = 'button';
    task.setAttribute('role', 'listitem');
    task.textContent = title;

    const win = { id, el, task, body, cleanup: null, onClose };

    /* Apps whose subject changes while they are open -- the Reader is
       the one -- retitle themselves through this rather than reaching
       into the chrome. The bar, the taskbar and the accessible name all
       move together, so they cannot drift apart. */
    win.setTitle = (next) => {
      const text = String(next ?? '').trim() || title;
      el.setAttribute('aria-label', text);
      el.querySelector('.window__title').textContent = text;
      task.textContent = text;
    };

    this.windows.set(id, win);

    this.root.appendChild(el);
    this.taskbar.appendChild(task);

    // ---- chrome wiring ----
    el.addEventListener('pointerdown', () => this.focus(id), true);

    el.querySelector('.is-close').addEventListener('click', () => this.close(id));
    el.querySelector('.is-max').addEventListener('click', () => this.toggleMax(id));
    el.querySelector('.is-min').addEventListener('click', (e) => {
      e.stopPropagation();
      this.minimize(id);
    });

    task.addEventListener('click', () => {
      const hidden = el.classList.contains('minimized');
      const onTop = Number(el.style.zIndex) === this.zTop;
      if (hidden || !onTop) {
        el.classList.remove('minimized');
        this.focus(id);
      } else {
        this.minimize(id);
      }
    });

    this.#makeDraggable(win);
    this.#makeResizable(win);

    try {
      win.cleanup = render?.(body, win) ?? null;
    } catch (err) {
      body.innerHTML = `<div class="pane"><h2>Something broke</h2><p>${esc(String(err))}</p></div>`;
    }

    this.focus(id);
    return win;
  }

  focus(id) {
    const win = this.windows.get(id);
    if (!win) return;
    win.el.style.zIndex = String(++this.zTop);
    for (const w of this.windows.values()) {
      const active = w === win && !w.el.classList.contains('minimized');
      w.el.classList.toggle('inactive', !active);
      w.task.classList.toggle('active', active);
    }
  }

  blurAll() {
    for (const w of this.windows.values()) {
      w.el.classList.add('inactive');
      w.task.classList.remove('active');
    }
  }

  minimize(id) {
    const win = this.windows.get(id);
    if (!win) return;
    win.el.classList.add('minimized');
    win.el.classList.add('inactive');
    win.task.classList.remove('active');
  }

  toggleMax(id) {
    const win = this.windows.get(id);
    if (!win) return;
    const max = win.el.classList.toggle('maximized');
    const btn = win.el.querySelector('.is-max');
    btn.innerHTML = icon(max ? 'restore' : 'maximize', { size: 15 });
    btn.setAttribute('aria-label', max ? 'Restore' : 'Maximize');
  }

  close(id) {
    const win = this.windows.get(id);
    if (!win) return;
    try { win.cleanup?.(); } catch { /* a failing teardown must not block the close */ }
    win.onClose?.();
    win.el.remove();
    win.task.remove();
    this.windows.delete(id);

    // Hand focus to whatever is now on top.
    let top = null;
    for (const w of this.windows.values()) {
      if (w.el.classList.contains('minimized')) continue;
      if (!top || Number(w.el.style.zIndex) > Number(top.el.style.zIndex)) top = w;
    }
    if (top) this.focus(top.id);
  }

  closeAll() {
    for (const id of [...this.windows.keys()]) this.close(id);
  }

  /* ---- interaction ------------------------------------------------- */

  #makeDraggable(win) {
    const bar = win.el.querySelector('.window__bar');

    bar.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      this.toggleMax(win.id);
    });

    bar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      if (win.el.classList.contains('maximized')) return;
      if (window.innerWidth <= 640) return;

      const sx = e.clientX, sy = e.clientY;
      const ox = win.el.offsetLeft, oy = win.el.offsetTop;
      bar.setPointerCapture(e.pointerId);

      const move = (ev) => {
        const maxX = this.root.clientWidth - 70;
        const maxY = this.root.clientHeight - 40;
        win.el.style.left = `${clamp(ox + ev.clientX - sx, -win.el.offsetWidth + 90, maxX)}px`;
        win.el.style.top = `${clamp(oy + ev.clientY - sy, 0, maxY)}px`;
      };
      const up = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
      };

      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
  }

  #makeResizable(win) {
    const grip = win.el.querySelector('.window__grip');

    grip.addEventListener('pointerdown', (e) => {
      if (win.el.classList.contains('maximized')) return;
      e.stopPropagation();

      const sx = e.clientX, sy = e.clientY;
      const ow = win.el.offsetWidth, oh = win.el.offsetHeight;
      grip.setPointerCapture(e.pointerId);

      const move = (ev) => {
        win.el.style.width = `${Math.max(300, ow + ev.clientX - sx)}px`;
        win.el.style.height = `${Math.max(190, oh + ev.clientY - sy)}px`;
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
      };

      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
  }
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
