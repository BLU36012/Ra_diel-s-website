# Ryan Wang: frontend

A personal site wearing a desktop environment: a cinematic loading sequence
that hands off to a windowed OS-style shell holding the About, Projects,
Experience, Notes, Games, Wallpaper, Terminal and Settings windows. No
framework, no build step, no backend. Open `index.html` through any static server and it runs.

```
python -m http.server 8777     # then http://127.0.0.1:8777/
```

A server is required (not `file://`) because the scripts are ES modules.

## Layout

```
index.html              markup for both the stage and the shell
styles/
  tokens.css            design tokens + the three themes
  stage.css             loading screen; all intro timing lives here
  desktop.css           desktop, icons, taskbar, start menu, icon palette
  window.css            window chrome
  apps.css              app interiors
  games.css             the Games window
  wallpaper.css         the wall layer and its picker
  search.css            the Search window and the Reader
assets/fonts/           eight Wuthering Waves display faces
assets/img/             favicon and the built-in still
scripts/
  field.js              the drifting aurora canvas (shared)
  stage.js              loading-screen phase machine
  wm.js                 window manager
  icons.js              the icon set + NAV, the one list of apps
  fs.js                 site content, shaped as a filesystem
                        (profile, education, experience, projects, notes)
  games.js              Tetris and Snake
  wallpaper.js          wallpaper state, catalogue and storage
  wallpaperapp.js       the window that picks one
  search.js             the search engine: providers, sanitiser, documents
  searchapp.js          the Search window and the Reader window
  terminal.js           the shell
  apps.js               windowed apps
  main.js               wiring
```

## The two halves

### 1. The loading screen (`stage.css` + `stage.js`)

The stage is a phase machine. One attribute on `.stage` decides what is on
screen:

| `data-phase` | what is up |
|---|---|
| `loading` | flat gradient only, nothing interactive |
| `idle` | aurora fades in, hint line + progress marks |
| `play` | first intro line |
| `final` | second intro line |
| `open` | wordmark, shade, Enter button; hint retires |
| `static` | the `open` look with no animation (reduced motion) |

Leaving is a separate flag, `data-leaving`, which fades a black curtain over
everything before the shell mounts.

The important property is that **no element animates itself**. Phases move;
CSS transitions do the rest. That is what makes the sequence skippable at any
moment. Jumping straight to `open` can never strand a half-finished
animation, because every phase fully describes its own end state.

Three things drive it:

- the scheduled timeline in `TIMELINE`, started once the canvas has actually
  painted its first frame (so the fade-in never races an empty canvas);
- any click or keypress, which fast-forwards to `open`, and from there leaves;
- a `Skip intro` button, parked off-screen until keyboard focus finds it.

The progress marks are honest: three steps, one lights per phase. They report
where the sequence is rather than inventing a percentage.

The intro plays once per browser session (`sessionStorage`). Replay it from
the start menu, from Settings, or with `reboot` in the terminal.

### 2. The desktop (`wm.js` + the apps)

- **Windows**: drag by the title bar, resize from the corner grip, minimize,
  maximize, double-click the bar to toggle. Drag and resize use pointer
  capture, so they survive the cursor outrunning the frame.
- **Identity**: one window per app id. Opening an id that already exists
  restores and focuses it, which is what keeps the desktop icons, the start
  menu and the taskbar in agreement for free.
- **Z-order**: a single counter; focusing raises and repaints the active
  state across every window and task button at once.
- **Taskbar**: one button per window, with a live active dot.
- **Icons**: one 32-unit grid and one stroke weight, in `icons.js`. Shapes are
  filled rather than outlined, built from a darker plane behind a lighter
  gradient face, in the idiom Windows 11 uses for shell icons. Colour comes
  from five gradients declared once in `index.html`, each anchored to a theme
  token, so the whole set repaints when the theme does.
- **One list of apps**: `NAV` in `icons.js` is the only place the app list
  exists. The desktop tiles and the start-menu rows are both rendered from it,
  so the two can never disagree about what is installed.
- **Games**: Tetris and Snake, on one canvas and one fixed-step loop, so speed
  is wall-clock rather than frame-rate. Tetris has a 7-bag randomiser, a ghost
  piece, wall kicks, hard drop and a next queue that appears whenever the
  window is wide enough to hold it. Snake keeps a best score in
  `localStorage` and buffers two turns so a fast corner is never swallowed.
  Keys are bound to the board, not the document, so an open terminal keeps its
  own keystrokes.
- **Search**: a small search engine over four public, key-free,
  CORS-enabled APIs, queried from the page with no backend and no proxy:
  Wikipedia, Stack Overflow and Hacker News for results, DuckDuckGo for the
  summary above them. That constraint is what picked the sources; Google's
  results cannot be read from a static page. Sources resolve independently
  and fill their own group as they land, so one being slow or rate-limited
  never holds up the rest. `search <topic>` in the terminal drives the window
  whether or not it is already open.
- **Reader**: the point of the pair. Opening a result does not hand you to
  another browser: it opens as a window on this desktop, with its own back
  stack, its own taskbar entry, and one explicit link out for when you do
  want to leave. Wikipedia arrives as plain text and is rebuilt into prose
  here; Stack Overflow brings the question and its three highest-voted
  answers; Hacker News brings the thread itself, flattened to four levels and
  capped at ninety comments so a huge thread cannot stall the window.
  Author-written HTML from Stack Overflow and Hacker News is parsed into an
  inert document and rebuilt against an allow list before it reaches the page
  (see `sanitize` in `search.js`). Every request goes out with no referrer,
  so the sites being searched never learn which page the search came from.
- **Terminal**: `help` lists the commands. Tab completes against both the
  command table and the virtual filesystem, Up/Down walks history, Ctrl+L
  clears. Ctrl+` opens a new one from anywhere.
- **Content**: everything readable lives in `scripts/fs.js`, in one shape.
  The About window and `cat ~/about.txt` read the same object, so the GUI and
  the shell cannot drift apart. Adding a project means adding one entry to
  `PROJECTS`; the card grid, `projects <slug>` and `~/projects/<slug>.txt`
  all follow from it.

Below 640px windows go full-bleed and the chrome collapses; the whole thing
degrades to a normal mobile app.

## Themes

Three, switchable in Settings or with `theme <name>` in the terminal:
`aurora`, `ember`, `slate`. They are pure token swaps on `<html data-theme>`.
The canvas listens for a `radiel:theme` event and re-reads its palette, so the
background repaints with everything else.

## Typefaces

Eight display faces from Wuthering Waves, vendored from
[aemeath-projects/wuwa-fonts](https://github.com/aemeath-projects/wuwa-fonts)
(MIT). Pick one in Settings or with `cypher <name>` in the terminal; `cypher
list` names them all and `cypher off` returns to the interface sans. Another
token swap: `<html data-face="...">` puts that family first in `--font-ui`,
`--font-title` and `--font-mono`.

Every one of them is Latin-only and most carry no punctuation at all, which
is the whole reason it is built this way rather than by replacing the stack.
A character the face has no glyph for falls through to the family behind it,
per glyph, so the interface never shows a single tofu box:

| Face | Covers |
|---|---|
| Solaris Universal | letters, digits, `, . / : ; ( ) [ ]` |
| Lahai-Roi | letters, digits, `%`, `.` |
| Rinascita Ribbon | letters, digits |
| Old Font | letters, `" ' , - . :` |
| Federation | letters, `.` |
| Ragunna, Septimont | letters |
| Digital Tube | digits |

Under Federation the taskbar clock stays sans, because Federation has no
digits. That is the mechanism working, not a bug.

## Wallpaper

Modelled on how Wallpaper Engine stores one: each entry is a manifest -- id,
title, type, source, preview, tags -- plus a typed `properties` schema that
the picker renders into controls. Three types, matching its scene/video/web
split as closely as a browser can:

| Type | What it is |
|---|---|
| `scene` | the live aurora canvas, driven by `field.js` parameters |
| `image` | a still, built in or supplied by the viewer |
| `video` | a looping clip supplied by the viewer |

Three scenes ship (Aurora, Nebula, Still Water) plus one still. Their preview
swatches are built from the same `--field-a/b/c` tokens the canvas reads, so
a preview cannot promise a wallpaper the theme would not actually produce.

Drop in an image or a video, or pick one, and it is yours. Every wallpaper
exposes Blur and Dim; video adds Mute and Speed. The choice and the property
values live in `localStorage`; the files themselves are Blobs, so they live
in IndexedDB, which `localStorage` would not survive. `wallpaper` in the
terminal lists them and `wallpaper <id>` sets one.

## Accessibility

- `prefers-reduced-motion` sends the stage straight to `static` and stops the
  canvas after one frame.
- The intro is skippable by keyboard, and any key advances it.
- Windows are `role="dialog"` with labels; the icon grid and task list are
  real buttons in a list.
- Focus is visible everywhere via a single `:focus-visible` rule.

## Notes on provenance

The two ideas were studied from live sites before being rebuilt here:

- the **desktop/terminal** shape from a boot → login → desktop → window-manager
  page, which showed the pattern of a cascade-spawning window manager with a
  taskbar mirror and a terminal over a virtual filesystem;
- the **loading sequence** from a page whose landing stage ran off a single
  `data-phase` attribute with a layered poster/video/canvas background and a
  three-mark progress indicator.

Both were rebuilt from scratch, with own markup, own CSS, own scripts, own
palette, own copy. What carried over is structure, not code or assets.
