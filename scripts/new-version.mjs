/**
 * Starts the documentation of a new engine version.
 *
 *   node scripts/new-version.mjs 0.7
 *
 * The latest documentation becomes 0.7. If it described an earlier version, a
 * copy of it stays behind as that version, under /docs/<version>/, with the
 * examples it shows and their plans. Between releases the pages here are ahead
 * of that version, so the copy comes from the branch of the public site.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [next] = process.argv.slice(2);
if (!/^\d+(\.\d+)*$/.test(next ?? '')) {
  console.error('Usage: node scripts/new-version.mjs <version>, such as 0.7');
  process.exit(2);
}
const folder = (version) => new URL(`../src/docs/${version}`, import.meta.url);
const file = new URL('../src/docs/latest/version.json', import.meta.url);
const { version, unreleased } = JSON.parse(readFileSync(file, 'utf8'));

if (version && next.localeCompare(version, 'en', { numeric: true }) <= 0) {
  console.error(`The latest documentation is for ${version}, so the new version has to be higher than that.`);
  process.exit(1);
}
if (version && existsSync(folder(version))) {
  console.error(`src/docs/${version} exists already.`);
  process.exit(1);
}
if (version) {
  const here = new URL('..', import.meta.url).pathname;
  const from = unreleased ? mkdtempSync(join(tmpdir(), 'docs-')) : here;
  if (unreleased) {
    const files = execFileSync('git', ['archive', 'origin/release', 'src/docs/latest', 'examples', 'src/data/plans'], { cwd: here, maxBuffer: 2 ** 30 });
    execFileSync('tar', ['-x', '-C', from], { input: files });
  }
  for (const [what, to] of [['src/docs/latest', ''], ['examples', 'examples'], ['src/data/plans', 'plans']]) {
    cpSync(join(from, what), join(here, 'src/docs', version, to), { recursive: true });
  }
  if (unreleased) rmSync(from, { recursive: true });
}
writeFileSync(file, `${JSON.stringify({ version: next, release: `${next}.0` })}\n`);
console.log(version ? `Kept ${version} in src/docs/${version}. The latest is now ${next}.` : `The latest is now ${next}.`);
