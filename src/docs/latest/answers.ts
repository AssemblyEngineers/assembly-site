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
    words: ['road', 'path', 'street', 'highway', 'pavement', 'sidewalk', 'lane', 'freeway', 'curb', 'junction', 'interchange', 'ramp', 'crosswalk', 'roundabout', 'traffic light', 'signal'],
    title: 'Roadways lays roads, streets, and paths',
    text: 'Define the centerline waypoints, and the Roadways extension curves the road, grades slopes, and paints markings. It is not released yet, though the guide is available; until then, build straight road segments with `cells`.',
    pages: ['guides/roads', 'guides/join-roads', 'guides/junctions', 'guides/interchanges', 'guides/studio/street-grid', 'guides/design-a-road', 'guides/roads-reference', 'reference/language/cells'],
  },
  {
    words: ['sphere', 'ball', 'dome', 'globe'],
    missing: true,
    title: 'Assembly Engine has no sphere',
    text: 'A `cells` element fills an axis-aligned box. Approximate a sphere by stacking boxes, or write an extension that generates the shape.',
    pages: ['guides/recipes/round-shapes', ...cellsPages.slice(0, 3), 'extensions/inside-an-extension', 'guides/first-plan'],
  },
  {
    words: ['cylinder', 'circle', 'disc', 'disk', 'ring', 'round', 'curve', 'arc', 'arch', 'ellipse', 'cone'],
    missing: true,
    title: 'Assembly Engine has no circle or cylinder',
    text: 'A `cells` element fills an axis-aligned box. Approximate round shapes with stepped rows of boxes, or write an extension that generates the shape.',
    pages: ['guides/recipes/round-shapes', ...cellsPages.slice(0, 3), 'extensions/inside-an-extension', 'guides/first-plan'],
  },
  {
    words: ['stairs', 'stair', 'staircase', 'stairway'],
    missing: true,
    title: 'Assembly Engine has no staircase element',
    text: 'Define one `cells` element per step and set `facing` in `properties`. Either specify `shape` explicitly or lock the vanilla block pack so the planner computes corner shapes automatically.',
    pages: ['guides/recipes/stairs-and-railings', 'reference/language/cells', 'guides/recipes', 'reference/findings/ae5271', 'reference/commands/component-add'],
  },
  {
    words: ['logs', 'logfile', 'crash', 'bug', 'troubleshoot'],
    title: 'Look in the log files',
    text: '`ae` and Studio write log files that record failed commands and errors. Attach the one from that day when you report a problem.',
    pages: ['guides/log-files', 'guides/install-studio#report-a-problem'],
  },
  {
    words: ['undo', 'revert', 'restore', 'rollback', 'reverse'],
    title: 'Roll back the receipt',
    text: '`ae rollback` reverts an applied build in-game using the receipt ID printed by `ae apply`.',
    pages: ['reference/commands/rollback', 'guides/first-plan#roll-it-back', 'concepts/how-plans-work#how-receipts-work'],
  },
  {
    words: ['delete', 'remove', 'erase', 'demolish', 'destroy', 'clear', 'dig', 'excavate', 'air'],
    title: 'Roll it back, or fill it with air',
    text: 'To remove an applied build, roll back its receipt. Deleting an element from a design file leaves its in-game blocks standing; to clear an area, fill a box with `minecraft:air`.',
    pages: ['guides/recipes/remove-part-of-a-build', 'guides/recipes/clear-an-area', 'reference/commands/rollback', 'reference/language/cells'],
  },
  {
    words: ['copy', 'paste', 'duplicate', 'clone', 'clipboard', 'mirror', 'rotate', 'flip'],
    missing: true,
    title: 'Assembly Engine can’t copy, mirror, or rotate a build',
    text: 'Duplicate the element block in your `.ae` file, give it a unique name, and update its `box` coordinates.',
    pages: ['guides/recipes/repeat', 'guides/recipes/move-a-build', 'reference/language', 'reference/language/cells', 'guides/first-plan#write-a-design'],
  },
  {
    words: ['style', 'copy', 'restyle'],
    title: 'Copy the style of a bridge, wall, or tunnel',
    text: 'Copy style in Studio reads a built bridge, wall, or tunnel, and makes a kit and a type from it. A new one can then look the same.',
    pages: ['guides/studio/copy-a-style', 'guides/design-a-bridge', 'reference/language/kits'],
  },
  {
    words: ['worldedit', 'wand', 'selection', 'fawe', 'axiom'],
    missing: true,
    title: 'Assembly Engine doesn’t work with WorldEdit',
    text: 'Assembly Engine defines regions as coordinates in `.ae` files rather than in-game selections. If you edit blocks with WorldEdit, fetch a new snapshot before planning again.',
    pages: ['guides/first-plan', 'reference/commands/fetch-snapshot', 'concepts/how-plans-work'],
  },
  {
    words: ['schematic', 'schem', 'litematic', 'litematica', 'nbt', 'import', 'export', 'blueprint'],
    missing: true,
    title: 'Assembly Engine can’t open or save schematics',
    text: 'Author builds directly as `.ae` design files, which are plain text and can be shared or version-controlled as-is.',
    pages: ['guides/first-plan#write-a-design', 'reference/language', 'guides/gallery'],
  },
  {
    words: ['agent', 'ai', 'claude', 'chatgpt', 'codex', 'llm', 'mcp'],
    title: 'Agents run the same commands you do',
    text: 'Pass `--json` right after `ae` to emit newline-delimited JSON that agents and scripts can parse.',
    pages: ['guides/agents', 'concepts/how-plans-work#three-ways-to-generate-one', 'reference/commands#json-output'],
  },
  {
    words: ['terrain', 'hill', 'mountain', 'lake', 'river', 'pond', 'valley', 'terraform', 'landscape', 'flatten', 'level', 'grade'],
    title: 'Earthworks shapes the ground',
    text: 'The Earthworks extension grades pads, cuts and fills slopes, and generates hills, lakes, and channels.',
    pages: ['guides/teahouse/shape-the-ground', 'guides/earthworks'],
    link: earthworksPage,
  },
  {
    words: ['bridge', 'tunnel', 'viaduct', 'retaining', 'lock', 'canal', 'culvert', 'weir', 'spillway', 'dam', 'lamp', 'lamps'],
    title: 'Urban Infrastructure builds bridges, walls, tunnels, and waterways',
    text: 'Define a path, and the extension inspects the terrain and generates the structure.',
    pages: ['guides/infrastructure', 'guides/design-a-bridge', 'guides/walls-and-tunnels', 'guides/locks', 'guides/culverts-and-weirs', 'guides/studio/build-a-bridge', 'guides/studio/copy-a-style', 'guides/infrastructure-reference'],
    link: ['/extensions/', 'Extensions'],
  },
  {
    words: ['float', 'floating', 'gravity', 'fall', 'falling'],
    title: 'The engine checks what holds a build up',
    text: 'Plans warn when part of your build floats (which does not block apply), and error if existing blocks outside your design would lose support or, with the vanilla block pack locked, if gravity-affected blocks would fall.',
    pages: ['reference/findings/ae4091', 'reference/findings/ae4090', 'reference/findings/ae4160'],
  },
  {
    words: ['forge', 'neoforge', 'paper', 'spigot', 'bukkit', 'fabric'],
    title: 'The sync mod is for Fabric 1.20.1',
    text: 'Install it on the Fabric 1.20.1 server; players do not need it on their clients.',
    pages: ['guides/connect-a-server'],
  },
];
