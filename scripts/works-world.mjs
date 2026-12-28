/**
 * The ground of the infrastructure examples, 144 by 192 blocks. From north to
 * south: a hill with a steep face at each end for a tunnel, a terrace with a
 * cut edge for a wall, a gorge for long bridges, and a stream for a short one,
 * with a dry valley for a dam beside it. The meadow between them is at y = 70.
 * With `pond`, the valley has a pond on its floor, for a spillway to fall into.
 */
const MEADOW = 70;
const MIN_Y = -64;
const HEIGHT = 384;
const CHUNKS = { x: 9, z: 12 };
const waters = [
  { z: [108, 149], level: 50 }, // The gorge
  { z: [154, 191], level: 64 }, // The stream
];

const POND = { x: [108, 122], z: [181, 189], level: 64, deep: 4 };
const inPond = (x, z) => x >= POND.x[0] && x <= POND.x[1] && z >= POND.z[0] && z <= POND.z[1];

const ramp = (value, low, high) => Math.min(1, Math.max(0, (value - low) / (high - low)));
/** 1 between low and high, falling to 0 over `slope` blocks on both sides. */
const ridge = (value, low, high, slope) => Math.min(ramp(value, low - slope, low), 1 - ramp(value, high, high + slope));

function ground(x, z, pond) {
  let height = 0;
  if (x >= 28 && x <= 112) height += (13 + 10 * ridge(x, 48, 92, 20)) * ridge(z, 4, 40, 8);
  if (x >= 20 && x <= 89 && z >= 62 && z <= 85) height += 4 + 6 * ramp(x, 28, 80);
  if (z >= 108 && z <= 149) height -= 25 * ridge(x, 58, 86, 14);
  if (z >= 154) height -= 9 * ridge(x, 60, 75, 6);
  height -= 6 * ridge(x, 110, 120, 8) * ramp(z, 152, 164);
  return MEADOW + Math.round(height) - (pond && inPond(x, z) ? POND.deep : 0);
}

function block(x, y, z, pond) {
  const top = ground(x, z, pond);
  const water = waters.find(({ z: [from, to] }) => z >= from && z <= to)?.level ?? MIN_Y;
  if (y === MIN_Y) return 'bedrock';
  if (y <= top - 3) return 'stone';
  if (y < top) return 'dirt';
  if (y === top) return top < water ? 'gravel' : 'grass_block';
  return y <= water ? 'water' : 'air';
}

/** The snapshot, in the shape that `ae fetch snapshot` writes. */
export function worksWorld({ pond = false } = {}) {
  const properties = { grass_block: { snowy: 'false' }, water: { level: '0' } };
  const chunks = [];
  for (let cz = 0; cz < CHUNKS.z; cz++)
    for (let cx = 0; cx < CHUNKS.x; cx++) {
      // The engine wants a palette in the order its blocks first appear, with none unused.
      const names = [];
      const runs = [];
      for (let y = MIN_Y; y < MIN_Y + HEIGHT; y++)
        for (let z = 0; z < 16; z++)
          for (let x = 0; x < 16; x++) {
            const name = block(cx * 16 + x, y, cz * 16 + z, pond);
            if (!names.includes(name)) names.push(name);
            const here = names.indexOf(name);
            if (runs.at(-2) === here) runs[runs.length - 1]++;
            else runs.push(here, 1);
          }
      const palette = names.map((name) => ({ block: `minecraft:${name}`, properties: properties[name] ?? {} }));
      chunks.push({ chunk: [cx, cz], status: 'ok', palette, runs, biomes: { palette: ['minecraft:plains'], runs: [0, HEIGHT * 4] } });
    }
  return { dimension: 'minecraft:overworld', tick: 1000, min_y: MIN_Y, height: HEIGHT, box: { cx: 0, cz: 0, count_x: CHUNKS.x, count_z: CHUNKS.z }, chunks };
}
