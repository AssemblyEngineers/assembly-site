/**
 * The search on the documentation index. Titles and summaries are on the page
 * already and filter at once. Matches in the text come from Pagefind's index,
 * which only a built site has.
 */
interface Fragment {
  url: string;
  excerpt: string;
  meta: { title: string };
}
interface Pagefind {
  options(options: { noWorker: boolean }): Promise<void>;
  /** Null when a later search replaced this one. */
  debouncedSearch(text: string, options: { filters: { version: string } }): Promise<{ results: { data(): Promise<Fragment> }[] } | null>;
}

const input = document.querySelector<HTMLInputElement>('#search')!;
const idle = document.querySelector<HTMLElement>('[data-idle]')!;
const none = document.querySelector<HTMLElement>('[data-none]')!;
/** Each version's pages are searched on their own. */
const version = document.querySelector<HTMLElement>('[data-version]')!.dataset.version!;
const groups = [...document.querySelectorAll<HTMLElement>('[data-group]')];
const textResults = document.querySelector<HTMLElement>('[data-text-results]')!;

let index: Promise<Pagefind | null> | undefined;

function loadIndex() {
  // A variable keeps the bundler from resolving a file that exists only after the build.
  const address = '/pagefind/pagefind.js';
  return (index ??= import(/* @vite-ignore */ address)
    .then(async (pagefind: Pagefind) => {
      // The worker starts from a blob, which the content security policy refuses.
      await pagefind.options({ noWorker: true });
      return pagefind;
    })
    .catch(() => null));
}

function filterTitles(words: string): Set<string> {
  const shown = new Set<string>();
  for (const group of groups) {
    const links = [...group.querySelectorAll<HTMLAnchorElement>('a')];
    for (const link of links) {
      link.hidden = words ? !link.dataset.words!.includes(words) : link.hasAttribute('data-search-only');
      if (words && !link.hidden) shown.add(link.pathname);
    }
    group.hidden = words ? links.every((link) => link.hidden) : group.hasAttribute('data-search-only');
  }
  return shown;
}

function resultLink({ url, excerpt, meta }: Fragment) {
  const link = document.createElement('a');
  link.href = url;
  const title = document.createElement('span');
  title.textContent = meta.title;
  const text = document.createElement('span');
  // Pagefind escapes the page's text and adds only <mark>.
  text.innerHTML = excerpt;
  link.append(title, text);
  return link;
}

/**
 * Pagefind shortens a word it can't find until something matches, down to one
 * letter. Such a page is kept only if it has the first letters of a word asked for.
 */
function isMatch({ excerpt }: Fragment, words: string) {
  const starts = words.split(/\s+/).map((word) => word.replace(/^\W+/, '').slice(0, 3));
  const marked = [...excerpt.matchAll(/<mark>(.*?)<\/mark>/g)].map(([, text]) => text.toLowerCase());
  return starts.some((start) => start && marked.some((text) => text.includes(start)));
}

async function refresh() {
  const words = input.value.trim().toLowerCase();
  idle.hidden = Boolean(words);
  const titles = filterTitles(words);
  if (!words) {
    textResults.hidden = true;
    none.hidden = true;
    return;
  }

  const pagefind = await loadIndex();
  const found = await pagefind?.debouncedSearch(words, { filters: { version } });
  if (input.value.trim().toLowerCase() !== words || found === null) return;
  const pages = await Promise.all((found?.results ?? []).slice(0, 8).map((result) => result.data()));
  if (input.value.trim().toLowerCase() !== words) return;

  const extra = pages.filter((page) => !titles.has(page.url) && isMatch(page, words));
  textResults.querySelector('div')!.replaceChildren(...extra.map(resultLink));
  textResults.hidden = !extra.length;
  none.hidden = titles.size + extra.length > 0;
}

input.addEventListener('focus', loadIndex, { once: true });
input.addEventListener('input', refresh);
if (location.hash === '#search') input.focus();
// A browser may put the last search back when someone returns to the page.
if (input.value) refresh();
