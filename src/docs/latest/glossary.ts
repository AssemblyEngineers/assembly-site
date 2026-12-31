/**
 * The words of Assembly Engine. The glossary page, the definitions that open
 * over a word in the text, and the search all read this list.
 */
import type { Term } from '../../lib/glossary';

export const glossary: Term[] = [
  // What you write
  {
    name: 'world',
    group: 'design',
    text: 'The folder for everything you build on one server. It has a `world.ae`, a folder for your assembly, and the record of what `ae` has built.',
    pages: ['reference/language/world', 'guides/first-plan'],
  },
  {
    name: 'assembly',
    group: 'design',
    text: 'One design in a world, in a folder of its own. Its `assembly.ae` says which dimension it builds in and how far it may reach.',
    pages: ['reference/language/assembly', 'guides/first-plan'],
  },
  {
    name: 'design',
    aka: ['design file'],
    group: 'design',
    text: 'What you want to build, written in `.ae` files. Every design file in the assembly’s folder is part of the same design.',
    pages: ['guides/first-plan', 'reference/language'],
  },
  {
    name: 'element',
    group: 'design',
    text: 'One named thing in a design, such as `cells platform { … }`. The name belongs to that element alone in the whole assembly.',
    pages: ['reference/language', 'reference/findings/ae2005'],
  },
  {
    name: 'element kind',
    aka: ['kind'],
    group: 'design',
    text: 'The word an element starts with, which says what it does. `cells` comes with the engine. Extensions add others, such as `earthwork`.',
    pages: ['reference/language', 'extensions/inside-an-extension'],
  },
  {
    name: 'cells',
    group: 'design',
    text: 'The element kind that fills a box with one block. It’s built into the engine.',
    pages: ['reference/language/cells', 'guides/first-plan'],
  },
  {
    name: 'box',
    group: 'design',
    text: 'A space given by its lowest corner, `min`, and its highest corner, `max`. The blocks at both corners are inside it.',
    pages: ['reference/language/cells', 'guides/first-plan'],
  },
  {
    name: 'bounds',
    aka: ['bounding box'],
    group: 'design',
    text: 'The box in `assembly.ae` that limits an assembly. No plan of it can change a block outside it.',
    pages: ['reference/language/assembly', 'guides/first-plan'],
  },
  {
    name: 'block state',
    aka: ['property', 'properties', 'block property'],
    group: 'design',
    text: 'The settings of a single block, such as which way a stair faces or whether a slab is the top half. A `cells` element sets them in `properties`.',
    pages: ['reference/language/block-states'],
  },
  {
    name: 'protection',
    aka: ['protected'],
    group: 'design',
    text: 'A box that no plan of the assembly may write in, except for the elements you allow. Put one around anything you want to keep.',
    pages: ['reference/language/protection'],
  },
  {
    name: 'view',
    group: 'design',
    text: 'A named box in a design that `ae render` can draw, from the top or at an angle.',
    pages: ['reference/language/view', 'reference/commands/render'],
  },
  {
    name: 'role',
    group: 'design',
    text: 'A name for one part of what an element builds. `owns` lists the roles an element should build, and leaves out the rest.',
    pages: ['reference/language/owns', 'extensions/shapes'],
  },
  {
    name: 'downgrade',
    group: 'design',
    text: 'A block in a design that turns one finding about an element into a warning, with your reason. Only a few findings allow it.',
    pages: ['reference/language/downgrade', 'reference/findings'],
  },
  {
    name: 'kit',
    group: 'design',
    text: 'A text file, ending in `.aekit`, that holds the look of a structure: its blocks and its cross-sections, drawn with letters. An extension that supports kits builds with the one you name.',
    pages: ['reference/language/kits', 'reference/findings/ae2600', 'extensions/kits-and-libraries'],
  },

  // What the engine reads
  {
    name: 'snapshot',
    group: 'inputs',
    text: 'A copy of part of your Minecraft world, saved on your computer. The engine plans against it, so planning never touches the server.',
    pages: ['reference/commands/fetch-snapshot', 'concepts/how-plans-work'],
  },
  {
    name: 'registry',
    aka: ['block registry', 'registries'],
    group: 'inputs',
    text: 'The list of every block a server knows, with its block states. Fetch it again when the server’s mods change.',
    pages: ['reference/commands/fetch-registry', 'concepts/how-plans-work'],
  },
  {
    name: 'hash',
    aka: ['hashes', 'digest', 'fingerprint', 'checksum'],
    group: 'inputs',
    text: 'A long string of letters and digits worked out from a file’s contents. Snapshots and registries are named by theirs. The first few characters are enough when no other file starts with them.',
    pages: ['reference/commands/plan', 'guides/first-plan'],
  },
  {
    name: 'chunk',
    group: 'inputs',
    text: 'A piece of a Minecraft world, 16 blocks by 16 blocks and as tall as it goes. You fetch a snapshot by the chunk.',
    pages: ['reference/commands/fetch-snapshot'],
  },
  {
    name: 'region',
    group: 'inputs',
    text: 'A rectangle of chunks that you name with `--region`. Fetch a large area as one or more regions.',
    pages: ['reference/commands/fetch-snapshot'],
  },
  {
    name: 'dimension',
    group: 'inputs',
    text: 'The Overworld, the Nether, the End, or one that a mod adds. An assembly builds in one dimension.',
    pages: ['reference/language/assembly', 'reference/commands/info'],
  },

  // What it makes
  {
    name: 'plan',
    group: 'outputs',
    text: 'Every block change your design needs, saved in a folder that you can look through before anything happens on the server. Its id starts with `p-`.',
    pages: ['concepts/how-plans-work', 'reference/commands/plan'],
  },
  {
    name: 'finding',
    group: 'outputs',
    text: 'A message from the engine about a problem, with a code such as `AE3004`, the place in your design, and a way to fix it.',
    pages: ['reference/findings', 'reference/commands/explain'],
  },
  {
    name: 'render',
    group: 'outputs',
    text: 'A picture of a plan, drawn without running Minecraft.',
    pages: ['reference/commands/render'],
  },
  {
    name: 'asset archive',
    group: 'outputs',
    text: 'A file with the block textures that renders use. You build it from your own copy of the game.',
    pages: ['reference/commands/assets-build'],
  },
  {
    name: 'stage',
    group: 'outputs',
    text: 'One part of a plan that’s too large to apply at once. Each stage gets its own receipt.',
    pages: ['reference/commands/plan', 'reference/commands/rollback'],
  },

  // Changing blocks on a server
  {
    name: 'sync mod',
    group: 'world',
    text: 'The mod on the Minecraft server that lets `ae` and Studio read blocks and apply plans. Players don’t need it.',
    pages: ['guides/connect-a-server'],
  },
  {
    name: 'apply',
    aka: ['applied', 'applying'],
    group: 'world',
    text: 'To write a plan’s blocks to a server. If those blocks have changed since the snapshot, the engine stops before it writes anything.',
    pages: ['reference/commands/apply', 'concepts/how-plans-work'],
  },
  {
    name: 'dry run',
    group: 'world',
    text: 'An apply that makes its checks and stops before it changes anything.',
    pages: ['reference/commands/apply', 'guides/first-plan'],
  },
  {
    name: 'receipt',
    group: 'world',
    text: 'The record of one apply, saved before the first block changes. You need it to roll the build back. Its id starts with `r-`.',
    pages: ['concepts/how-plans-work', 'reference/commands/rollback'],
  },
  {
    name: 'rollback',
    aka: ['roll back', 'rolled back'],
    group: 'world',
    text: 'Taking an applied plan back out of the game, using its receipt. Blocks that someone has changed since stay as they are.',
    pages: ['reference/commands/rollback', 'guides/first-plan'],
  },
  {
    name: 'sandbox',
    group: 'world',
    text: 'A test server, marked with `"sandbox": true` in `servers.json`. Plans go to it without a review.',
    pages: ['guides/connect-a-server', 'reference/commands/apply'],
  },
  {
    name: 'live server',
    group: 'world',
    text: 'Any server that isn’t marked as a sandbox. The engine won’t apply a plan to it until someone has reviewed the plan.',
    pages: ['reference/commands/receipt-note', 'reference/findings/ae6011'],
  },
  {
    name: 'review',
    aka: ['review record'],
    group: 'world',
    text: 'A record of who looked at the pictures of a plan before it goes to a live server.',
    pages: ['reference/commands/receipt-note'],
  },
  {
    name: 'ownership index',
    aka: ['ownership', 'index'],
    group: 'world',
    text: 'The world’s record of which element owns each block it has built.',
    pages: ['reference/commands/index-verify', 'reference/commands/index-diff'],
  },
  {
    name: 'drift',
    group: 'world',
    text: 'Blocks that no longer match what `ae` built, because a player or something else changed them.',
    pages: ['reference/commands/index-diff', 'reference/commands/index-accept-drift'],
  },
  {
    name: 'adopt',
    aka: ['adopted', 'adoption'],
    group: 'world',
    text: 'To take ownership of blocks that already stand there and match the design, instead of writing them again.',
    pages: ['reference/language/cells', 'reference/findings/ae8009'],
  },
  {
    name: 'release',
    aka: ['released'],
    group: 'world',
    text: 'What happens to an element’s blocks when you take the element out of the design. The world stops owning them, and they stay on the server.',
    pages: ['reference/commands/rollback'],
  },

  // Extensions
  {
    name: 'extension',
    aka: ['component'],
    group: 'extensions',
    text: 'A jar that adds to the engine, such as new element kinds, solvers, or tools in Studio. The commands call it a component.',
    pages: ['extensions/inside-an-extension', 'reference/commands/component-add'],
  },
  {
    name: 'lock file',
    aka: ['lock', 'world.lock'],
    group: 'extensions',
    text: 'The file `world.lock`, which lists the extensions and block packs of a world. The engine won’t load a jar that doesn’t match it.',
    pages: ['reference/commands/component-add', 'extensions/inside-an-extension'],
  },
  {
    name: 'block pack',
    group: 'extensions',
    text: 'A component that tells the engine how blocks behave: which ones fall, what connects to what, and what holds them up.',
    pages: ['reference/commands/component-add', 'reference/findings/ae5271'],
  },
  {
    name: 'solver',
    aka: ['solve'],
    group: 'extensions',
    text: 'The part of an extension that works out something too large to write by hand, such as the shape of graded ground. Its result is a proposal.',
    pages: ['reference/commands/solve', 'extensions/write-a-solver'],
  },
  {
    name: 'proposal',
    group: 'extensions',
    text: 'A result that waits for you to look at it. Your design doesn’t change until you accept it.',
    pages: ['reference/commands/solve'],
  },
  {
    name: 'settings',
    aka: ['assembly settings'],
    group: 'extensions',
    text: 'Values an extension reads for the whole assembly, such as how steep a cut may be. They go in a `settings` block.',
    pages: ['reference/language/settings'],
  },
  {
    name: 'form',
    group: 'extensions',
    text: 'What an extension returns to describe a shape, such as a filled box or a cross-section along a path. The engine turns forms into blocks.',
    pages: ['extensions/shapes'],
  },
  {
    name: 'slot',
    group: 'extensions',
    text: 'A row of places along an element where other elements can go, such as the lamps on a road.',
    pages: ['guides/infrastructure', 'extensions/paths-and-sections'],
  },
  {
    name: 'library',
    group: 'extensions',
    text: 'Designs and files that come along with an extension, such as its default kits.',
    pages: ['extensions/kits-and-libraries'],
  },
  {
    name: 'digest',
    group: 'extensions',
    text: 'A short value that the engine works out from an element’s members. A saved result holds it, so that a change to the element shows.',
    pages: ['extensions/write-a-solver', 'extensions/solver-toolbox'],
  },
  {
    name: 'survey',
    group: 'extensions',
    text: 'Code in an extension that looks at a box on the server and proposes new elements or files for the design.',
    pages: ['extensions/surveys', 'extensions/studio-jobs'],
  },
  {
    name: 'drawing tool',
    group: 'extensions',
    text: 'Code in an extension that lets you draw or reshape an element in Studio with the mouse.',
    pages: ['extensions/drawing-tools'],
  },
  {
    name: 'Studio module',
    group: 'extensions',
    text: 'The part of an extension that adds panes, buttons, and drawings to Studio.',
    pages: ['extensions/studio-module'],
  },
  {
    name: 'overlay',
    group: 'extensions',
    text: 'A drawing over the build in Studio’s preview, such as an outline or a label. It’s never built.',
    pages: ['extensions/studio-viewport'],
  },

  // Shaping the ground
  {
    name: 'earthwork',
    aka: ['earthworks'],
    group: 'ground',
    text: 'An element from the Earthworks extension. It cuts, fills, and resurfaces the ground inside the areas you give it.',
    pages: ['guides/earthworks', 'guides/teahouse/shape-the-ground'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'pad',
    group: 'ground',
    text: 'A box of ground that an earthwork makes level, to build on.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'terrace',
    group: 'ground',
    text: 'Ground stepped into flats, a set number of blocks apart.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'landform',
    group: 'ground',
    text: 'A hill, ridge, valley, or bowl from the Earthworks extension. An earthwork has to name it before it shapes the ground.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'water body',
    group: 'ground',
    text: 'A lake or channel from the Earthworks extension, with its bed and shore.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },
  {
    name: 'cut and fill',
    aka: ['cut', 'fill', 'cuts', 'fills'],
    group: 'ground',
    text: 'Cut is ground taken away, and fill is ground added.',
    pages: ['guides/earthworks'],
    link: ['/extensions/earthworks/', 'Earthworks'],
  },

  // Bridges, walls, tunnels, and roads
  {
    name: 'structure type',
    aka: ['bridge type', 'wall type', 'tunnel type', 'lock type', 'culvert type', 'weir type'],
    group: 'ground',
    text: 'The shape of a bridge, wall, tunnel, lock, culvert, or weir, written as an element in a design file. A kit gives it its blocks.',
    pages: ['guides/design-a-bridge', 'guides/infrastructure-reference'],
  },
  {
    name: 'road type',
    group: 'ground',
    text: 'The strips across a road and the lines painted along them, written as an element in a design file. A kit gives it its blocks.',
    pages: ['guides/design-a-road', 'guides/roads-reference'],
  },
  {
    name: 'station',
    group: 'ground',
    text: 'One step along a road, or along the path of a bridge, wall, or tunnel, counted from 0. On a straight run it’s one block.',
    pages: ['guides/infrastructure', 'guides/roads'],
  },

  // Tools
  {
    name: 'CLI',
    aka: ['ae', 'command line'],
    group: 'tools',
    text: 'The `ae` command, which you run in a terminal. It does all the planning and applying.',
    pages: ['reference/commands', 'guides/first-plan'],
  },
  {
    name: 'Studio',
    aka: ['Assembly Studio'],
    group: 'tools',
    text: 'The Mac app. You edit a design beside a 3D preview, and it runs the engine for you.',
    pages: ['guides/install-studio'],
  },
  {
    name: 'agent',
    aka: ['coding agent'],
    group: 'tools',
    text: 'An AI program that can write design files and run `ae` for you.',
    pages: ['guides/agents', 'concepts/how-plans-work'],
  },
];
