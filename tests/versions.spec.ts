import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './site';

test('/docs/ leads to the latest version', async ({ page }) => {
  await page.goto('/docs/');
  await expect(page).toHaveURL(/\/docs\/latest\/$/);
});

const { version, release, unreleased } = JSON.parse(readFileSync('src/docs/latest/version.json', 'utf8'));

test('every documentation page says which release it is for', async ({ page, request }) => {
  test.skip(!release, 'the sample versions have their own numbers');
  for (const path of ['', 'guides/first-plan/', 'reference/commands/plan/', 'reference/findings/ae4091/']) {
    await page.goto(`/docs/latest/${path}`);
    await expect(page.getByText(unreleased ? `Unreleased, after ${release}` : `For version ${release}`, { exact: true })).toBeVisible();
  }
  const named = unreleased ? `for the unreleased version after ${release}` : `for version ${release}`;
  expect(await (await request.get('/docs/latest/guides/first-plan.md')).text()).toContain(`documentation ${named}`);
  expect(await (await request.get('/llms.txt')).text()).toContain(named);
});

test('an address with the latest version’s number leads to the latest pages', async ({ request }) => {
  test.skip(!(await request.get('/healthz')).ok(), 'needs the container or the Worker');
  const page = '/guides/first-plan';
  for (const [from, to] of [
    [`${version}${page}/`, `latest${page}/`],
    [`${version}${page}.md`, `latest${page}.md`],
    [`${version}/`, 'latest/'],
    [version, 'latest/'],
    [`${release}${page}/`, `latest${page}/`],
    [release, 'latest/'],
  ]) {
    const answer = await request.get(`/docs/${from}`);
    expect(answer.status(), from).toBe(200);
    expect(new URL(answer.url()).pathname, from).toBe(`/docs/${to}`);
  }
  const first = await request.get(`/docs/${version}${page}/?a=b`, { maxRedirects: 0 });
  expect(first.status()).toBe(302);
  expect(first.headers().location).toMatch(new RegExp(`/docs/latest${page}/\\?a=b$`));
  for (const unknown of ['99.9', '99.9.1', `${version}1`]) expect((await request.get(`/docs/${unknown}${page}/`)).status(), unknown).toBe(404);
});

/* The rest needs the two versions that scripts/try-versions.sh builds. */
test.describe('with two versions', () => {
  test.skip(!process.env.VERSIONS, 'run scripts/try-versions.sh');

  test('the menu opens the same page in another version', async ({ page }) => {
    await page.goto('/docs/latest/reference/commands/plan/');
    await page.locator('summary', { hasText: '0.2' }).click();
    const menu = page.getByRole('navigation', { name: 'Versions' });
    await expect(menu.getByRole('link')).toContainText([/0\.2\s*latest/, '0.1']);
    await menu.getByRole('link', { name: '0.1' }).click();
    await expect(page).toHaveURL(/\/docs\/0\.1\/reference\/commands\/plan\/$/);

    const notice = page.locator('[data-old-version]');
    await expect(notice).toHaveText(/docs for 0\.1\. The latest version is 0\.2\. Go to the latest version/);
    await notice.getByRole('link').click();
    await expect(page).toHaveURL(/\/docs\/latest\/reference\/commands\/plan\/$/);
    await expect(notice).toHaveCount(0);
  });

  test('a page the other version lacks leads to its first page', async ({ page }) => {
    await page.goto('/docs/latest/guides/added/');
    await page.locator('summary', { hasText: '0.2' }).click();
    await expect(page.getByRole('link', { name: '0.1' })).toHaveAttribute('href', '/docs/0.1/');
    await page.goto('/docs/0.1/guides/removed/');
    await expect(page.locator('[data-old-version] a')).toHaveAttribute('href', '/docs/latest/');
  });

  test('every documentation link in an old page stays in its version', async ({ page }) => {
    for (const path of ['', 'guides/first-plan/', 'guides/removed/', 'reference/findings/ae5006/', 'reference/commands/']) {
      await page.goto(`/docs/0.1/${path}`);
      const strays = await page
        .locator('main a[href^="/docs/"], .side a[href^="/docs/"], .menu a[href^="/docs/"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')).filter((href) => !href!.startsWith('/docs/0.1/')));
      expect(strays, path).toEqual([]);
    }
  });

  test('search finds pages of its own version only', async ({ page }) => {
    const search = page.getByRole('dialog', { name: 'Search the documentation' });
    for (const [version, own, other] of [['latest', 'quokka', 'zygomorphic'], ['0.1', 'zygomorphic', 'quokka']]) {
      await page.goto(`/docs/${version}/guides/first-plan/`);
      await page.keyboard.press('/');
      await search.getByRole('searchbox').fill(own);
      await expect(search.locator('.hit:visible')).toHaveCount(1);
      await expect(search.locator('.hit:visible')).toHaveAttribute('href', new RegExp(`^/docs/${version}/`));
      await search.getByRole('searchbox').fill(other);
      await expect(search.locator('[data-search-none]')).toBeVisible();
    }
  });

  test('search engines are sent to the latest version', async ({ page, request }) => {
    const canonical = page.locator('link[rel=canonical]');
    await page.goto('/docs/0.1/guides/first-plan/');
    await expect(canonical).toHaveAttribute('href', 'https://assemblyengine.org/docs/latest/guides/first-plan/');
    await page.goto('/docs/0.1/guides/removed/');
    await expect(canonical).toHaveAttribute('href', 'https://assemblyengine.org/docs/0.1/guides/removed/');
    expect(await (await request.get('/llms.txt')).text()).not.toContain('/docs/0.1/');
  });

  test('the menu closes on Escape, fits the window and passes axe', async ({ page }) => {
    await page.goto('/docs/0.1/guides/first-plan/');
    const summary = page.locator('summary', { hasText: '0.1' });
    const menu = page.getByRole('navigation', { name: 'Versions' });
    await summary.click();
    await expect(menu).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(summary).toBeFocused();
    await summary.click();
    await page.getByRole('heading', { level: 1 }).click();
    await expect(menu).toBeHidden();
  });
});
