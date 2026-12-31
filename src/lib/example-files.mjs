/**
 * The files of the examples, for the pages, the zips, and scripts/examples.mjs.
 * An older version of the documentation keeps its own in src/docs/<version>/examples.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const folder = (version) => join(process.cwd(), version === 'latest' ? 'examples' : `src/docs/${version}/examples`);
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export const exampleNames = (version = 'latest') =>
  existsSync(folder(version))
    ? readdirSync(folder(version), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name)
        .sort(byName)
    : [];

export const exampleSettings = (name, version = 'latest') => JSON.parse(readFileSync(join(folder(version), name, 'example.json'), 'utf8'));

/** A world needs its format and what its solved files belong to. A site has its lock and data at the top. */
const NEEDED = /(\.ae|(^|\/)(world|ae)\.lock)$|^([^/.]+\/)?data\/|^\.ae-world\/(format\.json|bindings\/)/;

/** What someone needs to plan an example: its designs, what it takes from data/, and the versions of its components. */
export function exampleFiles(name, version = 'latest') {
  const root = join(folder(version), name);
  if (!existsSync(root)) throw new Error(`There is no example named ${name}`);
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1))
    .filter((path) => NEEDED.test(path) && !/(^|\/)\.(?!ae-world\/)/.test(path))
    .sort(byName)
    .map((path) => ({ path, content: readFileSync(join(root, path)) }));
}

/** Changes when an example would have to be planned again. */
export function exampleSource(name, version = 'latest') {
  const { world, pack, findings = [], from } = exampleSettings(name, version);
  const hash = createHash('sha256').update(JSON.stringify({ world, pack, findings, from }));
  for (const { path, content } of exampleFiles(name, version)) hash.update(`\n${path} ${content.length}\n`).update(content);
  return hash.digest('hex').slice(0, 16);
}
