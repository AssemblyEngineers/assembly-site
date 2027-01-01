/**
 * Turns a planned example into what the pages show of it:
 *
 *   src/data/plans/<name>.json  the blocks of the plan and of the world around
 *                               it, for src/scripts/plan-viewer-scene.ts
 *   src/data/plans/<name>.webp  the first picture, for before the viewer runs
 *
 * The world is cut to a box around the plan. A tree that stands in the box is
 * kept whole, even where it leans out, and one that stands outside is left
 * out. Blocks nobody could ever see lose their identity.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { exampleFiles, exampleSource } from '../src/lib/example-files.mjs';
import { EMPTY, look } from './blocks.mjs';

const root = resolve(import.meta.dirname, '..');
const folder = join(root, 'src/data/plans');
const KEPT = -1;
const CONTESTED = -2;
const CORNERS = { northwest: [-1, -1], northeast: [1, -1], southeast: [1, 1], southwest: [-1, 1] };

/** Numbers block states by how they look, so states that look alike share one. Air is 0. */
class Palette {
  looks = [{ name: 'Air', colors: [] }];
  known = new Map();

  number(content) {
    if (EMPTY.has(content.block)) return 0;
    const key = JSON.stringify([content.block, Object.entries(content.properties ?? {}).sort()]);
    if (this.known.has(key)) return this.known.get(key);
    const found = look(content);
    if (!found) throw new Error(`The plan viewer has no colour for ${content.block}. Add it to scripts/blocks.mjs`);
    const words = content.block.replace(/^.*:/, '').replaceAll('_', ' ');
    const entry = { name: words[0].toUpperCase() + words.slice(1), ...found };
    const text = JSON.stringify(entry);
    let number = this.looks.findIndex((other) => JSON.stringify(other) === text);
    if (number < 0) number = this.looks.push(entry) - 1;
    this.known.set(key, number);
    return number;
  }
}

/** Reads blocks of a snapshot by position. */
function reader(snapshot) {
  const chunks = new Map();
  for (const { chunk, palette, runs } of snapshot.chunks) {
    const states = new Uint16Array(256 * snapshot.height);
    for (let i = 0, at = 0; i < runs.length; i += 2) states.fill(runs[i], at, (at += runs[i + 1]));
    chunks.set(chunk.join(), { palette, states });
  }
  return (x, y, z) => {
    const chunk = chunks.get(`${x >> 4},${z >> 4}`);
    const level = y - snapshot.min_y;
    if (!chunk || level < 0 || level >= snapshot.height) return undefined;
    return chunk.palette[chunk.states[(x & 15) + 16 * ((z & 15) + 16 * level)]];
  };
}

const isTrunk = (content) => /_(log|wood|stem|hyphae)$/.test(content?.block ?? '');
const isLeaf = (content) => /_leaves$/.test(content?.block ?? '');
const isPlant = (content) => /(leaves|log|wood|grass|fern|flower|tulip|petals|vine|dandelion|poppy|daisy|bluet|cornflower|allium|orchid|snow|cane|bamboo|bush|sapling)$/.test(content.block);

const REACH = 7;

/** Says of a block whether it belongs to a tree, and whether that tree stands in the box. */
function trees(read, low, high, touched) {
  const inside = (p) => p[0] >= low[0] && p[0] <= high[0] && p[2] >= low[2] && p[2] <= high[2];
  const tree = new Map();
  const cut = new Set();
  const queue = [];
  // Every trunk near the box, numbered by the blocks that join it.
  let count = 0;
  for (let y = low[1]; y <= high[1] + REACH; y++)
    for (let z = low[2] - REACH; z <= high[2] + REACH; z++)
      for (let x = low[0] - REACH; x <= high[0] + REACH; x++) {
        if (tree.has(`${x},${y},${z}`) || !isTrunk(read(x, y, z))) continue;
        const id = count++;
        const open = [[x, y, z]];
        tree.set(`${x},${y},${z}`, id);
        while (open.length) {
          const p = open.pop();
          queue.push([p, id, 0]);
          for (let dy = -1; dy <= 1; dy++)
            for (let dz = -1; dz <= 1; dz++)
              for (let dx = -1; dx <= 1; dx++) {
                const q = [p[0] + dx, p[1] + dy, p[2] + dz];
                if (tree.has(q.join()) || !isTrunk(read(...q))) continue;
                tree.set(q.join(), id);
                open.push(q);
              }
        }
      }
  // Leaves belong to the nearest trunk.
  for (let i = 0; i < queue.length; i++) {
    const [p, id, far] = queue[i];
    if (!far && !inside(p)) cut.add(id);
    if (far === REACH) continue;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const q = [p[0] + dx, p[1] + dy, p[2] + dz];
      if (tree.has(q.join()) || !isLeaf(read(...q))) continue;
      tree.set(q.join(), id);
      queue.push([q, id, far + 1]);
    }
  }
  // A tree that the plan changes stays, wherever it stands.
  for (const [at, id] of tree) if (touched.has(at)) cut.delete(id);
  return (x, y, z) => {
    const id = tree.get(`${x},${y},${z}`);
    if (id === undefined) return isLeaf(read(x, y, z)) ? 'outside' : undefined;
    return cut.has(id) ? 'outside' : 'inside';
  };
}

/** Opposite corners of the bounds of a site with nothing planned. Their height comes from the ground. */
function bounds(name) {
  const site = exampleFiles(name).find(({ path }) => path === 'site.ae').content.toString('utf8');
  const [low, high] = ['min', 'max'].map((end) => new RegExp(`bounds\\b[^#]*?\\b${end}\\s*=\\s*\\[([^\\]]*)\\]`).exec(site)[1].split(',').map(Number));
  // At most this much of a wide site, around its middle.
  const near = [0, 2].map((axis) => [Math.max(low[axis], Math.round((low[axis] + high[axis]) / 2) - 20), Math.min(high[axis], Math.round((low[axis] + high[axis]) / 2) + 20)]);
  return [0, 1].map((end) => [near[0][end], end ? -Infinity : Infinity, near[1][end]]);
}

/** Finds the box, the blocks in it, and the side to look from. */
function describe({ name, example, findings, cells, snapshot }) {
  const world = JSON.parse(readFileSync(snapshot, 'utf8'));
  const read = reader(world);
  const ends = cells.length ? cells.map(({ at }) => at) : bounds(name);
  const reach = (axis, pick) => ends.reduce((best, at) => pick(best, at[axis]), ends[0][axis]);
  const low = [0, 1, 2].map((axis) => reach(axis, Math.min));
  const high = [0, 1, 2].map((axis) => reach(axis, Math.max));
  const wide = Math.max(high[0] - low[0], high[2] - low[2]) + 1;
  const margin = Math.max(3, Math.min(11, Math.round(wide * 0.26)));
  const { cx, cz, count_x, count_z } = world.box;
  if (!cells.length) [low[1], high[1]] = [Infinity, -Infinity];
  const planHigh = high.slice();
  low[0] = Math.max(cx * 16, low[0] - margin);
  low[2] = Math.max(cz * 16, low[2] - margin);
  high[0] = Math.min((cx + count_x) * 16 - 1, high[0] + margin);
  high[2] = Math.min((cz + count_z) * 16 - 1, high[2] + margin);

  // The top of the ground in each column, below any trees and plants.
  const ground = (x, z) => {
    let y = world.min_y + world.height - 1;
    while (y > world.min_y && (EMPTY.has(read(x, y, z).block) || isPlant(read(x, y, z)))) y--;
    return y;
  };
  const floor = (x, z) => {
    let y = ground(x, z);
    while (y > world.min_y && read(x, y, z).block === 'minecraft:water') y--;
    return y;
  };
  let highest = -Infinity;
  const lean = [0, 0];
  const mid = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2];
  let columns = 0;
  for (let z = low[2]; z <= high[2]; z++)
    for (let x = low[0]; x <= high[0]; x++) {
      const top = ground(x, z);
      low[1] = Math.min(low[1], floor(x, z));
      highest = Math.max(highest, top);
      lean[0] += ((x - mid[0]) / (high[0] - low[0] + 1)) * top;
      lean[1] += ((z - mid[1]) / (high[2] - low[2] + 1)) * top;
      columns++;
    }
  low[1] = Math.max(world.min_y, low[1] - 1);
  high[1] = Math.max(planHigh[1], highest) + 14;
  const downhill = (slope, otherwise) => (Math.abs(slope / columns) < 0.04 ? otherwise : -Math.sign(slope));
  const corner = [downhill(lean[0], 1), downhill(lean[1], 1)];
  const from = example.from ?? Object.keys(CORNERS).find((name) => String(CORNERS[name]) === String(corner));
  if (!CORNERS[from]) throw new Error(`There is no corner named ${from}`);

  const touched = new Set(cells.map(({ at }) => at.join()));
  const tree = trees(read, low, high, touched);
  // The box of the ground, within a wider one that leaves room for branches.
  const cut = [low.slice(), high.slice()];
  for (const axis of [0, 2]) {
    low[axis] -= REACH;
    high[axis] += REACH;
  }
  const onGround = (x, z) => x >= cut[0][0] && x <= cut[1][0] && z >= cut[0][2] && z <= cut[1][2];
  const size = [0, 1, 2].map((axis) => high[axis] - low[axis] + 1);
  const palette = new Palette();
  const total = size[0] * size[1] * size[2];
  const before = new Array(total);
  const index = ([x, y, z]) => x - low[0] + size[0] * (z - low[2] + size[2] * (y - low[1]));
  const each = (visit) => {
    for (let y = low[1], i = 0; y <= high[1]; y++) for (let z = low[2]; z <= high[2]; z++) for (let x = low[0]; x <= high[0]; x++, i++) visit([x, y, z], i);
  };
  each((at, i) => {
    const part = tree(...at);
    before[i] = part === 'inside' || (!part && onGround(at[0], at[2])) ? palette.number(read(...at)) : 0;
  });

  const after = before.slice();
  const owners = [];
  const changes = new Array(total);
  const counts = { placed: 0, cleared: 0, kept: 0, conflicts: 0 };
  const kinds = { write: 'placed', clear: 'cleared', confirm: 'kept', conflict: 'conflicts' };
  for (const cell of cells) {
    // The plan has full names, such as teahouse.roof. The source beside it has the short ones.
    const names = (cell.elements ?? (cell.owner ? [cell.owner.element, ...(cell.co_owners ?? [])] : [])).map((name) => name.split('.').at(-1));
    let owner = names.length ? owners.findIndex((other) => String(other) === String(names)) + 1 : 0;
    if (names.length && !owner) owner = owners.push(names);
    const state = cell.kind === 'write' ? palette.number(cell.to) : { clear: 0, confirm: KEPT, conflict: CONTESTED }[cell.kind];
    // A block nobody agrees on still has to be drawn as something.
    if (cell.kind === 'conflict' && !before[index(cell.at)]) before[index(cell.at)] = after[index(cell.at)] = palette.number({ block: 'minecraft:stone' });
    if (state >= 0) after[index(cell.at)] = state;
    changes[index(cell.at)] = [state, owner];
    counts[kinds[cell.kind]]++;
  }

  // A block with whole blocks on every side at all times can't be seen, so it takes the state before it, which packs smaller.
  const whole = palette.looks.map(({ colors, boxes, clear, water }) => colors.length > 0 && !boxes && !clear && !water);
  const shut = (at, axis, step) => {
    const next = at.slice();
    next[axis] += step;
    if (next[axis] < low[axis]) return axis === 1;
    if (next[axis] > high[axis]) return false;
    const i = index(next);
    return !changes[i] && whole[before[i]] && whole[after[i]];
  };
  const seen = before.slice();
  each((at, i) => {
    if (i && !changes[i] && whole[before[i]] && whole[seen[i - 1]] && [0, 1, 2].every((axis) => shut(at, axis, -1) && shut(at, axis, 1))) seen[i] = seen[i - 1];
  });

  // Empty layers at the top go.
  const layer = size[0] * size[2];
  while (size[1] > 1 && !seen.slice(layer * (size[1] - 1), layer * size[1]).some(Boolean) && planHigh[1] < low[1] + size[1] - 1) {
    size[1]--;
    seen.length = layer * size[1];
  }
  const runs = [];
  for (const state of seen) {
    if (runs.length && runs.at(-2) === state) runs[runs.length - 1]++;
    else runs.push(state, 1);
  }
  const edits = [];
  let last = 0;
  for (let i = 0; i < seen.length; i++) {
    if (!changes[i]) continue;
    const [state, owner] = changes[i];
    if (last === i && edits.length && edits.at(-2) === state && edits.at(-1) === owner) edits[edits.length - 3]++;
    else edits.push(i - last, 1, state, owner);
    last = i + 1;
  }
  const box = [cut[0][0] - low[0], cut[0][2] - low[2], cut[1][0] - low[0] + 1, cut[1][2] - low[2] + 1];
  return { origin: low, size, ground: box, from, counts, findings: [...new Set(findings.map(({ code }) => code))].sort(), palette: palette.looks, owners, world: runs, plan: edits };
}

/** Draws the first picture with the viewer's own code, in a browser with nothing else in it. */
async function picture(data) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    const broken = [];
    page.on('pageerror', (error) => broken.push(error.message));
    await page.route('http://viewer.test/**', (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
      return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(readFileSync(join(root, 'src/scripts', file), 'utf8')) });
    });
    await page.goto('http://viewer.test/');
    const url = await page.evaluate(async (data) => {
      const { Scene } = await import('http://viewer.test/plan-viewer-scene.ts');
      const { Renderer, FRAME, START_TILT, home, startTurn } = await import('http://viewer.test/plan-viewer-gl.ts');
      const scene = new Scene(data);
      const renderer = Renderer.create();
      const planned = data.counts.conflicts > 0;
      const camera = { turn: startTurn(data), tilt: START_TILT, zoom: 1, target: home(scene) };
      const width = 1200;
      renderer.draw(scene, { view: planned ? 'planned' : 'after', camera, built: 1, ochre: planned ? 1 : 0, focus: 0, lit: new Set() }, width, width / FRAME);
      const canvas = Object.assign(document.createElement('canvas'), { width, height: width / FRAME });
      canvas.getContext('2d').drawImage(renderer.canvas, 0, 0);
      return canvas.toDataURL('image/webp', 0.9);
    }, data);
    if (broken.length) throw new Error(broken.join('\n'));
    return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  } finally {
    await browser.close();
  }
}

export async function exportPlan(planned) {
  const { name } = planned;
  const data = { source: exampleSource(name), ...describe(planned) };
  const image = await picture(data);
  mkdirSync(folder, { recursive: true });
  const text = `${JSON.stringify(data)}\n`;
  writeFileSync(join(folder, `${name}.json`), text);
  writeFileSync(join(folder, `${name}.webp`), image);
  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
  return `${data.size.join('x')} blocks from the ${data.from}, ${kb(text.length)} (${kb(gzipSync(text).length)} gzipped), picture ${kb(image.length)}`;
}
