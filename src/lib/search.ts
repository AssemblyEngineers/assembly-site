/** The part of the search that a version ships as search.json: its pages, its answers, and its glossary. */
import { sectionLabel } from '../data/docs';
import { allDocs, docLabel, docUrl } from './docs';
import { glossaryOf, glossaryPage, pageLinks, termId } from './glossary';
import { referenceOf } from './reference';
import type { Version } from './versions';

/** An answer written for words that builders search for. */
export interface Answer {
  words: string[];
  /** The engine doesn't have it. */
  missing?: true;
  title: string;
  /** `backticks` mark code. */
  text: string;
  pages: string[];
  /** A page outside the documentation, linked after the others: its address and name. */
  link?: readonly [string, string];
}

export interface SearchPage {
  url: string;
  title: string;
  /** What it stands under in the results. */
  group: string;
  text: string;
  finding?: { code: string; name: string };
}

export interface SearchCard {
  words: string[];
  missing?: true;
  title: string;
  text: string;
  links: { href: string; name: string }[];
}

export interface SearchData {
  pages: SearchPage[];
  answers: SearchCard[];
  terms: SearchCard[];
}

const files = import.meta.glob<{ answers: Answer[] }>('../docs/*/answers.ts', { eager: true });

export async function searchData(version: Version): Promise<SearchData> {
  const docs = await allDocs(version);
  const pages = docs.map((doc): SearchPage => {
    const { section, group, finding, title, summary, description } = doc.data;
    return {
      url: docUrl(doc),
      title: docLabel(doc),
      group: section === 'reference' ? (group === 'Language' ? 'Design language' : group) : sectionLabel(section),
      text: finding ? title : description || summary,
      ...(finding && { finding: { code: finding.code, name: referenceOf(version).findingNames.get(finding.code) ?? '' } }),
    };
  });

  const answers = await Promise.all(
    (files[`../docs/${version.id}/answers.ts`]?.answers ?? []).map(async ({ words, missing, title, text, pages, link }) => {
      const links = (await pageLinks(version, pages)).slice(0, 3);
      if (link) links.splice(2, 1, { href: link[0], name: link[1] });
      return { words, missing, title, text, links };
    }),
  );

  const glossary = docs.find(({ id }) => id === glossaryPage);
  const terms = !glossary
    ? []
    : glossaryOf(version).map((term) => ({
        words: [term.name, ...(term.aka ?? [])],
        title: term.name[0].toUpperCase() + term.name.slice(1),
        text: term.text,
        links: [{ href: `${docUrl(glossary)}#${termId(term)}`, name: 'Glossary' }],
      }));
  return { pages, answers: answers.filter(({ links }) => links.length), terms };
}
