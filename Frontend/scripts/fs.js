/* ------------------------------------------------------------------
   fs.js — the content of the site, shaped like a filesystem.

   Both the Terminal and the GUI apps read from here, so `cat about.txt`
   and the About window can never drift apart. Directories are plain
   objects; files are strings or functions returning strings.
   ------------------------------------------------------------------ */

export const PROFILE = {
  user: 'radiel',
  host: 'radiel-os',
  title: 'builds things that run',
  shell: '/bin/rsh',
  kernel: 'radiel 1.0.0-web',
  since: 2026,
};

export const ABOUT = {
  lede: 'I build small, careful software and the interfaces that sit in front of it.',
  rows: [
    ['Name', 'Radiel'],
    ['Doing', 'Software — front end, tooling, the occasional kernel rabbit hole'],
    ['Stack', 'TypeScript, Python, Rust, whatever the problem needs'],
    ['Here', 'This site runs entirely in your browser. No tracking, no backend.'],
    ['Reach', 'Open Terminal and run `contact`'],
  ],
  body: [
    'Most of what I make is small on purpose. A tool that does one job, a page that loads in one request, a script that will still run in five years.',
    'This desktop is the same idea taken a bit far: a whole environment in one tab, no framework, no build step. Drag the windows around. Open the terminal and type `help`.',
  ],
};

export const CONTACT = [
  ['GitHub', 'https://github.com/', '@radiel'],
  ['Email', 'mailto:hello@example.com', 'hello@example.com'],
  ['Elsewhere', null, 'ask in the terminal'],
];

export const PROJECTS = [
  {
    name: 'Lanternfish',
    year: '2026',
    status: 'live',
    desc: 'A static-site generator that compiles a folder of Markdown into something you can actually read offline.',
    tags: ['rust', 'cli', 'static'],
  },
  {
    name: 'Tideglass',
    year: '2026',
    status: 'building',
    desc: 'Canvas-based data views that stay readable at sixty frames a second on a five-year-old laptop.',
    tags: ['canvas', 'typescript', 'dataviz'],
  },
  {
    name: 'Smallkern',
    year: '2025',
    status: 'archived',
    desc: 'A teaching kernel: boots, schedules two tasks, prints to serial, and stops before it gets interesting.',
    tags: ['c', 'osdev', 'riscv'],
  },
  {
    name: 'Paperweight',
    year: '2025',
    status: 'live',
    desc: 'Browser extension that strips a page down to the text you came for and remembers where you stopped.',
    tags: ['extension', 'reading'],
  },
];

export const NOTES = [
  {
    date: '2026-11-18',
    text: 'Spent the evening deleting code instead of writing it. The feature works the same and the file is a third the size. This is the good part of the job.',
  },
  {
    date: '2026-10-02',
    text: 'A loading screen is a promise. If it lies about progress, everything after it is read as a lie too. Easier to show an honest three steps than a fake percentage.',
  },
  {
    date: '2026-08-27',
    text: 'Rewrote the window dragging to use pointer capture. Six lines shorter and it finally stops dropping the window when the cursor outruns the frame.',
  },
];

/* ---- the tree the terminal walks -------------------------------- */

const projectsTxt = () =>
  PROJECTS.map((p) => `${p.name.padEnd(14)} ${p.year}  ${p.status.padEnd(9)} ${p.desc}`).join('\n');

const aboutTxt = () =>
  [ABOUT.lede, '', ...ABOUT.body, '', ...ABOUT.rows.map(([k, v]) => `${(k + ':').padEnd(8)} ${v}`)].join('\n');

const notesTxt = () =>
  NOTES.map((n) => `[${n.date}]\n${n.text}`).join('\n\n');

const contactTxt = () =>
  CONTACT.map(([k, , v]) => `${(k + ':').padEnd(11)} ${v}`).join('\n');

export const TREE = {
  home: {
    radiel: {
      'about.txt': aboutTxt,
      'contact.txt': contactTxt,
      'readme.md': () =>
        [
          '# radiel-os',
          '',
          'A desktop environment that is really just a web page.',
          '',
          '  - no framework, no build step',
          '  - everything renders from scripts/fs.js',
          '  - `help` lists the commands',
          '',
          'If the intro gets tiring: it only plays once per session.',
          'Replay it from the start menu, or run `reboot`.',
        ].join('\n'),
      projects: {
        'index.txt': projectsTxt,
        ...Object.fromEntries(
          PROJECTS.map((p) => [
            `${p.name.toLowerCase()}.txt`,
            () => [`${p.name} (${p.year}) — ${p.status}`, '', p.desc, '', `tags: ${p.tags.join(', ')}`].join('\n'),
          ])
        ),
      },
      notes: {
        'index.txt': notesTxt,
        ...Object.fromEntries(
          NOTES.map((n) => [`${n.date}.txt`, () => `[${n.date}]\n\n${n.text}`])
        ),
      },
    },
  },
  etc: {
    'motd': () => 'Welcome to radiel-os. Nothing here phones home.',
    'theme.conf': () =>
      [
        '# active theme is stored in localStorage under radiel.theme',
        'themes = aurora, ember, slate',
        'change with: theme <name>',
      ].join('\n'),
  },
  bin: {
    rsh: () => '(binary)',
  },
};

/* ---- path helpers ------------------------------------------------ */

export function resolvePath(cwd, input) {
  const abs = input.startsWith('/') || input.startsWith('~');
  let parts;

  if (input.startsWith('~')) {
    parts = ['home', 'radiel', ...input.slice(1).split('/')];
  } else if (abs) {
    parts = input.split('/');
  } else {
    parts = [...cwd, ...input.split('/')];
  }

  const out = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out;
}

export function nodeAt(parts) {
  let node = TREE;
  for (const p of parts) {
    if (node === null || typeof node !== 'object') return undefined;
    node = node[p];
    if (node === undefined) return undefined;
  }
  return node;
}

export const isDir = (node) => node !== null && typeof node === 'object';

export function readFile(node) {
  if (typeof node === 'function') return node();
  if (typeof node === 'string') return node;
  return null;
}

export const pathString = (parts) => {
  const s = '/' + parts.join('/');
  return s.startsWith('/home/radiel') ? '~' + s.slice('/home/radiel'.length) : s;
};
