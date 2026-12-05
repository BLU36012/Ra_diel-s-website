/* ------------------------------------------------------------------
   wallpaper.js: the desktop background.

   Modelled on how Wallpaper Engine stores a wallpaper: each entry is a
   manifest -- id, title, type, source, preview, tags -- plus a typed
   `properties` schema the viewer can adjust per wallpaper. Three types
   here, matching its scene/video/web split as closely as a browser can:

     scene  the live aurora canvas, driven by field.js parameters
     image  a still, built in or supplied by the viewer
     video  a looping clip supplied by the viewer

   The chosen id and its property values live in localStorage. Files the
   viewer supplies are Blobs, so they live in IndexedDB; localStorage
   would blow its quota on the first upload.
   ------------------------------------------------------------------ */

import { startField } from './field.js';

const PICK_KEY = 'radiel.wallpaper';
const PROPS_KEY = 'radiel.wallpaper.props';
const DB_NAME = 'radiel';
const STORE = 'wallpapers';

/* ---- the built-in catalogue --------------------------------------- */

/* Shared defaults, so every wallpaper exposes the same two controls and
   video adds its own on top. */
const BASE_PROPS = {
  blur: { type: 'slider', text: 'Blur', value: 0, min: 0, max: 40, step: 1, unit: 'px' },
  dim: { type: 'slider', text: 'Dim', value: 0, min: 0, max: 80, step: 5, unit: '%' },
};

export const CATALOG = [
  {
    id: 'aurora',
    title: 'Aurora',
    type: 'scene',
    tags: ['Built in', 'Animated'],
    field: { blobs: 5, motes: 34, speed: 0.75, intensity: 0.62 },
    swatch: 'linear-gradient(165deg, var(--field-a), var(--field-b) 55%, var(--field-c))',
  },
  {
    id: 'nebula',
    title: 'Nebula',
    type: 'scene',
    tags: ['Built in', 'Animated'],
    field: { blobs: 8, motes: 58, speed: 0.4, intensity: 0.9 },
    swatch: 'linear-gradient(165deg, var(--field-a), color-mix(in srgb, var(--field-c) 72%, var(--field-b)) 45%, var(--field-c))',
  },
  {
    id: 'still',
    title: 'Still Water',
    type: 'scene',
    tags: ['Built in', 'Calm'],
    field: { blobs: 3, motes: 12, speed: 0.18, intensity: 0.34 },
    swatch: 'linear-gradient(165deg, var(--field-a), color-mix(in srgb, var(--field-b) 55%, var(--field-a)) 72%, var(--field-b))',
  },
  {
    id: 'stellar',
    title: 'Stellar',
    type: 'image',
    tags: ['Built in', 'Art'],
    src: 'assets/img/wall-stellar.jpg',
    preview: 'assets/img/wall-stellar.jpg',
  },
];

/* ---- IndexedDB, for viewer-supplied files -------------------------- */

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function dbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => { db.close(); resolve(req.result ?? null); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

async function dbAll() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const keys = store.getAllKeys();
    const vals = store.getAll();
    tx.oncomplete = () => {
      db.close();
      resolve(keys.result.map((k, i) => [k, vals.result[i]]));
    };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function dbDelete(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

/* ---- storage that survives private mode ---------------------------- */

const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ }
};

/* ==================================================================
   The controller
   ================================================================== */

export function createWallpaper(desktop) {
  const wall = desktop.querySelector('.desktop__wall');
  const canvas = desktop.querySelector('.desktop__field');

  let field = null;
  let objectUrl = null;
  let custom = [];                       // manifests for viewer files
  let currentId = read(PICK_KEY, 'aurora');
  let allProps = read(PROPS_KEY, {});
  const listeners = new Set();

  const all = () => [...CATALOG, ...custom];
  const find = (id) => all().find((w) => w.id === id) ?? CATALOG[0];

  function propsFor(id) {
    const w = find(id);
    const schema = {
      ...BASE_PROPS,
      ...(w.type === 'video' ? {
        muted: { type: 'bool', text: 'Mute', value: true },
        rate: { type: 'slider', text: 'Speed', value: 100, min: 25, max: 200, step: 5, unit: '%' },
      } : {}),
    };
    const saved = allProps[id] ?? {};
    const out = {};
    for (const [k, def] of Object.entries(schema)) {
      out[k] = { ...def, value: saved[k] ?? def.value };
    }
    return out;
  }

  function setProp(id, key, value) {
    allProps[id] = { ...(allProps[id] ?? {}), [key]: value };
    write(PROPS_KEY, allProps);
    if (id === currentId) paint();
    emit();
  }

  function resetProps(id) {
    delete allProps[id];
    write(PROPS_KEY, allProps);
    if (id === currentId) paint();
    emit();
  }

  const emit = () => listeners.forEach((fn) => fn());

  /* ---- painting --------------------------------------------------- */

  function clearMedia() {
    wall.replaceChildren();
    if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
  }

  function paint() {
    const w = find(currentId);
    const p = propsFor(currentId);
    const blur = Number(p.blur.value) || 0;
    const dim = Number(p.dim.value) || 0;

    // Blur bleeds the edge inward, so the layer is grown to cover it.
    wall.style.filter = blur ? `blur(${blur}px)` : '';
    wall.style.inset = blur ? `${-blur * 2}px` : '0';
    desktop.style.setProperty('--wall-dim', `${dim / 100}`);

    if (w.type === 'scene') {
      clearMedia();
      wall.hidden = true;
      canvas.hidden = false;
      field?.stop();
      field = startField(canvas, w.field);
    } else {
      field?.stop();
      field = null;
      canvas.hidden = true;
      wall.hidden = false;
      clearMedia();

      const src = w.blob ? (objectUrl = URL.createObjectURL(w.blob)) : w.src;
      if (w.type === 'video') {
        const v = document.createElement('video');
        v.src = src;
        v.autoplay = true; v.loop = true; v.playsInline = true;
        v.muted = p.muted?.value !== false;
        v.playbackRate = (Number(p.rate?.value) || 100) / 100;
        v.addEventListener('loadedmetadata', () => {
          v.playbackRate = (Number(p.rate?.value) || 100) / 100;
        });
        wall.appendChild(v);
      } else {
        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        wall.appendChild(img);
      }
    }
    emit();
  }

  /* ---- public ------------------------------------------------------ */

  async function loadCustom() {
    try {
      const rows = await dbAll();
      custom = rows.map(([id, rec]) => ({
        id, title: rec.title, type: rec.type, blob: rec.blob,
        tags: ['Yours'], custom: true,
      }));
    } catch { custom = []; }
  }

  async function add(file) {
    if (!file) return null;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) throw new Error('Pick an image or a video file.');

    const id = `user-${Date.now().toString(36)}`;
    const title = file.name.replace(/\.[^.]+$/, '').slice(0, 42) || 'Untitled';
    await dbPut(id, { title, type: isVideo ? 'video' : 'image', blob: file });
    await loadCustom();
    apply(id);
    return id;
  }

  async function remove(id) {
    await dbDelete(id);
    await loadCustom();
    if (currentId === id) apply('aurora'); else emit();
  }

  function apply(id) {
    currentId = find(id).id;
    write(PICK_KEY, currentId);
    paint();
  }

  async function start() {
    await loadCustom();
    // A stored pick whose file has since been deleted falls back cleanly.
    if (!all().some((w) => w.id === currentId)) currentId = 'aurora';
    paint();
  }

  return {
    start,
    list: all,
    current: () => currentId,
    apply,
    add,
    remove,
    props: propsFor,
    setProp,
    resetProps,
    stop() { field?.stop(); field = null; clearMedia(); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
