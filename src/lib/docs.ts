import { getCollection, render, type CollectionEntry } from 'astro:content';
import { groupNames, sections } from '../data/docs';
import { referenceOf, type Command, type Finding } from './reference';
import { type Version } from './versions';

/** A documentation page: written in its version's pages folder, or made from the engine's data. */
export interface Doc {
  version: Version;
  /** Its address after the version's, such as guides/first-plan. */
  id: string;
  data: CollectionEntry<'docs'>['data'];
  /** The written page. */
  written?: CollectionEntry<'docs'>;
  command?: Command;
  /** The catalog entry of a finding. */
  entry?: Finding;
  index?: 'commands' | 'findings';
  /** The headings of a page that isn't written. */
  contents?: { slug: string; text: string }[];
}

export const docUrl = (doc: Doc) => `${doc.version.base}${doc.id}/`;

/** What menus and links call a page: a finding by its code, any other page by its title. */
export const docLabel = (doc: Doc) => doc.data.finding?.code ?? doc.data.title;

/** What a page shows, and its headings. Only a written page has a component of its own. */
export async function docContent({ written, contents = [] }: Doc) {
  if (!written) return { Content: undefined, contents };
  const { Content, headings } = await render(written);
  return { Content, contents: headings.filter((heading) => heading.depth === 2) };
}

/** Every page of a version in reading order: by section, then group, then the page's own order. */
export async function allDocs(version: Version): Promise<Doc[]> {
  const folder = `${version.id}/`;
  const written: Doc[] = (await getCollection('docs', ({ id }) => id.startsWith(folder))).map((entry) => ({
    version,
    id: entry.id.slice(folder.length),
    data: entry.data,
    written: entry,
  }));
  const ids = new Set(written.map((doc) => doc.id));
  const rank = (doc: Doc) => [
    sections.findIndex((section) => section.id === doc.data.section),
    groupNames(doc.data.section).indexOf(doc.data.group),
    doc.data.order,
  ];
  return [...written, ...referenceOf(version).docs.filter((doc) => !ids.has(doc.id))].sort((a, b) => {
    const [left, right] = [rank(a), rank(b)];
    const at = left.findIndex((value, i) => value !== right[i]);
    return at < 0 ? a.id.localeCompare(b.id) : left[at] - right[at];
  });
}
