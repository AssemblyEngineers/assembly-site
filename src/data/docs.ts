/** The documentation's sections and their groups, in menu order. */
export const sections = [
  { id: 'guides', label: 'Guides', groups: ['Start here', 'Write designs', 'Work with a world'] },
  { id: 'concepts', label: 'Concepts', groups: ['How it works', 'Trust'] },
  { id: 'extensions', label: 'Extensions', groups: ['Build one', 'Share it', 'Made by us'] },
  { id: 'reference', label: 'Reference', groups: ['Commands', 'Findings', 'Formats'] },
] as const;

export type SectionId = (typeof sections)[number]['id'];

export const sectionIds = sections.map((section) => section.id) as [SectionId, ...SectionId[]];

export function groupNames(id: SectionId): readonly string[] {
  return sections.find((section) => section.id === id)!.groups;
}

export function sectionLabel(id: SectionId): string {
  return sections.find((section) => section.id === id)!.label;
}
