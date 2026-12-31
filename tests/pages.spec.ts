import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './site';
import { readdirSync } from 'node:fs';

const written = readdirSync('src/docs/latest/pages/reference/findings').map((file) => file.replace('.mdx', ''));

const pages = [
  '/',
  '/extensions/',
  '/extensions/earthworks/',
  '/docs/latest/',
  '/docs/latest/guides/first-plan/',
  '/docs/latest/guides/install-studio/',
  '/docs/latest/guides/connect-a-server/',
  '/docs/latest/guides/infrastructure/',
  '/docs/latest/guides/design-a-bridge/',
  '/docs/latest/guides/walls-and-tunnels/',
  '/docs/latest/guides/infrastructure-reference/',
  '/docs/latest/guides/locks/',
  '/docs/latest/guides/heights/',
  '/docs/latest/guides/convert-a-site/',
  '/docs/latest/reference/language/world/',
  '/docs/latest/reference/language/assembly/',
  '/docs/latest/guides/culverts-and-weirs/',
  '/docs/latest/guides/sewers/',
  '/docs/latest/extensions/urban-infrastructure/',
  '/docs/latest/guides/roads/',
  '/docs/latest/guides/join-roads/',
  '/docs/latest/guides/junctions/',
  '/docs/latest/guides/design-a-road/',
  '/docs/latest/guides/roads-reference/',
  '/docs/latest/guides/studio/build-a-bridge/',
  '/docs/latest/guides/studio/copy-a-style/',
  '/docs/latest/guides/studio/street-grid/',
  '/docs/latest/concepts/how-plans-work/',
  '/docs/latest/concepts/glossary/',
  '/docs/latest/extensions/inside-an-extension/',
  '/docs/latest/extensions/write-a-solver/',
  '/docs/latest/extensions/what-changed/',
  '/docs/latest/extensions/overview/',
  '/docs/latest/extensions/set-up-a-project/',
  '/docs/latest/extensions/members-and-settings/',
  '/docs/latest/extensions/shapes/',
  '/docs/latest/extensions/paths-and-sections/',
  '/docs/latest/extensions/kits-and-libraries/',
  '/docs/latest/extensions/rules-and-reports/',
  '/docs/latest/extensions/solver-toolbox/',
  '/docs/latest/extensions/drawing-tools/',
  '/docs/latest/extensions/surveys/',
  '/docs/latest/extensions/studio-module/',
  '/docs/latest/extensions/studio-panels/',
  '/docs/latest/extensions/studio-viewport/',
  '/docs/latest/extensions/studio-jobs/',
  '/docs/latest/extensions/test-a-studio-module/',
  '/docs/latest/extensions/share-an-extension/',
  '/docs/latest/reference/commands/',
  '/docs/latest/reference/commands/plan/',
  '/docs/latest/reference/commands/fetch-snapshot/',
  '/docs/latest/reference/commands/solve/',
  '/docs/latest/reference/findings/',
  '/docs/latest/reference/findings/ae8006/',
  '/docs/latest/reference/findings/ae3003/',
  ...written.map((code) => `/docs/latest/reference/findings/${code.toLowerCase()}/`),
  '/404.html',
];

for (const path of pages) {
  test(`${path} loads cleanly, fits and is accessible`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('requestfailed', (request) => errors.push(`failed: ${request.url()}`));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('no page of the documentation cuts text off', async ({ page, request }) => {
  test.slow();
  const { pages } = await (await request.get('/docs/latest/search.json')).json();
  const cut: string[] = [];
  for (const { url } of pages) {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const found = await page.evaluate(() => {
      const main = document.querySelector('main')!;
      const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const bad = new Set<string>();
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        const parent = text.parentElement!;
        if (!text.data.trim() || !parent.checkVisibility() || parent.closest('.visually-hidden')) continue;
        range.selectNodeContents(text);
        const right = Math.max(...[...range.getClientRects()].map((box) => box.right));
        // A box that scrolls may be wider inside. Any other box, up to its panel, has to hold its text.
        for (let box: Element | null = parent; box && box !== main; box = box.parentElement) {
          const { overflowX, display } = getComputedStyle(box);
          if (overflowX === 'auto' || overflowX === 'scroll') break;
          if (display !== 'inline' && right > box.getBoundingClientRect().right + 1) bad.add(text.data.trim().slice(0, 60));
        }
      }
      return [...bad];
    });
    if (found.length) cut.push(`${url}: ${found.join(' | ')}`);
  }
  expect(cut).toEqual([]);
});
