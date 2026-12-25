/**
 * Runs the example sites in examples/ through the real engine.
 *
 *   node scripts/examples.mjs [--keep] [--export] [name ...]
 *
 * Each example is a folder of design files with an example.json:
 *   title     what it is called
 *   world     flat, or valley, the made-up lake of film/world.py
 *   pack      true when the site needs the vanilla block pack, for stairs, fences and walls.
 *             The page that shows it has to tell the reader to add the pack.
 *   findings  the codes its plan must report. None when left out.
 *   from      the corner the picture is seen from, such as southeast. Left out,
 *             it is the side where the ground is lowest.
 *
 * AE names the engine's program, or film/local.env does as ENGINE. EARTHWORKS
 * names the Earthworks jar for sites that use it. --keep leaves the planned
 * sites in place and prints where they are.
 *
 * --export also writes what the pages show of each plan to src/data/plans,
 * through scripts/export-plan.mjs. Commit those files: building the site reads
 * them and runs no engine. It needs Playwright's Chromium, for the picture.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { exampleFiles, exampleNames } from '../src/lib/example-files.mjs';
import { exportPlan } from './export-plan.mjs';

const root = resolve(import.meta.dirname, '..');
const local = join(root, 'film/local.env');
const setting = (name) => existsSync(local) && new RegExp(`^${name}=(.*)$`, 'm').exec(readFileSync(local, 'utf8'))?.[1];
const engine = process.env.AE || setting('ENGINE');
if (!engine) throw new Error('Set AE to the ae program of an engine');
const pack = join(dirname(engine), 'packs/vanilla-1.20.1');
const packJar = join(pack, readdirSync(pack).find((file) => file.endsWith('.jar')));

const sorted = (value) =>
  Array.isArray(value)
    ? value.map(sorted)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]))
      : value;

function save(folder, value) {
  const text = JSON.stringify(sorted(value));
  const hash = createHash('sha256').update(text).digest('hex');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${hash}.json`), text);
  return hash;
}

/** Four by four chunks of Minecraft's default flat world, whose grass is at y = -61. */
function flatWorld() {
  const palette = ['bedrock', 'dirt', 'grass_block', 'air'].map((name) => ({
    block: `minecraft:${name}`,
    properties: name === 'grass_block' ? { snowy: 'false' } : {},
  }));
  const chunks = [];
  for (let cz = 0; cz < 4; cz++)
    for (let cx = 0; cx < 4; cx++)
      chunks.push({
        chunk: [cx, cz],
        status: 'ok',
        palette,
        runs: [0, 256, 1, 512, 2, 256, 3, 380 * 256],
        biomes: { palette: ['minecraft:plains'], runs: [0, 384 * 4] },
      });
  return { dimension: 'minecraft:overworld', tick: 1000, min_y: -64, height: 384, box: { cx: 0, cz: 0, count_x: 4, count_z: 4 }, chunks };
}

function addWorld(world, site) {
  const source = process.env.REGISTRY || setting('REGISTRY') || join(pack, 'registry-1.20.1.json');
  if (world === 'valley') {
    const python = process.env.PYTHON || 'python3';
    execFileSync(python, [join(root, 'film/world.py'), site, source], { stdio: ['ignore', 'ignore', 'inherit'] });
  } else if (world === 'flat') {
    const { blocks, biomes } = JSON.parse(readFileSync(source, 'utf8'));
    const vanilla = Object.fromEntries(Object.entries(blocks).filter(([, block]) => block.mod === 'minecraft'));
    save(join(site, '.ae/registry'), { game: '1.20.1', mods: { minecraft: '1.20.1' }, blocks: vanilla, biomes });
    save(join(site, '.ae/snapshots'), flatWorld());
  } else throw new Error(`There is no world named ${world}`);
}

/** Plans an example in a folder of its own, without some of its files if asked, and returns what the engine said. */
export function planExample(name, without = []) {
  const example = JSON.parse(readFileSync(join(root, 'examples', name, 'example.json'), 'utf8'));
  const site = join(mkdtempSync(join(tmpdir(), 'ae-example-')), name);
  cpSync(join(root, 'examples', name), site, { recursive: true });
  for (const file of without) rmSync(join(site, file));
  addWorld(example.world, site);
  if (/uses\s*=.*"earthworks"/.test(readFileSync(join(site, 'site.ae'), 'utf8')) && !existsSync(join(site, '.ae/components'))) {
    if (!process.env.EARTHWORKS) throw new Error(`Set EARTHWORKS to the Earthworks jar to plan ${name}`);
    rmSync(join(site, 'ae.lock'), { force: true });
    execFileSync(engine, ['component', 'add', '--file', packJar, '--file', process.env.EARTHWORKS], { cwd: site, stdio: 'pipe' });
  }
  if (example.pack && !existsSync(join(site, '.ae/components')))
    execFileSync(engine, ['component', 'add', '--file', packJar], { cwd: site, stdio: 'pipe' });
  const only = (folder) => readdirSync(join(site, '.ae', folder)).find((file) => file.endsWith('.json')).slice(0, -5);
  const args = ['--json', 'plan', '--snapshot', only('snapshots'), '--registry', only('registry')];
  const run = spawnSync(engine, args, { cwd: site, encoding: 'utf8' });
  const events = run.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  // A refused site has findings and no plan.
  const finished = events.find(({ event }) => event === 'finished' || event === 'refused');
  if (!finished) throw new Error(`${name} has no plan (status ${run.status}):\n${run.stdout}${run.stderr}`);
  return { example, site, snapshot: only('snapshots'), findings: finished.findings, plan: finished.path && join(site, finished.path) };
}

const cellsOf = (plan) =>
  plan ? readdirSync(join(plan, 'cells')).flatMap((file) => JSON.parse(readFileSync(join(plan, 'cells', file), 'utf8'))) : [];

/**
 * The blocks of a plan. A plan with a conflict holds only the blocks that
 * elements disagree on, so the rest come from planning each file of theirs
 * without the others.
 */
function cellsToShow(name, plan) {
  const cells = new Map(cellsOf(plan).map((cell) => [String(cell.at), cell]));
  const rivals = [...new Set([...cells.values()].flatMap(({ elements = [] }) => elements))];
  const files = exampleFiles(name)
    .filter(({ path, content }) => path.endsWith('.ae') && rivals.some((rival) => new RegExp(`^[a-z0-9_]+\\s+${rival}\\s*\\{`, 'm').test(content)))
    .map(({ path }) => path);
  for (const file of files) {
    const alone = planExample(name, files.filter((other) => other !== file));
    for (const cell of cellsOf(alone.plan)) if (cell.kind !== 'conflict' && !cells.has(String(cell.at))) cells.set(String(cell.at), cell);
    rmSync(dirname(alone.site), { recursive: true, force: true });
  }
  return [...cells.values()];
}

if (process.argv[1] === import.meta.filename) {
  const words = process.argv.slice(2);
  const keep = words.includes('--keep');
  const publish = words.includes('--export');
  const names = words.filter((word) => !word.startsWith('--'));
  let failed = 0;
  for (const name of names.length ? names : exampleNames()) {
    try {
      const { example, site, snapshot, findings, plan } = planExample(name);
      const found = [...new Set(findings.map(({ code }) => code))].sort();
      const wanted = [...(example.findings ?? [])].sort();
      const ok = String(found) === String(wanted);
      if (!ok) failed++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${found.length ? ` ${found.join(' ')}` : ''}${keep ? ` ${site}` : ''}`);
      if (!ok) console.log(JSON.stringify(findings, null, 2));
      if (ok && publish) {
        console.log(`     ${await exportPlan({ name, example, findings, cells: cellsToShow(name, plan), snapshot: join(site, '.ae/snapshots', `${snapshot}.json`) })}`);
      }
      if (!keep) rmSync(dirname(site), { recursive: true, force: true });
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}\n${error.message}`);
    }
  }
  process.exitCode = failed ? 1 : 0;
}
