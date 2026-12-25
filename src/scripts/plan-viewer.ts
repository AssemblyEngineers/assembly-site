/**
 * Brings every plan viewer on the page to life: loads its plan when it nears
 * the screen, turns the camera, and ties the blocks to the source beside them.
 */
import { Renderer, START_TILT, home, ray, startTurn, type Camera, type View } from './plan-viewer-gl.ts';
import { CLEAR, CONFLICT, KEEP, Scene, WRITE, type Hit, type PlanData } from './plan-viewer-scene.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const TILTS = [0.14, 1.5];
const ZOOMS = [0.6, 9];
const clamp = (value: number, [low, high]: number[]) => Math.min(high, Math.max(low, value));
/** Moves a value towards another, and lands on it. */
const approach = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
const smooth = (t: number) => t * t * (3 - 2 * t);

let shared: Renderer | null | undefined;
const viewers = new Set<Viewer>();
function renderer() {
  if (shared === undefined) {
    shared = Renderer.create() ?? null;
    if (shared) shared.onrestore = () => viewers.forEach((viewer) => viewer.wake());
  }
  return shared;
}

class Viewer {
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private pen: CanvasRenderingContext2D;
  private elements: HTMLElement[];
  private scene?: Scene;
  private loading = false;
  private near = false;

  private view: View;
  private camera: Camera = { turn: 0, tilt: START_TILT, zoom: 1, target: [0, 0, 0] };
  private goal?: Camera;
  private built = 1;
  private ochre = 0;
  private focus = 0;
  private spin = 0;
  private lit = new Set<number>();
  private frame = 0;
  private last = 0;

  private pointed?: string;
  private keyed?: string;
  private pinned?: string;
  private over?: Hit;
  /** The wheel zooms once someone has clicked in the picture, until they leave it. */
  private entered = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private travelled = 0;
  private settle = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.canvas = root.querySelector('canvas')!;
    this.pen = this.canvas.getContext('2d')!;
    this.elements = [...root.querySelectorAll<HTMLElement>('[data-element]')];
    this.view = root.dataset.view as View;
    this.ochre = Number(this.view === 'planned');
    this.built = Number(this.view !== 'before');
  }

  /** Called as the viewer comes near the screen and as it leaves. */
  async approach(near: boolean) {
    this.near = near;
    if (!near) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      if (this.scene) shared?.release(this.scene);
      return;
    }
    if (this.scene) return this.wake();
    if (this.loading) return;
    this.loading = true;
    try {
      if (!renderer()) throw new Error('This browser has no WebGL 2');
      const answer = await fetch(this.root.dataset.plan!);
      if (!answer.ok) throw new Error(`The plan didn’t load: ${answer.status}`);
      this.scene = new Scene((await answer.json()) as PlanData);
      this.camera = this.start();
      this.fitCanvas();
      if (!this.draw()) throw new Error('WebGL lost its context');
      this.canvas.hidden = false;
      this.root.querySelector<HTMLElement>('.plan-stage img')!.hidden = true;
      this.root.dataset.ready = '';
      this.listen();
      this.describe();
    } catch (error) {
      // The picture and the source stay as they are.
      this.scene = undefined;
      this.root.dataset.still = '';
      console.info(error);
    }
  }

  private start(): Camera {
    return { turn: startTurn(this.scene!.data), tilt: START_TILT, zoom: 1, target: home(this.scene!) };
  }

  /* Drawing */

  private fitCanvas() {
    const { width, height } = this.root.querySelector('.plan-stage')!.getBoundingClientRect();
    const dots = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(width * dots));
    this.canvas.height = Math.max(1, Math.round(height * dots));
  }

  private draw(): boolean {
    const { width, height } = this.canvas;
    const before = this.built === 0 && this.ochre === 0;
    const picture = { view: before ? 'before' : this.ochre > 0 ? 'planned' : 'after', camera: this.camera, built: this.built, ochre: smooth(this.ochre), focus: smooth(this.focus), lit: this.lit } as const;
    if (!shared?.draw(this.scene!, picture, width, height)) return false;
    this.pen.clearRect(0, 0, width, height);
    this.pen.drawImage(shared.canvas, 0, 0, width, height, 0, 0, width, height);
    return true;
  }

  /** Draws again, and goes on until nothing moves. */
  wake() {
    if (this.frame || !this.scene || !this.near) return;
    this.last = 0;
    this.frame = requestAnimationFrame((now) => this.tick(now));
  }

  private tick(now: number) {
    const passed = calm.matches ? 1e4 : this.last ? Math.min(50, now - this.last) : 16;
    this.last = now;
    const goals = { built: Number(this.view !== 'before'), ochre: Number(this.view === 'planned'), focus: Number(this.shown() !== undefined) };
    this.built = approach(this.built, goals.built, passed / (goals.built ? 1500 : 700));
    this.ochre = approach(this.ochre, goals.ochre, passed / 450);
    this.focus = approach(this.focus, goals.focus, passed / 160);
    if (!this.focus) this.lit = new Set();
    if (this.goal) {
      const { camera, goal } = this;
      const part = 1 - Math.exp(-passed / 90);
      const between = (a: number, b: number) => a + (b - a) * part;
      this.camera = { turn: between(camera.turn, goal.turn), tilt: between(camera.tilt, goal.tilt), zoom: between(camera.zoom, goal.zoom), target: camera.target.map((value, i) => between(value, goal.target[i])) };
      if (Math.abs(camera.turn - goal.turn) + Math.abs(camera.tilt - goal.tilt) + Math.abs(camera.zoom - goal.zoom) < 0.002 && camera.target.every((value, i) => Math.abs(value - goal.target[i]) < 0.02)) {
        this.camera = goal;
        this.goal = undefined;
      }
    } else if (this.spin && !this.pointers.size) {
      this.camera.turn += this.spin * passed;
      this.spin *= Math.exp(-passed / 130);
      if (Math.abs(this.spin) < 2e-5 || calm.matches) this.spin = 0;
    }
    this.draw();
    const moving = this.goal || (this.spin && !this.pointers.size) || this.built !== goals.built || this.ochre !== goals.ochre || this.focus !== goals.focus;
    this.frame = moving && this.near ? requestAnimationFrame((next) => this.tick(next)) : 0;
  }

  private show(view: View) {
    // Blocks fall into place only where there were none.
    this.view = view;
    this.root.dataset.view = view;
    for (const button of this.root.querySelectorAll<HTMLElement>('[data-show]')) button.setAttribute('aria-pressed', String(button.dataset.show === view));
    this.over = undefined;
    this.describe();
    this.wake();
  }

  /* The camera */

  private move(change: Partial<Camera>) {
    const camera = { ...(this.goal ?? this.camera), ...change };
    camera.tilt = clamp(camera.tilt, TILTS);
    camera.zoom = clamp(camera.zoom, ZOOMS);
    const { size } = this.scene!.data;
    camera.target = camera.target.map((value, axis) => clamp(value, [0, size[axis]]));
    return camera;
  }
  /** Follows a hand at once. */
  private drag(change: Partial<Camera>) {
    this.camera = this.move(change);
    this.goal = undefined;
    this.wake();
  }
  /** Glides there. */
  private glide(change: Partial<Camera>) {
    this.goal = this.move(change);
    this.spin = 0;
    this.wake();
  }
  /** Moves the picture by a distance on the screen. */
  private slide(x: number, y: number) {
    const { width, height } = this.canvas.getBoundingClientRect();
    const { camera } = this;
    const middle = ray(this.scene!, camera, width / height, 0, 0);
    const there = ray(this.scene!, camera, width / height, (-2 * x) / width, (2 * y) / height);
    const away = Math.hypot(...middle.from.map((value, i) => value - camera.target[i]));
    return camera.target.map((value, i) => value + (there.way[i] - middle.way[i]) * away);
  }

  /* Blocks and their source */

  private shown = () => this.pointed ?? this.keyed ?? this.pinned;

  /** Lights what is pointed at, chosen by keyboard, or pinned, in that order. */
  private light() {
    const name = this.shown();
    if (name) this.lit = new Set(this.scene!.ownersOf(name));
    for (const element of this.elements) {
      element.toggleAttribute('data-lit', element.dataset.element === name);
      this.handle(element)?.setAttribute('aria-pressed', String(element.dataset.element === this.pinned));
    }
    this.describe();
    this.wake();
  }

  /** Brings the source of an element into sight, in its own box only. */
  private reveal(name: string) {
    const element = this.elements.find(({ dataset }) => dataset.element === name);
    if (!element) return;
    const file = element.closest<HTMLElement>('[data-file]')!;
    if (file.hidden) {
      const at = [...this.root.querySelectorAll('[data-file]')].indexOf(file);
      this.root.querySelectorAll<HTMLElement>('.files-tabs button')[at]?.click();
    }
    const box = file.querySelector('pre')!;
    const [inner, outer] = [element.getBoundingClientRect(), box.getBoundingClientRect()];
    if (inner.top < outer.top + 12 || inner.bottom > outer.bottom - 12)
      box.scrollBy({ top: inner.top - outer.top - Math.max(16, (outer.height - inner.height) / 3), behavior: calm.matches ? 'auto' : 'smooth' });
  }

  private handle = (element: HTMLElement) => element.querySelector<HTMLElement>('[data-name]');

  private pin(name?: string) {
    this.pinned = name === this.pinned ? undefined : name;
    this.light();
    if (this.pinned) this.say(this.account(this.pinned));
  }

  /** What an element does, in a few words. */
  private account(name: string): string {
    const scene = this.scene!;
    const owners = new Set(scene.ownersOf(name));
    const blocks = new Map<string, number>();
    const totals = [0, 0, 0, 0, 0];
    scene.owner.forEach((owner, at) => {
      if (!owners.has(owner)) return;
      totals[scene.kind[at]]++;
      if (scene.kind[at] !== WRITE) return;
      const block = scene.data.palette[scene.after[at]].name.toLowerCase();
      blocks.set(block, (blocks.get(block) ?? 0) + 1);
    });
    const count = (number: number) => `${number.toLocaleString('en-US')} block${number === 1 ? '' : 's'}`;
    const [most] = [...blocks].sort((a, b) => b[1] - a[1]);
    return [
      totals[WRITE] && `${count(totals[WRITE])}, ${blocks.size > 1 ? 'mostly ' : ''}${most[0]}`,
      totals[CLEAR] && `removes ${count(totals[CLEAR])}`,
      totals[KEEP] && `keeps ${count(totals[KEEP])}`,
      totals[CONFLICT] && `${count(totals[CONFLICT])} in conflict`,
    ]
      .filter(Boolean)
      .join(', ');
  }

  private say(text: string) {
    const name = this.shown();
    this.root.querySelector('[data-said]')!.textContent = name ? `${name}: ${text}` : text;
  }

  /** Writes the line under the picture. */
  private describe() {
    const note = this.root.querySelector<HTMLElement>('[data-note]')!;
    const help = this.root.querySelector<HTMLElement>('[data-help]')!;
    const name = this.shown();
    const { over } = this;
    const { counts, palette, owners } = this.scene!.data;
    const bold = (text: string) => Object.assign(document.createElement('b'), { textContent: text });
    const swatch = (kind: string) => {
      const mark = document.createElement('i');
      mark.dataset.swatch = kind;
      return mark;
    };
    help.textContent = '';
    if (over) {
      const block = palette[over.state].name;
      const names = over.owner ? owners[over.owner - 1] : [];
      const about = over.kind === CLEAR ? `${block}, removed` : over.kind === CONFLICT ? 'both want this block' : over.kind === KEEP ? `${block}, kept` : names.length || over.kind ? block : `${block}, already there`;
      note.replaceChildren(...names.flatMap((each, i) => [...(i ? [' and '] : []), bold(each)]), names.length ? `  ${about}` : about);
    } else if (name) note.replaceChildren(bold(name), `  ${this.account(name)}`);
    else {
      if (this.view === 'planned') {
        note.replaceChildren(
          ...(counts.placed ? [swatch('placed'), 'Planned'] : []),
          ...(counts.cleared ? [swatch('removed'), 'Removed'] : []),
          ...(counts.conflicts ? [swatch('contested'), 'In conflict'] : []),
        );
      } else note.textContent = this.view === 'before' ? 'The world as it is' : 'blocked' in this.root.dataset ? 'What it would look like' : 'The finished build';
      help.textContent = touch.matches ? 'Swipe to turn, tap a block' : this.entered ? 'Scroll to zoom' : 'Drag to turn, click to zoom';
    }
  }

  private find(event: PointerEvent): Hit | undefined {
    const box = this.canvas.getBoundingClientRect();
    const { from, way } = ray(this.scene!, this.camera, box.width / box.height, ((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    const scene = this.scene!;
    return scene.trace(from, way, this.view === 'before' ? scene.before : scene.after, this.view === 'planned');
  }

  /** The element a block belongs to, except where the block isn't there yet. */
  private owner(hit?: Hit): string | undefined {
    if (!hit?.owner) return undefined;
    return this.scene!.data.owners[hit.owner - 1][0];
  }

  private point(hit?: Hit) {
    const same = hit && this.over ? String(hit.at) === String(this.over.at) : hit === this.over;
    if (same) return;
    this.over = hit;
    const name = this.owner(hit);
    this.canvas.toggleAttribute('data-over', name !== undefined);
    if (name === this.pointed) return this.describe();
    this.pointed = name;
    this.light();
    // The source follows once the pointer rests, so that crossing the picture doesn't flick through files.
    clearTimeout(this.settle);
    if (name) this.settle = window.setTimeout(() => this.reveal(name), 140);
  }

  /* Listening */

  private listen() {
    const { canvas, root, pointers } = this;
    new ResizeObserver(() => {
      this.fitCanvas();
      // A canvas goes blank when its size changes, so it's drawn before the browser paints.
      if (this.near) this.draw();
    }).observe(canvas);

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button === 1) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) this.travelled = 0;
      this.spin = 0;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      const was = pointers.get(event.pointerId);
      if (!was) {
        if (event.pointerType !== 'touch') this.point(this.find(event));
        return;
      }
      const x = event.clientX - was.x;
      const y = event.clientY - was.y;
      this.travelled += Math.abs(x) + Math.abs(y);
      if (this.travelled < 5) return;
      canvas.dataset.held = '';
      const { height } = canvas.getBoundingClientRect();
      const { camera } = this;
      if (pointers.size > 1) {
        const other = [...pointers].find(([id]) => id !== event.pointerId)![1];
        const span = (point: { x: number; y: number }) => Math.max(20, Math.hypot(point.x - other.x, point.y - other.y));
        this.drag({ zoom: (camera.zoom * span({ x: event.clientX, y: event.clientY })) / span(was), target: this.slide(x / 2, y / 2) });
      } else if (event.shiftKey || event.buttons === 2) this.drag({ target: this.slide(x, y) });
      else {
        const turn = (x / height) * 3.2;
        this.spin = calm.matches ? 0 : 0.6 * this.spin + 0.4 * (turn / 16);
        this.drag({ turn: camera.turn + turn, tilt: event.pointerType === 'touch' ? camera.tilt : camera.tilt + (y / height) * 2.6 });
      }
      this.settledAt = event.timeStamp;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    const lift = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return;
      delete canvas.dataset.held;
      if (event.timeStamp - this.settledAt > 60) this.spin = 0;
      if (event.type === 'pointerup' && this.travelled < 5 && event.button === 0) {
        this.entered = event.pointerType !== 'touch';
        const hit = this.find(event);
        const name = this.owner(hit);
        if (event.pointerType === 'touch') {
          // A tap both points and pins, and a tap on the ground lets go.
          this.over = hit;
          this.pinned = name;
          this.light();
          if (name) this.reveal(name);
        } else if (name || this.pinned) this.pin(name);
        else this.describe();
      }
      this.wake();
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'touch') return;
      this.entered = false;
      this.point(undefined);
      this.describe();
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener(
      'wheel',
      (event) => {
        if (!this.entered && !event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const lines = event.deltaMode === 1 ? 24 : 1;
        this.glide({ zoom: (this.goal ?? this.camera).zoom * Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.0022)) });
      },
      { passive: false },
    );
    // Two fingers belong to the picture, and one to the page unless it moves sideways.
    for (const type of ['touchstart', 'touchmove'] as const) canvas.addEventListener(type, (event) => event.touches.length > 1 && event.preventDefault(), { passive: false });

    canvas.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const at = this.goal ?? this.camera;
      const { width } = canvas.getBoundingClientRect();
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      const way = arrows[event.key];
      if (way && event.shiftKey) this.glide({ target: this.slide((-way[0] * width) / 10, (way[1] * width) / 10) });
      else if (way) this.glide({ turn: at.turn - way[0] * 0.26, tilt: at.tilt + way[1] * 0.16 });
      else if (event.key === '+' || event.key === '=') this.glide({ zoom: at.zoom * 1.3 });
      else if (event.key === '-') this.glide({ zoom: at.zoom / 1.3 });
      else if (event.key === '0') this.glide(this.start());
      else return;
      event.preventDefault();
    });

    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.pinned) this.pin(this.pinned);
    });
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-show]')) button.addEventListener('click', () => this.show(button.dataset.show as View));
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-camera]')) {
      const { camera } = button.dataset;
      if (camera === 'full' && !document.fullscreenEnabled) button.hidden = true;
      button.addEventListener('click', () => {
        if (camera === 'full') void (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen());
        else if (camera === 'home') {
          // The short way round.
          const start = this.start();
          const whole = 2 * Math.PI;
          this.glide({ ...start, turn: start.turn + whole * Math.round((this.camera.turn - start.turn) / whole) });
        } else this.glide({ zoom: (this.goal ?? this.camera).zoom * (camera === 'in' ? 1.4 : 1 / 1.4) });
      });
    }
    this.listenToSource();
  }
  private settledAt = 0;

  private listenToSource() {
    for (const element of this.elements) {
      const name = element.dataset.element!;
      element.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        this.pointed = name;
        this.light();
      });
      element.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'touch') return;
        this.pointed = undefined;
        this.light();
      });
      element.addEventListener('click', () => {
        // Someone selecting text to copy isn't asking for this.
        if (!getSelection()?.isCollapsed) return;
        this.over = undefined;
        this.pin(name);
      });
    }
    // The names of the elements in a file are one stop for Tab. The arrows go between them.
    for (const file of this.root.querySelectorAll('[data-file]')) {
      const handles = [...file.querySelectorAll<HTMLElement>('[data-element]')].flatMap((element) => this.handle(element) ?? []);
      handles.forEach((handle, i) => {
        const name = handle.closest<HTMLElement>('[data-element]')!.dataset.element!;
        handle.setAttribute('role', 'button');
        handle.setAttribute('aria-pressed', 'false');
        handle.tabIndex = i ? -1 : 0;
        handle.addEventListener('focus', () => {
          handles.forEach((other) => (other.tabIndex = other === handle ? 0 : -1));
          if (!handle.matches(':focus-visible')) return;
          this.keyed = name;
          this.over = undefined;
          this.light();
          this.say(this.account(name));
        });
        handle.addEventListener('blur', () => {
          this.keyed = undefined;
          this.light();
        });
        handle.addEventListener('keydown', (event) => {
          const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: handles.length - 1 }[event.key];
          if (event.key === 'Enter' || event.key === ' ') this.pin(name);
          else if (next !== undefined) handles[next]?.focus();
          else return;
          event.preventDefault();
        });
      });
    }
  }
}

const found = new Map<Element, Viewer>();
const watch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => found.get(target)!.approach(isIntersecting)), { rootMargin: '600px 0px' });
for (const root of document.querySelectorAll<HTMLElement>('[data-plan]')) {
  const viewer = new Viewer(root);
  viewers.add(viewer);
  found.set(root, viewer);
  watch.observe(root);
}
