/**
 * How the plan viewer draws each block: flat colours of our own and a few
 * boxes, never Minecraft's textures. `look` answers for one block state:
 *
 *   colors  hex colours. A whole cube has one for every face, or six in the
 *           order up, down, north, south, west, east. Boxes pick from the list.
 *   boxes   [x0, y0, z0, x1, y1, z1, color] in sixteenths, when it isn't a whole cube
 *   rim     the colour of the top of a cube's sides, such as grass over dirt
 *   clear   it can be seen through, as glass
 *   water   it is water
 *   wet     it stands in water
 */

const WOODS = {
  // planks, bark, stripped, leaves
  oak: ['#b3935c', '#6f5638', '#bd9b62', '#5f8f45'],
  spruce: ['#7d5d38', '#4a3421', '#80623c', '#3f6b4a'],
  birch: ['#d3c08a', '#dcdad2', '#d0b87f', '#7da452'],
  jungle: ['#b0815a', '#5d4a22', '#b58c5a', '#4f9a35'],
  acacia: ['#b8633a', '#6d665d', '#b7623c', '#73983f'],
  dark_oak: ['#50351b', '#41301d', '#664b2d', '#4d7a38'],
  mangrove: ['#7e3c33', '#5a4630', '#833f36', '#5b9140'],
  cherry: ['#e6b8b0', '#4a2f38', '#dc9a9f', '#efaccb'],
  bamboo: ['#c9ad55', '#8b9a45', '#c5ab57', '#6a9a3c'],
  crimson: ['#7b3a55', '#6b2333', '#8d3b5b', '#8c1a1c'],
  warped: ['#36807c', '#35555c', '#3a9490', '#1c8a80'],
};
const DYES = {
  white: '#e9ecec', light_gray: '#a3a39b', gray: '#4a5054', black: '#1f2024', brown: '#7b5232', red: '#b0322b',
  orange: '#ec7f22', yellow: '#f4c437', lime: '#7dbd2a', green: '#5c7a22', cyan: '#239397', light_blue: '#4cb3da',
  blue: '#3b48a4', purple: '#8237b1', magenta: '#c04ab4', pink: '#eb93b1',
};
const CLAY = {
  white: '#d1b2a1', light_gray: '#876b62', gray: '#3b2c25', black: '#271a13', brown: '#4e3425', red: '#90402f',
  orange: '#a35628', yellow: '#bb8624', lime: '#697636', green: '#4d542b', cyan: '#575b5b', light_blue: '#726d8a',
  blue: '#4b3c5c', purple: '#774657', magenta: '#96586d', pink: '#a34f50',
};
const COPPER = { '': '#c57152', exposed_: '#a87f6b', weathered_: '#6e9b75', oxidized_: '#57a58c' };

/** Whole cubes with one colour, and the material of the stairs, slabs and walls cut from them. */
const PLAIN = {
  stone: '#8a8c8c', smooth_stone: '#a4a6a6', cobblestone: '#7f8181', mossy_cobblestone: '#6f7f62', stone_bricks: '#7e8080',
  mossy_stone_bricks: '#74806a', cracked_stone_bricks: '#777878', chiseled_stone_bricks: '#7a7c7c', bedrock: '#4b4d50',
  granite: '#9f6d5a', polished_granite: '#a7735e', diorite: '#c2c3c3', polished_diorite: '#cbcccd', andesite: '#8b8f8e',
  polished_andesite: '#969b9a', calcite: '#e3e4df', tuff: '#6f7169', dripstone_block: '#89705f', deepslate: '#57585c',
  cobbled_deepslate: '#525358', polished_deepslate: '#4d4e52', deepslate_bricks: '#4b4c50', cracked_deepslate_bricks: '#45464a',
  deepslate_tiles: '#3b3c40', cracked_deepslate_tiles: '#38393c', chiseled_deepslate: '#3e3f43', reinforced_deepslate: '#646a63',
  blackstone: '#39343d', polished_blackstone: '#3d3943', polished_blackstone_bricks: '#38343e', cracked_polished_blackstone_bricks: '#35313a',
  chiseled_polished_blackstone: '#3f3a45', gilded_blackstone: '#5b4632', basalt: '#55565b', smooth_basalt: '#4c4c51', polished_basalt: '#66676c',
  bricks: '#9e5f4e', brick: '#9e5f4e', mud: '#403d42', packed_mud: '#91704f', mud_bricks: '#8d6c50', nether_bricks: '#38202a', cracked_nether_bricks: '#33202a',
  chiseled_nether_bricks: '#38202a', red_nether_bricks: '#55131a', netherrack: '#743536', nether_wart_block: '#7b1412', warped_wart_block: '#1c8a80', shroomlight: '#f3a657',
  sandstone: '#dccf9f', cut_sandstone: '#dacc99', chiseled_sandstone: '#d9ca97', smooth_sandstone: '#e1d5a6',
  red_sandstone: '#bd6727', cut_red_sandstone: '#bf6a2a', chiseled_red_sandstone: '#b9632a', smooth_red_sandstone: '#c06b2b',
  sand: '#dccfa0', red_sand: '#bf6a2c', suspicious_sand: '#d6c894', gravel: '#857f7c', suspicious_gravel: '#807a76', clay: '#a1a6b3',
  dirt: '#8a6245', coarse_dirt: '#77553b', rooted_dirt: '#90694e', moss_block: '#647a36', soul_sand: '#544136', soul_soil: '#4d3b30',
  snow_block: '#f2f7f8', powder_snow: '#f4f9fa', ice: '#97b8ee', packed_ice: '#8fb2ec', blue_ice: '#77a9f2', frosted_ice: '#97b8ee',
  prismarine: '#669e92', prismarine_bricks: '#66ab9d', dark_prismarine: '#35594d', sea_lantern: '#c9d9d1',
  purpur_block: '#a97ca9', purpur: '#a97ca9', purpur_pillar: '#ac80ac', end_stone: '#dcdfa2', end_stone_bricks: '#dbe0a6',
  quartz_block: '#ece6df', quartz: '#ece6df', smooth_quartz: '#ece6df', chiseled_quartz_block: '#e8e1d8', quartz_bricks: '#ebe5dd', quartz_pillar: '#ebe6de',
  amethyst_block: '#8763bb', budding_amethyst: '#8763bb', obsidian: '#1c1527', crying_obsidian: '#2d1248', magma_block: '#97471f', glowstone: '#d3a766',
  coal_block: '#232326', iron_block: '#dedede', gold_block: '#f4d246', diamond_block: '#66ebe1', emerald_block: '#36c763', lapis_block: '#264a8f',
  redstone_block: '#ad1a08', netherite_block: '#46424a', raw_iron_block: '#a68b6c', raw_copper_block: '#9c6b50', raw_gold_block: '#dba532',
  ancient_debris: '#60443c', nether_quartz_ore: '#7d4640', nether_gold_ore: '#7f4531',
  terracotta: '#9a5f45', honeycomb_block: '#e6981f', sponge: '#c5c14e', wet_sponge: '#acb446', dried_kelp_block: '#374128', hay_block: '#c5a11f',
  melon: '#74982a', slime_block: '#72c25f', honey_block: '#f0a92f', bookshelf: '#9a7a4b', chiseled_bookshelf: '#a88654', sculk: '#112a33', sculk_catalyst: '#1c3b41',
  mushroom_stem: '#cbc5ba', brown_mushroom_block: '#977353', red_mushroom_block: '#c8302e', bone_block: '#dfdac5', target: '#e0a99c', tnt: '#c9432f',
  ochre_froglight: '#f7e7b6', verdant_froglight: '#dcf0d7', pearlescent_froglight: '#f2e4ec', bee_nest: '#d0a04c', beehive: '#b8935b',
  crafting_table: '#8f6a3f', cartography_table: '#6a5a48', fletching_table: '#cdb987', smithing_table: '#3b3c46', loom: '#ab8c68', barrel: '#87663b',
  furnace: '#7b7b7b', blast_furnace: '#6b6b6d', smoker: '#6b6151', dispenser: '#7a7a7a', dropper: '#7a7a7a', observer: '#6d6d6d', note_block: '#744c37', jukebox: '#754e39',
  lodestone: '#97999d', respawn_anchor: '#3a2250', redstone_lamp: '#8b5a34', carved_pumpkin: '#cd7a1d', pumpkin: '#cd7a1d', jack_o_lantern: '#dc942c',
  piston: '#9f8453', sticky_piston: '#8b9a5f', piston_head: '#a68a56', moving_piston: '#a68a56', command_block: '#b58a6d', chain_command_block: '#84a594', repeating_command_block: '#8272ae',
  structure_block: '#5b4a5c', jigsaw: '#504251', barrier: '#c23b3b', spawner: '#273a48', dragon_egg: '#1a1020', shulker_box: '#956995',
  brain_coral_block: '#ce5b9f', bubble_coral_block: '#a51aa2', fire_coral_block: '#a3232e', horn_coral_block: '#d8c742', tube_coral_block: '#3158cf',
  end_portal: '#0b1a22', end_gateway: '#0b1a22', nether_portal: '#7f3bd0', bamboo_mosaic: '#bea24d',
};
const ORES = { coal: '#5b5c5d', iron: '#8f867d', copper: '#7f8479', gold: '#94886a', redstone: '#8f6a69', emerald: '#6b8f77', lapis: '#677397', diamond: '#7b9a9a' };

const FACES = { north: 0, east: 1, south: 2, west: 3 };
/** Turns a box drawn for something that faces north. */
function turn([x0, y0, z0, x1, y1, z1, c], facing) {
  for (let i = FACES[facing] ?? 0; i > 0; i--) [x0, z0, x1, z1] = [16 - z1, x0, 16 - z0, x1];
  return [x0, y0, z0, x1, y1, z1, c];
}
const turned = (boxes, facing) => boxes.map((box) => turn(box, facing));
const flip = ([x0, y0, z0, x1, y1, z1, c]) => [x0, 16 - y1, z0, x1, 16 - y0, z1, c];
const post = (r, y0, y1, c = 0) => [8 - r, y0, 8 - r, 8 + r, y1, 8 + r, c];
const SIDES = Object.keys(FACES);

/** Blocks that hang on the sides of the space they are in, such as vines. */
const clinging = (props, thick = 1) => {
  const boxes = SIDES.filter((side) => props[side] === 'true').map((side) => turn([0, 0, 0, 16, 16, thick, 0], side));
  if (props.up === 'true') boxes.push([0, 16 - thick, 0, 16, 16, 16, 0]);
  if (props.down === 'true') boxes.push([0, 0, 0, 16, thick, 16, 0]);
  return boxes.length ? boxes : [[0, 0, 0, 16, thick, 16, 0]];
};
/** A few blades, which read better in flat colour than two crossed pictures. */
const TUFT = [[3, 4, 9], [7, 6, 12], [11, 3, 8], [5, 10, 11], [9, 9, 14], [12, 11, 7], [2, 12, 6]];
const tuft = (tall = 1) => TUFT.map(([x, z, h]) => [x, 0, z, x + 1, Math.min(16, Math.round(h * tall)), z + 1, 0]);
const flower = (tall = 8, r = 2) => [[7.5, 0, 7.5, 8.5, tall, 8.5, 1], [8 - r, tall, 8 - r, 8 + r, tall + 3, 8 + r, 0]];

function stairs({ facing, half, shape }) {
  const boxes = [[0, 0, 0, 16, 8, 16, 0]];
  if (shape.startsWith('outer')) boxes.push(shape.endsWith('left') ? [0, 8, 0, 8, 16, 8, 0] : [8, 8, 0, 16, 16, 8, 0]);
  else boxes.push([0, 8, 0, 16, 16, 8, 0]);
  if (shape.startsWith('inner')) boxes.push(shape.endsWith('left') ? [0, 8, 8, 8, 16, 16, 0] : [8, 8, 8, 16, 16, 16, 0]);
  return turned(half === 'top' ? boxes.map(flip) : boxes, facing);
}
const slab = ({ type }) => (type === 'double' ? undefined : [type === 'top' ? [0, 8, 0, 16, 16, 16, 0] : [0, 0, 0, 16, 8, 16, 0]]);
const fence = (props) => [
  post(2, 0, 16),
  ...SIDES.filter((side) => props[side] === 'true').flatMap((side) => turned([[7, 6, 0, 9, 9, 6, 0], [7, 12, 0, 9, 15, 6, 0]], side)),
];
const wall = (props) => {
  const arms = SIDES.filter((side) => props[side] && props[side] !== 'none').map((side) => turn([5, 0, 0, 11, props[side] === 'tall' ? 16 : 14, 8, 0], side));
  return props.up === 'false' ? arms : [post(4, 0, 16), ...arms];
};
const pane = (props) => [post(1, 0, 16), ...SIDES.filter((side) => props[side] === 'true').map((side) => turn([7, 0, 0, 9, 16, 7, 0], side))];
function door({ facing, open, hinge }) {
  const swung = { left: 'west', right: 'east' }[hinge];
  const box = [0, 0, 13, 16, 16, 16, 0];
  return [turn(open === 'true' ? turn(box, swung === 'west' ? 'west' : 'east') : box, facing)];
}
const trapdoor = ({ facing, half, open }) =>
  open === 'true' ? [turn([0, 0, 13, 16, 16, 16, 0], facing)] : [half === 'top' ? [0, 13, 0, 16, 16, 16, 0] : [0, 0, 0, 16, 3, 16, 0]];
const gate = ({ facing, open, in_wall }) => {
  const down = in_wall === 'true' ? 3 : 0;
  const leaf = open === 'true' ? [[0, 6 - down, 1, 2, 15 - down, 7, 0], [14, 6 - down, 1, 16, 15 - down, 7, 0]] : [[2, 6 - down, 7, 14, 9 - down, 9, 0], [2, 12 - down, 7, 14, 15 - down, 9, 0]];
  return turned([[0, 5 - down, 7, 2, 16 - down, 9, 0], [14, 5 - down, 7, 16, 16 - down, 9, 0], ...leaf], facing);
};
const button = ({ face, facing }) => (face === 'wall' ? [turn([5, 6, 14, 11, 10, 16, 0], facing)] : [face === 'ceiling' ? [5, 14, 6, 11, 16, 10, 0] : [5, 0, 6, 11, 2, 10, 0]]);
const lantern = ({ hanging }) => {
  const up = hanging === 'true' ? 1 : 0;
  return [post(3, up, up + 7), post(2, up + 7, up + 9, 1), post(0.5, up + 9, up ? 16 : 11, 1)];
};
const candle = ({ candles = '1' }) =>
  [[7, 7, 6], [10, 8, 5], [5, 9, 4], [8, 4, 3]].slice(0, Number(candles)).flatMap(([x, z, h]) => [[x, 0, z, x + 2, h, z + 2, 0], [x + 0.75, h, z + 0.75, x + 1.25, h + 1, z + 1.25, 1]]);
const pillar = (axis, [end, side]) =>
  axis === 'x' ? [side, side, side, side, end, end] : axis === 'z' ? [side, side, end, end, side, side] : [end, end, side, side, side, side];

const STEM = '#5f8a3a';
const FLOWERS = {
  dandelion: '#f6d63b', poppy: '#d8352c', blue_orchid: '#36b2e8', allium: '#b57be0', azure_bluet: '#eef2ee', red_tulip: '#d8412c', orange_tulip: '#e8842a',
  white_tulip: '#eef0ec', pink_tulip: '#eab4dc', oxeye_daisy: '#f4f4ee', cornflower: '#4f74e0', lily_of_the_valley: '#f4f6f2', wither_rose: '#2b2423',
  torchflower: '#f0932b', sunflower: '#f4c92f', lilac: '#c99bd0', rose_bush: '#c8322c', peony: '#e3b3da', pitcher_plant: '#6d8fc0',
};
const GRASSES = {
  grass: '#7fa950', tall_grass: '#7fa950', fern: '#6b9a4a', large_fern: '#6b9a4a', dead_bush: '#946b3a', seagrass: '#3f8a3f', tall_seagrass: '#3f8a3f',
  kelp: '#5a8a35', kelp_plant: '#5a8a35', wheat: '#c9b04a', carrots: '#5b9a3a', potatoes: '#5f9a42', beetroots: '#6b8f3c', nether_wart: '#8a2326', crimson_roots: '#a82a38',
  warped_roots: '#1fa394', nether_sprouts: '#1fa394', sweet_berry_bush: '#4a7a43', torchflower_crop: '#5f9a48', pitcher_crop: '#5f8f6a', melon_stem: '#8f9a3a',
  pumpkin_stem: '#8f9a3a', attached_melon_stem: '#a89a3a', attached_pumpkin_stem: '#a89a3a', hanging_roots: '#a3765a', twisting_vines: '#1f9a88', twisting_vines_plant: '#1f9a88',
  weeping_vines: '#8a2326', weeping_vines_plant: '#8a2326', cave_vines: '#5f7a35', cave_vines_plant: '#5f7a35', fire: '#f59a2c', soul_fire: '#4fd3dc', cobweb: '#dfe4e6',
};
const THIN = {
  rail: '#8b7a63', powered_rail: '#a5803c', detector_rail: '#8a6a5c', activator_rail: '#8a5a4c', redstone_wire: '#b3200f', tripwire: '#b9b9b9', lily_pad: '#3f8a35',
  frogspawn: '#7a7580', moss_carpet: '#647a36',
};
const CORALS = { brain: '#ce5b9f', bubble: '#a51aa2', fire: '#a3232e', horn: '#d8c742', tube: '#3158cf' };
const METAL = '#4a4c52';

/** Blocks with a shape of their own. */
const SHAPES = {
  grass_block: (p) => (p.snowy === 'true' ? { colors: cube('#f2f7f8', '#8a6245'), rim: '#e4ecee' } : { colors: cube('#86ad58', '#8a6245'), rim: '#769b4c' }),
  podzol: () => ({ colors: cube('#6b4a26', '#8a6245'), rim: '#5f4122' }),
  mycelium: () => ({ colors: cube('#77696d', '#8a6245'), rim: '#6b5e64' }),
  crimson_nylium: () => ({ colors: cube('#8a2527', '#743536'), rim: '#7d2023' }),
  warped_nylium: () => ({ colors: cube('#2f7e6e', '#743536'), rim: '#2a7264' }),
  dirt_path: () => ({ colors: ['#a08a4c'], boxes: [[0, 0, 0, 16, 15, 16, 0]] }),
  farmland: (p) => ({ colors: [p.moisture === '7' ? '#56361f' : '#8a6245'], boxes: [[0, 0, 0, 16, 15, 16, 0]] }),
  water: () => ({ colors: ['#3f7fd0'], water: true }),
  bubble_column: () => ({ colors: ['#3f7fd0'], water: true }),
  lava: () => ({ colors: ['#e2691c'], boxes: [[0, 0, 0, 16, 14, 16, 0]] }),
  snow: (p) => ({ colors: ['#f2f7f8'], boxes: p.layers === '8' ? undefined : [[0, 0, 0, 16, 2 * Number(p.layers), 16, 0]] }),
  cactus: () => ({ colors: ['#5c8a34'], boxes: [post(7, 0, 16)] }),
  sugar_cane: () => ({ colors: ['#93bf62'], boxes: [[3, 0, 3, 5, 16, 5, 0], [10, 0, 5, 12, 16, 7, 0], [6, 0, 11, 8, 16, 13, 0]] }),
  bamboo: () => ({ colors: ['#79a33b'], boxes: [post(1.5, 0, 16)] }),
  pink_petals: (p) => ({
    colors: ['#f2b2d2', '#e994c0'],
    boxes: turned([[2, 0, 2, 6, 1, 6, 0], [9, 0, 10, 13, 1, 14, 1], [2, 0, 9, 6, 1, 13, 1], [10, 0, 2, 14, 1, 6, 0]].slice(0, Number(p.flower_amount)), p.facing),
  }),
  vine: (p) => ({ colors: ['#4f8237'], boxes: clinging(p) }),
  glow_lichen: (p) => ({ colors: ['#7a9a8c'], boxes: clinging(p) }),
  sculk_vein: (p) => ({ colors: ['#123b45'], boxes: clinging(p) }),
  ladder: (p) => ({ colors: ['#a5824f'], boxes: turned([[2, 0, 15, 4, 16, 16, 0], [12, 0, 15, 14, 16, 16, 0], ...[2, 6, 10, 14].map((y) => [1, y, 14.5, 15, y + 1, 15.5, 0])], p.facing) }),
  chain: (p) => ({ colors: [METAL], boxes: [p.axis === 'x' ? [0, 7, 7, 16, 9, 9, 0] : p.axis === 'z' ? [7, 7, 0, 9, 9, 16, 0] : post(1, 0, 16)] }),
  iron_bars: (p) => ({ colors: ['#8b8d8c'], boxes: pane(p) }),
  lantern: (p) => ({ colors: ['#f2b456', METAL], boxes: lantern(p) }),
  soul_lantern: (p) => ({ colors: ['#7fdbe0', METAL], boxes: lantern(p) }),
  end_rod: () => ({ colors: ['#efe6dc', '#b9a3ac'], boxes: [post(2, 0, 1, 1), post(1, 1, 16)] }),
  lightning_rod: () => ({ colors: ['#c57152'], boxes: [post(1, 0, 12), post(2, 12, 16)] }),
  campfire: (p) => campfire(p, '#f59a2c'),
  soul_campfire: (p) => campfire(p, '#4fd3dc'),
  lever: (p) => ({ colors: ['#7f8181', '#8c6b41'], boxes: p.face === 'wall' ? turned([[5, 4, 13, 11, 12, 16, 0], [7, 8, 6, 9, 10, 13, 1]], p.facing) : [[5, 0, 4, 11, 3, 12, 0], [7, 3, 7, 9, 10, 9, 1]].map(p.face === 'ceiling' ? flip : (box) => box) }),
  chest: (p) => chest(p, '#a4742c'),
  trapped_chest: (p) => chest(p, '#a4702c'),
  ender_chest: (p) => chest(p, '#2f4346'),
  scaffolding: () => ({ colors: ['#c8a857'], boxes: [[0, 14, 0, 16, 16, 16, 0], ...[[0, 0], [14, 0], [0, 14], [14, 14]].map(([x, z]) => [x, 0, z, x + 2, 14, z + 2, 0])] }),
  anvil: (p) => anvil(p), chipped_anvil: (p) => anvil(p), damaged_anvil: (p) => anvil(p),
  cauldron: () => cauldron(), water_cauldron: () => cauldron('#3f7fd0'), lava_cauldron: () => cauldron('#e2691c'), powder_snow_cauldron: () => cauldron('#f4f9fa'),
  composter: () => ({ colors: ['#8a6234', '#5a4526'], boxes: tub(1) }),
  hopper: () => ({ colors: [METAL], boxes: [[0, 10, 0, 16, 16, 16, 0], post(4, 4, 10), post(2, 0, 4)] }),
  brewing_stand: () => ({ colors: ['#7a7a7a', '#d3a03c'], boxes: [[1, 0, 1, 15, 2, 15, 0], post(1, 2, 14, 1)] }),
  enchanting_table: () => ({ colors: ['#2a1f38', '#b0322b'], boxes: [[0, 0, 0, 16, 11, 16, 0], [1, 11, 1, 15, 12, 15, 1]] }),
  lectern: (p) => ({ colors: ['#ad8a55'], boxes: turned([[0, 0, 0, 16, 2, 16, 0], post(4, 2, 13), [0, 12, 2, 16, 16, 14, 0]], p.facing) }),
  stonecutter: () => ({ colors: ['#7b776f', '#b9bcbd'], boxes: [[0, 0, 0, 16, 9, 16, 0], [1, 9, 7.5, 15, 15, 8.5, 1]] }),
  grindstone: () => ({ colors: ['#8b8b8b', '#5a4326'], boxes: [[4, 4, 2, 12, 16, 14, 0], [2, 0, 6, 4, 12, 10, 1], [12, 0, 6, 14, 12, 10, 1]] }),
  bell: () => ({ colors: ['#f0c83e', '#7a7a7a'], boxes: [post(3, 5, 12), post(4, 3, 5), [0, 13, 7, 16, 15, 9, 1]] }),
  beacon: () => ({ colors: ['#9fe8e4', '#1c1527'], boxes: [[0, 0, 0, 16, 3, 16, 1], post(5, 3, 14)], }),
  conduit: () => ({ colors: ['#a08c71'], boxes: [post(3, 5, 11)] }),
  daylight_detector: () => ({ colors: ['#a08a6a'], boxes: [[0, 0, 0, 16, 6, 16, 0]] }),
  repeater: () => ({ colors: ['#a4a6a6', '#b3200f'], boxes: [[0, 0, 0, 16, 2, 16, 0], post(1, 2, 7, 1)] }),
  comparator: () => ({ colors: ['#a4a6a6', '#b3200f'], boxes: [[0, 0, 0, 16, 2, 16, 0], post(1, 2, 7, 1)] }),
  cake: (p) => ({ colors: ['#f2e6dc', '#a8542f'], boxes: [[1 + 2 * Number(p.bites ?? 0), 0, 1, 15, 4, 15, 1], [1 + 2 * Number(p.bites ?? 0), 4, 1, 15, 8, 15, 0]] }),
  flower_pot: () => ({ colors: ['#7c4536'], boxes: [post(3, 0, 6)] }),
  decorated_pot: () => ({ colors: ['#8e4f39'], boxes: [post(7, 0, 14), post(4, 14, 16)] }),
  end_portal_frame: () => ({ colors: ['#5f7a63'], boxes: [[0, 0, 0, 16, 13, 16, 0]] }),
  chorus_plant: () => ({ colors: ['#5f395f'], boxes: [post(4, 0, 16)] }),
  chorus_flower: () => ({ colors: ['#9a7a9a'], boxes: [post(6, 1, 15)] }),
  cocoa: () => ({ colors: ['#9a5a28'], boxes: [post(3, 4, 12)] }),
  tripwire_hook: (p) => ({ colors: ['#8c6b41'], boxes: [turn([6, 2, 13, 10, 11, 16, 0], p.facing)] }),
  sea_pickle: () => ({ colors: ['#6f7a35'], boxes: [post(2, 0, 6)] }),
  turtle_egg: () => ({ colors: ['#e4e2c4'], boxes: [[4, 0, 5, 8, 6, 9, 0], [9, 0, 9, 12, 4, 12, 0]] }),
  sniffer_egg: () => ({ colors: ['#9a4a35'], boxes: [[1, 0, 2, 15, 16, 14, 0]] }),
  spore_blossom: () => ({ colors: ['#d077a6'], boxes: [[2, 14, 2, 14, 16, 14, 0], post(3, 11, 14)] }),
  pointed_dripstone: (p) => ({ colors: ['#89705f'], boxes: [post({ tip: 2, tip_merge: 2, frustum: 3, middle: 4, base: 5 }[p.thickness] ?? 3, 0, p.thickness === 'tip' ? 11 : 16)].map(p.vertical_direction === 'down' ? flip : (box) => box) }),
  azalea: () => ({ colors: ['#6f8f36', '#7a5a35'], boxes: [post(1, 0, 6, 1), [0, 6, 0, 16, 16, 16, 0]] }),
  flowering_azalea: () => ({ colors: ['#8a8650', '#7a5a35'], boxes: [post(1, 0, 6, 1), [0, 6, 0, 16, 16, 16, 0]] }),
  big_dripleaf: () => ({ colors: ['#6b9136', STEM], boxes: [[0, 13, 0, 16, 15, 16, 0], post(1, 0, 13, 1)] }),
  big_dripleaf_stem: () => ({ colors: [STEM], boxes: [post(1, 0, 16)] }),
  small_dripleaf: () => ({ colors: ['#6b9136', STEM], boxes: [[3, 9, 3, 13, 10, 13, 0], post(0.5, 0, 9, 1)] }),
  sculk_sensor: () => ({ colors: ['#0e4a55'], boxes: [[0, 0, 0, 16, 8, 16, 0]] }),
  calibrated_sculk_sensor: () => ({ colors: ['#0e4a55'], boxes: [[0, 0, 0, 16, 8, 16, 0]] }),
  sculk_shrieker: () => ({ colors: ['#cfd0ae'], boxes: [[0, 0, 0, 16, 8, 16, 0]] }),
  mangrove_roots: () => ({ colors: ['#5d4a34'], boxes: [[0, 0, 0, 3, 16, 3, 0], [13, 0, 0, 16, 16, 3, 0], [0, 0, 13, 3, 16, 16, 0], [13, 0, 13, 16, 16, 16, 0], post(2, 0, 16), [0, 13, 0, 16, 16, 16, 0]] }),
  muddy_mangrove_roots: () => ({ colors: ['#4b4136'] }),
  redstone_torch: () => torch('#e0301c'),
  redstone_wall_torch: (p) => wallTorch('#e0301c', p),
  torch: () => torch('#ffc75a'), wall_torch: (p) => wallTorch('#ffc75a', p),
  soul_torch: () => torch('#7fe3e8'), soul_wall_torch: (p) => wallTorch('#7fe3e8', p),
  glass: () => ({ colors: ['#c4e2ea'], clear: true }),
  glass_pane: (p) => ({ colors: ['#c4e2ea'], boxes: pane(p), clear: true }),
  tinted_glass: () => ({ colors: ['#3a3440'], clear: true }),
};
const cube = (top, side) => [top, side, side, side, side, side];
const torch = (flame) => ({ colors: ['#8c6b41', flame], boxes: [post(1, 0, 8), post(1, 8, 10, 1)] });
const wallTorch = (flame, { facing }) => ({ colors: ['#8c6b41', flame], boxes: turned([[7, 3, 13, 9, 7, 16, 0], [7, 5, 11, 9, 11, 13, 0], [7, 11, 11, 9, 13, 13, 1]], facing) });
const chest = ({ type, facing }, color) => ({
  colors: [color, '#c9ced4'],
  boxes: turned([[type === 'right' ? 0 : 1, 0, 1, type === 'left' ? 16 : 15, 14, 15, 0], ...(type === 'single' || !type ? [[7, 7, 0, 9, 11, 1, 1]] : [])], facing),
});
const campfire = ({ lit }, flame) => ({
  colors: ['#5a4326', flame],
  boxes: [[1, 0, 0, 5, 4, 16, 0], [11, 0, 0, 15, 4, 16, 0], [0, 3, 1, 16, 7, 5, 0], [0, 3, 11, 16, 7, 15, 0], ...(lit === 'true' ? [post(3, 4, 10, 1), post(1.5, 10, 15, 1)] : [])],
});
const anvil = ({ facing }) => ({ colors: ['#494a4d'], boxes: turned([[2, 0, 2, 14, 4, 14, 0], [4, 4, 5, 12, 10, 11, 0], [3, 10, 0, 13, 16, 16, 0]], facing) });
const tub = (floor) => [[0, 0, 0, 16, 3, 16, 0], [0, 3, 0, 2, 16, 16, 0], [14, 3, 0, 16, 16, 16, 0], [2, 3, 0, 14, 16, 2, 0], [2, 3, 14, 14, 16, 16, 0], [2, 3, 2, 14, 13, 14, floor]];
const cauldron = (inside) => ({ colors: [METAL, inside ?? '#33353a'], boxes: inside ? tub(1) : tub(1).slice(0, 5) });

/** Two things that come in every dye or wood, by what follows the dye or the wood in the name. */
const DYED = {
  wool: (c) => ({ colors: [c] }), concrete: (c) => ({ colors: [c] }), concrete_powder: (c) => ({ colors: [c] }), shulker_box: (c) => ({ colors: [c] }), glazed_terracotta: (c) => ({ colors: [c] }),
  carpet: (c) => ({ colors: [c], boxes: [[0, 0, 0, 16, 1, 16, 0]] }),
  stained_glass: (c) => ({ colors: [c], clear: true }),
  stained_glass_pane: (c, p) => ({ colors: [c], boxes: pane(p), clear: true }),
  candle: (c, p) => ({ colors: [c, '#ffc75a'], boxes: candle(p) }),
  candle_cake: (c) => ({ colors: ['#f2e6dc', '#a8542f', c], boxes: [[1, 0, 1, 15, 4, 15, 1], [1, 4, 1, 15, 8, 15, 0], post(1, 8, 14, 2)] }),
  bed: (c, p) => ({ colors: [c, '#b3935c', '#e9ecec'], boxes: turned([[0, 3, 0, 16, 9, 16, 0], [0, 0, 0, 16, 3, 16, 1], ...(p.part === 'head' ? [[1, 9, 1, 15, 10, 7, 2]] : [])], p.facing) }),
  banner: (c) => ({ colors: [c, '#8c6b41'], boxes: [post(1, 0, 16, 1), [1, 2, 6, 15, 16, 7, 0]] }),
  wall_banner: (c, p) => ({ colors: [c], boxes: [turn([1, 0, 14.5, 15, 14, 15.5, 0], p.facing)] }),
};
const WOODEN = {
  planks: ([planks]) => ({ colors: [planks] }),
  mosaic: ([planks]) => ({ colors: [planks] }),
  leaves: ([, , , leaves]) => ({ colors: [leaves] }),
  button: ([c], p) => ({ colors: [c], boxes: button(p) }),
  door: ([c], p) => ({ colors: [c], boxes: door(p) }),
  trapdoor: ([c], p) => ({ colors: [c], boxes: trapdoor(p) }),
  fence: ([c], p) => ({ colors: [c], boxes: fence(p) }),
  fence_gate: ([c], p) => ({ colors: [c], boxes: gate(p) }),
  pressure_plate: ([c]) => ({ colors: [c], boxes: [[1, 0, 1, 15, 1, 15, 0]] }),
  sign: ([c, bark]) => ({ colors: [c, bark], boxes: [post(1, 0, 9, 1), [0, 8, 7, 16, 16, 9, 0]] }),
  wall_sign: ([c], p) => ({ colors: [c], boxes: [turn([0, 4, 14, 16, 12, 16, 0], p.facing)] }),
  hanging_sign: ([c, bark]) => ({ colors: [c, bark], boxes: [[1, 0, 7, 15, 10, 9, 0], [3, 10, 7.5, 4, 16, 8.5, 1], [12, 10, 7.5, 13, 16, 8.5, 1]] }),
  wall_hanging_sign: ([c, bark], p) => ({ colors: [c, bark], boxes: turned([[1, 0, 7, 15, 10, 9, 0], [0, 14, 6, 16, 16, 10, 1]], p.facing) }),
  sapling: ([, bark, , leaves]) => ({ colors: [leaves, bark], boxes: [post(0.75, 0, 6, 1), post(4, 5, 12)] }),
  propagule: ([, , , leaves]) => ({ colors: [leaves, STEM], boxes: [post(0.75, 0, 9, 1), post(3, 9, 14)] }),
  fungus: ([, , , cap]) => ({ colors: [cap, '#d9c9a8'], boxes: [post(1.5, 0, 6, 1), post(4, 6, 10)] }),
};
for (const [log, both] of Object.entries({ log: 0, stem: 0, wood: 1, hyphae: 1, block: 0 })) {
  WOODEN[log] = ([, bark, inner], { axis }, stripped) => {
    const side = stripped ? inner : bark;
    return { colors: both ? [side] : pillar(axis, [stripped ? shade(inner, 1.06) : inner, side]) };
  };
}
function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16);
  return `#${[16, 8, 0].map((shift) => Math.min(255, Math.round(((n >> shift) & 255) * by)).toString(16).padStart(2, '0')).join('')}`;
}

function material(name) {
  if (PLAIN[name]) return PLAIN[name];
  if (PLAIN[`${name}s`]) return PLAIN[`${name}s`];
  if (WOODS[name]) return WOODS[name][0];
  if (name === 'petrified_oak') return WOODS.oak[0];
  const copper = /^(?:waxed_)?(exposed_|weathered_|oxidized_)?(?:cut_)?copper(?:_block)?$/.exec(name);
  if (copper) return COPPER[copper[1] ?? ''];
}

function find(name, p) {
  if (SHAPES[name]) return SHAPES[name](p);
  if (material(name)) return ['hay_block', 'bone_block', 'basalt', 'polished_basalt', 'purpur_pillar', 'quartz_pillar'].includes(name)
    ? { colors: pillar(p.axis, [shade(PLAIN[name], 1.08), PLAIN[name]]) }
    : { colors: [material(name)] };
  const cut = /^(.+)_(stairs|slab|wall|fence|button|pressure_plate)$/.exec(name);
  const of = cut && (material(cut[1]) ?? { heavy_weighted: PLAIN.iron_block, light_weighted: PLAIN.gold_block }[cut[1]]);
  if (of) return { colors: [of], boxes: { stairs, slab, wall, fence, button, pressure_plate: () => [[1, 0, 1, 15, 1, 15, 0]] }[cut[2]](p) };

  const wood = /^(stripped_)?(oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|bamboo|crimson|warped)_(.+)$/.exec(name);
  if (wood && WOODEN[wood[3]]) return WOODEN[wood[3]](WOODS[wood[2]], p, wood[1]);
  if (name.endsWith('azalea_leaves')) return { colors: [name.startsWith('flowering') ? '#7f8a45' : '#64853a'] };

  const dyed = /^(white|light_gray|gray|black|brown|red|orange|yellow|lime|green|cyan|light_blue|blue|purple|magenta|pink)_(.+)$/.exec(name);
  if (dyed?.[2] === 'terracotta') return { colors: [CLAY[dyed[1]]] };
  if (dyed && DYED[dyed[2]]) return DYED[dyed[2]](DYES[dyed[1]], p);
  if (name === 'candle' || name === 'candle_cake') return DYED[name]('#e8cc9a', p);

  if (FLOWERS[name]) {
    if (p.half === 'lower') return { colors: [STEM], boxes: [...tuft(1.1), post(0.5, 0, 16)] };
    return { colors: [FLOWERS[name], STEM], boxes: p.half === 'upper' ? [post(0.5, 0, 8, 1), post(4, 6, 13)] : flower() };
  }
  if (GRASSES[name]) return { colors: [GRASSES[name]], boxes: p.half === 'upper' ? tuft(0.7) : /kelp|vines/.test(name) ? [post(1.5, 0, 16), ...tuft(1.2)] : tuft(p.half ? 1.6 : 0.8) };
  if (THIN[name]) return { colors: [THIN[name]], boxes: [[1, 0, 1, 15, 1, 15, 0]] };

  const ore = /^(deepslate_)?(coal|iron|copper|gold|redstone|emerald|lapis|diamond)_ore$/.exec(name);
  if (ore) return { colors: [ore[1] ? shade(ORES[ore[2]], 0.72) : ORES[ore[2]]] };
  const infested = /^infested_(.+)$/.exec(name);
  if (infested) return find(infested[1], p);
  const potted = /^potted_(.+?)(_bush)?$/.exec(name);
  if (potted) {
    const plant = FLOWERS[potted[1]] ?? GRASSES[potted[1]] ?? GRASSES[`${potted[1]}_bush`] ?? WOODS[/^(.+)_(sapling|propagule|fungus)$/.exec(potted[1])?.[1]]?.[3] ?? { red_mushroom: '#c8302e', cactus: '#5c8a34' }[potted[1]] ?? '#6f8f36';
    return { colors: ['#7c4536', plant], boxes: [post(3, 0, 6), post(0.75, 6, 10, 1), post(2.5, 9, 14, 1)] };
  }
  if (/^(red|brown)_mushroom$/.test(name)) return { colors: [name === 'red_mushroom' ? '#c8302e' : '#977353', '#d9d2c4'], boxes: [post(1, 0, 5, 1), post(3, 4, 8)] };
  if (/amethyst_(bud|cluster)$/.test(name)) return { colors: ['#a985dc'], boxes: [post(1.5, 0, 10), [4, 0, 5, 6, 6, 7, 0], [10, 0, 9, 12, 7, 11, 0]] };
  const coral = /^(dead_)?(brain|bubble|fire|horn|tube)_coral(_block|_fan|_wall_fan)?$/.exec(name);
  if (coral) return { colors: [coral[1] ? '#8a827e' : CORALS[coral[2]]], boxes: coral[3] === '_block' ? undefined : coral[3] ? [[2, 0, 2, 14, 3, 14, 0]] : tuft() };
  if (/_(head|skull)$/.test(name)) {
    const color = { creeper: '#5fae52', dragon: '#1f1b22', piglin: '#e6a37c', player: '#b98a6a', skeleton: '#c9c9c4', wither: '#2f2f30', zombie: '#4f7a3c' }[name.split('_')[0]];
    return { colors: [color], boxes: name.includes('_wall_') ? [turn([4, 4, 8, 12, 12, 16, 0], p.facing)] : [post(4, 0, 8)] };
  }
  if (name === 'iron_door') return { colors: ['#c9caca'], boxes: door(p) };
  if (name === 'iron_trapdoor') return { colors: ['#c9caca'], boxes: trapdoor(p) };
}

/** Blocks that take up no space. */
export const EMPTY = new Set(['air', 'cave_air', 'void_air', 'light', 'structure_void'].map((name) => `minecraft:${name}`));
const UNDERWATER = new Set(['seagrass', 'tall_seagrass', 'kelp', 'kelp_plant']);

/** How to draw a block state, or nothing when this file doesn't know the block. */
export function look({ block, properties = {} }) {
  const name = block.replace(/^minecraft:/, '');
  const found = find(name, properties);
  if (!found?.colors.every((color) => /^#[0-9a-f]{6}$/.test(color))) return undefined;
  if (properties.waterlogged === 'true' || UNDERWATER.has(name)) found.wet = true;
  return JSON.parse(JSON.stringify(found));
}
