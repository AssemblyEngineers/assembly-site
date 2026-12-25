/**
 * An exported plan as blocks in memory: what the world holds before and after,
 * the triangles that show it, and which block a ray meets.
 *
 * scripts/examples.mjs writes the data and also runs this file, through Node's
 * own type stripping, so keep to types that can simply be removed.
 */

/** How one block state is drawn. scripts/blocks.mjs explains each field. */
export interface Look {
  name: string;
  colors: string[];
  boxes?: number[][];
  rim?: string;
  clear?: boolean;
  water?: boolean;
  wet?: boolean;
}

export interface PlanData {
  /** A hash of the design files, to notice when they have moved on. */
  source: string;
  /** The world position of the first block, and how many blocks there are each way. */
  origin: number[];
  size: number[];
  /** The part of the box that has ground, as [x0, z0, x1, z1]. Branches can lean out of it. */
  ground: number[];
  /** The corner the camera starts from. */
  from: 'northwest' | 'northeast' | 'southeast' | 'southwest';
  counts: { placed: number; cleared: number; kept: number; conflicts: number };
  findings: string[];
  /** Block states. Number 0 is air. */
  palette: Look[];
  /** The elements that own a block. More than one means that they conflict. */
  owners: string[][];
  /** Runs of [state, count], along x, then z, then y. */
  world: number[];
  /** Runs of [blocks skipped, count, state, owner], in the same order. The state is 0 for a cleared block. Owner 0 is nobody. */
  plan: number[];
}

/** What the plan does to a block. */
export const WRITE = 1;
export const CLEAR = 2;
export const KEEP = 3;
export const CONFLICT = 4;
/** In place of a state, for a block an element adopts and for one that elements fight over. */
export const KEPT = -1;
export const CONTESTED = -2;

export interface Range {
  first: number;
  count: number;
}
export interface Mesh {
  vertices: ArrayBuffer;
  indices: Uint32Array;
  world: Range;
  plan: Range;
  water: Range;
  clear: Range;
}
export interface Hit {
  at: [number, number, number];
  state: number;
  kind: number;
  owner: number;
}

/** Bytes for each corner: position in sixteenths, owner, colour, light, place on the face, edges, normal, kind. */
export const STRIDE = 20;

const FULL = [[0, 0, 0, 16, 16, 16, 0]];
// For each way a face can point: its direction, and the two axes along it.
const FACES = [
  { n: [0, 1, 0], axis: 1, u: 0, v: 2 },
  { n: [0, -1, 0], axis: 1, u: 0, v: 2 },
  { n: [0, 0, -1], axis: 2, u: 0, v: 1 },
  { n: [0, 0, 1], axis: 2, u: 0, v: 1 },
  { n: [-1, 0, 0], axis: 0, u: 2, v: 1 },
  { n: [1, 0, 0], axis: 0, u: 2, v: 1 },
];
// Rays over a dome, for how much sky a spot sees: the way along the normal, then along the face.
const DOME: number[][] = [];
for (let i = 0; i < 14; i++) {
  const up = Math.sqrt((i + 0.5) / 14);
  const round = i * 2.39996;
  DOME.push([up, Math.cos(round) * Math.sqrt(1 - up * up), Math.sin(round) * Math.sqrt(1 - up * up)]);
}
const REACH = 9;

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

export class Scene {
  readonly data: PlanData;
  readonly before: Uint16Array;
  readonly after: Uint16Array;
  /** The world with everything the plan touches taken away, to build upon. */
  readonly base: Uint16Array;
  readonly kind: Uint8Array;
  readonly owner: Uint16Array;
  /** The corners of what the plan changes. */
  readonly low = [Infinity, Infinity, Infinity];
  readonly high = [0, 0, 0];
  private readonly solid: Uint8Array;
  private readonly shade: Float32Array;
  private readonly watery: Uint8Array;
  private readonly boxes: number[][][];
  private readonly tints: number[][][];

  constructor(data: PlanData) {
    this.data = data;
    const [sx, sy, sz] = data.size;
    const cells = sx * sy * sz;
    this.before = new Uint16Array(cells);
    this.kind = new Uint8Array(cells);
    this.owner = new Uint16Array(cells);
    let at = 0;
    for (let i = 0; i < data.world.length; i += 2) {
      this.before.fill(data.world[i], at, at + data.world[i + 1]);
      at += data.world[i + 1];
    }
    this.after = this.before.slice();
    this.base = this.before.slice();
    at = 0;
    for (let i = 0; i < data.plan.length; i += 4) {
      const [skip, count, state, owner] = data.plan.slice(i, i + 4);
      at += skip;
      for (const end = at + count; at < end; at++) {
        this.owner[at] = owner;
        this.kind[at] = state === KEPT ? KEEP : state === CONTESTED ? CONFLICT : state === 0 ? CLEAR : WRITE;
        if (state >= 0) {
          this.after[at] = state;
          this.base[at] = 0;
        }
        const spot = [at % sx, Math.floor(at / sx / sz), Math.floor(at / sx) % sz];
        spot.forEach((value, axis) => {
          this.low[axis] = Math.min(this.low[axis], value);
          this.high[axis] = Math.max(this.high[axis], value + 1);
        });
      }
    }
    if (this.high[0] === 0) data.size.forEach((value, axis) => ((this.low[axis] = 0), (this.high[axis] = value)));

    this.solid = Uint8Array.from(data.palette, ({ boxes, clear, water, colors }) => Number(!boxes && !clear && !water && colors.length > 0));
    this.watery = Uint8Array.from(data.palette, ({ water, wet }) => Number(!!(water || wet)));
    this.boxes = data.palette.map(({ boxes }) => boxes ?? FULL);
    this.tints = data.palette.map(({ colors }) => colors.map(rgb));
    // How much light a block keeps from its neighbours.
    this.shade = Float32Array.from(data.palette, ({ boxes, clear, water, colors }) => {
      if (clear || water || !colors.length) return 0;
      const filled = (boxes ?? FULL).reduce((sum, [x0, y0, z0, x1, y1, z1]) => sum + ((x1 - x0) * (y1 - y0) * (z1 - z0)) / 4096, 0);
      return filled > 0.35 ? Math.min(1, filled) : 0;
    });
  }

  index(x: number, y: number, z: number): number {
    const [sx, sy, sz] = this.data.size;
    return x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? -1 : x + sx * (z + sz * y);
  }

  /** The owners that a name stands for: its own, and any conflict it takes part in. */
  ownersOf(element: string): number[] {
    return this.data.owners.flatMap((names, i) => (names.includes(element) ? [i + 1] : []));
  }

  /**
   * The triangles that show one of the grids. Those of the blocks a plan owns
   * are apart from the rest. Loose layers can part, so they show where they meet.
   */
  mesh(grid: Uint16Array, loose = false): Mesh {
    const { palette, size } = this.data;
    const [sx, sy, sz] = size;
    const [west, north, east, south] = this.data.ground;
    const cuts = [west, 0, north, east, 0, south];
    const lists = { world: new Corners(), plan: new Corners(), water: new Corners(), clear: new Corners() };
    const sky = new Map<number, number>();
    const state = (x: number, y: number, z: number) => {
      const at = this.index(x, y, z);
      return at < 0 ? 0 : grid[at];
    };
    const shade = (x: number, y: number, z: number) => this.shade[state(x, y, z)];

    /** How open to the sky a corner is, from 0 to 1. */
    const openness = (p: number[], side: number) => {
      const key = (((p[0] * 2) | 0) + 2048 * ((p[1] * 2) | 0)) * 2048 * 8 + ((p[2] * 2) | 0) * 8 + side;
      const known = sky.get(key);
      if (known !== undefined) return known;
      const { n, axis, u, v } = FACES[side];
      let seen = 0;
      for (const [up, a, b] of DOME) {
        const way = [0, 0, 0];
        way[axis] = up * n[axis];
        way[u] = a;
        way[v] = b;
        way[1] = Math.max(way[1], -0.25);
        let light = 1;
        for (let step = 0.6; step < REACH; step += 1.1) {
          const block = shade(Math.floor(p[0] + n[0] * 0.05 + way[0] * step), Math.floor(p[1] + n[1] * 0.05 + way[1] * step), Math.floor(p[2] + n[2] * 0.05 + way[2] * step));
          if (block > 0.4) {
            light = 0.75 * (step / REACH);
            break;
          }
        }
        seen += light;
      }
      const value = seen / DOME.length;
      sky.set(key, value);
      return value;
    };

    const face = (list: Corners, cell: number[], box: number[], side: number, color: number[], at: number, kind: number, whole: boolean) => {
      const { n, axis, u, v } = FACES[side];
      const flat = n[axis] > 0 ? box[axis + 3] : box[axis];
      const here = grid[at];
      let edges = 0;
      const ends = [box[u], box[u + 3], box[v], box[v + 3]];
      ends.forEach((end, i) => {
        const along = i < 2 ? u : v;
        const step = i % 2 ? 1 : -1;
        if (end !== (i % 2 ? 16 : 0)) edges |= 1 << i;
        else {
          const next = cell.slice();
          next[along] += step;
          const beside = state(next[0], next[1], next[2]);
          if (whole ? !this.solid[beside] : beside !== here) edges |= 1 << i;
        }
      });
      // Where the ground was cut, it's drawn darker.
      if (axis !== 1 && whole && cell[axis] === (n[axis] < 0 ? cuts[axis] : cuts[axis + 3] - 1)) edges |= 16;
      const corners = [
        [box[u], box[v]],
        [box[u + 3], box[v]],
        [box[u + 3], box[v + 3]],
        [box[u], box[v + 3]],
      ];
      const light: number[] = [];
      for (const [a, b] of corners) {
        const p = [0, 0, 0];
        p[axis] = cell[axis] + flat / 16;
        p[u] = cell[u] + a / 16;
        p[v] = cell[v] + b / 16;
        let near = 0;
        if (whole) {
          const q = [cell[0] + n[0], cell[1] + n[1], cell[2] + n[2]];
          const du = a ? 1 : -1;
          const dv = b ? 1 : -1;
          q[u] += du;
          const one = shade(q[0], q[1], q[2]);
          q[v] += dv;
          const both = shade(q[0], q[1], q[2]);
          q[u] -= du;
          const two = shade(q[0], q[1], q[2]);
          near = (one + two + Math.max(both, one * two)) / 3;
        }
        light.push((1 - 0.42 * near) * (0.3 + 0.7 * openness(p, side)));
      }
      const first = list.count;
      corners.forEach(([a, b], i) => {
        const p = [0, 0, 0];
        p[axis] = cell[axis] * 16 + flat;
        p[u] = cell[u] * 16 + a;
        p[v] = cell[v] * 16 + b;
        list.corner(p, this.owner[at], color, light[i], a, b, edges, side, kind, cell[1]);
      });
      // Split along the diagonal that keeps the shading smooth, and wind so that the front faces out.
      const turn = light[0] + light[2] < light[1] + light[3] ? 1 : 0;
      const order = [0, 1, 2, 0, 2, 3].map((i) => first + ((i + turn) % 4));
      const outward = side === 1 || side === 3 || side === 4 ? order : order.reverse();
      list.indices.push(...outward);
    };

    for (let y = 0, at = 0; y < sy; y++)
      for (let z = 0; z < sz; z++)
        for (let x = 0; x < sx; x++, at++) {
          const here = grid[at];
          const kind = this.kind[at];
          if (!here) continue;
          const look = palette[here];
          const cell = [x, y, z];
          const mine = kind === WRITE || kind === KEEP || kind === CONFLICT;
          // A shade of its own for each block, so a wide floor isn't one flat patch.
          const vary = 1 + (((Math.imul(x * 73856093 ^ y * 19349663 ^ z * 83492791, 2654435761) >>> 24) / 255) * 2 - 1) * 0.035;
          const tint = (color: number[]) => color.map((part) => Math.min(255, part * vary));
          if (this.watery[here]) {
            const top = this.watery[state(x, y + 1, z)] ? 16 : 14;
            const color = look.water ? this.tints[here][0] : [63, 127, 208];
            for (let side = 0; side < 6; side++) {
              const { n } = FACES[side];
              const beside = state(x + n[0], y + n[1], z + n[2]);
              if (this.watery[beside] || this.solid[beside] || (side === 1 && y === 0)) continue;
              face(lists.water, cell, [0, 0, 0, 16, top, 16], side, color, at, kind, false);
            }
            if (look.water) continue;
          }
          const whole = this.solid[here] === 1;
          const list = look.clear ? lists.clear : mine ? lists.plan : lists.world;
          for (const box of this.boxes[here])
            for (let side = 0; side < 6; side++) {
              const { n, axis } = FACES[side];
              const flush = n[axis] > 0 ? box[axis + 3] === 16 : box[axis] === 0;
              if (flush) {
                if (side === 1 && y === 0) continue;
                const beside = state(x + n[0], y + n[1], z + n[2]);
                const parts = loose && side < 2 && kind === WRITE && this.kind[this.index(x, y + n[1], z)] === WRITE;
                if ((this.solid[beside] && !parts) || (look.clear && beside === here)) continue;
              }
              const color = tint(this.tints[here][look.boxes ? box[6] : look.colors.length === 6 ? side : 0]);
              if (look.rim && side > 1) {
                face(list, cell, [0, 0, 0, 16, 12, 16], side, color, at, kind, true);
                face(list, cell, [0, 12, 0, 16, 16, 16], side, tint(rgb(look.rim)), at, kind, true);
              } else face(list, cell, box, side, color, at, kind, whole);
            }
        }
    return pack(lists);
  }

  /** The blocks that go away, drawn as if they were still there. */
  ghosts(): Mesh {
    const [sx, sy, sz] = this.data.size;
    const lists = { world: new Corners(), plan: new Corners(), water: new Corners(), clear: new Corners() };
    for (let y = 0, at = 0; y < sy; y++)
      for (let z = 0; z < sz; z++)
        for (let x = 0; x < sx; x++, at++) {
          if (this.kind[at] !== CLEAR) continue;
          FACES.forEach(({ n, axis, u, v }, side) => {
            const next = this.index(x + n[0], y + n[1], z + n[2]);
            if (next >= 0 && (this.kind[next] === CLEAR || this.solid[this.after[next]])) return;
            const list = lists.clear;
            const first = list.count;
            const cell = [x, y, z];
            [[0, 0], [16, 0], [16, 16], [0, 16]].forEach(([a, b]) => {
              const p = [0, 0, 0];
              p[axis] = cell[axis] * 16 + (n[axis] > 0 ? 16 : 0);
              p[u] = cell[u] * 16 + a;
              p[v] = cell[v] * 16 + b;
              list.corner(p, this.owner[at], [255, 107, 74], 1, a, b, 15, side, CLEAR, y);
            });
            const order = [0, 1, 2, 0, 2, 3].map((i) => first + i);
            list.indices.push(...(side === 1 || side === 3 || side === 4 ? order : order.reverse()));
          });
        }
    return pack(lists);
  }

  /** The first block along a ray, through the shape of each block it passes. */
  trace(from: number[], way: number[], grid: Uint16Array, removed: boolean): Hit | undefined {
    const size = this.data.size;
    let near = 0;
    let far = Infinity;
    for (let axis = 0; axis < 3; axis++) {
      const a = (0 - from[axis]) / way[axis];
      const b = (size[axis] - from[axis]) / way[axis];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (!(near < far)) return undefined;
    const cell = from.map((value, axis) => Math.min(size[axis] - 1, Math.max(0, Math.floor(value + way[axis] * (near + 1e-4)))));
    for (let guard = 0; guard < size[0] + size[1] + size[2] + 3; guard++) {
      const at = this.index(cell[0], cell[1], cell[2]);
      if (at < 0) return undefined;
      const state = grid[at];
      const kind = this.kind[at];
      if (removed && kind === CLEAR) return { at: [cell[0], cell[1], cell[2]], state: this.before[at], kind, owner: this.owner[at] };
      if (state && !this.data.palette[state].water && this.boxes[state].some((box) => meets(from, way, cell, box)))
        return { at: [cell[0], cell[1], cell[2]], state, kind, owner: this.owner[at] };
      let best = 0;
      let soonest = Infinity;
      for (let axis = 0; axis < 3; axis++) {
        const when = way[axis] === 0 ? Infinity : (cell[axis] + (way[axis] > 0 ? 1 : 0) - from[axis]) / way[axis];
        if (when < soonest) {
          soonest = when;
          best = axis;
        }
      }
      cell[best] += way[best] > 0 ? 1 : -1;
    }
    return undefined;
  }
}

function meets(from: number[], way: number[], cell: number[], box: number[]): boolean {
  let near = -Infinity;
  let far = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const a = (cell[axis] + box[axis] / 16 - from[axis]) / way[axis];
    const b = (cell[axis] + box[axis + 3] / 16 - from[axis]) / way[axis];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far && far > 0;
}

/** A growing list of the corners of faces. */
class Corners {
  bytes = new DataView(new ArrayBuffer(STRIDE * 1024));
  count = 0;
  indices: number[] = [];

  corner(p: number[], owner: number, color: number[], light: number, u: number, v: number, edges: number, side: number, kind: number, level: number) {
    let at = this.count++ * STRIDE;
    if (at + STRIDE > this.bytes.byteLength) {
      const more = new Uint8Array(this.bytes.byteLength * 2);
      more.set(new Uint8Array(this.bytes.buffer));
      this.bytes = new DataView(more.buffer);
    }
    for (const value of [...p, owner]) {
      this.bytes.setUint16(at, value, true);
      at += 2;
    }
    for (const value of [color[0], color[1], color[2], Math.round(light * 255), u, v, edges, side, kind, Math.min(255, level), 0, 0]) this.bytes.setUint8(at++, value);
  }
}

function pack(lists: Record<'world' | 'plan' | 'water' | 'clear', Corners>): Mesh {
  const all = [lists.world, lists.plan, lists.water, lists.clear];
  const vertices = new Uint8Array(all.reduce((sum, { count }) => sum + count, 0) * STRIDE);
  const indices = new Uint32Array(all.reduce((sum, list) => sum + list.indices.length, 0));
  let corner = 0;
  let index = 0;
  const [world, plan, water, clear] = all.map((list) => {
    vertices.set(new Uint8Array(list.bytes.buffer, 0, list.count * STRIDE), corner * STRIDE);
    const range = { first: index, count: list.indices.length };
    for (const i of list.indices) indices[index++] = i + corner;
    corner += list.count;
    return range;
  });
  return { vertices: vertices.buffer, indices, world, plan, water, clear };
}
