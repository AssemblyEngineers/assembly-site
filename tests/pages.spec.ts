import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = [
  '/',
  '/extensions/',
  '/extensions/earthworks/',
  '/docs/',
  '/docs/guides/first-plan/',
  '/docs/concepts/how-plans-work/',
  '/docs/extensions/inside-an-extension/',
  '/docs/reference/commands/plan/',
  '/docs/reference/findings/ae3004/',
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
