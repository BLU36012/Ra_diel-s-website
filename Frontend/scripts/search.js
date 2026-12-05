/* ------------------------------------------------------------------
   search.js: the engine behind the Search and Reader windows.

   Four public, key-free, CORS-enabled APIs, queried straight from the
   browser. There is no backend and no proxy here, and that constraint
   picked the sources: each one had to be willing to answer a
   cross-origin request from a static page. That is why these four and
   not Google, whose results cannot be read from a page like this one.

     Wikipedia       articles, returned as plain text and read in full
     Stack Overflow  questions with their highest-voted answers
     Hacker News     threads, read as the discussion itself
     DuckDuckGo      the instant answer that sits above the results

   Every request goes out with no referrer, so the sites being searched
   never learn which page the search came from.

   Nothing here touches the live DOM beyond building detached fragments;
   the windows in searchapp.js decide how any of it is shown.
   ------------------------------------------------------------------ */

const WIKI = 'https://en.wikipedia.org/w/api.php';
const DDG = 'https://api.duckduckgo.com/';
const SE = 'https://api.stackexchange.com/2.3';
const HN = 'https://hn.algolia.com/api/v1';

/* The filter row, in the order it is drawn. 'all' runs every provider. */
export const SOURCES = [
  { id: 'all', label: 'All' },
  { id: 'wiki', label: 'Wikipedia' },
  { id: 'so', label: 'Stack Overflow' },
  { id: 'hn', label: 'Hacker News' },
];

export const SOURCE_LABEL = {
  wiki: 'Wikipedia',
  so: 'Stack Overflow',
  hn: 'Hacker News',
  ddg: 'DuckDuckGo',
};

/* Queries worth starting from: each returns something from more than
   one source, which is the point the empty state has to make. */
export const EXAMPLES = ['Tetris', 'binary search tree', 'quantum computing', 'Lehigh University'];

/* ---- fetching ------------------------------------------------------ */

const nf = new Intl.NumberFormat();

/* No custom headers: anything beyond the CORS safelist would force a
   preflight these APIs have no reason to answer. */
async function getJSON(url, signal) {
  const res = await fetch(url, { signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const qs = (params) => new URLSearchParams(params).toString();

/* MediaWiki wants a literal `origin=*`, so it is appended rather than
   run through URLSearchParams, which would percent-encode the star. */
const wikiURL = (params) => `${WIKI}?${qs(params)}&origin=*`;

/* ---- small helpers -------------------------------------------------- */

export function ago(when) {
  const then = new Date(when).getTime();
  if (!Number.isFinite(then)) return '';
  const s = Math.max(0, (Date.now() - then) / 1000);
  const steps = [[31557600, 'year'], [2629800, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [size, unit] of steps) {
    if (s >= size) {
      const n = Math.floor(s / size);
      return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
}

export function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

const plural = (n, word) => `${nf.format(n)} ${Math.abs(n) === 1 ? word : `${word}s`}`;

/* ==================================================================
   Sanitising remote HTML

   Stack Overflow and Hacker News hand back author-written HTML. It is
   parsed into an inert document, walked once, and rebuilt against an
   allow list: unknown elements are unwrapped so their text survives,
   dangerous ones are dropped whole, and every attribute is discarded
   except the few named below. Links and images are re-pointed by hand.
   ================================================================== */

const KEEP = new Set([
  'P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'INS', 'MARK', 'SMALL',
  'CODE', 'PRE', 'KBD', 'SAMP', 'VAR', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'HR',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SUP', 'SUB', 'DL', 'DT', 'DD',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'CAPTION',
  'A', 'IMG', 'FIGURE', 'FIGCAPTION', 'SPAN', 'DIV',
]);

const DROP = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'FRAME', 'FRAMESET', 'OBJECT', 'EMBED', 'APPLET',
  'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'OPTION', 'LABEL',
  'LINK', 'META', 'BASE', 'NOSCRIPT', 'TEMPLATE', 'SLOT',
  'SVG', 'MATH', 'CANVAS', 'VIDEO', 'AUDIO', 'SOURCE', 'TRACK', 'MAP', 'AREA',
]);

function safeHref(raw) {
  try {
    const u = new URL(raw, 'https://example.invalid/');
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}

/** Remote HTML as a fragment that is safe to put in the live document. */
export function sanitize(html) {
  const out = document.createDocumentFragment();
  if (!html) return out;

  // A DOMParser document is inert: nothing in here runs or loads.
  const parsed = new DOMParser().parseFromString(String(html), 'text/html');

  const clean = (node, into) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        into.appendChild(document.createTextNode(child.data));
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      const tag = child.tagName.toUpperCase();
      if (DROP.has(tag)) continue;

      // Unknown but harmless: keep the words, lose the element.
      if (!KEEP.has(tag)) { clean(child, into); continue; }

      const copy = document.createElement(tag.toLowerCase());

      if (tag === 'A') {
        const href = safeHref(child.getAttribute('href') ?? '');
        if (!href) { clean(child, into); continue; }
        copy.setAttribute('href', href);
        copy.setAttribute('target', '_blank');
        copy.setAttribute('rel', 'noreferrer noopener');
      } else if (tag === 'IMG') {
        const src = safeHref(child.getAttribute('src') ?? '');
        if (!src) continue;
        copy.setAttribute('src', src);
        copy.setAttribute('alt', child.getAttribute('alt') ?? '');
        copy.setAttribute('loading', 'lazy');
        copy.setAttribute('referrerpolicy', 'no-referrer');
      }

      clean(child, copy);
      into.appendChild(copy);
    }
  };

  clean(parsed.body, out);
  return out;
}

/* ---- fragment builders --------------------------------------------- */

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

/* Wikipedia search snippets arrive as HTML whose only markup is the
   term highlight. Rebuilding it by hand keeps that highlight and drops
   everything else, without reaching for the general sanitiser. */
export function wikiSnippet(html) {
  const frag = document.createDocumentFragment();
  const parsed = new DOMParser().parseFromString(String(html ?? ''), 'text/html');

  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        frag.appendChild(document.createTextNode(child.data));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.classList?.contains('searchmatch')) {
          frag.appendChild(el('mark', null, child.textContent));
        } else {
          walk(child);
        }
      }
    }
  };

  walk(parsed.body);
  frag.appendChild(document.createTextNode('…'));
  return frag;
}

/* A plain-text Wikipedia extract, where section depth is carried by the
   number of equals signs around a heading line. A heading whose section
   holds no prose (References, External links) is dropped with it. */
function wikiTextToFragment(text) {
  const frag = document.createDocumentFragment();
  const blocks = [];

  for (const rawLine of String(text).split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const head = /^(={2,6})\s*(.+?)\s*\1$/.exec(line);
    if (head) blocks.push({ kind: 'h', level: Math.min(4, head[1].length - 1), text: head[2] });
    else blocks.push({ kind: 'p', text: line });
  }

  blocks.forEach((b, i) => {
    if (b.kind === 'h') {
      if (blocks[i + 1]?.kind !== 'p') return;
      frag.appendChild(el(`h${b.level + 1}`, 'doc__h', b.text));
    } else {
      frag.appendChild(el('p', null, b.text));
    }
  });

  return frag;
}

/* Stack Exchange double-encodes titles, so `&quot;` arrives literally. */
function decodeEntities(s) {
  const area = document.createElement('textarea');
  area.innerHTML = String(s ?? '');
  return area.value;
}

/* ==================================================================
   Providers: a query turns into result rows
   ================================================================== */

async function searchWikipedia(query, limit, signal) {
  const data = await getJSON(wikiURL({
    action: 'query', format: 'json', list: 'search', srsearch: query,
    srlimit: String(limit), srprop: 'snippet|wordcount|timestamp',
  }), signal);

  return (data.query?.search ?? []).map((hit) => ({
    key: `wiki:${hit.pageid}`,
    source: 'wiki',
    title: hit.title,
    snippetHTML: hit.snippet,
    meta: [plural(hit.wordcount, 'word'), `edited ${ago(hit.timestamp)}`],
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
    ref: { kind: 'wiki', title: hit.title },
  }));
}

async function searchStackOverflow(query, limit, signal) {
  const data = await getJSON(`${SE}/search/advanced?${qs({
    site: 'stackoverflow', q: query, order: 'desc', sort: 'relevance',
    pagesize: String(limit),
  })}`, signal);

  if (data.error_message) throw new Error(data.error_message);

  return (data.items ?? []).map((item) => {
    const title = decodeEntities(item.title);
    return {
      key: `so:${item.question_id}`,
      source: 'so',
      title,
      snippet: item.tags?.join('  ·  ') ?? '',
      meta: [
        plural(item.score, 'vote'),
        plural(item.answer_count, 'answer'),
        item.is_answered ? 'has an accepted answer' : 'unanswered',
      ],
      url: item.link,
      ref: { kind: 'so', id: item.question_id, title },
    };
  });
}

async function searchHackerNews(query, limit, signal) {
  const data = await getJSON(`${HN}/search?${qs({
    query, hitsPerPage: String(limit), tags: 'story',
  })}`, signal);

  return (data.hits ?? []).filter((hit) => hit.title).map((hit) => ({
    key: `hn:${hit.objectID}`,
    source: 'hn',
    title: hit.title,
    snippet: hit.url ? `Links to ${host(hit.url)}` : 'A text post on Hacker News',
    meta: [
      plural(hit.points ?? 0, 'point'),
      plural(hit.num_comments ?? 0, 'comment'),
      ago(hit.created_at),
    ],
    url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
    ref: { kind: 'hn', id: hit.objectID, title: hit.title },
  }));
}

/** DuckDuckGo's instant answer, or null when it has nothing to say. */
export async function instantAnswer(query, signal) {
  const data = await getJSON(`${DDG}?${qs({
    q: query, format: 'json', no_html: '1', no_redirect: '1', skip_disambig: '1',
  })}`, signal);

  const text = (data.AbstractText ?? '').trim();
  if (!text) return null;
  return {
    heading: data.Heading || query,
    text,
    source: data.AbstractSource || host(data.AbstractURL) || 'DuckDuckGo',
    url: data.AbstractURL || '',
  };
}

const PROVIDERS = { wiki: searchWikipedia, so: searchStackOverflow, hn: searchHackerNews };

/**
 * Run one source. Resolves to `{ source, results }` or `{ source, error }`,
 * so one provider going down never takes the others with it. An abort is
 * the exception: it is rethrown, because the caller has moved on.
 */
export function runSource(source, query, limit, signal) {
  return PROVIDERS[source](query, limit, signal).then(
    (results) => ({ source, results }),
    (err) => {
      if (err?.name === 'AbortError') throw err;
      return { source, error: friendly(source, err) };
    }
  );
}

function friendly(source, err) {
  const label = SOURCE_LABEL[source] ?? 'That source';
  const msg = String(err?.message ?? err);
  if (/\b429\b|throttl|quota/i.test(msg)) return `${label} is rate limiting this browser. Try again in a minute.`;
  if (/Failed to fetch|NetworkError|load failed/i.test(msg)) return `Could not reach ${label}. Check the connection, then search again.`;
  return `${label} returned an error: ${msg}`;
}

/* ==================================================================
   Documents: a result row turns into something the Reader can show
   ================================================================== */

async function wikipediaDocument(ref, signal) {
  const data = await getJSON(wikiURL({
    action: 'query', format: 'json', prop: 'extracts', explaintext: '1',
    redirects: '1', titles: ref.title,
  }), signal);

  const page = Object.values(data.query?.pages ?? {})[0];
  if (!page || page.missing !== undefined || !page.extract) {
    throw new Error('Wikipedia no longer has an article under that title.');
  }

  return {
    title: page.title,
    source: 'Wikipedia',
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
    body: wikiTextToFragment(page.extract),
  };
}

async function stackOverflowDocument(ref, signal) {
  const common = { site: 'stackoverflow', filter: 'withbody' };
  const [question, answers] = await Promise.all([
    getJSON(`${SE}/questions/${ref.id}?${qs(common)}`, signal),
    getJSON(`${SE}/questions/${ref.id}/answers?${qs({ ...common, order: 'desc', sort: 'votes', pagesize: '3' })}`, signal),
  ]);

  if (question.error_message) throw new Error(question.error_message);
  const item = question.items?.[0];
  if (!item) throw new Error('That question has been removed from Stack Overflow.');

  const body = document.createDocumentFragment();
  body.appendChild(sanitize(item.body));

  if (item.tags?.length) {
    const tags = el('p', 'doc__tags');
    for (const t of item.tags) tags.appendChild(el('span', 'tag', t));
    body.appendChild(tags);
  }

  const list = answers.items ?? [];
  body.appendChild(el('h3', 'doc__h', list.length
    ? `Top ${list.length === 1 ? 'answer' : `${list.length} answers`} of ${plural(item.answer_count, 'answer')}`
    : 'No answers yet'));

  for (const answer of list) {
    const block = el('section', 'doc__answer');
    const head = el('p', 'doc__byline');
    head.appendChild(el('b', null, plural(answer.score, 'vote')));
    if (answer.is_accepted) head.appendChild(el('span', 'doc__accepted', 'Accepted'));
    head.appendChild(el('span', null, `answered ${ago(answer.creation_date * 1000)}`));
    block.appendChild(head);
    block.appendChild(sanitize(answer.body));
    body.appendChild(block);
  }

  return { title: ref.title, source: 'Stack Overflow', url: item.link, body };
}

/* Hacker News comments arrive as a tree. It is flattened with the depth
   kept as an indent, and capped, so a nine-hundred-comment thread cannot
   stall the window it is being poured into. */
const HN_MAX_COMMENTS = 90;
const HN_MAX_DEPTH = 4;

function flattenComments(node, depth, out) {
  for (const child of node.children ?? []) {
    if (out.length >= HN_MAX_COMMENTS) return;
    // Dead and deleted comments come through with no author and no text.
    if (child.text && child.author) {
      out.push({ depth, author: child.author, at: child.created_at, text: child.text });
    }
    if (depth < HN_MAX_DEPTH) flattenComments(child, depth + 1, out);
  }
}

async function hackerNewsDocument(ref, signal) {
  const item = await getJSON(`${HN}/items/${ref.id}`, signal);

  const body = document.createDocumentFragment();

  const byline = el('p', 'doc__byline');
  byline.appendChild(el('b', null, plural(item.points ?? 0, 'point')));
  byline.appendChild(el('span', null, `by ${item.author ?? 'unknown'}`));
  byline.appendChild(el('span', null, ago(item.created_at)));
  body.appendChild(byline);

  if (item.url) {
    const row = el('p', 'doc__link');
    const link = el('a', null, item.url);
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noreferrer noopener';
    row.appendChild(el('span', null, 'Links to '));
    row.appendChild(link);
    body.appendChild(row);
  }

  if (item.text) body.appendChild(sanitize(item.text));

  const comments = [];
  flattenComments(item, 0, comments);

  body.appendChild(el('h3', 'doc__h', comments.length
    ? (comments.length >= HN_MAX_COMMENTS
      ? `First ${HN_MAX_COMMENTS} comments`
      : plural(comments.length, 'comment'))
    : 'No comments yet'));

  for (const comment of comments) {
    const block = el('section', 'doc__comment');
    block.style.setProperty('--depth', String(comment.depth));
    const head = el('p', 'doc__byline');
    head.appendChild(el('b', null, comment.author));
    head.appendChild(el('span', null, ago(comment.at)));
    block.appendChild(head);
    block.appendChild(sanitize(comment.text));
    body.appendChild(block);
  }

  return {
    title: item.title ?? ref.title,
    source: 'Hacker News',
    url: `https://news.ycombinator.com/item?id=${ref.id}`,
    body,
  };
}

const DOCUMENTS = { wiki: wikipediaDocument, so: stackOverflowDocument, hn: hackerNewsDocument };

/** A result's `ref` turned into `{ title, source, url, body }`. */
export function fetchDocument(ref, signal) {
  const load = DOCUMENTS[ref?.kind];
  if (!load) return Promise.reject(new Error('There is nothing to open here.'));
  return load(ref, signal);
}
