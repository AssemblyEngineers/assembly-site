/** The glossary of each version, from its glossary.ts. */
import { allDocs, docLabel, docUrl } from './docs';
import { latest, versions, type Version } from './versions';

export const glossaryPage = 'concepts/glossary';

/** What the terms stand under. glossary.mdx has a heading for each. */
export type TermGroup = 'design' | 'inputs' | 'outputs' | 'world' | 'extensions' | 'ground' | 'tools';

export interface Term {
  name: string;
  /** Other ways to say it. A plural that ends in s needs no entry. */
  aka?: string[];
  group: TermGroup;
  /** What it means. `backticks` mark code. */
  text: string;
  /** Pages that say more, best first. Those that don't exist yet are left out. */
  pages: string[];
  /** A page outside the documentation, linked when no page above exists: its address and name. */
  link?: readonly [string, string];
}

const files = import.meta.glob<{ glossary: Term[] }>('../docs/*/glossary.ts', { eager: true });

/** A version from before the glossary has none. */
export const glossaryOf = (version: Version): Term[] => files[`../docs/${version.id}/glossary.ts`]?.glossary ?? [];

export const termId = ({ name }: Term) => name.toLowerCase().replace(/\W+/g, '-');
export const termUrl = (term: Term) => `${latest.base}${glossaryPage}/#${termId(term)}`;

/** The version of the page at an address, or the latest outside the documentation. */
export const versionAt = (pathname: string) => versions.find(({ base }) => pathname.startsWith(base)) ?? latest;

export function findTerm(version: Version, word: string): Term | undefined {
  const wanted = word.trim().replace(/\s+/g, ' ').toLowerCase();
  const names = [wanted, wanted.replace(/s$/, ''), wanted.replace(/ies$/, 'y')];
  const terms = glossaryOf(version);
  for (const name of names) {
    const found = terms.find((term) => [term.name, ...(term.aka ?? [])].some((known) => known.toLowerCase() === name));
    if (found) return found;
  }
}

/** Links to those of the pages that a version has. A page may name one of its headings after a #. */
export async function pageLinks(version: Version, pages: readonly string[], link?: readonly [string, string]) {
  const docs = await allDocs(version);
  const found = pages.flatMap((page) => {
    const [id, heading] = page.split('#');
    const doc = docs.find((doc) => doc.id === id);
    return doc ? [{ href: docUrl(doc) + (heading ? `#${heading}` : ''), name: docLabel(doc) }] : [];
  });
  return found.length || !link ? found : [{ href: link[0], name: link[1] }];
}
