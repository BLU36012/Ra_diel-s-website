/* ------------------------------------------------------------------
   searchapp.js: the two windows that sit on top of search.js.

   Search   a query, a source filter, and results grouped by where they
            came from. Sources resolve independently and fill their own
            group as they land, so a slow or rate-limited one never
            holds the others back.

   Reader   whatever you opened, read here. This is the point of the
            pair: a result does not throw you into another browser, it
            opens as a window on this desktop, with its own back stack
            and a single explicit link out for when you do want to go.
   ------------------------------------------------------------------ */

import { icon } from './icons.js';
import {
  SOURCES, SOURCE_LABEL, EXAMPLES,
  runSource, instantAnswer, fetchDocument, wikiSnippet, host,
} from './search.js';

const ALL_SOURCES = ['wiki', 'so', 'hn'];
const LIMIT_GROUPED = 5;   // per source when every source is showing
const LIMIT_SINGLE = 10;   // when one source has the window to itself

/* Open reader windows, so a result clicked in Search reaches whichever
   Reader is already on screen instead of opening a second one. */
const readers = new Set();
let openApp = null;

function openDocument(ref) {
  openApp?.('reader');
  for (const navigate of readers) navigate(ref);
}

/* ---- element helpers ------------------------------------------------ */

function make(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

const DOT = ' · ';

/* ==================================================================
   The Search window
   ================================================================== */

export function mountSearch(body, options = {}) {
  if (options.openApp) openApp = options.openApp;

  body.innerHTML = `
    <div class="srch">
      <form class="srch__head" role="search">
        <div class="srch__row">
          <span class="srch__field">
            ${icon('search', { size: 16, cls: 'srch__glyph' })}
            <input class="srch__input" type="search" name="q" autocomplete="off"
                   spellcheck="false" aria-label="Search the internet"
                   placeholder="Search the internet">
          </span>
          <button class="btn srch__go" type="submit">Search</button>
        </div>
        <div class="srch__tabs" role="group" aria-label="Limit to one source">
          ${SOURCES.map((s) => `
            <button class="srch__tab" type="button" data-source="${s.id}"
                    aria-pressed="${s.id === 'all'}">${s.label}</button>`).join('')}
        </div>
      </form>
      <div class="srch__out" aria-live="polite" aria-busy="false"></div>
    </div>`;

  const form = body.querySelector('.srch__head');
  const input = body.querySelector('.srch__input');
  const tabs = body.querySelector('.srch__tabs');
  const out = body.querySelector('.srch__out');

  let source = 'all';
  let query = '';
  let controller = null;
  let run = 0;

  /* ---- states ------------------------------------------------------ */

  function renderIdle() {
    const idle = make('div', 'srch__idle');
    idle.appendChild(make('p', 'srch__blurb',
      'Wikipedia, Stack Overflow and Hacker News, searched straight from this page with '
      + 'no server in between. Anything you open reads in a Reader window here on the '
      + 'desktop rather than handing you to another browser. Pick one to see it work:'));

    const row = make('div', 'srch__examples');
    for (const example of EXAMPLES) {
      const chip = make('button', 'srch__example', example);
      chip.type = 'button';
      chip.addEventListener('click', () => start(example));
      row.appendChild(chip);
    }
    idle.appendChild(row);
    out.replaceChildren(idle);
  }

  function renderNotice(text, kind) {
    const notice = make('p', `srch__notice${kind ? ` ${kind}` : ''}`, text);
    out.replaceChildren(notice);
  }

  /* ---- one result row ---------------------------------------------- */

  function resultEl(result) {
    const row = make('article', 'hit');

    const open = make('button', 'hit__open');
    open.type = 'button';
    open.appendChild(make('span', 'hit__title', result.title));

    const snippet = make('span', 'hit__snip');
    if (result.snippetHTML) snippet.appendChild(wikiSnippet(result.snippetHTML));
    else snippet.textContent = result.snippet;
    open.appendChild(snippet);

    open.appendChild(make('span', 'hit__meta', result.meta.filter(Boolean).join(DOT)));
    open.addEventListener('click', () => openDocument(result.ref));
    row.appendChild(open);

    const away = make('a', 'hit__away');
    away.href = result.url;
    away.target = '_blank';
    away.rel = 'noreferrer noopener';
    const label = `Open ${result.title} at ${host(result.url)}`;
    away.title = label;
    away.setAttribute('aria-label', label);
    away.innerHTML = icon('external', { size: 13 });
    row.appendChild(away);

    return row;
  }

  /* ---- one source's group ------------------------------------------ */

  function groupEl(id) {
    const group = make('section', 'group');
    const head = make('div', 'group__head');
    head.appendChild(make('h3', 'group__name', SOURCE_LABEL[id]));
    head.appendChild(make('span', 'group__count'));
    group.appendChild(head);

    const slot = make('div', 'group__body');
    slot.appendChild(make('p', 'group__state', `Searching ${SOURCE_LABEL[id]}…`));
    group.appendChild(slot);
    return group;
  }

  function fillGroup(group, outcome) {
    const slot = group.querySelector('.group__body');
    const count = group.querySelector('.group__count');

    if (outcome.error) {
      count.textContent = '';
      slot.replaceChildren(make('p', 'group__state is-error', outcome.error));
      return;
    }
    if (!outcome.results.length) {
      count.textContent = 'nothing';
      slot.replaceChildren(make('p', 'group__state',
        `${SOURCE_LABEL[outcome.source]} has nothing for that. Try fewer or plainer words.`));
      return;
    }
    count.textContent = outcome.results.length === 1 ? '1 result' : `${outcome.results.length} results`;
    slot.replaceChildren(...outcome.results.map(resultEl));
  }

  /* ---- the DuckDuckGo summary -------------------------------------- */

  function fillAnswer(slot, answer) {
    const card = make('section', 'answer');
    card.appendChild(make('h3', 'answer__head', answer.heading));
    card.appendChild(make('p', 'answer__text', answer.text));

    const foot = make('p', 'answer__foot');
    foot.appendChild(document.createTextNode('Summary from '));
    if (answer.url) {
      const link = make('a', null, answer.source);
      link.href = answer.url;
      link.target = '_blank';
      link.rel = 'noreferrer noopener';
      foot.appendChild(link);
    } else {
      foot.appendChild(make('span', null, answer.source));
    }
    foot.appendChild(document.createTextNode(', by way of DuckDuckGo.'));
    card.appendChild(foot);

    slot.replaceChildren(card);
  }

  /* ---- running a search -------------------------------------------- */

  function start(next) {
    query = String(next ?? '').trim();
    if (input.value !== query) input.value = query;

    controller?.abort();
    controller = null;
    run += 1;

    if (!query) { out.setAttribute('aria-busy', 'false'); renderIdle(); return; }

    if (!navigator.onLine) {
      out.setAttribute('aria-busy', 'false');
      renderNotice('This browser is offline. Reconnect and search again.', 'is-error');
      return;
    }

    controller = new AbortController();
    const { signal } = controller;
    const mine = run;
    const live = () => mine === run;

    const sources = source === 'all' ? ALL_SOURCES : [source];
    const limit = source === 'all' ? LIMIT_GROUPED : LIMIT_SINGLE;

    out.setAttribute('aria-busy', 'true');
    out.replaceChildren();

    // The summary only earns its place above a mixed result set.
    let answerSlot = null;
    if (source === 'all') {
      answerSlot = make('div', 'srch__answer');
      out.appendChild(answerSlot);
      instantAnswer(query, signal)
        .then((answer) => { if (live() && answer) fillAnswer(answerSlot, answer); })
        .catch(() => { /* no instant answer is the common case, not a failure */ });
    }

    const groups = new Map();
    for (const id of sources) {
      const group = groupEl(id);
      groups.set(id, group);
      out.appendChild(group);
    }

    const jobs = sources.map((id) =>
      runSource(id, query, limit, signal)
        .then((outcome) => { if (live()) fillGroup(groups.get(id), outcome); }));

    Promise.allSettled(jobs).then(() => {
      if (live()) out.setAttribute('aria-busy', 'false');
    });
  }

  /* ---- events ------------------------------------------------------ */

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    start(input.value);
  });

  tabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.srch__tab');
    if (!tab || tab.dataset.source === source) return;
    source = tab.dataset.source;
    for (const b of tabs.querySelectorAll('.srch__tab')) {
      b.setAttribute('aria-pressed', String(b.dataset.source === source));
    }
    if (query) start(query);
  });

  // Up and down walk the results, the way a result list should behave.
  body.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const hits = [...body.querySelectorAll('.hit__open')];
    if (!hits.length) return;
    const here = hits.indexOf(document.activeElement);
    if (here === -1 && document.activeElement !== input) return;
    e.preventDefault();
    const next = e.key === 'ArrowDown'
      ? Math.min(hits.length - 1, here + 1)
      : (here <= 0 ? -1 : here - 1);
    if (next === -1) input.focus();
    else hits[next].focus();
  });

  /* The terminal's `search` command drives an already-open window. */
  const fromTerminal = (e) => start(e.detail);
  document.addEventListener('radiel:search', fromTerminal);

  renderIdle();
  requestAnimationFrame(() => input.focus({ preventScroll: true }));

  return () => {
    document.removeEventListener('radiel:search', fromTerminal);
    controller?.abort();
  };
}

/* ==================================================================
   The Reader window
   ================================================================== */

export function mountReader(body, options = {}) {
  if (options.openApp) openApp = options.openApp;
  const win = options.win;

  body.innerHTML = `
    <div class="read">
      <header class="read__bar">
        <button class="read__back" type="button" aria-label="Back" disabled>
          ${icon('back', { size: 15 })}
        </button>
        <span class="read__crumb">
          <b class="read__title">Reader</b>
          <span class="read__sub">Nothing open</span>
        </span>
        <a class="read__away" target="_blank" rel="noreferrer noopener" hidden>
          ${icon('external', { size: 13 })}<span>Open at source</span>
        </a>
      </header>
      <article class="read__doc doc"></article>
    </div>`;

  const back = body.querySelector('.read__back');
  const titleEl = body.querySelector('.read__title');
  const subEl = body.querySelector('.read__sub');
  const away = body.querySelector('.read__away');
  const doc = body.querySelector('.read__doc');

  const history = [];
  let at = -1;
  let controller = null;
  let run = 0;

  function setChrome(title, sub, url) {
    titleEl.textContent = title;
    subEl.textContent = sub;
    if (url) {
      away.href = url;
      away.hidden = false;
      away.setAttribute('aria-label', `Open ${title} at ${host(url)}`);
    } else {
      away.hidden = true;
      away.removeAttribute('href');
    }
    back.disabled = at <= 0;
    win?.setTitle?.(title === 'Reader' ? 'Reader' : `Reader: ${title}`);
  }

  function renderEmpty() {
    const empty = make('div', 'read__empty');
    empty.appendChild(make('p', null,
      'Nothing is open yet. Search for something and pick a result: it will be read here '
      + 'instead of in a new browser tab.'));
    const go = make('button', 'btn', 'Open Search');
    go.type = 'button';
    go.addEventListener('click', () => openApp?.('search'));
    empty.appendChild(go);
    doc.replaceChildren(empty);
  }

  function load(ref) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    run += 1;
    const mine = run;

    const label = SOURCE_LABEL[ref.kind] ?? 'the web';
    setChrome(ref.title ?? 'Loading', `Loading from ${label}…`, null);
    doc.replaceChildren(make('p', 'read__state', `Fetching this from ${label}…`));
    body.scrollTop = 0;

    fetchDocument(ref, signal).then(
      (document_) => {
        if (mine !== run) return;
        setChrome(document_.title, `${document_.source}${DOT}${host(document_.url)}`, document_.url);
        doc.replaceChildren(document_.body);
        body.scrollTop = 0;
      },
      (err) => {
        if (mine !== run || err?.name === 'AbortError') return;
        setChrome(ref.title ?? 'Reader', `Could not load from ${label}`, null);
        const panel = make('div', 'read__error');
        panel.appendChild(make('p', null, String(err?.message ?? err)));
        const retry = make('button', 'btn', 'Try again');
        retry.type = 'button';
        retry.addEventListener('click', () => load(ref));
        panel.appendChild(retry);
        doc.replaceChildren(panel);
      }
    );
  }

  function navigate(ref) {
    if (!ref) return;
    history.splice(at + 1);
    history.push(ref);
    at = history.length - 1;
    load(ref);
  }

  back.addEventListener('click', () => {
    if (at <= 0) return;
    at -= 1;
    load(history[at]);
  });

  readers.add(navigate);
  renderEmpty();
  setChrome('Reader', 'Nothing open', null);

  return () => {
    readers.delete(navigate);
    controller?.abort();
  };
}
