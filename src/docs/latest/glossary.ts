/**
 * Glossary terms for Assembly Engine. Used by the glossary page, inline term
 * popovers, and site search.
 */
import type { Term } from '../../lib/glossary';

export const glossary: Term[] = [
  // What you write
  {
    name: 'world',
    group: 'design',
    text: 'The project folder for everything built on one server, containing `world.ae`, an assembly folder, and `.ae-world/` build history.',
    pages: ['reference/language/world', 'guides/first-plan'],
  },
  {
    name: 'assembly',
    group: 'design',
    text: 'A single design inside a world, stored in its own subfolder with an `assembly.ae` file that defines its target dimension and build bounds.',
    pages: ['reference/language/assembly', 'guides/first-plan'],
  },
  {
    name: 'design',
    aka: ['design file'],
    group: 'design',
    text: 'What you want to build, defined in `.ae` files inside an assembly folder. Every `.ae` file in the folder is compiled as part of the same design.',
    pages: ['guides/first-plan', 'reference/language'],
  },
  {
    name: 'element',
    group: 'design',
    text: 'A named buildable block in a design, such as `cells platform { … }`. Element names must be unique within an assembly.',
    pages: ['reference/language', 'reference/findings/ae2005'],
  },
  {
    name: 'element kind',
    aka: ['kind'],
    group: 'design',
    text: 'The keyword that starts an element and determines its behavior. `cells` is built into the engine; extensions register additional kinds such as `earthwork`.',
    pages: ['reference/language', 'extensions/inside-an-extension'],
  },
  {
    name: 'cells',
    group: 'design',
    text: 'The built-in element kind that fills a rectangular box with a single block type.',
    pages: ['reference/language/cells', 'guides/first-plan'],
  },
  {
    name: 'box',
    group: 'design',
    text: 'An axis-aligned region defined by opposite corners `min` and `max`. Both corner coordinates are inclusive.',
    pages: ['reference/language/cells', 'guides/first-plan'],
  },
  {
    name: 'bounds',
    aka: ['bounding box'],
    group: 'design',
    text: 'The bounding box declared in `assembly.ae`. No plan for the assembly can modify blocks outside it.',
    pages: ['reference/language/assembly', 'guides/first-plan'],
  },
  {
    name: 'block state',
    aka: ['property', 'properties', 'block property'],
    group: 'design',
    text: 'Per-block properties such as stair orientation or slab position. In a `cells` element, these are set in `properties`.',
    pages: ['reference/language/block-states'],
  },
  {
    name: 'protection',
    aka: ['protected'],
    group: 'design',
    text: 'A box that plans cannot modify unless an element is explicitly allowed. Use protections to guard existing builds or terrain.',
    pages: ['reference/language/protection'],
  },
  {
    name: 'view',
    group: 'design',
    text: 'A named box in a design that `ae render` can render from a top-down or isometric camera.',
    pages: ['reference/language/view', 'reference/commands/render'],
  },
  {
    name: 'role',
    group: 'design',
    text: 'A named sub-part of what an extension element generates. An `owns` block selects which roles an element builds and omits the rest.',
    pages: ['reference/language/owns', 'extensions/shapes'],
  },
  {
    name: 'downgrade',
    group: 'design',
    text: 'A block in a design that converts a specific blocking finding on an element into a warning, along with a written reason. Only selected findings allow downgrades.',
    pages: ['reference/language/downgrade', 'reference/findings'],
  },
  {
    name: 'kit',
    group: 'design',
    text: 'A `.aekit` text file defining the materials and ASCII cross-sections for an extension structure.',
    pages: ['reference/language/kits', 'reference/findings/ae2600', 'extensions/kits-and-libraries'],
  },

  // What the engine reads
  {
    name: 'snapshot',
    aka: ['world snapshot'],
    group: 'inputs',
    text: 'A local copy of chunks fetched from a Minecraft server. The engine plans against snapshots so planning never contacts the live server.',
    pages: ['reference/commands/fetch-snapshot', 'concepts/how-plans-work'],
  },
  {
    name: 'registry',
    aka: ['block registry', 'registries', 'block list'],
    group: 'inputs',
    text: 'The list of blocks and valid block states supported by a server. Studio calls it the block list. Re-fetch it whenever server mods change.',
    pages: ['reference/commands/fetch-registry', 'concepts/how-plans-work'],
  },
  {
    name: 'hash',
    aka: ['hashes', 'digest', 'fingerprint', 'checksum'],
    group: 'inputs',
    text: 'A SHA-256 content identifier used to name snapshots and registries. Any unambiguous prefix works on the command line.',
    pages: ['reference/commands/plan', 'guides/first-plan'],
  },
  {
    name: 'chunk',
    group: 'inputs',
    text: 'A 16 × 16 column of blocks spanning the full height of a Minecraft world. Snapshots are fetched by chunk coordinates.',
    pages: ['reference/commands/fetch-snapshot'],
  },
  {
    name: 'region',
    group: 'inputs',
    text: 'A rectangular area of chunks passed to `--region` when fetching large snapshots.',
    pages: ['reference/commands/fetch-snapshot'],
  },
  {
    name: 'dimension',
    group: 'inputs',
    text: 'A Minecraft dimension such as the Overworld, Nether, End, or a modded dimension. Each assembly targets one dimension.',
    pages: ['reference/language/assembly', 'reference/commands/info'],
  },

  // What it makes
  {
    name: 'plan',
    group: 'outputs',
    text: 'A directory of JSON files listing every block change required by a design so you can inspect or render it before applying. Plan IDs start with `p-`.',
    pages: ['concepts/how-plans-work', 'reference/commands/plan'],
  },
  {
    name: 'finding',
    group: 'outputs',
    text: 'A diagnostic emitted by the engine, including a code such as `AE3004`, the source location, and a suggested fix.',
    pages: ['reference/findings', 'reference/commands/explain'],
  },
  {
    name: 'render',
    group: 'outputs',
    text: 'An offline image of a plan generated without running Minecraft.',
    pages: ['reference/commands/render'],
  },
  {
    name: 'asset archive',
    group: 'outputs',
    text: 'An archive of block textures used by `ae render`, built from your local Minecraft client jar.',
    pages: ['reference/commands/assets-build'],
  },
  {
    name: 'stage',
    group: 'outputs',
    text: 'A bounded chunk of a large plan created with `--stage`. `ae apply` writes all stages one after another, and each gets its own receipt.',
    pages: ['reference/commands/plan', 'reference/commands/rollback'],
  },

  // Changing blocks on a server
  {
    name: 'sync mod',
    group: 'world',
    text: 'The server-side Minecraft mod that lets `ae` and Studio fetch snapshots and apply plans. Players do not need to install it.',
    pages: ['guides/connect-a-server'],
  },
  {
    name: 'apply',
    aka: ['applied', 'applying'],
    group: 'world',
    text: 'Writing a plan’s block changes to a server. If any target block changed since the snapshot, the apply aborts without writing.',
    pages: ['reference/commands/apply', 'concepts/how-plans-work'],
  },
  {
    name: 'dry run',
    group: 'world',
    text: 'Running `ae apply --dry-run` to execute pre-apply checks without modifying any blocks.',
    pages: ['reference/commands/apply', 'guides/first-plan'],
  },
  {
    name: 'receipt',
    group: 'world',
    text: 'The record of an apply, written before the first block changes and used to roll back builds. Receipt IDs start with `r-`.',
    pages: ['concepts/how-plans-work', 'reference/commands/rollback'],
  },
  {
    name: 'rollback',
    aka: ['roll back', 'rolled back'],
    group: 'world',
    text: 'Reverting an applied plan using its receipt. Blocks modified by players since the apply are left untouched.',
    pages: ['reference/commands/rollback', 'guides/first-plan'],
  },
  {
    name: 'sandbox',
    group: 'world',
    text: 'A test server marked with `"sandbox": true` in `servers.json`. Plans can be applied to sandboxes without a review record.',
    pages: ['guides/connect-a-server', 'reference/commands/apply'],
  },
  {
    name: 'live server',
    group: 'world',
    text: 'Any server not marked as a sandbox. `ae apply` requires a review record before writing to a live server.',
    pages: ['reference/commands/receipt-note', 'reference/findings/ae6011'],
  },
  {
    name: 'review',
    aka: ['review record'],
    group: 'world',
    text: 'A record confirming who inspected the rendered images of a plan before applying it to a live server.',
    pages: ['reference/commands/receipt-note'],
  },
  {
    name: 'ownership index',
    aka: ['ownership', 'index'],
    group: 'world',
    text: 'The world’s record mapping each applied block to the element that owns it.',
    pages: ['reference/commands/index-verify', 'reference/commands/index-diff'],
  },
  {
    name: 'drift',
    group: 'world',
    text: 'Differences between what `ae` built and what is currently on the server, caused by player edits or world events.',
    pages: ['reference/commands/index-diff', 'reference/commands/index-accept-drift'],
  },
  {
    name: 'adopt',
    aka: ['adopted', 'adoption'],
    group: 'world',
    text: 'Claiming ownership of existing blocks that already match the design without rewriting them.',
    pages: ['reference/language/cells', 'reference/findings/ae8009'],
  },
  {
    name: 'release',
    aka: ['released'],
    group: 'world',
    text: 'Dropping ownership of an element’s blocks when the element is deleted from the design. The blocks remain on the server.',
    pages: ['reference/commands/rollback'],
  },

  // Extensions
  {
    name: 'extension',
    aka: ['component'],
    group: 'extensions',
    text: 'A jar that extends the engine with new element kinds, solvers, or Studio tools. CLI commands refer to extensions as components.',
    pages: ['extensions/inside-an-extension', 'reference/commands/component-add'],
  },
  {
    name: 'lock file',
    aka: ['lock', 'world.lock'],
    group: 'extensions',
    text: 'The `world.lock` file recording the pinned extensions and block packs for a world. The engine refuses to load jars that do not match it.',
    pages: ['reference/commands/component-add', 'extensions/inside-an-extension'],
  },
  {
    name: 'block pack',
    group: 'extensions',
    text: 'A component describing Minecraft block physics and connections, such as gravity, stair corners, and support rules.',
    pages: ['reference/commands/component-add', 'reference/findings/ae5271'],
  },
  {
    name: 'solver',
    aka: ['solve'],
    group: 'extensions',
    text: 'An extension component that computes complex geometry ahead of planning, such as graded terrain or curved roads, and outputs a proposal.',
    pages: ['reference/commands/solve', 'extensions/write-a-solver'],
  },
  {
    name: 'proposal',
    group: 'extensions',
    text: 'A pending solver or survey result waiting for review. The design does not change until you accept it.',
    pages: ['reference/commands/solve'],
  },
  {
    name: 'settings',
    aka: ['assembly settings'],
    group: 'extensions',
    text: 'Assembly-wide configuration values read by an extension, such as maximum slope or clearance, written in a `settings` block.',
    pages: ['reference/language/settings'],
  },
  {
    name: 'form',
    group: 'extensions',
    text: 'A shape descriptor returned by an extension lowerer, such as filled cells or a cross-section swept along a path. The engine compiles forms into block changes.',
    pages: ['extensions/shapes'],
  },
  {
    name: 'slot',
    group: 'extensions',
    text: 'A sequence of attachment points along an element where other elements can be placed, such as lamps along a bridge parapet.',
    pages: ['guides/infrastructure', 'extensions/paths-and-sections'],
  },
  {
    name: 'library',
    group: 'extensions',
    text: 'Built-in designs and files bundled with an extension, such as default kits and types.',
    pages: ['extensions/kits-and-libraries'],
  },
  {
    name: 'digest',
    group: 'extensions',
    text: 'A hash computed by the engine from an element’s fields and saved with solver output to detect when a solution is stale.',
    pages: ['extensions/write-a-solver', 'extensions/solver-toolbox'],
  },
  {
    name: 'survey',
    group: 'extensions',
    text: 'An authoring component that inspects a box on the server and proposes new elements or files for the design.',
    pages: ['extensions/surveys', 'extensions/studio-jobs'],
  },
  {
    name: 'drawing tool',
    group: 'extensions',
    text: 'An authoring component that lets users draw or reshape an element with the mouse in Studio.',
    pages: ['extensions/drawing-tools'],
  },
  {
    name: 'Studio module',
    group: 'extensions',
    text: 'The UI module of an extension that adds panes, toolbar actions, and viewport overlays to Studio.',
    pages: ['extensions/studio-module'],
  },
  {
    name: 'overlay',
    group: 'extensions',
    text: 'A visual annotation drawn over the Studio preview (such as an outline, clearance line, or label) that is never placed on the server.',
    pages: ['extensions/studio-viewport'],
  },

  // Shaping the ground
  {
    name: 'earthwork',
    aka: ['earthworks'],
    group: 'ground',
    text: 'An Earthworks element that cuts, fills, and resurfaces terrain inside its configured areas.',
    pages: ['guides/earthworks', 'guides/teahouse/shape-the-ground'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'pad',
    group: 'ground',
    text: 'A flat area leveled by an earthwork for building on.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'terrace',
    group: 'ground',
    text: 'Stepped horizontal flats graded at fixed vertical intervals.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'landform',
    group: 'ground',
    text: 'A hill, ridge, valley, or bowl defined in Earthworks. An `earthwork` must reference it in `fits` for it to modify terrain.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'water body',
    group: 'ground',
    text: 'A lake or channel defined in Earthworks, including its bed and shoreline.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'cut and fill',
    aka: ['cut', 'fill', 'cuts', 'fills'],
    group: 'ground',
    text: 'Cut is terrain removed; fill is terrain added.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },

  // Bridges, walls, tunnels, and roads
  {
    name: 'structure type',
    aka: ['bridge type', 'wall type', 'tunnel type', 'lock type', 'culvert type', 'weir type'],
    group: 'ground',
    text: 'An element defining the geometry of a bridge, wall, tunnel, lock, culvert, or weir. Its materials come from a kit.',
    pages: ['guides/design-a-bridge', 'guides/infrastructure-reference'],
  },
  {
    name: 'road type',
    group: 'ground',
    text: 'An element defining the cross-section and lane markings of a road. Its materials come from a kit.',
    pages: ['guides/design-a-road', 'guides/roads-reference'],
  },
  {
    name: 'station',
    group: 'ground',
    text: 'A zero-indexed step along a road or structure path (one block per station on a straight segment).',
    pages: ['guides/infrastructure', 'guides/roads'],
  },

  // Tools
  {
    name: 'CLI',
    aka: ['ae', 'command line'],
    group: 'tools',
    text: 'The `ae` command-line tool used to fetch snapshots, solve, plan, render, and apply builds.',
    pages: ['reference/commands', 'guides/first-plan'],
  },
  {
    name: 'Studio',
    aka: ['Assembly Studio'],
    group: 'tools',
    text: 'The macOS desktop app pairing a `.ae` editor with a live 3D preview and built-in engine integration.',
    pages: ['guides/install-studio'],
  },
  {
    name: 'agent',
    aka: ['coding agent'],
    group: 'tools',
    text: 'An AI coding tool that edits `.ae` files and runs `ae` commands inside a world folder.',
    pages: ['guides/agents', 'concepts/how-plans-work'],
  },
];
