import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './site';

const firstPlan = '/docs/latest/guides/first-plan/';
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`);

test.describe('search', () => {
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Search the documentation' });
  const field = (page: Page) => dialog(page).getByRole('searchbox');
  const hits = (page: Page) => dialog(page).locator('.hit:visible');
  const groups = (page: Page) => dialog(page).locator('section:visible h2');

  test('opens from the bar, the home page, a slash and Ctrl+K, and closes', async ({ page }) => {
    await page.goto(firstPlan);
    const bar = page.getByRole('link', { name: 'Search the documentation' });
    await bar.click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(bar).toBeFocused();

    await page.keyboard.press('/');
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue('');
    await page.keyboard.type('a/b');
    await expect(field(page)).toHaveValue('a/b');
    await page.keyboard.press('Control+k');
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.press('Meta+k');
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toBeHidden();

    await page.goto('/docs/latest/');
    await page.getByRole('link', { name: 'Search the documentation' }).click();
    await expect(field(page)).toBeFocused();
    await page.goto('/404.html');
    await page.getByRole('link', { name: 'Search the documentation' }).click();
    await expect(field(page)).toBeFocused();
  });

  test('a slash in a field is only a slash', async ({ page }) => {
    await page.goto(firstPlan);
    await page.getByRole('textbox', { name: 'Snapshot' }).first().focus();
    await page.keyboard.type('/');
    await expect(dialog(page)).toBeHidden();
  });

  test('moves with the arrow keys and opens with Enter', async ({ page }) => {
    await page.goto(firstPlan);
    await page.keyboard.press('/');
    await page.keyboard.type('rollback');
    await expect(hits(page).first()).toBeVisible();
    const links = dialog(page).locator('[data-search-results] a');
    await expect(links.first()).toHaveAttribute('data-first', '');
    await page.keyboard.press('ArrowDown');
    await expect(links.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(links.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(field(page)).toBeFocused();
    await field(page).fill('4090');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/findings\/ae4090\/$/);
  });

  test('a result on the same page closes the dialog', async ({ page }) => {
    await page.goto(firstPlan);
    await page.keyboard.press('/');
    await page.keyboard.type('undo');
    await dialog(page).locator('.answer').getByRole('link', { name: 'Your first plan' }).click();
    await expect(page).toHaveURL(/#roll-it-back$/);
    await expect(dialog(page)).toBeHidden();
  });

  test('finds codes, names of findings and words in the text', async ({ page }) => {
    await page.goto(firstPlan);
    await page.keyboard.press('/');
    for (const code of ['ae3004', '3004', 'AE3004']) {
      await field(page).fill(code);
      await expect(hits(page).first()).toContainText('AE3004');
      await expect(groups(page).first()).toHaveText('Findings');
    }
    for (const [name, code] of [['physical.unsupported', 'AE4090'], ['physical.floating_build', 'AE4091'], ['physical.leaf_decay', 'AE4161']]) {
      await field(page).fill(name);
      await expect(hits(page).first()).toContainText(code);
    }
    await field(page).fill('openssl');
    for (const section of ['guides/connect-a-server/#configure-the-mod', 'extensions/share-an-extension/#sign-it']) {
      const hit = dialog(page).locator(`.hit[href="/docs/latest/${section}"]`);
      await expect(hit).toBeVisible();
      await expect(hit.locator('mark').first()).toHaveText(/openssl/i);
    }
    for (const unknown of ['zzzz', 'AE9999']) {
      await field(page).fill(unknown);
      await expect(dialog(page).locator('[data-search-none]', { hasText: 'Nothing matches' })).toBeVisible();
      await expect(hits(page)).toHaveCount(0);
    }
  });

  test('findings come after every other page', async ({ page }) => {
    await page.goto(firstPlan);
    await page.keyboard.press('/');
    for (const word of ['snapshot', 'server', 'float', 'receipt']) {
      await field(page).fill(word);
      await expect(groups(page).last()).toHaveText('Findings');
      expect((await groups(page).allTextContents()).indexOf('Findings'), word).toBeGreaterThan(0);
    }
  });

  for (const [word, answer] of [
    ['road', 'Roadways lays roads, streets, and paths'],
    ['spheres', 'Assembly Engine has no sphere'],
    ['cylinder', 'Assembly Engine has no circle or cylinder'],
    ['stairs', 'Assembly Engine has no staircase element'],
    ['how do I undo a build', 'Roll back the receipt'],
    ['delete', 'Roll it back, or fill it with air'],
    ['copy and paste', 'Assembly Engine can’t copy, mirror, or rotate a build'],
    ['copy the style', 'Copy the style of a bridge, wall, or tunnel'],
    ['copy', 'Assembly Engine can’t copy, mirror, or rotate a build'],
    ['WorldEdit', 'Assembly Engine doesn’t work with WorldEdit'],
    ['schematic', 'Assembly Engine can’t open or save schematics'],
    ['agents', 'Agents run the same commands you do'],
  ])
    test(`answers "${word}"`, async ({ page }) => {
      await page.goto(firstPlan);
      await page.keyboard.press('/');
      await page.keyboard.type(word);
      const card = dialog(page).locator('.answer').filter({ has: page.getByRole('heading', { name: answer }) });
      await expect(card).toBeVisible();
      await expect(card.getByRole('link').first()).toBeVisible();
    });

  test('is accessible and fits', async ({ page }) => {
    await page.goto(firstPlan);
    await page.keyboard.press('/');
    expect(await violations(page)).toEqual([]);
    await page.keyboard.type('stairs');
    await expect(hits(page).first()).toBeVisible();
    await expect(dialog(page).getByRole('status')).toHaveText(/staircase.*\d+ pages?/);
    expect(await violations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('says so when it can’t load', async ({ page }) => {
    await page.route('**/search.json', (route) => route.abort());
    await page.goto(firstPlan);
    await page.keyboard.press('/');
    await page.keyboard.type('plan');
    await expect(dialog(page).locator('[data-search-none]', { hasText: 'The search didn’t load' })).toBeVisible();
  });
});

test.describe('glossary', () => {
  const glossary = '/docs/latest/concepts/glossary/';

  test('a word shows its definition on hover and focus', async ({ page }) => {
    await page.goto(glossary);
    const word = page.locator('[data-term]').getByRole('link', { name: 'design', exact: true });
    const tip = page.getByRole('tooltip').filter({ hasText: 'What you want to build' });
    await expect(word).toHaveAccessibleDescription(/What you want to build/);
    await expect(tip).toBeHidden();
    await word.hover();
    await expect(tip).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await word.focus();
    await expect(tip).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#design$/);
    await expect(page.locator('#design')).toBeInViewport();
  });

  test('every group of the glossary is on the page', async ({ page }) => {
    await page.goto(glossary);
    for (const id of ['world', 'assembly', 'snapshot', 'plan', 'receipt', 'solver', 'pad', 'studio']) await expect(page.locator(`#${id} dt`)).toBeVisible();
  });

  test.describe('by touch', () => {
    test.use({ hasTouch: true });
    test('the first tap defines the word, and the second opens the glossary', async ({ page }) => {
      await page.goto(glossary);
      const word = page.locator('[data-term]').getByRole('link', { name: 'plan', exact: true });
      const tip = page.getByRole('tooltip').filter({ hasText: 'Every block change' });
      await word.tap();
      await expect(tip).toBeVisible();
      await expect(page).toHaveURL(/glossary\/$/);
      await page.getByRole('heading', { level: 1 }).tap();
      await expect(tip).toBeHidden();
      await word.tap();
      await word.tap();
      await expect(page).toHaveURL(/#plan$/);
    });
  });
});

test.describe('your values', () => {
  const command = (page: Page, text: string) => page.locator('[data-files]').filter({ hasText: text });

  test('fill every matching command and what Copy copies', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(firstPlan);
    const plan = command(page, 'ae plan').filter({ has: page.locator('.fill-form') });
    // The dry run and the real apply have a box each.
    const apply = command(page, 'ae apply').first();
    await plan.getByRole('textbox', { name: 'Snapshot' }).fill('/Users/me/first_plan/.ae-world/snapshots/bda553aa.json');
    await plan.getByRole('textbox', { name: 'Registry' }).fill('sha256:0fd2c7');
    await apply.getByRole('textbox', { name: 'Plan' }).fill('.ae-world/plans/p-fa33de085ac59a25');
    await apply.getByRole('textbox', { name: 'Server name' }).fill('my-server');

    await plan.getByRole('button', { name: 'Copy' }).click();
    await expect(plan.getByRole('button', { name: 'Copied' })).toBeVisible();
    const copied = () => page.evaluate(() => navigator.clipboard.readText());
    expect(await copied()).toBe('ae plan --assembly platform --snapshot bda553aa --registry 0fd2c7');
    await apply.getByRole('button', { name: 'Copy' }).click();
    await expect(apply.getByRole('button', { name: 'Copied' })).toBeVisible();
    const run = 'ae apply p-fa33de085ac59a25 --servers ../servers.json --server my-server';
    expect(await copied()).toBe(`${run} --dry-run`);
    const real = command(page, 'ae apply').filter({ hasNotText: '--dry-run' }).filter({ has: page.locator('.fill-form') });
    await expect(real.locator('pre')).toHaveText(run);
    await expect(command(page, 'ae fetch registry').locator('pre')).toContainText('--server my-server');
    await expect(command(page, 'ae rollback').getByRole('textbox', { name: 'Server name' })).toHaveValue('my-server');
    expect(await violations(page)).toEqual([]);

    // Another page of the same tab has them, and the synopsis stays as it is.
    await page.goto('/docs/latest/reference/commands/apply/');
    await expect(command(page, 'Terminal').locator('pre')).toContainText('ae apply p-fa33de085ac59a25');
    await expect(command(page, 'Synopsis').locator('pre')).toContainText('<plan>');
    await page.getByRole('button', { name: 'Clear values' }).click();
    await expect(command(page, 'Terminal').locator('pre')).toContainText('ae apply <plan>');
    expect(await page.evaluate(() => sessionStorage.length + localStorage.length)).toBe(0);
  });

  test('refuse anything that isn’t a plain value', async ({ page }) => {
    await page.goto(firstPlan);
    const plan = command(page, 'ae plan').filter({ has: page.locator('.fill-form') });
    const snapshot = plan.getByRole('textbox', { name: 'Snapshot' });
    const server = command(page, 'ae rollback').getByRole('textbox', { name: 'Server name' });
    for (const bad of ['$(id)', 'abc; id', 'abc`id`', '../x y.json', '-rf', 'ABC', 'abc\u2028']) {
      await snapshot.fill(bad);
      if (bad !== 'abc\u2028') await expect(plan.locator('pre')).toContainText('--snapshot <snapshot-hash>');
      await server.fill(bad);
      if (bad !== 'abc\u2028') await expect(command(page, 'ae rollback').locator('pre')).toContainText('--server sandbox');
    }
    await snapshot.fill('$(id)');
    await snapshot.blur();
    await expect(snapshot).toHaveAttribute('aria-invalid', 'true');
    await expect(plan.getByText('Paste the file’s name or path').first()).toBeVisible();
    expect(await violations(page)).toEqual([]);

    await page.evaluate(() => sessionStorage.setItem('command-values', JSON.stringify({ snapshot: 'abc; id', plan: 7, server: 'ok' })));
    await page.reload();
    await expect(plan.locator('pre')).toContainText('<snapshot-hash>');
    await expect(command(page, 'ae rollback').locator('pre')).toContainText('--server ok');
  });

  test('never ask for the key', async ({ page }) => {
    await page.goto('/docs/latest/guides/connect-a-server/');
    await expect(page.locator('.fill-form').first()).toBeVisible();
    await expect(page.getByRole('textbox', { name: /key/i })).toHaveCount(0);
  });
});

test('the foot of a page leads to an issue and to its source', async ({ page, request }) => {
  const foot = page.getByRole('complementary', { name: 'About this page' });
  const requests: string[] = [];
  page.on('request', (sent) => requests.push(new URL(sent.url()).origin));
  await page.goto(firstPlan);
  const issue = new URL((await foot.getByRole('link', { name: 'Tell us what wasn’t' }).getAttribute('href'))!);
  expect(issue.pathname).toBe('/AssemblyEngineers/assembly-site/issues/new');
  expect(issue.searchParams.get('title')).toBe('Docs: Your first plan');
  expect(issue.searchParams.get('body')).toContain('https://assemblyengine.org/docs/latest/guides/first-plan/');
  await expect(foot.getByRole('link', { name: 'Edit this page' })).toHaveAttribute(
    'href',
    'https://github.com/AssemblyEngineers/assembly-site/edit/main/src/docs/latest/pages/guides/first-plan.mdx',
  );
  // On the public site, Cloudflare adds the script for Web Analytics.
  expect(new Set(requests.filter((origin) => origin !== 'https://static.cloudflareinsights.com')).size).toBe(1);

  // A page made from the engine's data has no file to edit.
  await page.goto('/docs/latest/reference/findings/ae8006/');
  await expect(foot.getByRole('link')).toHaveText(['Tell us what wasn’t', 'Read as Markdown']);
  expect((await request.get('/docs/latest/guides/first-plan.md')).ok()).toBe(true);
});

test('the documentation’s first page leads to the projects that exist', async ({ page, request }) => {
  const { pages } = await (await request.get('/docs/latest/search.json')).json();
  await page.goto('/docs/latest/');
  const main = page.getByRole('main');
  for (const id of ['guides/teahouse/walls-and-roof', 'guides/teahouse/on-the-shore', 'guides/teahouse/shape-the-ground', 'guides/gallery', 'reference/language', 'guides/agents']) {
    const url = `/docs/latest/${id}/`;
    if (pages.some((known: { url: string }) => known.url === url)) await expect(main.locator(`a[href="${url}"]`).first()).toBeVisible();
    else await expect(main.locator(`a[href="${url}"]`)).toHaveCount(0);
  }
  for (const route of ['structures', 'terrain grading', 'custom extensions']) {
    const href = await main.getByRole('link', { name: route, exact: true }).getAttribute('href');
    expect((await request.get(href!)).ok(), route).toBe(true);
  }
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('the bar leads to every page, and a word leads to the glossary', async ({ page }) => {
    await page.goto('/docs/latest/concepts/glossary/');
    const word = page.locator('[data-term]').first();
    await word.hover();
    await expect(word.getByRole('tooltip')).toBeVisible();
    await expect(word.getByRole('link')).toHaveAttribute('href', '/docs/latest/concepts/glossary/#design');
    await expect(page.getByRole('link', { name: 'Search the documentation' })).toHaveCount(0);
    await page.getByRole('link', { name: 'All documentation pages' }).click();
    await expect(page).toHaveURL(/\/docs\/latest\/$/);
    await expect(page.getByRole('main').getByRole('link', { name: /^Glossary/ })).toBeVisible();
  });

  test('commands show the places to fill in', async ({ page }) => {
    await page.goto(firstPlan);
    await expect(page.locator('pre').filter({ hasText: '<snapshot-hash>' }).first()).toBeVisible();
    await expect(page.locator('.fill-form')).toHaveCount(0);
  });
});
