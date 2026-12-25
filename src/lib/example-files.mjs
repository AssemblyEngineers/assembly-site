/** The files of the example sites, for the pages, the zips, and scripts/examples.mjs. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const folder = join(process.cwd(), 'examples');
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export const exampleNames = () =>
  readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort(byName);

export const exampleSettings = (name) => JSON.parse(readFileSync(join(folder, name, 'example.json'), 'utf8'));

/** What someone needs to plan an example: its designs, what it takes from data/, and the versions of its components. */
export function exampleFiles(name) {
  const root = join(folder, name);
  if (!existsSync(root)) throw new Error(`There is no example named ${name}`);
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1))
    .filter((path) => (path.endsWith('.ae') || path === 'ae.lock' || path.startsWith('data/')) && !/(^|\/)\./.test(path))
    .sort(byName)
    .map((path) => ({ path, content: readFileSync(join(root, path)) }));
}

/** Changes when an example would have to be planned again. */
export function exampleSource(name) {
  const { world, pack, findings = [], from } = exampleSettings(name);
  const hash = createHash('sha256').update(JSON.stringify({ world, pack, findings, from }));
  for (const { path, content } of exampleFiles(name)) hash.update(`\n${path} ${content.length}\n`).update(content);
  return hash.digest('hex').slice(0, 16);
}
