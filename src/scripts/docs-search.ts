/**
 * The search dialog. A version's search.json has its page titles, the answers
 * written for common words, and the glossary. Matches in the text come from
 * Pagefind's index, which only a built site has.
 */
import type { SearchCard, SearchData, SearchPage } from '../lib/search';
import { covers, isCode, marked, scoreTitle, significant, stem } from './search-words';

interface Match {
  url: string;
  title: string;
  excerpt: string;
}
interface Fragment extends Match {
  content: string;
  sub_results: Match[];
}
interface Pagefind {
  options(options: { noWorker: boolean }): Promise<void>;
  search(text: string, options: { filters: Record<string, string> }): Promise<{ results: { data(): Promise<Fragment> }[] }>;
}
interface Hit {
  page: SearchPage;
  score: number;
  /** The part of the page that matches, and its address. */
  heading?: string;
  url: string;
  /** Marked HTML from Pagefind. Without it, the page's own description shows. */
  excerpt?: string;
}

const dialog = document.querySelector<HTMLDialogElement>('dialog[data-search]')!;
const part = <T extends HTMLElement>(name: string) => dialog.querySelector<T>(`[data-search-${name}]`)!;
const input = dialog.querySelector('input')!;
const [idle, results, none, status, found] = ['idle', 'results', 'none', 'status', 'found'].map((name) => part(name));
const version = dialog.dataset.search!;

let data: Promise<SearchData> | undefined;
let index: Promise<Pagefind | null> | undefined;

function load() {
  data ??= fetch(dialog.dataset.source!).then((answer) => {
    if (!answer.ok) throw new Error(`search.json: ${answer.status}`);
    return answer.json();
  });
  data.catch(() => (data = undefined));
  // A variable keeps the bundler from resolving a file that exists only after the build.
  const address = '/pagefind/pagefind.js';
  index ??= import(/* @vite-ignore */ address)
    .then(async (pagefind: Pagefind) => {
      // The worker starts from a blob, which the content security policy refuses.
      await pagefind.options({ noWorker: true });
      return pagefind;
    })
    .catch(() => null);
}

function element(name: string, className = '', ...children: (Node | string)[]) {
  const made = document.createElement(name);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

/** Text whose `backticks` mark code. */
const coded = (text: string) => text.split('`').map((piece, i) => (i % 2 ? element('code', '', piece) : piece));

/** Text with the words asked for marked. */
const highlighted = (text: string, words: string[]) =>
  marked(text, words).map(({ text, on }) => (on ? element('mark', '', text) : text));

/** Pages whose text has every word, from one part of the index. Pagefind drops letters until something matches, so each is checked. */
async function searchText(words: string[], kind: 'page' | 'finding', most: number) {
  const pagefind = await index;
  if (!pagefind || !words.length) return [];
  const { results } = await pagefind.search(words.join(' '), { filters: { version, kind } });
  const pages = await Promise.all(results.slice(0, most).map((result) => result.data()));
  return pages.filter((page) => covers(page.content, words));
}

/** The heading a match stands under, when the words are there rather than all over the page. */
function bestPart({ url, title, excerpt, sub_results }: Fragment, words: string[]): Pick<Hit, 'url' | 'heading' | 'excerpt'> {
  const parts = sub_results.filter((part) => part.url !== url && covers(`${part.title} ${part.excerpt.replace(/<[^>]*>/g, '')}`, words));
  const [best] = parts.sort((a, b) => Number(covers(b.title, words)) - Number(covers(a.title, words)));
  if (!best || best.title === title) return { url, excerpt };
  // The excerpt opens with the heading, which shows beside the title already.
  const text = best.excerpt.startsWith(`${best.title}. `) ? best.excerpt.slice(best.title.length + 2) : best.excerpt;
  return { url: best.url, heading: best.title, excerpt: text };
}

async function search(text: string) {
  const { pages, answers, terms } = await data!;
  const words = significant(text);
  const code = isCode(text);
  const hits = new Map<string, Hit>();
  for (const page of pages) {
    const score = scoreTitle(page, text, words);
    if (score) hits.set(page.url, { page, score, url: page.url });
  }
  const texts = await Promise.all([searchText(words, 'page', 14), searchText(words, 'finding', code ? 14 : 8)]);
  for (const group of texts) {
    group.forEach((fragment, i) => {
      const page = pages.find(({ url }) => url === fragment.url);
      if (!page) return;
      const known = hits.get(page.url);
      const score = 6 - i * 0.3;
      if (known) known.score += score / 2;
      else hits.set(page.url, { page, score, ...bestPart(fragment, words) });
    });
  }

  const asked = words.map(stem);
  const names = (card: SearchCard) => card.words.map((word) => significant(word).map(stem).join(' '));
  const about = (card: SearchCard) => asked.filter((word) => names(card).includes(word)).length / asked.length;
  const answer = answers.filter((card) => about(card) >= 0.5).sort((a, b) => about(b) - about(a))[0];
  const term = terms.find((card) => names(card).includes(asked.join(' ')));

  const sorted = [...hits.values()].sort((a, b) => b.score - a.score);
  const groups = [...Map.groupBy(sorted, ({ page }) => page.group)]
    // Findings wait below everything else, unless someone asks for one.
    .sort(([, a], [, b]) => (code ? 0 : Number(Boolean(a[0].page.finding)) - Number(Boolean(b[0].page.finding))) || b[0].score - a[0].score)
    .map(([name, group]) => ({ name, hits: group.slice(0, group[0].page.finding && !code ? 3 : 6) }));
  return { words, cards: [term, answer].filter((card) => card !== undefined), groups };
}

function cardView({ title, text, links, missing }: SearchCard) {
  const card = element('div', 'answer', element('h2', '', title), element('p', '', ...coded(text)));
  if (missing) card.dataset.missing = '';
  const row = element('div');
  for (const { href, name } of links) {
    const link = element('a', '', name) as HTMLAnchorElement;
    link.href = href;
    row.append(link);
  }
  card.append(row);
  return card;
}

function hitView({ page, url, heading, excerpt }: Hit, words: string[]) {
  const title = element('span', 'hit-title', ...highlighted(page.title, words));
  // A finding is known by its title more than by the heading that matched.
  const place = page.finding ? page.text : heading;
  if (place) title.append(element('span', 'hit-place', ...highlighted(place, words)));
  const text = element('span', 'hit-text');
  // Pagefind escapes the page's text and adds only <mark>.
  if (excerpt) text.innerHTML = excerpt;
  else if (!page.finding) text.append(...highlighted(page.text, words));
  const link = element('a', 'hit', title, text) as HTMLAnchorElement;
  link.href = url;
  return link;
}

let asked = 0;
async function refresh() {
  const turn = ++asked;
  const text = input.value.trim();
  if (!text) {
    idle.hidden = false;
    none.hidden = true;
    results.replaceChildren();
    status.textContent = '';
    return markFirst();
  }
  load();
  try {
    const { words, cards, groups } = await search(text);
    if (turn !== asked) return;
    results.replaceChildren(
      ...cards.map(cardView),
      ...groups.map(({ name, hits }) => element('section', '', element('h2', '', name), ...hits.map((hit) => hitView(hit, words)))),
    );
    const count = groups.reduce((sum, { hits }) => sum + hits.length, 0);
    none.textContent = `Nothing matches “${text}”. Try a single word, a command such as plan, or a finding code.`;
    none.hidden = count + cards.length > 0;
    status.textContent = none.hidden
      ? [...cards.map(({ title }) => title), `${count} ${count === 1 ? 'page' : 'pages'}`].join('. ')
      : none.textContent;
  } catch {
    if (turn !== asked) return;
    results.replaceChildren();
    none.textContent = 'The search didn’t load. Check your connection and try again.';
    none.hidden = false;
    status.textContent = none.textContent;
  }
  idle.hidden = true;
  found.scrollTop = 0;
  markFirst();
}

const links = () => [...found.querySelectorAll<HTMLAnchorElement>('a')].filter((link) => link.checkVisibility());

/** Enter in the field opens the first result, so that one is lit. */
function markFirst() {
  for (const link of found.querySelectorAll('[data-first]')) link.removeAttribute('data-first');
  if (input.value.trim() && document.activeElement === input) links()[0]?.setAttribute('data-first', '');
}

function open() {
  if (dialog.open) return;
  load();
  dialog.showModal();
  input.select();
  refresh();
}

let typing = 0;
input.addEventListener('input', () => {
  asked++;
  clearTimeout(typing);
  typing = window.setTimeout(refresh, 90);
});
input.addEventListener('focus', markFirst);
input.addEventListener('blur', markFirst);

dialog.addEventListener('keydown', async (event) => {
  const { key, target } = event;
  if (event.isComposing) return;
  if (key === 'Enter' && target === input) {
    event.preventDefault();
    clearTimeout(typing);
    if (input.value.trim()) {
      await refresh();
      links()[0]?.click();
    }
  } else if (key === 'ArrowDown' || key === 'ArrowUp') {
    const list = links();
    const at = list.indexOf(target as HTMLAnchorElement);
    if (target !== input && at < 0) return;
    event.preventDefault();
    const next = at + (key === 'ArrowDown' ? 1 : -1);
    if (next < 0) input.focus();
    else list[next]?.focus();
  } else if (target instanceof HTMLAnchorElement && key.length === 1 && key !== ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    // Typing on a result goes on with the search.
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
});
dialog.addEventListener('click', ({ target }) => {
  if (target === dialog || (target as Element).closest('[data-search-close]')) dialog.close();
  // A result can be another place on this page.
  else if ((target as Element).closest('a')) setTimeout(() => dialog.close());
});

const mac = /Mac|iPhone|iPad/.test(navigator.platform);
for (const opener of document.querySelectorAll<HTMLElement>('[data-search-open]')) {
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.addEventListener('pointerenter', load, { once: true });
  opener.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    // Safari doesn't focus a link on click, and closing the dialog returns to whatever had the focus.
    opener.focus({ preventScroll: true });
    open();
  });
}
for (const hint of document.querySelectorAll<HTMLElement>('[data-search-keys]')) hint.textContent = mac ? '⌘ K' : 'Ctrl K';

document.addEventListener('keydown', (event) => {
  const { key, target, repeat } = event;
  const withCommand = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && key.toLowerCase() === 'k';
  const field = (target as HTMLElement).closest?.('input, textarea, select, [contenteditable]');
  const slash = key === '/' && !field && !event.metaKey && !event.ctrlKey && !event.altKey;
  if (repeat || !(withCommand || slash) || (slash && dialog.open)) return;
  event.preventDefault();
  if (dialog.open) dialog.close();
  else open();
});

// The browser moves the focus to the #search in the address once the page has loaded, so the dialog waits for that.
if (location.hash === '#search') addEventListener('load', () => setTimeout(open), { once: true });
