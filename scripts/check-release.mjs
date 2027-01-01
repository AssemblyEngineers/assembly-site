/**
 * Stops a deploy to the public site when the build holds anything that isn't
 * released: `pnpm worker:deploy` runs it first. `main` can hold such pages, and
 * QA shows them. See "Publish it" in the README.
 */
import { existsSync, readFileSync } from 'node:fs';
import { glob } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'dist/docs';
if (!existsSync(root)) throw new Error('Run `pnpm build` first.');

const problems = [];
if (JSON.parse(readFileSync('src/docs/latest/version.json', 'utf8')).unreleased) {
  problems.push('src/docs/latest/version.json says that the pages are ahead of the release');
}
for await (const file of glob('**/*.html', { cwd: root })) {
  const text = readFileSync(join(root, file), 'utf8');
  if (/Not released yet|data-unreleased/.test(text)) problems.push(`/docs/${file.replace(/index\.html$/, '')} describes something that isn't released`);
}
if (problems.length) {
  const more = problems.length > 20 ? `\n  and ${problems.length - 20} more` : '';
  console.error(`This build can't go to the public site:\n${problems.slice(0, 20).map((problem) => `  ${problem}`).join('\n')}${more}`);
  process.exit(1);
}
console.log('Nothing unreleased in this build');
