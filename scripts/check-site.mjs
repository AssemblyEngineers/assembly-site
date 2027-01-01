/**
 * Checks the built site: every internal link and #fragment resolves, every
 * file a page names exists, and no page carries an inline style or script,
 * which the content security policy would refuse. Checks what coding agents get
 * too: the Markdown copies and the skill. Checks every ae command, with
 * check-commands.mjs. Lists media still to record.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { glob } from 'node:fs/promises';
import { join } from 'node:path';
import { select, selectAll } from 'hast-util-select';
import { toText } from 'hast-util-to-text';
import rehypeParse from 'rehype-parse';
import { unified } from 'unified';
import { checkCommands } from './check-commands.mjs';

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
  if (/\]\(\/docs\//.test(toText(tree))) problems.push(`${page} shows the source of a link`);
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

// The old address of a page that moved holds only a redirect.
const articles = [...pages].filter(([, tree]) => !select('meta[http-equiv=refresh]', tree)).map(([page]) => page);

// What agents read. Links in it must lead to something, and links to pages must lead to Markdown.
const isFile = (path) => existsSync(join(root, path)) && statSync(join(root, path)).isFile();
const indexes = ['llms.txt'];
for await (const file of glob('docs/*.md', { cwd: root })) indexes.push(file);
let copies = 0;
for (const page of articles) {
  if (!/^\/docs\/[^/]+\/./.test(page)) continue;
  const copy = `${page.slice(1, -1)}.md`;
  copies++;
  if (isFile(copy)) indexes.push(copy);
  else problems.push(`${page} has no Markdown copy`);
}
for (const file of indexes) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const [, address] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (!address.startsWith(`${origin}/`)) continue;
    const { pathname } = new URL(address);
    if (/^\/docs\/.+\/$/.test(pathname)) problems.push(`${file} links to the HTML page ${pathname}`);
    else if (!pages.has(pathname) && !isFile(decodeURIComponent(pathname))) problems.push(`${file} links to ${pathname}, which doesn't exist`);
  }
}
const index = readFileSync(join(root, 'llms.txt'), 'utf8');
for (const page of articles) {
  if (!/^\/docs\/latest\/./.test(page) || /\/findings\/ae\d+\/$/.test(page)) continue;
  if (!index.includes(`(${origin}${page.slice(0, -1)}.md)`)) problems.push(`llms.txt leaves out ${page}`);
}

const skills = '.well-known/agent-skills';
for (const { name, description, url, digest } of JSON.parse(readFileSync(join(root, skills, 'index.json'), 'utf8')).skills) {
  if (`sha256:${createHash('sha256').update(readFileSync(join(root, url))).digest('hex')}` !== digest) problems.push(`${url} doesn't match its digest`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64 || description.length > 1024) problems.push(`The skill ${name} breaks the limits of its format`);
}
// The rules stand in the skill and in the AGENTS.md of the guide.
const rules = (file, heading) => {
  const text = readFileSync(join(root, file), 'utf8');
  return text.split(`## ${heading}\n`)[1]?.split(/\n(?:#|```)/)[0].trim();
};
for (const heading of ['Rules of the language that are easy to miss', 'Leave these to the person']) {
  const inSkill = rules(`${skills}/assembly-engine/SKILL.md`, heading);
  if (!inSkill || inSkill !== rules('docs/latest/guides/agents.md', heading)) problems.push(`The skill and the guide to agents differ under "${heading}"`);
}

const commands = await checkCommands(root);
problems.push(...commands.problems);

console.log(`${pages.size} pages, ${copies} Markdown copies and ${commands.count} commands checked`);
if (slots.length) console.log(`Still to record:\n${slots.map((slot) => `  ${slot}`).join('\n')}`);
if (problems.length) {
  console.error(`${problems.length} problems:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
  process.exit(1);
}
