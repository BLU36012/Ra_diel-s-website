/* ------------------------------------------------------------------
   icons.js: the icon system.

   One grid (32x32), one stroke weight (2.2, round caps), filled shapes
   over strokes. Construction follows the Fluent idiom Windows 11 uses
   for shell icons: a darker plane behind, a lighter gradient face in
   front, generous corner radii, flat orthographic view, no outlines.

   Colour comes from five gradients defined once in index.html, each
   anchored to a theme token, so the whole set repaints when the theme
   does. Each icon keeps a fixed hue the way a real icon set does --
   that is what makes a row of them scannable instead of uniform.
   ------------------------------------------------------------------ */

/* Eight teeth as rounded rects around a hub: a gear that stays clean
   at 16px, where a single star-shaped path turns to mush. */
const GEAR_TEETH = [0, 45, 90, 135, 180, 225, 270, 315]
  .map((a) => `<rect x="14.1" y="2.4" width="3.8" height="7.2" rx="1.7" transform="rotate(${a} 16 16)"/>`)
  .join('');

export const ICONS = {
  /* About -- identity. Head and body separated, as Fluent draws it. */
  about: `
    <circle cx="16" cy="11" r="5.4" fill="url(#g-accent)"/>
    <path d="M16 18.4c5.6 0 10 4 10 9.2 0 .9-.8 1.6-1.7 1.6H7.7c-.9 0-1.7-.7-1.7-1.6 0-5.2 4.4-9.2 10-9.2Z" fill="url(#g-accent)"/>`,

  /* Projects -- a folder: back plate with the tab, lighter face over it.
     The tab is a darker shade of the folder's own hue, not a neutral,
     which is what keeps it legible down at 20px. */
  projects: `
    <path d="M3.6 9.8a2.8 2.8 0 0 1 2.8-2.8h6.2c.8 0 1.57.34 2.1.94l1.74 1.98H25.6a2.8 2.8 0 0 1 2.8 2.8V18H3.6Z" class="i-back--a3"/>
    <path d="M3.6 15.3a2.8 2.8 0 0 1 2.8-2.8h19.2a2.8 2.8 0 0 1 2.8 2.8v8.9a2.8 2.8 0 0 1-2.8 2.8H6.4a2.8 2.8 0 0 1-2.8-2.8Z" fill="url(#g-accent3)"/>`,

  /* Experience -- a case. Handle behind, body in front, latch on top. */
  experience: `
    <path d="M10.6 11.8V9.6a3.2 3.2 0 0 1 3.2-3.2h4.4a3.2 3.2 0 0 1 3.2 3.2v2.2h-3.1V9.9a.7.7 0 0 0-.7-.7h-3.2a.7.7 0 0 0-.7.7v1.9Z" class="i-back--a2"/>
    <rect x="3.4" y="11.6" width="25.2" height="15" rx="2.8" fill="url(#g-accent2)"/>
    <rect x="3.4" y="17.3" width="25.2" height="2.4" class="i-back--a2"/>
    <rect x="14.1" y="16.1" width="3.8" height="4.8" rx="1.3" fill="url(#g-paper)"/>`,

  /* Terminal -- a console window: bezel, screen, prompt. */
  terminal: `
    <rect x="3.2" y="6" width="25.6" height="19.8" rx="3" class="i-back"/>
    <rect x="5.6" y="10.4" width="20.8" height="13" rx="1.6" class="i-screen"/>
    <circle cx="7" cy="8.2" r="1" class="i-dot"/>
    <circle cx="10.2" cy="8.2" r="1" class="i-dot"/>
    <path d="m9 14.2 3.3 2.9-3.3 2.9" class="i-stroke"/>
    <path d="M15.4 20h7.4" class="i-stroke i-stroke--dim"/>`,

  /* Notes -- a sheet with the corner turned, the way Fluent cuts it. */
  notes: `
    <path d="M9 3.6h8.3l6.7 6.8v17.9a2.1 2.1 0 0 1-2.1 2.1H9a2.1 2.1 0 0 1-2.1-2.1V5.7A2.1 2.1 0 0 1 9 3.6Z" fill="url(#g-paper)"/>
    <path d="M17.3 3.6 24 10.4h-4.8a1.9 1.9 0 0 1-1.9-1.9Z" class="i-fold"/>
    <path d="M10.6 16.6h9.8M10.6 20.4h9.8M10.6 24.2h6.2" class="i-stroke i-stroke--paper"/>`,

  /* Settings -- a gear. The hub reads as a hole against the shell. */
  settings: `
    <g fill="url(#g-slate)">${GEAR_TEETH}<circle cx="16" cy="16" r="10.6"/></g>
    <circle cx="16" cy="16" r="4.4" class="i-screen"/>`,

  /* Games -- a controller. */
  games: `
    <path d="M11 9.6h10c4.3 0 7.9 3.1 8.7 7.3l.6 3.3c.5 2.9-1.7 5.5-4.6 5.5a4.7 4.7 0 0 1-3.9-2.1l-1.3-2h-8.9l-1.3 2a4.7 4.7 0 0 1-3.9 2.1c-2.9 0-5.1-2.6-4.6-5.5l.6-3.3C3.1 12.7 6.7 9.6 11 9.6Z" fill="url(#g-accent2)"/>
    <path d="M9.6 14.1h2.3v2.4h2.4v2.3h-2.4v2.4H9.6v-2.4H7.2v-2.3h2.4Z" class="i-back"/>
    <circle cx="22.6" cy="16.3" r="1.9" class="i-back"/>
    <circle cx="25.4" cy="20.1" r="1.9" class="i-back"/>`,

  /* Wallpaper -- a framed picture: mount, mat, and a horizon inside. */
  wallpaper: `
    <rect x="2.8" y="5.6" width="26.4" height="20.8" rx="3" class="i-back"/>
    <rect x="5.4" y="8.2" width="21.2" height="15.6" rx="1.6" fill="url(#g-accent)"/>
    <path d="M5.4 19.1l5.1-4.3 4.2 3.5 4.6-5.2 7.3 7.4v2.4a1.6 1.6 0 0 1-1.6 1.6H7a1.6 1.6 0 0 1-1.6-1.6Z" class="i-back--a2"/>
    <circle cx="11.2" cy="12.4" r="1.9" fill="url(#g-paper)"/>`,

  /* Search -- a magnifier. A globe reads as mush at 20px; the lens does
     not, and it is what Windows puts in the taskbar for the same job.
     One material, not two planes: a magnifier is a single object, and a
     darker handle simply vanished against the desktop. The handle is a
     capsule laid along the lens's own 45-degree axis and drawn first,
     so the ring covers the joint. */
  search: `
    <rect x="23.2" y="12.1" width="9" height="4.6" rx="2.3" transform="rotate(45 14.4 14.4)" fill="url(#g-accent)"/>
    <path d="M14.4 3a11.4 11.4 0 1 0 0 22.8 11.4 11.4 0 0 0 0-22.8Zm0 4.8a6.6 6.6 0 1 1 0 13.2 6.6 6.6 0 0 1 0-13.2Z" fill="url(#g-accent)"/>`,

  /* ---- chrome ---------------------------------------------------- */

  back: `<path d="M19.6 6.8 10.4 16l9.2 9.2" class="i-stroke i-stroke--chrome"/>`,

  external: `
    <path d="M25 17.6v5.8a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 23.4V9.6A2.6 2.6 0 0 1 8.6 7h5.8" class="i-stroke i-stroke--chrome"/>
    <path d="M19.4 6.4h6.2v6.2M25.2 6.8 15 17" class="i-stroke i-stroke--chrome"/>`,

  /* The mark: a rhombus, the same one the intro counts down with. */
  logo: `<path d="M16 2.4 29.6 16 16 29.6 2.4 16Z" fill="url(#g-accent)"/>`,

  replay: `
    <path d="M16 6.6a9.4 9.4 0 1 1-8.6 5.6" class="i-stroke i-stroke--lg"/>
    <path d="M6.2 5.4v7h7Z" class="i-fill-accent"/>`,

  minimize: `<path d="M8 16h16" class="i-stroke i-stroke--chrome"/>`,
  maximize: `<rect x="8.6" y="8.6" width="14.8" height="14.8" rx="2.4" class="i-stroke i-stroke--chrome" fill="none"/>`,
  restore: `
    <path d="M11.4 11.4V9.8a2.4 2.4 0 0 1 2.4-2.4h8.4a2.4 2.4 0 0 1 2.4 2.4v8.4a2.4 2.4 0 0 1-2.4 2.4h-1.6" class="i-stroke i-stroke--chrome" fill="none"/>
    <rect x="7.4" y="11.4" width="13.2" height="13.2" rx="2.4" class="i-stroke i-stroke--chrome" fill="none"/>`,
  close: `<path d="M9.6 9.6 22.4 22.4M22.4 9.6 9.6 22.4" class="i-stroke i-stroke--chrome"/>`,
};

/**
 * Markup for one icon. `size` is the rendered edge in px; the grid is
 * always 32 so every icon shares one optical weight.
 */
export function icon(name, { size = 32, cls = '' } = {}) {
  const body = ICONS[name];
  if (!body) return '';
  return `<svg class="ico ${cls}" viewBox="0 0 32 32" width="${size}" height="${size}" ` +
         `aria-hidden="true" focusable="false">${body}</svg>`;
}

/* The apps that get a desktop tile and a start-menu row, in order. */
export const NAV = [
  { id: 'about', label: 'About' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'search', label: 'Search' },
  { id: 'notes', label: 'Notes' },
  { id: 'games', label: 'Games' },
  { id: 'wallpaper', label: 'Wallpaper' },
  { id: 'settings', label: 'Settings' },
];
