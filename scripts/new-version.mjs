/**
 * Starts the documentation of a new engine version.
 *
 *   node scripts/new-version.mjs 0.7
 *
 * The latest documentation becomes 0.7. If it described an earlier version, a
 * copy of it stays behind as that version, under /docs/<version>/, with the
 * examples it shows and their plans.
 */
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const [next] = process.argv.slice(2);
if (!/^\d+(\.\d+)*$/.test(next ?? '')) {
  console.error('Usage: node scripts/new-version.mjs <version>, such as 0.7');
  process.exit(2);
}
const folder = (version) => new URL(`../src/docs/${version}`, import.meta.url);
const file = new URL('../src/docs/latest/version.json', import.meta.url);
const { version } = JSON.parse(readFileSync(file, 'utf8'));

if (version && next.localeCompare(version, 'en', { numeric: true }) <= 0) {
  console.error(`The latest documentation is for ${version}, so the new version has to be higher than that.`);
  process.exit(1);
}
if (version && existsSync(folder(version))) {
  console.error(`src/docs/${version} exists already.`);
  process.exit(1);
}
if (version) {
  cpSync(folder('latest'), folder(version), { recursive: true });
  cpSync(new URL('../examples', import.meta.url), new URL(`../src/docs/${version}/examples`, import.meta.url), { recursive: true });
  cpSync(new URL('../src/data/plans', import.meta.url), new URL(`../src/docs/${version}/plans`, import.meta.url), { recursive: true });
}
writeFileSync(file, `${JSON.stringify({ version: next, release: `${next}.0` })}\n`);
console.log(version ? `Kept ${version} in src/docs/${version}. The latest is now ${next}.` : `The latest is now ${next}.`);
