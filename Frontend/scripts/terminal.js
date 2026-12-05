/* ------------------------------------------------------------------
   terminal.js: the shell.

   Output is appended as escaped HTML fragments; the only thing the
   caller ever injects is text it produced itself, and everything that
   comes from the input line goes through esc().
   ------------------------------------------------------------------ */

import {
  PROFILE, PROJECTS, EXPERIENCE, EDUCATION, ACTIVITIES, CONTACT, HOME,
  TREE, resolvePath, nodeAt, isDir, readFile, pathString,
} from './fs.js';

const BOOT_AT = Date.now();

export function mountTerminal(body, { openApp, setTheme, getTheme, setFace, getFace, FACES, wallpaper, reboot } = {}) {
  body.innerHTML = `<div class="term"><div class="term__out"></div></div>`;
  const term = body.querySelector('.term');
  const out = body.querySelector('.term__out');

  let cwd = [...HOME];
  const history = [];
  let hIndex = -1;
  let input = null;

  /* ---- output helpers --------------------------------------------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function write(html = '') {
    const line = document.createElement('div');
    line.className = 'term__line';
    line.innerHTML = html;
    out.appendChild(line);
  }
  const print = (text = '', cls = '') =>
    String(text).split('\n').forEach((l) =>
      write(cls ? `<span class="${cls}">${esc(l)}</span>` : esc(l)));

  const scroll = () => { body.scrollTop = body.scrollHeight; };

  /* ---- the prompt -------------------------------------------------- */

  function prompt() {
    const row = document.createElement('div');
    row.className = 'term__row';
    row.innerHTML =
      `<span class="term__ps1">${esc(PROFILE.user)}<b>@</b>${esc(PROFILE.host)} ` +
      `<span class="c-accent">${esc(pathString(cwd))}</span> $</span>`;

    const field = document.createElement('input');
    field.className = 'term__input';
    field.type = 'text';
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.setAttribute('aria-label', 'Terminal input');

    row.appendChild(field);
    out.appendChild(row);
    input = field;
    field.focus({ preventScroll: true });
    scroll();

    field.addEventListener('keydown', onKey);
  }

  function onKey(e) {
    const field = e.currentTarget;

    if (e.key === 'Enter') {
      e.preventDefault();
      const raw = field.value;
      field.disabled = true;
      field.removeEventListener('keydown', onKey);
      // freeze the entered line as plain text
      field.replaceWith(Object.assign(document.createElement('span'), { textContent: raw }));
      if (raw.trim()) {
        history.push(raw);
        hIndex = history.length;
      }
      run(raw);
      prompt();
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      hIndex = Math.max(0, hIndex - 1);
      field.value = history[hIndex] ?? '';
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      hIndex = Math.min(history.length, hIndex + 1);
      field.value = history[hIndex] ?? '';
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      complete(field);
      return;
    }

    if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      out.replaceChildren();
      prompt();
    }
  }

  /* ---- tab completion --------------------------------------------- */

  function complete(field) {
    const text = field.value;
    const parts = text.split(/\s+/);
    const last = parts[parts.length - 1] ?? '';

    const pool = parts.length <= 1
      ? Object.keys(CMDS)
      : listNames(last);

    const stem = parts.length <= 1 ? last : last.split('/').pop();
    const hits = pool.filter((n) => n.startsWith(stem));

    if (hits.length === 1) {
      const head = last.slice(0, last.length - stem.length);
      parts[parts.length - 1] = head + hits[0];
      field.value = parts.join(' ');
    } else if (hits.length > 1) {
      print(hits.join('   '), 'c-dim');
      scroll();
    }
  }

  function listNames(partial) {
    const dirPart = partial.includes('/') ? partial.slice(0, partial.lastIndexOf('/')) : '.';
    const node = nodeAt(resolvePath(cwd, dirPart || '/'));
    return isDir(node) ? Object.keys(node) : [];
  }

  /* ---- commands ---------------------------------------------------- */

  const CMDS = {
    help: () => {
      print('Commands', 'c-head');
      const groups = [
        ['moving around', 'ls  cd  pwd  cat  tree'],
        ['this site', 'about  projects  experience  education  notes  contact  resume  open'],
        ['the internet', 'search'],
        ['for fun', 'games  tetris  snake  cypher  wallpaper'],
        ['the system', 'whoami  uname  neofetch  uptime  date  theme  reboot'],
        ['the shell', 'echo  history  clear  help  exit'],
      ];
      for (const [label, cmds] of groups) {
        write(`  <span class="c-dim">${esc(label.padEnd(16))}</span>${esc(cmds)}`);
      }
      print('');
      print('Tab completes. Up/Down walks history. Ctrl+L clears.', 'c-dim');
    },

    ls: (args) => {
      const target = args[0] ?? '.';
      const node = nodeAt(resolvePath(cwd, target));
      if (node === undefined) return print(`ls: ${target}: no such file or directory`, 'c-err');
      if (!isDir(node)) return print(target);
      const names = Object.keys(node);
      if (!names.length) return print('(empty)', 'c-dim');
      for (const n of names) {
        const dir = isDir(node[n]);
        write(dir
          ? `<span class="c-accent">${esc(n)}/</span>`
          : esc(n));
      }
    },

    tree: () => {
      const walk = (node, prefix = '') => {
        const keys = Object.keys(node);
        keys.forEach((k, i) => {
          const last = i === keys.length - 1;
          const branch = last ? '└─ ' : '├─ ';
          const dir = isDir(node[k]);
          write(`<span class="c-dim">${esc(prefix + branch)}</span>` +
                (dir ? `<span class="c-accent">${esc(k)}/</span>` : esc(k)));
          if (dir) walk(node[k], prefix + (last ? '   ' : '│  '));
        });
      };
      walk(TREE);
    },

    cd: (args) => {
      const target = args[0] ?? '~';
      const parts = resolvePath(cwd, target);
      const node = nodeAt(parts);
      if (node === undefined) return print(`cd: ${target}: no such file or directory`, 'c-err');
      if (!isDir(node)) return print(`cd: ${target}: not a directory`, 'c-err');
      cwd = parts;
    },

    pwd: () => print(pathString(cwd)),

    cat: (args) => {
      if (!args.length) return print('cat: give it a file', 'c-err');
      for (const a of args) {
        const node = nodeAt(resolvePath(cwd, a));
        if (node === undefined) { print(`cat: ${a}: no such file or directory`, 'c-err'); continue; }
        if (isDir(node)) { print(`cat: ${a}: is a directory`, 'c-err'); continue; }
        print(readFile(node));
      }
    },

    about: () => { openApp?.('about'); print('Opening About…', 'c-dim'); },
    notes: () => { openApp?.('notes'); print('Opening Notes…', 'c-dim'); },

    projects: (args) => {
      const pick = (args[0] ?? '').toLowerCase();
      if (pick) {
        const p = PROJECTS.find((x) => x.slug === pick || x.name.toLowerCase() === pick);
        if (!p) return print(`projects: no project called "${pick}"`, 'c-err');
        print(`${p.name} (${p.year}): ${p.status}`, 'c-head');
        print('');
        print(p.desc);
        if (p.detail?.length) { print(''); p.detail.forEach((d) => print(`  - ${d}`)); }
        print('');
        print(`tags: ${p.tags.join(', ')}`, 'c-dim');
        if (p.repo) {
          write(`<span class="c-dim">repo: </span>` +
                `<a href="${esc(p.repo)}" target="_blank" rel="noreferrer noopener">${esc(p.repo)}</a>`);
        }
        return;
      }
      print('Projects', 'c-head');
      for (const p of PROJECTS) {
        write(`  <span class="c-accent">${esc(p.slug.padEnd(16))}</span>` +
              `<span class="c-dim">${esc(p.year)}  ${esc(p.status.padEnd(11))}</span>${esc(p.desc)}`);
      }
      print('');
      print('`projects <name>` for one of them, `open projects` for the window version.', 'c-dim');
    },

    experience: () => {
      print('Experience', 'c-head');
      for (const r of EXPERIENCE) {
        print('');
        write(`  <span class="c-accent">${esc(r.role)}</span> ` +
              `<span class="c-dim">at ${esc(r.org)}, ${esc(r.where)}  (${esc(r.when)})</span>`);
        r.bullets.forEach((b) => print(`    - ${b}`));
      }
    },

    education: () => {
      print('Education', 'c-head');
      print(`  ${EDUCATION.school}, ${EDUCATION.where}`);
      print(`  ${EDUCATION.degree}`);
      print(`  ${EDUCATION.when}  ·  GPA ${EDUCATION.gpa}`);
      print('');
      print(`  Honors:  ${EDUCATION.honors.join(', ')}`, 'c-dim');
      print(`  Courses: ${EDUCATION.courses.join(', ')}`, 'c-dim');
      print('');
      print('Activities', 'c-head');
      ACTIVITIES.forEach(([k, v]) =>
        write(`  <span class="c-accent">${esc(k)}</span> <span class="c-dim">: ${esc(v)}</span>`));
    },

    contact: () => {
      print('Contact', 'c-head');
      for (const [k, href, label] of CONTACT) {
        write(href
          ? `  <span class="c-dim">${esc(k.padEnd(11))}</span><a href="${esc(href)}" target="_blank" rel="noreferrer noopener">${esc(label)}</a>`
          : `  <span class="c-dim">${esc(k.padEnd(11))}</span>${esc(label)}`);
      }
    },

    open: (args) => {
      const name = (args[0] ?? '').toLowerCase();
      const known = ['about', 'projects', 'experience', 'notes', 'search', 'games', 'wallpaper', 'settings', 'terminal'];
      if (!known.includes(name)) {
        return print(`open: pick one of ${known.join(', ')}`, 'c-err');
      }
      openApp?.(name);
      print(`Opening ${name}…`, 'c-dim');
    },

    whoami: () => print(PROFILE.user),

    uname: (args) => print(args.includes('-a')
      ? `${PROFILE.kernel} ${PROFILE.host} web x86_64`
      : 'radiel'),

    resume: () => {
      print('resume', 'c-head');
      print('Everything on paper is also here: `about`, `education`, `experience`, `projects`.', 'c-dim');
      print('The source repositories are linked from the Projects window.', 'c-dim');
    },

    uptime: () => {
      const s = Math.floor((Date.now() - BOOT_AT) / 1000);
      const m = Math.floor(s / 60);
      print(`up ${m}m ${s % 60}s, 1 user, load average: 0.02 0.01 0.00`);
    },

    date: () => print(new Date().toString()),

    echo: (args) => print(args.join(' ')),

    history: () => history.forEach((h, i) =>
      write(`<span class="c-dim">${String(i + 1).padStart(4)}</span>  ${esc(h)}`)),

    clear: () => { out.replaceChildren(); },

    theme: (args) => {
      const name = args[0];
      const all = ['aurora', 'ember', 'slate'];
      if (!name) return print(`theme: ${getTheme?.() ?? 'aurora'}  (options: ${all.join(', ')})`);
      if (!all.includes(name)) return print(`theme: unknown theme "${name}"`, 'c-err');
      setTheme?.(name);
      print(`theme set to ${name}`, 'c-accent');
    },

    cypher: (args) => {
      const arg = (args[0] ?? '').toLowerCase();
      const all = FACES ?? [];
      if (arg === 'list' || arg === '-l') {
        print('Typefaces', 'c-head');
        write(`  <span class="c-accent">${esc('interface'.padEnd(20))}</span>` +
              `<span class="c-dim">the default sans</span>`);
        for (const f of all) write(`  <span class="c-accent">${esc(f.padEnd(20))}</span>`);
        print('');
        return print('`cypher <name>` to set one, `cypher off` for the default.', 'c-dim');
      }
      if (arg === 'status' || arg === '') {
        const cur = getFace?.();
        return print(`cypher: ${cur || 'off (interface sans)'}`);
      }
      if (arg === 'off' || arg === 'none' || arg === 'interface') {
        setFace?.('');
        return print('cypher off', 'c-accent');
      }
      if (!all.includes(arg)) {
        print(`cypher: no typeface called "${arg}"`, 'c-err');
        return print(`try: ${all.join(', ')}`, 'c-dim');
      }
      setFace?.(arg);
      print(`typeface set to ${arg}`, 'c-accent');
      print('Latin only; anything it has no glyph for keeps the interface font.', 'c-dim');
    },

    wallpaper: (args) => {
      const wp = wallpaper;
      if (!wp) return print('wallpaper: not available', 'c-err');
      const arg = (args[0] ?? '').toLowerCase();
      if (!arg || arg === 'list' || arg === '-l') {
        print('Wallpapers', 'c-head');
        for (const w of wp.list()) {
          const mark = w.id === wp.current() ? '*' : ' ';
          write(`  <span class="c-accent">${esc(mark)} ${esc(w.id.padEnd(18))}</span>` +
                `<span class="c-dim">${esc(w.type.padEnd(7))}</span>${esc(w.title)}`);
        }
        print('');
        return print('`wallpaper <id>` to set one, or open the Wallpaper window to add your own.', 'c-dim');
      }
      if (!wp.list().some((w) => w.id === arg)) {
        return print(`wallpaper: no wallpaper called "${arg}". Try \`wallpaper list\`.`, 'c-err');
      }
      wp.apply(arg);
      print(`wallpaper set to ${arg}`, 'c-accent');
    },

    search: (args) => {
      const query = args.join(' ').trim();
      openApp?.('search');
      if (!query) {
        print('Opening Search…', 'c-dim');
        return print('`search <topic>` goes straight to the results.', 'c-dim');
      }
      // The window reads this whether it was already open or just opened.
      document.dispatchEvent(new CustomEvent('radiel:search', { detail: query }));
      print(`Searching for ${query}…`, 'c-dim');
    },

    games: (args) => {
      const pick = (args[0] ?? '').toLowerCase();
      if (pick && !['tetris', 'snake'].includes(pick)) {
        return print(`games: no game called "${pick}". Try tetris or snake.`, 'c-err');
      }
      openApp?.('games');
      if (pick) document.dispatchEvent(new CustomEvent('radiel:game', { detail: pick }));
      print(pick ? `Opening ${pick}…` : 'Opening Games…', 'c-dim');
      if (!pick) print('`games tetris` or `games snake` to go straight in.', 'c-dim');
    },

    neofetch: () => {
      const art = [
        '    ◆    ',
        '   ◆◆◆   ',
        '  ◆◆◆◆◆  ',
        ' ◆◆◆◆◆◆◆ ',
        '  ◆◆◆◆◆  ',
        '   ◆◆◆   ',
        '    ◆    ',
      ].join('\n');
      const info = [
        [`${PROFILE.user}@${PROFILE.host}`, ''],
        ['OS', `${PROFILE.os} (web)`],
        ['User', PROFILE.name],
        ['Kernel', PROFILE.kernel],
        ['Shell', PROFILE.shell],
        ['Theme', getTheme?.() ?? 'aurora'],
        ['Resolution', `${window.innerWidth}x${window.innerHeight}`],
        ['Uptime', `${Math.floor((Date.now() - BOOT_AT) / 1000)}s`],
      ];
      const el = document.createElement('div');
      el.className = 'fetch';
      el.innerHTML =
        `<pre class="fetch__art">${esc(art)}</pre>` +
        `<div class="fetch__info">` +
        info.map(([k, v]) => v
          ? `<div><b>${esc(k)}</b>: ${esc(v)}</div>`
          : `<div class="c-accent">${esc(k)}</div><div class="c-dim">${'─'.repeat(k.length)}</div>`).join('') +
        `</div>`;
      out.appendChild(el);
    },

    reboot: () => {
      print('Rebooting…', 'c-warn');
      setTimeout(() => reboot?.(), 350);
    },

    exit: () => print('Close the window. This shell has nowhere else to go.', 'c-dim'),

    sudo: (args) => args.length
      ? print(`${PROFILE.user} is not in the sudoers file. This incident has been noted and immediately forgotten.`, 'c-warn')
      : print('usage: sudo <command>', 'c-err'),
  };

  // aliases
  CMDS.ll = CMDS.ls;
  CMDS.cls = CMDS.clear;
  CMDS.fetch = CMDS.neofetch;
  CMDS['?'] = CMDS.help;
  CMDS.work = CMDS.experience;
  CMDS.edu = CMDS.education;
  CMDS.cv = CMDS.resume;
  CMDS.tetris = () => CMDS.games(['tetris']);
  CMDS.snake = () => CMDS.games(['snake']);
  CMDS.font = CMDS.cypher;
  CMDS.wp = CMDS.wallpaper;
  CMDS.web = CMDS.search;

  function run(raw) {
    const line = raw.trim();
    if (!line) return;
    const [name, ...args] = line.split(/\s+/);
    const cmd = CMDS[name];
    if (!cmd) {
      print(`${name}: command not found. Try \`help\`.`, 'c-err');
      return;
    }
    try {
      cmd(args);
    } catch (err) {
      print(`${name}: ${err}`, 'c-err');
    }
  }

  /* ---- first paint ------------------------------------------------- */

  write(`<span class="c-head">${esc(PROFILE.os)}</span> <span class="c-dim">${esc(PROFILE.kernel)}</span>`);
  print(`${PROFILE.name}, ${PROFILE.title}`, 'c-dim');
  print('Type `help` for the command list, or `projects` to see what I have built.', 'c-dim');
  print('');
  prompt();

  // Clicking anywhere in the pane returns the caret to the live input.
  const refocus = (e) => {
    if (e.target.closest('a')) return;
    if (window.getSelection()?.toString()) return;
    input?.focus({ preventScroll: true });
  };
  term.addEventListener('pointerup', refocus);

  return () => term.removeEventListener('pointerup', refocus);
}
