import { getCollection, type CollectionEntry } from 'astro:content';
import { groupNames, sections } from '../data/docs';

export type Doc = CollectionEntry<'docs'>;

export const docUrl = (doc: Doc) => `/docs/${doc.id}/`;

/** What menus and links call a page: a finding by its code, any other page by its title. */
export const docLabel = (doc: Doc) => doc.data.finding?.code ?? doc.data.title;

/** Every page in reading order: by section, then group, then the page's own order. */
export async function allDocs(): Promise<Doc[]> {
  const rank = (doc: Doc) => [
    sections.findIndex((section) => section.id === doc.data.section),
    groupNames(doc.data.section).indexOf(doc.data.group),
    doc.data.order,
  ];
  return (await getCollection('docs')).sort((a, b) => {
    const [left, right] = [rank(a), rank(b)];
    const at = left.findIndex((value, i) => value !== right[i]);
    return at < 0 ? a.id.localeCompare(b.id) : left[at] - right[at];
  });
}
