import { github } from './site';

export type Kind = 'elements' | 'kits' | 'packs';

export interface Extension {
  id: string;
  name: string;
  publisher: string;
  /** The released version, or where it stands without one. */
  version: string;
  status?: string;
  kinds: Kind[];
  adds: string;
  text: string;
  mark: string;
  theme: 'earthworks' | 'urban' | 'blocks';
  href: string;
}

export const kindLabels: Record<Kind, string> = { elements: 'Elements', kits: 'Kits', packs: 'Block packs' };

export const extensions: Extension[] = [
  {
    id: 'earthworks',
    name: 'Earthworks',
    publisher: 'Assembly Engineers',
    version: '0.1.0',
    kinds: ['elements'],
    adds: '4 element kinds, a solver, Studio tools',
    text: 'Grades roads, pads and terraces into real terrain, and shapes hills, lakes and channels.',
    mark: '/marks/earthworks-dark.svg',
    theme: 'earthworks',
    href: '/extensions/earthworks/',
  },
  {
    id: 'urban_infrastructure',
    name: 'Urban Infrastructure',
    publisher: 'Assembly Engineers',
    version: 'No release yet',
    status: 'In development',
    kinds: ['elements', 'kits'],
    adds: 'Bridge, wall and tunnel types, 2 kits',
    text: 'Bridges, retaining walls, tunnels and sewers from structure types you can edit. Builds on Earthworks.',
    mark: '/marks/urban-infrastructure-dark.svg',
    theme: 'urban',
    href: `${github}/assembly-urban-infrastructure`,
  },
  {
    id: 'vanilla_1_20_1',
    name: 'Vanilla 1.20.1',
    publisher: 'Assembly Engineers',
    version: 'Ships with the engine',
    kinds: ['packs'],
    adds: 'Block facts for Minecraft 1.20.1',
    text: 'What every vanilla block is, what holds it up and how it behaves, so plans land the way you expect.',
    mark: '/marks/block-pack-dark.svg',
    theme: 'blocks',
    href: `${github}/assembly-engine/tree/main/engine/packs/vanilla-1.20.1`,
  },
];
