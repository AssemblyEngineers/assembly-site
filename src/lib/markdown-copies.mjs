/**
 * Writes a Markdown copy beside every documentation page, and packs the skill
 * for coding agents from them. Working from the built HTML keeps the copies the
 * same as the pages, whatever components a page uses.
 */
import { createHash } from 'node:crypto';
import { glob, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path/posix';
import { fileURLToPath } from 'node:url';
import { select, selectAll } from 'hast-util-select';
import { toText } from 'hast-util-to-text';
import rehypeParse from 'rehype-parse';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';
import { zip } from './zip.ts';

const paragraph = (text) => ({ type: 'paragraph', children: [{ type: 'text', value: text }] });
const has = (node, name) => node.properties?.className?.includes(name);

const handlers = {
  pre(_state, node) {
    const lang = node.properties.dataLang;
    return { type: 'code', lang: lang === 'text' ? null : lang, value: toText(node).replace(/\n$/, '') };
  },
  div(state, node) {
    if (has(node, 'narrow') || has(node, 'files-bar')) return [];
    const children = state.all(node);
    const file = node.properties.dataFile;
    if (file === undefined || file === 'Diagram' || file === 'Mermaid') return children;
    return [paragraph(`${file}:`), ...children];
  },
  // The definition of a glossary word, which the word links to.
  span: (state, node) => (has(node, 'term-tip') ? [] : state.all(node)),
  // The key to a drawing's colors, which start its items.
  li: (state, node) => (select('li > i:first-child:empty', node) ? [] : { type: 'listItem', spread: false, children: state.toFlow(state.all(node)) }),
  svg: (_state, node) => (node.properties.ariaLabel ? paragraph(node.properties.ariaLabel) : []),
  button: () => [],
};

const toMarkdown = unified()
  .use(rehypeRemark, { handlers })
  .use(remarkGfm, { tablePipeAlign: false })
  .use(remarkStringify, { bullet: '-', fences: true });

/** Addresses of pages lead to their copies, so that an agent that follows a link stays in Markdown. */
const toCopies = (markdown, site) =>
  markdown.replace(/\]\((?:https?:\/\/[^/)]+)?\/([^)]*)\)/g, (whole, path) => {
    if (!whole.startsWith('](/') && !whole.startsWith(`](${site}`)) return whole;
    return `](${site}${path.replace(/^(docs\/[^#?]+?)\/(?=#|$)/, '$1.md')})`;
  });

async function convert(html, site, path) {
  const tree = unified().use(rehypeParse).parse(html);
  const text = (selector) => toText(select(selector, tree)).trim();
  const article = select('article.prose', tree);
  const facts = selectAll('dl.facts > div', tree).map((node) =>
    `- ${toText(select('dt', node))}: ${toText(select('dd', node))}`,
  );
  const { dataRelease: release, dataUnreleased: unreleased } = select('[data-release]', tree)?.properties ?? {};
  const code = select('.finding-code', tree);
  const title = [code && toText(code), text('h1')].filter(Boolean).join(': ');
  const description = text('.doc-description');
  const body = toMarkdown.stringify(await toMarkdown.run({ type: 'root', children: article.children }));
  // The brackets in quoted messages, such as Position[x=59], need no escape when no link follows.
  const plain = body.replace(/\\\[([^\]\n]*)\](?!\()/g, '[$1]').replaceAll('.[Download the files]', '. [Download the files]');
  const index = new URL(/^docs\/latest\//.test(path) ? 'llms.txt' : `${path.split('/').slice(0, 2).join('/')}.md`, site);
  return `# ${title}

${description}

> This is one page of the Assembly Engine documentation${release ? ` for ${unreleased === undefined ? 'version' : 'the unreleased version after'} ${release}` : ''}, as Markdown. All pages: ${index}

${facts.length ? `${facts.join('\n')}\n\n` : ''}Page: ${new URL(path, site)}

${toCopies(plain, site)}`;
}

/** The pages that the skill carries, so that it works without a network. */
const bundled = /^docs\/latest\/(reference\/(language|commands)|guides\/recipes)(\/|\.md$)/;

/** Packs the skill: its own instructions, and copies of the reference. Links between bundled pages lead to the bundled ones. */
async function packSkill(root, site, copies) {
  const source = new URL('../skills/assembly-engine/SKILL.md', import.meta.url);
  const skill = await readFile(source, 'utf8');
  const [, name] = /^name: (.+)$/m.exec(skill);
  const [, description] = /^description: (.+)$/m.exec(skill);
  const inSkill = (path) => path.replace(/^docs\/latest\/(reference|guides)\//, 'references/');
  const files = [...copies].filter(([path]) => bundled.test(path)).sort(([a], [b]) => (a < b ? -1 : 1));
  const local = new Set(files.map(([path]) => path));
  const packed = files.map(([path, markdown]) => ({
    path: inSkill(path),
    content: markdown.replace(/\]\(([^)#]+)(#[^)]*)?\)/g, (whole, link, place = '') => {
      const to = link.startsWith(site) && link.slice(site.length);
      return to && local.has(to) ? `](${relative(dirname(inSkill(path)), inSkill(to))}${place})` : whole;
    }),
  }));
  const archive = zip([{ path: 'SKILL.md', content: skill }, ...packed].map(({ path, content }) => ({ path, content: Buffer.from(content) })));
  const folder = join(root, '.well-known/agent-skills');
  await mkdir(join(folder, name), { recursive: true });
  await writeFile(join(folder, name, 'SKILL.md'), skill);
  await writeFile(join(folder, `${name}.zip`), archive);
  // https://github.com/cloudflare/agent-skills-discovery-rfc, version 0.2.0.
  const entry = {
    name,
    type: 'archive',
    description,
    url: `/.well-known/agent-skills/${name}.zip`,
    digest: `sha256:${createHash('sha256').update(archive).digest('hex')}`,
  };
  const index = { $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json', skills: [entry] };
  await writeFile(join(folder, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
}

export function markdownCopies() {
  let site;
  return {
    name: 'markdown-copies',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = new URL('/', config.site).href;
      },
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const copies = new Map();
        for await (const file of glob('docs/*/**/index.html', { cwd: root })) {
          // A version's first page is an index, and has one of its own for agents.
          if (/^docs\/[^/]+\/index\.html$/.test(file)) continue;
          const path = file.replace(/\/index\.html$/, '');
          const html = await readFile(join(root, file), 'utf8');
          // The old address of a page that moved holds only a redirect.
          if (/<meta http-equiv="refresh"/i.test(html)) continue;
          copies.set(`${path}.md`, await convert(html, site, `${path}/`));
        }
        for (const [path, markdown] of copies) await writeFile(join(root, path), markdown);
        await packSkill(root, site, copies);
        logger.info(`wrote ${copies.size} Markdown copies and the skill`);
      },
    },
  };
}
