/**
 * What the search says about words that builders use and the pages don't. An
 * entry with `missing` is about something the engine doesn't have. The first
 * three `pages` that exist are linked, and an answer with none isn't shown.
 */
import type { Answer } from '../../lib/search';

const cellsPages = ['reference/language/cells', 'guides/recipes', 'guides/gallery', 'guides/first-plan'];
const earthworksPage = ['/extensions/earthworks/', 'Earthworks'] as const;

export const answers: Answer[] = [
  {
    words: ['road', 'path', 'street', 'highway', 'pavement', 'sidewalk', 'lane', 'freeway', 'curb', 'junction', 'crosswalk', 'roundabout', 'traffic light', 'signal'],
    title: 'Roadways lays roads, streets, and paths',
    text: 'You write the corners, and this extension curves the road, steps it up hills, and paints the lines. It isn’t released yet, but you can read the guide. Until then, fill a road with `cells`, one box for each straight piece.',
    pages: ['guides/roads', 'guides/join-roads', 'guides/junctions', 'guides/studio/street-grid', 'guides/design-a-road', 'guides/roads-reference', 'reference/language/cells'],
  },
  {
    words: ['sphere', 'ball', 'dome', 'globe'],
    missing: true,
    title: 'Assembly Engine has no sphere',
    text: 'A `cells` element fills a straight box. Build a round shape from a stack of boxes, or write an extension that adds the shape.',
    pages: ['guides/recipes/round-shapes', ...cellsPages.slice(0, 3), 'extensions/inside-an-extension', 'guides/first-plan'],
  },
  {
    words: ['cylinder', 'circle', 'disc', 'disk', 'ring', 'round', 'curve', 'arc', 'arch', 'ellipse', 'cone'],
    missing: true,
    title: 'Assembly Engine has no circle or cylinder',
    text: 'A `cells` element fills a straight box. Build a round shape from rows of boxes, or write an extension that adds the shape.',
    pages: ['guides/recipes/round-shapes', ...cellsPages.slice(0, 3), 'extensions/inside-an-extension', 'guides/first-plan'],
  },
  {
    words: ['stairs', 'stair', 'staircase', 'stairway'],
    missing: true,
    title: 'Assembly Engine has no staircase element',
    text: 'Write one `cells` element for each step and turn the block with `facing` in its `properties`. Give the stairs a `shape` too, or add the Vanilla block pack so the plan can work it out.',
    pages: ['guides/recipes/stairs-and-railings', 'reference/language/cells', 'guides/recipes', 'reference/findings/ae5271', 'reference/commands/component-add'],
  },
  {
    words: ['undo', 'revert', 'restore', 'rollback', 'reverse'],
    title: 'Roll back the receipt',
    text: '`ae rollback` takes an applied build back out of the world. Every apply prints the receipt id that it needs.',
    pages: ['reference/commands/rollback', 'guides/first-plan#roll-it-back', 'concepts/how-plans-work#how-receipts-work'],
  },
  {
    words: ['delete', 'remove', 'erase', 'demolish', 'destroy', 'clear', 'dig', 'excavate', 'air'],
    title: 'Roll it back, or fill it with air',
    text: 'To take a build out, roll back its receipt. Deleting an element from a design leaves its blocks in the world. To clear a space, fill a box with `minecraft:air`.',
    pages: ['guides/recipes/remove-part-of-a-build', 'guides/recipes/clear-an-area', 'reference/commands/rollback', 'reference/language/cells'],
  },
  {
    words: ['copy', 'paste', 'duplicate', 'clone', 'clipboard', 'mirror', 'rotate', 'flip'],
    missing: true,
    title: 'Assembly Engine can’t copy, mirror, or rotate a build',
    text: 'Copy the element’s text in your design file, give it a new name, and move its box.',
    pages: ['guides/recipes/repeat', 'guides/recipes/move-a-build', 'reference/language', 'reference/language/cells', 'guides/first-plan#write-a-design'],
  },
  {
    words: ['worldedit', 'wand', 'selection', 'fawe', 'axiom'],
    missing: true,
    title: 'Assembly Engine doesn’t work with WorldEdit',
    text: 'You write boxes in a design file instead of selecting them in the game. If you change the world with WorldEdit, fetch a new snapshot before you plan again.',
    pages: ['guides/first-plan', 'reference/commands/fetch-snapshot', 'concepts/how-plans-work'],
  },
  {
    words: ['schematic', 'schem', 'litematic', 'litematica', 'nbt', 'import', 'export', 'blueprint'],
    missing: true,
    title: 'Assembly Engine can’t open or save schematics',
    text: 'Write the build as a design. The files are plain text, so you can share them as they are.',
    pages: ['guides/first-plan#write-a-design', 'reference/language', 'guides/gallery'],
  },
  {
    words: ['agent', 'ai', 'claude', 'chatgpt', 'codex', 'llm', 'mcp'],
    title: 'Agents run the same commands you do',
    text: 'Put `--json` after `ae` to give an agent output that it can read line by line.',
    pages: ['guides/agents', 'concepts/how-plans-work#three-ways-to-generate-one', 'reference/commands#json-output'],
  },
  {
    words: ['terrain', 'hill', 'mountain', 'lake', 'river', 'pond', 'valley', 'terraform', 'landscape', 'flatten', 'level', 'grade'],
    title: 'Earthworks shapes the ground',
    text: 'This extension levels ground, cuts and fills slopes, and makes hills, lakes, and channels.',
    pages: ['guides/teahouse/shape-the-ground', 'guides/earthworks'],
    link: earthworksPage,
  },
  {
    words: ['bridge', 'tunnel', 'viaduct', 'retaining', 'lock', 'canal', 'culvert', 'weir', 'spillway', 'dam', 'lamp', 'lamps'],
    title: 'Urban Infrastructure builds bridges, walls, tunnels, and waterways',
    text: 'You draw a path, and this extension finds the ground and works out the rest. It isn’t released yet, but you can read the guide.',
    pages: ['guides/infrastructure', 'guides/design-a-bridge', 'guides/walls-and-tunnels', 'guides/locks', 'guides/culverts-and-weirs', 'guides/studio/build-a-bridge', 'guides/studio/copy-a-style', 'guides/infrastructure-reference'],
    link: ['/extensions/', 'Extensions'],
  },
  {
    words: ['float', 'floating', 'gravity', 'fall', 'falling'],
    title: 'The engine checks what holds a build up',
    text: 'A plan warns you when part of your build floats, and you can apply it anyway. It’s blocked if it would leave something else in the world hanging or, with the Vanilla block pack, if blocks would fall.',
    pages: ['reference/findings/ae4091', 'reference/findings/ae4090', 'reference/findings/ae4160'],
  },
  {
    words: ['forge', 'neoforge', 'paper', 'spigot', 'bukkit', 'fabric'],
    title: 'The sync mod is for Fabric 1.20.1',
    text: 'It runs on the server, and players don’t need it.',
    pages: ['guides/connect-a-server'],
  },
];
