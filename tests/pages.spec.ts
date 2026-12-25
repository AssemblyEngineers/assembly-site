import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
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
  '/docs/latest/concepts/how-plans-work/',
  '/docs/latest/extensions/inside-an-extension/',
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
