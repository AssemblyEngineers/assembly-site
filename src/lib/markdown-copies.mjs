/**
 * Writes a Markdown copy beside every documentation page, and an index of them
 * at /llms.txt, which lists the latest version only. Working from the built HTML keeps the copies the same as the
 * pages, whatever components a page uses.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { glob } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { select, selectAll } from 'hast-util-select';
import { toText } from 'hast-util-to-text';
import rehypeParse from 'rehype-parse';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';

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
  svg: (_state, node) => (node.properties.ariaLabel ? paragraph(node.properties.ariaLabel) : []),
  button: () => [],
};

const toMarkdown = unified()
  .use(rehypeRemark, { handlers })
  .use(remarkGfm)
  .use(remarkStringify, { bullet: '-', fences: true });

async function convert(html, site, path) {
  const tree = unified().use(rehypeParse).parse(html);
  const text = (selector) => toText(select(selector, tree)).trim();
  const article = select('article.prose', tree);
  const facts = selectAll('dl.facts > div', tree).map((node) =>
    `- ${toText(select('dt', node))}: ${toText(select('dd', node))}`,
  );
  const code = select('.finding-code', tree);
  const title = [code && toText(code), text('h1')].filter(Boolean).join(': ');
  const description = text('.doc-description');
  const body = toMarkdown.stringify(await toMarkdown.run({ type: 'root', children: article.children }));
  const absolute = body.replace(/\]\(\//g, `](${site}`);
  return {
    title,
    description,
    markdown: `# ${title}\n\n${description}\n\n${facts.length ? `${facts.join('\n')}\n\n` : ''}Page: ${new URL(path, site)}\n\n${absolute}`,
  };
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
        const files = [];
        const latest = /^docs\/latest\//;
        for await (const file of glob('docs/*/**/index.html', { cwd: root })) {
          // A version's first page is an index, with no text of its own to copy.
          if (!/^docs\/[^/]+\/index\.html$/.test(file)) files.push(file);
        }
        const lines = await Promise.all(
          files.sort().map(async (file) => {
            const path = file.replace(/\/index\.html$/, '');
            const page = await convert(await readFile(join(root, file), 'utf8'), site, `${path}/`);
            await writeFile(join(root, `${path}.md`), page.markdown);
            return !latest.test(file) ? '' : `- [${page.title}](${new URL(`${path}.md`, site)}): ${page.description}`;
          }),
        );
        await writeFile(
          join(root, 'llms.txt'),
          `# Assembly Engine\n\nMinecraft megaprojects, expressed in code. Each page below is a Markdown copy of a documentation page.\n\n${lines.filter(Boolean).join('\n')}\n`,
        );
        logger.info(`wrote ${files.length} Markdown copies and llms.txt`);
      },
    },
  };
}
