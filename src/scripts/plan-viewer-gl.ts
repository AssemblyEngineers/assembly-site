/**
 * Draws scenes with WebGL. Every viewer on a page shares the one context here:
 * browsers allow only a few. A picture is drawn off screen, then copied to the
 * viewer's own canvas.
 */
import { STRIDE, type Mesh, type PlanData, type Range, type Scene } from './plan-viewer-scene.ts';

export type View = 'before' | 'planned' | 'after';

export interface Camera {
  /** Radians. Turn is measured from north, clockwise. */
  turn: number;
  tilt: number;
  /** 1 fits the whole scene. */
  zoom: number;
  target: number[];
}

export interface Picture {
  view: View;
  camera: Camera;
  /** From 0, the ground alone, to 1, everything in place. */
  built: number;
  /** From 0, block colours, to 1, plan colours. */
  ochre: number;
  /** From 0 to 1, how far the rest fades behind the lit owners. */
  focus: number;
  lit: ReadonlySet<number>;
}

const FIELD = Math.tan((9 * Math.PI) / 180);
/** The shape of the pictures made at export. A viewer of another shape shows at least as much. */
export const FRAME = 4 / 3;
const SHADOW = 2048;
/** How much of the frame a scene fills. */
const WIDE = 0.95;
const TALL = 0.9;

const CORNERS = { northwest: 315, northeast: 45, southeast: 135, southwest: 225 };
export const startTurn = (data: PlanData): number => ((CORNERS[data.from] + 9) * Math.PI) / 180;
export const START_TILT = (33 * Math.PI) / 180;

type Vector = number[];
const add = (a: Vector, b: Vector, by = 1) => a.map((value, i) => value + b[i] * by);
const dot = (a: Vector, b: Vector) => a.reduce((sum, value, i) => sum + value * b[i], 0);

const axes = (turn: number, tilt: number) => ({
  back: [Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), -Math.cos(turn) * Math.cos(tilt)],
  right: [-Math.cos(turn), 0, -Math.sin(turn)],
  up: [-Math.sin(turn) * Math.sin(tilt), Math.cos(tilt), Math.cos(turn) * Math.sin(tilt)],
});

/** Where the camera is and which way its picture runs. */
export function lens(scene: Scene, camera: Camera, aspect: number) {
  const { back, right, up } = axes(camera.turn, camera.tilt);
  const { distance: least, corners, target } = framing(scene);
  // Turned, a long scene can reach past the frame, so the camera backs away as far as that takes.
  const room = corners.reduce((most, corner) => {
    const p = add(corner, target, -1);
    return Math.max(most, dot(p, back) + Math.max(Math.abs(dot(p, right)) / (FIELD * FRAME * WIDE), Math.abs(dot(p, up)) / (FIELD * TALL)));
  }, least);
  const distance = room / camera.zoom;
  // A picture narrower than the frame shows more above and below instead of cutting off the sides.
  const tall = FIELD * Math.max(1, FRAME / aspect);
  return { back, right, up, distance, eye: add(camera.target, back, distance), tall, wide: tall * aspect };
}

const views = new WeakMap<Scene, { target: Vector; distance: number; corners: Vector[] }>();
/** Where to look, and from how far, so that everything just fits the frame from the angle a viewer starts at. */
function framing(scene: Scene) {
  const known = views.get(scene);
  if (known) return known;
  const [sx, sy, sz] = scene.data.size;
  const points: Vector[] = [];
  const tops = new Map<string, number>();
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sx; x++) {
      let y = sy - 1;
      while (y >= 0 && !scene.after[scene.index(x, y, z)] && !scene.before[scene.index(x, y, z)]) y--;
      if (y >= 0) points.push([x + 0.5, y + 1, z + 0.5]);
      tops.set(`${x},${z}`, y + 1);
    }
  const [west, north, east, south] = scene.data.ground;
  for (const x of [west, east]) for (const z of [north, south]) points.push([x, 0, z]);

  const { back, right, up } = axes(startTurn(scene.data), START_TILT);
  let target = [sx / 2, sy / 3, sz / 2];
  let distance = 0;
  // Each round looks at the middle of what the last one saw.
  for (let round = 0; round < 8; round++) {
    const eye = add(target, back, distance || 10 * (sx + sy + sz));
    const ends = [Infinity, -Infinity, Infinity, -Infinity];
    const base = distance || 10 * (sx + sy + sz);
    for (const point of points) {
      const p = add(point, eye, -1);
      const away = -dot(p, back);
      const [x, y] = [dot(p, right) / away, dot(p, up) / away];
      ends[0] = Math.min(ends[0], x);
      ends[1] = Math.max(ends[1], x);
      ends[2] = Math.min(ends[2], y);
      ends[3] = Math.max(ends[3], y);
    }
    target = add(add(target, right, ((ends[0] + ends[1]) / 2) * base), up, ((ends[2] + ends[3]) / 2) * base);
    distance = base * Math.max((ends[1] - ends[0]) / 2 / (FIELD * FRAME * WIDE), (ends[3] - ends[2]) / 2 / (FIELD * TALL));
  }
  // The outline of the ground and of the plan, which is all that has to stay in the frame as it turns.
  const { low, high } = scene;
  const corners = [west, east].flatMap((x) => [north, south].flatMap((z) => [[x, 0, z], [x, Math.min(sy, tops.get(`${x === west ? x : x - 1},${z === north ? z : z - 1}`) ?? 0), z]]));
  for (const x of [low[0], high[0]]) for (const z of [low[2], high[2]]) corners.push([x, high[1], z]);
  const view = { target, distance, corners };
  views.set(scene, view);
  return view;
}

/** The point that a viewer first turns around. */
export const home = (scene: Scene): number[] => framing(scene).target.slice();

/** The ray through a point of the picture, from -1 to 1 each way. */
export function ray(scene: Scene, camera: Camera, aspect: number, x: number, y: number) {
  const { back, right, up, eye, tall, wide } = lens(scene, camera, aspect);
  return { from: eye, way: add(add(add([0, 0, 0], back, -1), right, x * wide), up, y * tall) };
}

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 place;   // position in sixteenths, owner
layout(location=1) in vec4 paint;   // colour, light
layout(location=2) in uvec4 spot;   // u, v, edges, side
layout(location=3) in uvec4 about;  // kind, level
uniform mat4 camera;
uniform mat4 sun;
uniform float built;
uniform float levels;
uniform float lowest;
uniform sampler2D owners;
out vec3 color;
out float light;
out vec2 uv;
out vec4 shadowed;
out float shown;
flat out uint edges;
flat out uint side;
flat out uint kind;
flat out float lit;
const vec3 WAYS[6] = vec3[6](vec3(0,1,0), vec3(0,-1,0), vec3(0,0,-1), vec3(0,0,1), vec3(-1,0,0), vec3(1,0,0));
void main() {
  vec3 at = place.xyz / 16.0;
  shown = 1.0;
  if (about.x == 1u && built < 1.0) {
    // Each layer drops into place a little after the one below it.
    float turn = clamp((float(about.y) - lowest) / max(levels, 1.0), 0.0, 1.0);
    float t = clamp(built * 1.55 - turn * 1.1, 0.0, 0.45) / 0.45;
    float left = 1.0 - t;
    at.y += left * left * left * 7.0;
    shown = smoothstep(0.0, 0.3, t);
  }
  color = pow(paint.rgb / 255.0, vec3(2.2));
  light = paint.a / 255.0;
  uv = vec2(spot.xy) / 16.0;
  edges = spot.z;
  side = spot.w;
  kind = about.x;
  lit = texelFetch(owners, ivec2(int(place.w) & 1023, int(place.w) >> 10), 0).r;
  shadowed = sun * vec4(at + WAYS[spot.w] * 0.07, 1.0);
  gl_Position = camera * vec4(at, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 color;
in float light;
in vec2 uv;
in vec4 shadowed;
in float shown;
flat in uint edges;
flat in uint side;
flat in uint kind;
flat in float lit;
uniform sampler2DShadow shadow;
uniform vec3 toSun;
uniform float ochre;
uniform float focus;
uniform float thick;
uniform int pass;  // 0 solid, 1 water, 2 glass, 3 removed, 4 seen through others
out vec4 result;
const vec3 WAYS[6] = vec3[6](vec3(0,1,0), vec3(0,-1,0), vec3(0,0,-1), vec3(0,0,1), vec3(-1,0,0), vec3(1,0,0));

float near(float gap, float each) { return 1.0 - smoothstep(0.0, 1.0, gap / each / thick); }

void main() {
  // The noise lets a block fade in without sorting anything.
  if (shown < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > shown) discard;
  if (pass == 4 && lit < 0.5) discard;
  vec2 each = max(fwidth(uv), vec2(1e-5));
  float fine = 1.0 - smoothstep(0.1, 0.34, max(each.x, each.y));
  vec4 gaps = vec4(uv.x, 1.0 - uv.x, uv.y, 1.0 - uv.y);
  vec4 lines = vec4(near(gaps.x, each.x), near(gaps.y, each.x), near(gaps.z, each.y), near(gaps.w, each.y));
  vec4 ends = vec4(edges & 1u, (edges >> 1) & 1u, (edges >> 2) & 1u, (edges >> 3) & 1u);
  vec4 worn = vec4(near(gaps.x, each.x * 1.5), near(gaps.y, each.x * 1.5), near(gaps.z, each.y * 1.5), near(gaps.w, each.y * 1.5)) * ends;
  float seam = max(max(lines.x * (1.0 - ends.x), lines.y * (1.0 - ends.y)), max(lines.z * (1.0 - ends.z), lines.w * (1.0 - ends.w)));
  float rim = max(max(worn.x, worn.y), max(worn.z, worn.w));

  vec3 normal = WAYS[side];
  float facing = dot(normal, toSun);
  float sunny = 0.0;
  if (facing > 0.0 && pass != 3) {
    vec3 at = shadowed.xyz * 0.5 + 0.5;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sunny += texture(shadow, vec3(at.xy + vec2(x, y) * 1.1 / ${SHADOW}.0, at.z - 0.0008));
    sunny /= 9.0;
  }
  vec3 paint = color;
  float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
  if (ochre > 0.0) {
    // Planned blocks turn ochre, and keep a little of how light or dark the block is.
    vec3 planned = vec3(0.90, 0.42, 0.040) * (0.72 + 0.55 * sqrt(grey));
    vec3 muted = mix(vec3(0.050, 0.057, 0.066), vec3(0.14, 0.155, 0.17), sqrt(grey)) * (pass == 1 ? 0.8 : 1.0);
    if (pass == 1) muted = vec3(0.035, 0.055, 0.10);
    vec3 other = kind == 1u ? planned : kind == 4u ? vec3(0.86, 0.12, 0.06) : kind == 3u ? mix(muted, planned, 0.35) : muted;
    paint = mix(paint, other, ochre);
  } else if (kind == 4u) paint = vec3(0.86, 0.12, 0.06);

  // Warm sun, cool sky, and a little light back up from the ground.
  vec3 sky = mix(vec3(0.34, 0.33, 0.33), vec3(0.50, 0.56, 0.66), normal.y * 0.5 + 0.5);
  vec3 glow = sky * light * 0.92 + vec3(1.0, 0.94, 0.83) * 0.80 * max(facing, 0.0) * sunny;
  if ((edges & 16u) != 0u) glow *= 0.66;
  vec3 seen = paint * glow;
  seen *= 1.0 - 0.17 * seam * fine;
  seen += paint * rim * fine * 0.26 * (0.35 + 0.65 * light);

  float alpha = 1.0;
  if (pass == 1) alpha = 0.84;
  if (pass == 2) { alpha = 0.26 + 0.6 * rim * fine; seen = seen * 1.15; }
  if (pass == 3) {
    float line = max(rim, max(max(lines.x, lines.y), max(lines.z, lines.w)));
    seen = vec3(1.0, 0.15, 0.075) * (0.62 + 0.3 * normal.y);
    alpha = mix(0.24, 0.85, line * fine) * ochre;
  }
  if (focus > 0.0) {
    if (lit > 0.5) {
      seen = mix(seen, paint * 1.25 + 0.035, 0.5 * focus);
      seen = mix(seen, vec3(1.0, 0.93, 0.80), rim * fine * 0.85 * focus);
    } else {
      float dull = dot(seen, vec3(0.2126, 0.7152, 0.0722));
      seen = mix(seen, mix(vec3(dull), seen, 0.35) * 0.30, focus);
      if (pass == 3) alpha *= 1.0 - 0.6 * focus;
    }
  }
  if (pass == 4) { seen = mix(paint, vec3(1.0, 0.90, 0.72), 0.45); alpha = focus * (0.15 + 0.5 * rim * fine); }
  seen = pow(clamp(seen, 0.0, 1.0), vec3(1.0 / 2.2));
  result = vec4(seen * alpha, alpha);
}`;

const SHADOW_FRAGMENT = `#version 300 es
precision highp float;
in float shown;
void main() { if (shown < 0.6) discard; }`;

interface Loaded {
  array: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  mesh: Pick<Mesh, 'world' | 'plan' | 'water' | 'clear'>;
}
interface Held {
  meshes: Map<string, Loaded>;
  owners?: WebGLTexture;
  lit?: string;
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private main!: WebGLProgram;
  private dark!: WebGLProgram;
  private places!: Map<string, WebGLUniformLocation | null>;
  private shadow!: WebGLTexture;
  private frame!: WebGLFramebuffer;
  private shaded = '';
  private held = new Map<Scene, Held>();
  private numbers = new WeakMap<Scene, number>();
  private scenes = 0;

  /** Runs when the context has come back after the browser took it away. */
  onrestore = () => {};

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    this.start();
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.held.clear();
      this.start();
      this.onrestore();
    });
  }

  /** A renderer, or nothing where WebGL 2 doesn't work. */
  static create(): Renderer | undefined {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
      return gl ? new Renderer(canvas, gl) : undefined;
    } catch {
      return undefined;
    }
  }

  private start() {
    const { gl } = this;
    this.main = this.program(VERTEX, FRAGMENT);
    this.dark = this.program(VERTEX, SHADOW_FRAGMENT);
    this.places = new Map();
    this.shaded = '';
    this.shadow = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shadow);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadow, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private program(vertex: string, fragment: string): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader failed');
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) ?? 'A program failed');
    return program;
  }

  private at(program: WebGLProgram, name: string) {
    const key = `${program === this.main} ${name}`;
    if (!this.places.has(key)) this.places.set(key, this.gl.getUniformLocation(program, name));
    return this.places.get(key)!;
  }

  private load(scene: Scene, name: string): Loaded {
    const held = this.held.get(scene) ?? { meshes: new Map() };
    this.held.set(scene, held);
    const known = held.meshes.get(name);
    if (known) return known;
    const mesh = name === 'ghosts' ? scene.ghosts() : name === 'falling' ? scene.mesh(scene.after, true) : scene.mesh(scene[name as 'before' | 'after' | 'base']);
    const { gl } = this;
    const array = gl.createVertexArray()!;
    gl.bindVertexArray(array);
    const vertices = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const indices = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, STRIDE, 0);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, STRIDE, 8);
    gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, STRIDE, 12);
    gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, STRIDE, 16);
    gl.bindVertexArray(null);
    const { world, plan, water, clear } = mesh;
    const loaded = { array, buffers: [vertices, indices], mesh: { world, plan, water, clear } };
    held.meshes.set(name, loaded);
    return loaded;
  }

  /** Marks which owners are lit, in a texture that the vertex shader reads. */
  private light(scene: Scene, lit: ReadonlySet<number>) {
    const { gl } = this;
    const held = this.held.get(scene)!;
    const key = [...lit].join();
    if (!held.owners) {
      held.owners = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, held.owners);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else if (held.lit === key) {
      gl.bindTexture(gl.TEXTURE_2D, held.owners);
      return;
    } else gl.bindTexture(gl.TEXTURE_2D, held.owners);
    held.lit = key;
    const rows = Math.ceil((scene.data.owners.length + 1) / 1024);
    const marks = new Uint8Array(1024 * rows);
    for (const owner of lit) marks[owner] = 255;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1024, rows, 0, gl.RED, gl.UNSIGNED_BYTE, marks);
  }

  /** Gives back the memory of a scene that nobody is near. */
  release(scene: Scene) {
    const held = this.held.get(scene);
    if (!held) return;
    for (const { array, buffers } of held.meshes.values()) {
      this.gl.deleteVertexArray(array);
      buffers.forEach((buffer) => this.gl.deleteBuffer(buffer));
    }
    if (held.owners) this.gl.deleteTexture(held.owners);
    this.held.delete(scene);
    this.shaded = '';
  }

  /** Draws a picture into the top left of `canvas`. False when there is no context to draw with. */
  draw(scene: Scene, picture: Picture, width: number, height: number): boolean {
    const { gl } = this;
    if (gl.isContextLost()) return false;
    if (this.canvas.width < width || this.canvas.height < height) {
      this.canvas.width = Math.max(this.canvas.width, width);
      this.canvas.height = Math.max(this.canvas.height, height);
    }
    const { view, camera, built, ochre, focus } = picture;
    const moving = view !== 'before' && built < 1;
    // While blocks fall into place, the ground is drawn whole and only the plan's own blocks come from the finished mesh.
    const ground = this.load(scene, view === 'before' ? 'before' : moving ? 'base' : 'after');
    const plan = view === 'before' ? undefined : this.load(scene, moving ? 'falling' : 'after');
    const removed = ochre > 0 && scene.data.counts.cleared && view !== 'before' ? this.load(scene, 'ghosts') : undefined;
    this.light(scene, picture.lit);

    const [sx, sy, sz] = scene.data.size;
    const angle = startTurn(scene.data) + 0.8;
    const { back: toSun, right: sunRight, up: sunUp } = axes(angle, 0.86);
    const radius = Math.hypot(sx, sy, sz) / 2 + 1;
    const middle = [sx / 2, sy / 2, sz / 2];
    const row = (way: Vector) => [...way.map((value) => value / radius), -dot(way, middle) / radius];
    const sun = matrix(row(sunRight), row(sunUp), row(toSun.map((value) => -value)), [0, 0, 0, 1]);

    const { back, right, up, eye, distance, tall, wide } = lens(scene, camera, width / height);
    const near = Math.max(0.5, distance - radius * 2.2);
    const far = distance + radius * 2.2;
    const line = (way: Vector, by: number) => [...way.map((value) => value / by), -dot(way, eye) / by];
    const depth = back.map((value) => -value);
    const forward = [...depth, -dot(depth, eye)];
    const see = matrix(line(right, wide), line(up, tall), forward.map((value, i) => (value * (far + near)) / (far - near) - (i === 3 ? (2 * far * near) / (far - near) : 0)), forward);

    const setup = (program: WebGLProgram, view: Float32Array) => {
      gl.useProgram(program);
      gl.uniformMatrix4fv(this.at(program, 'camera'), false, view);
      gl.uniformMatrix4fv(this.at(program, 'sun'), false, sun);
      gl.uniform1f(this.at(program, 'built'), moving ? built : 1);
      gl.uniform1f(this.at(program, 'lowest'), scene.low[1]);
      gl.uniform1f(this.at(program, 'levels'), scene.high[1] - scene.low[1]);
      gl.uniform1i(this.at(program, 'owners'), 1);
    };
    const draw = ({ array }: Loaded, { first, count }: Range) => {
      if (!count) return;
      gl.bindVertexArray(array);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
    };
    const solids = () => {
      draw(ground, ground.mesh.world);
      draw(plan ?? ground, (plan ?? ground).mesh.plan);
    };

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.held.get(scene)!.owners!);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);

    if (!this.numbers.has(scene)) this.numbers.set(scene, this.scenes++);
    const shade = `${this.numbers.get(scene)} ${view === 'before'} ${moving ? built : 1}`;
    if (this.shaded !== shade) {
      this.shaded = shade;
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      setup(this.dark, sun);
      solids();
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.bindTexture(gl.TEXTURE_2D, this.shadow);
    gl.viewport(0, this.canvas.height - height, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { main } = this;
    setup(main, see);
    gl.uniform1i(this.at(main, 'shadow'), 0);
    gl.uniform3fv(this.at(main, 'toSun'), toSun);
    gl.uniform1f(this.at(main, 'ochre'), ochre);
    gl.uniform1f(this.at(main, 'focus'), focus);
    gl.uniform1f(this.at(main, 'thick'), Math.max(1, Math.min(2, height / 520)));
    const pass = (number: number) => gl.uniform1i(this.at(main, 'pass'), number);
    pass(0);
    solids();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    pass(1);
    draw(ground, ground.mesh.water);
    pass(2);
    gl.depthMask(false);
    draw(ground, ground.mesh.clear);
    if (removed) {
      pass(3);
      gl.depthMask(true);
      draw(removed, removed.mesh.clear);
      gl.depthMask(false);
    }
    if (focus > 0) {
      pass(4);
      gl.depthFunc(gl.GREATER);
      draw(plan ?? ground, (plan ?? ground).mesh.plan);
      gl.depthFunc(gl.LEQUAL);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    return true;
  }
}

/** Four rows, in the order WebGL wants them. */
const matrix = (...rows: Vector[]) => Float32Array.from({ length: 16 }, (_, i) => rows[i % 4][i >> 2]);
