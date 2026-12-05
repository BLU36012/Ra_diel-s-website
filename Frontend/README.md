# Ryan Wang: frontend

A personal site wearing a desktop environment: a cinematic loading sequence
that hands off to a windowed OS-style shell holding the About, Projects,
Experience, Notes, Games, Terminal and Settings windows. No framework, no
build step, no backend. Open `index.html` through any static server and it runs.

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
assets/fonts/
  lahai-roi.ttf         the cypher face
scripts/
  field.js              the drifting aurora canvas (shared)
  stage.js              loading-screen phase machine
  wm.js                 window manager
  icons.js              the icon set + NAV, the one list of apps
  fs.js                 site content, shaped as a filesystem
                        (profile, education, experience, projects, notes)
  games.js              Tetris and Snake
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

## Cypher

`cypher` in the terminal, or the switch in Settings, sets the whole interface
in Lahai-Roi, a constructed script. It is a token swap too: `<html
data-cypher="on">` puts that family first in `--font-ui`, `--font-title` and
`--font-mono`.

The face carries A-Z, a-z, 0-9, space, `%` and `.` and nothing else, which is
the point of doing it this way. Every other character falls through to the
next family in the stack, per glyph, so commas, colons and the taskbar clock
stay readable while every word goes alien. `cypher off` puts it back, and the
choice persists in `localStorage`.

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
