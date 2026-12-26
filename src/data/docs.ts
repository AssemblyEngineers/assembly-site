/** The documentation's sections and their groups, in menu order. */
export const sections = [
  { id: 'guides', label: 'Guides', groups: ['Start here', 'Build a teahouse', 'Write designs', 'Shape the ground', 'Bridges, walls, and tunnels', 'Roads', 'Work with a world', 'Use Studio', 'Work with agents'] },
  { id: 'concepts', label: 'Concepts', groups: ['How it works', 'Trust'] },
  { id: 'extensions', label: 'Extensions', groups: ['Start here', 'Engine part', 'Authoring part', 'Studio part', 'Share it'] },
  { id: 'reference', label: 'Reference', groups: ['Language', 'Commands', 'Findings', 'Formats'] },
] as const;

export type SectionId = (typeof sections)[number]['id'];

export const sectionIds = sections.map((section) => section.id) as [SectionId, ...SectionId[]];

export function groupNames(id: SectionId): readonly string[] {
  return sections.find((section) => section.id === id)!.groups;
}

export function sectionLabel(id: SectionId): string {
  return sections.find((section) => section.id === id)!.label;
}
