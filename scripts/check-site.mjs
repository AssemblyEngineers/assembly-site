/**
 * Checks the built site: every internal link and #fragment resolves, every
 * file a page names exists, and no page carries an inline style or script,
 * which the content security policy would refuse. Lists media still to record.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { glob } from 'node:fs/promises';
import { join } from 'node:path';
import { selectAll } from 'hast-util-select';
import rehypeParse from 'rehype-parse';
import { unified } from 'unified';

const root = 'dist';
const origin = 'https://assemblyengine.org';
const pages = new Map();
for await (const file of glob('**/*.html', { cwd: root })) {
  const tree = unified().use(rehypeParse).parse(readFileSync(join(root, file), 'utf8'));
  pages.set(`/${file.replace(/(^|\/)index\.html$/, '$1')}`, tree);
}

const problems = [];
const slots = [];
for (const [page, tree] of pages) {
  const ids = selectAll('[id]', tree).map((node) => node.properties.id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) problems.push(`${page} uses the id "${id}" twice`);
  if (selectAll('[style], style', tree).length) problems.push(`${page} has an inline style`);
  if (selectAll('script:not([src])', tree).length) problems.push(`${page} has an inline script`);
  for (const node of selectAll('[data-empty-slot]', tree)) slots.push(`${page} ${node.properties.dataEmptySlot}`);

  for (const node of selectAll('[href], [src]', tree)) {
    const url = new URL(node.properties.href ?? node.properties.src, origin + page);
    if (url.origin !== origin) continue;
    const target = pages.get(url.pathname);
    const file = join(root, decodeURIComponent(url.pathname));
    if (!target && !(existsSync(file) && statSync(file).isFile())) problems.push(`${page} links to ${url.pathname}, which doesn't exist`);
    else if (target && url.hash && !selectAll('[id]', target).some((found) => found.properties.id === decodeURIComponent(url.hash.slice(1))))
      problems.push(`${page} links to ${url.pathname}${url.hash}, which has no such place`);
  }
}

console.log(`${pages.size} pages checked`);
if (slots.length) console.log(`Still to record:\n${slots.map((slot) => `  ${slot}`).join('\n')}`);
if (problems.length) {
  console.error(`${problems.length} problems:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
  process.exit(1);
}
