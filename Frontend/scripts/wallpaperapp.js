/* ------------------------------------------------------------------
   wallpaperapp.js: the window that picks a wallpaper.

   A thumbnail grid over a property panel, the shape Wallpaper Engine
   uses: choose the wallpaper first, then adjust the controls that
   wallpaper exposes. The controls are built from the manifest's typed
   property schema rather than hard-coded, so a type that gains a
   property gets a row here for free.
   ------------------------------------------------------------------ */

import { icon } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const KIND = { scene: 'Animated', image: 'Image', video: 'Video' };

export function mountWallpaper(body, wp) {
  body.innerHTML = `
    <div class="pane wall">
      <h2>Wallpaper</h2>
      <p class="lede">Pick a background, or bring your own. Everything stays in this browser.</p>
      <div class="wall__grid"></div>
      <h3>Adjustments</h3>
      <div class="wall__props"></div>
      <div class="wall__foot">
        <button class="btn" type="button" data-action="reset">Reset adjustments</button>
      </div>
      <input type="file" accept="image/*,video/*" hidden>
    </div>`;

  const grid = body.querySelector('.wall__grid');
  const panel = body.querySelector('.wall__props');
  const file = body.querySelector('input[type="file"]');

  /* ---- the grid ---------------------------------------------------- */

  function thumb(w) {
    if (w.type === 'scene') return `<div class="wall__thumb" style="background:${w.swatch}"></div>`;
    if (w.preview) return `<div class="wall__thumb" style="background-image:url('${esc(w.preview)}')"></div>`;
    return `<div class="wall__thumb" data-blob="${esc(w.id)}"></div>`;
  }

  // Object URLs made for thumbnails, revoked when the grid is rebuilt.
  let thumbUrls = [];

  function drawGrid() {
    thumbUrls.forEach(URL.revokeObjectURL);
    thumbUrls = [];
    const current = wp.current();
    grid.innerHTML = wp.list().map((w) => `
      <button class="wall__tile" type="button" data-id="${esc(w.id)}"
              aria-pressed="${w.id === current}">
        ${thumb(w)}
        <span class="wall__meta">
          <span class="wall__name">${esc(w.title)}</span>
          <span class="wall__kind">${esc(KIND[w.type] ?? w.type)}</span>
        </span>
        ${w.custom ? `<button class="wall__remove" type="button" data-remove="${esc(w.id)}"
                        aria-label="Remove ${esc(w.title)}">${icon('close', { size: 12 })}</button>` : ''}
      </button>`).join('') + `
      <button class="wall__drop" type="button" data-action="add">
        <span>Add your own</span>
        <small>image or video</small>
      </button>`;

    // Viewer files have no URL until one is made for them.
    for (const el of grid.querySelectorAll('[data-blob]')) {
      const w = wp.list().find((x) => x.id === el.dataset.blob);
      if (!w?.blob) continue;
      const url = URL.createObjectURL(w.blob);
      thumbUrls.push(url);
      if (w.type === 'video') {
        const v = document.createElement('video');
        v.src = url; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
        el.appendChild(v);
      } else {
        const img = document.createElement('img');
        img.src = url; img.alt = '';
        el.appendChild(img);
      }
    }
  }

  /* ---- the property panel ------------------------------------------ */

  function drawProps() {
    const props = wp.props(wp.current());
    panel.innerHTML = Object.entries(props).map(([key, p]) => {
      if (p.type === 'bool') {
        return `
          <div class="prop">
            <span class="prop__label">${esc(p.text)}</span>
            <button class="switch" type="button" role="switch" data-key="${esc(key)}"
                    aria-label="${esc(p.text)}" aria-pressed="${Boolean(p.value)}"></button>
            <span class="prop__value"></span>
          </div>`;
      }
      return `
        <div class="prop">
          <label class="prop__label" for="p-${esc(key)}">${esc(p.text)}</label>
          <input id="p-${esc(key)}" type="range" data-key="${esc(key)}"
                 min="${p.min}" max="${p.max}" step="${p.step}" value="${p.value}">
          <span class="prop__value">${p.value}${esc(p.unit ?? '')}</span>
        </div>`;
    }).join('');
  }

  /* ---- events ------------------------------------------------------ */

  grid.addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { e.stopPropagation(); await wp.remove(rm.dataset.remove); return; }
    if (e.target.closest('[data-action="add"]')) { file.click(); return; }
    const tile = e.target.closest('.wall__tile');
    if (tile) wp.apply(tile.dataset.id);
  });

  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try { await wp.add(f); } catch (err) { report(String(err.message ?? err)); }
  });

  // Dropping onto the tile is the same action as picking through it.
  const drop = (e) => {
    e.preventDefault();
    const zone = grid.querySelector('.wall__drop');
    zone?.classList.remove('is-over');
    const f = e.dataTransfer?.files?.[0];
    if (f) wp.add(f).catch((err) => report(String(err.message ?? err)));
  };
  const over = (e) => {
    e.preventDefault();
    grid.querySelector('.wall__drop')?.classList.add('is-over');
  };
  const leave = () => grid.querySelector('.wall__drop')?.classList.remove('is-over');
  body.addEventListener('dragover', over);
  body.addEventListener('dragleave', leave);
  body.addEventListener('drop', drop);

  function report(msg) {
    const zone = grid.querySelector('.wall__drop');
    if (!zone) return;
    const small = zone.querySelector('small');
    const was = small.textContent;
    small.textContent = msg;
    setTimeout(() => { small.textContent = was; }, 2600);
  }

  panel.addEventListener('input', (e) => {
    const r = e.target.closest('input[type="range"]');
    if (!r) return;
    r.nextElementSibling.textContent =
      r.value + (wp.props(wp.current())[r.dataset.key]?.unit ?? '');
    wp.setProp(wp.current(), r.dataset.key, Number(r.value));
  });

  panel.addEventListener('click', (e) => {
    const sw = e.target.closest('.switch');
    if (!sw) return;
    const next = sw.getAttribute('aria-pressed') !== 'true';
    sw.setAttribute('aria-pressed', String(next));
    wp.setProp(wp.current(), sw.dataset.key, next);
  });

  body.querySelector('[data-action="reset"]')
    .addEventListener('click', () => wp.resetProps(wp.current()));

  /* Redraw when anything changes the wallpaper, including the terminal. */
  const off = wp.onChange(() => {
    const pressed = grid.querySelector('[aria-pressed="true"]')?.dataset.id;
    if (pressed !== wp.current() || grid.children.length !== wp.list().length + 1) drawGrid();
    else grid.querySelectorAll('.wall__tile').forEach((t) =>
      t.setAttribute('aria-pressed', String(t.dataset.id === wp.current())));
    if (panel.dataset.for !== wp.current()) { drawProps(); panel.dataset.for = wp.current(); }
  });

  drawGrid();
  drawProps();
  panel.dataset.for = wp.current();

  return () => {
    off();
    thumbUrls.forEach(URL.revokeObjectURL);
    thumbUrls = [];
    body.removeEventListener('dragover', over);
    body.removeEventListener('dragleave', leave);
    body.removeEventListener('drop', drop);
  };
}
