import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

const engine = (name: string) => JSON.parse(readFileSync(`src/docs/latest/engine/${name}.json`, 'utf8'));

test('the front page shows the chosen stage', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('[data-stages]');
  await hero.getByRole('button', { name: 'ae rollback' }).click();
  await expect(hero.getByRole('button', { name: 'ae rollback' })).toHaveAttribute('aria-pressed', 'true');
  await expect(hero.getByRole('button', { name: 'ae plan' })).toHaveAttribute('aria-pressed', 'false');
  await expect(hero.locator('[data-stage-caption]')).toContainText('original hillside and trees are restored');
  await expect(hero.locator('img[data-on]')).toHaveAttribute('src', '/art/world-before.svg');
  await expect(hero.getByRole('img')).toHaveCount(1);
});

test('one agent step is open at a time', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Render a preview').click();
  await expect(page.locator('details[name=agent][open]')).toHaveCount(1);
  await expect(page.locator('details[name=agent][open] summary')).toHaveText('Render a preview');
  await expect(page.locator('.agents-scene img[data-on]')).toHaveAttribute('src', '/art/world-built.svg');
});

test('files switch from the keyboard, and Copy copies the one that shows', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/latest/guides/first-plan/');
  const box = page.locator('[data-files]').filter({ has: page.getByRole('button', { name: 'site.ae' }) });
  await box.getByRole('button', { name: 'platform.ae' }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(box.locator('pre:visible')).toContainText('site first_plan');
  await box.getByRole('button', { name: 'Copy' }).click();
  await expect(box.getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(
    'site first_plan {\n  language = 1\n  dimension = "minecraft:overworld"\n  bounds = { min = [0, -64, 0] max = [15, -45, 15] }\n}',
  );
});

test('Copy hides over a drawing and leaves out a command’s output', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/latest/concepts/how-plans-work/');
  const tools = page.locator('[data-files]').filter({ has: page.getByRole('button', { name: 'Agent' }) });
  await expect(tools.locator('[data-copy]')).toBeHidden();
  await tools.getByRole('button', { name: 'Agent' }).click();
  await tools.locator('[data-copy]').click();
  await expect(tools.locator('[data-copy]')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'ae --json plan --snapshot bda553 --registry 0fd2c7',
  );
});

test('extensions filter by kind and by words', async ({ page }) => {
  await page.goto('/extensions/');
  const cards = page.locator('.card:visible');
  await page.getByRole('button', { name: 'Kits' }).click();
  await expect(cards).toHaveCount(1);
  await expect(page.locator('[data-count]')).toHaveText('1 extension');
  await page.getByRole('searchbox').fill('lakes');
  await expect(cards).toHaveCount(0);
  await page.getByRole('button', { name: 'Show everything' }).click();
  await expect(cards).toHaveCount(3);
  await page.getByRole('searchbox').fill('lakes');
  await expect(cards).toHaveCount(1);
});

test('documentation search finds titles, codes and words in the text', async ({ page }) => {
  await page.goto('/docs/latest/guides/first-plan/');
  await page.getByRole('link', { name: 'Search the documentation' }).click();
  const search = page.getByRole('searchbox');
  await expect(search).toBeFocused();

  await search.fill('ae3004');
  await expect(page.locator('[data-group] a:visible')).toHaveText(/AE3004/);
  await expect(page.locator('[data-idle]')).toBeHidden();

  await search.fill('path crossing a floor');
  await expect(page.locator('[data-text-results] a[href="/docs/latest/reference/findings/ae3004/"]')).toBeVisible();

  for (const unknown of ['zzzz', 'AE9999']) {
    await search.fill(unknown);
    await expect(page.locator('[data-none]')).toBeVisible();
    await search.fill('gravel');
    await expect(page.locator('[data-none]')).toBeHidden();
  }
  await search.fill('');
  await expect(page.locator('[data-idle]')).toBeVisible();
  await expect(page.locator('[data-none]')).toBeHidden();
});

test('smart punctuation leaves option names alone', async ({ page }) => {
  await page.goto('/docs/latest/reference/commands/plan/');
  const options = page.getByRole('region', { name: 'Options' }).locator('td:first-child code');
  await expect(options).toHaveText(['--snapshot', '--registry', '--time-limit', '--stage']);
});

test('the hand-written command page lists what the engine has', async ({ page }) => {
  await page.goto('/docs/latest/reference/commands/plan/');
  const plan = engine('commands').find(({ name }: { name: string }) => name === 'ae plan');
  const options = plan.options.map(({ name }: { name: string }) => name).filter((name: string) => name !== '--help');
  await expect(page.getByRole('region', { name: 'Options' }).locator('td:first-child code')).toHaveText(options);
});

test('the hand-written finding pages say what the engine says', async ({ page }) => {
  const known = new Map(engine('findings').map((finding: { code: string }) => [finding.code, finding]));
  for (const file of readdirSync('src/docs/latest/pages/reference/findings')) {
    const code = file.replace('.mdx', '').toUpperCase();
    const { causes, severity, downgradable } = known.get(code) as { causes: string[]; severity: string; downgradable: boolean };
    await page.goto(`/docs/latest/reference/findings/${code.toLowerCase()}/`);
    const listed = await page.locator('.cause-list dt').allTextContents();
    expect(listed.map((cause) => cause.trim()).sort(), code).toEqual([...causes].sort());
    const fact = (label: string) => page.locator('.facts div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd');
    await expect(fact('Severity'), code).toHaveText(severity === 'error' ? 'Error' : 'Warning');
    await expect(fact('Can be downgraded'), code).toHaveText(downgradable ? 'Yes' : 'No');
  }
});

test('a made finding page shows no raw template, and its fix comes before the full explanation', async ({ page }) => {
  await page.goto('/docs/latest/reference/findings/ae5006/');
  await expect(page.locator('article pre').first()).toHaveText('The plan <plan id> cannot be read: <cause>.');
  await expect(page.locator('article h2')).toHaveText(['What you see', 'How to fix it', 'Causes', 'An example that raises it', 'The full explanation']);
  const explanation = page.locator('details.explanation');
  await expect(explanation).not.toHaveAttribute('open');
  await explanation.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(explanation.locator('p').first()).toBeVisible();
});

test('the list of findings starts with the common ones and jumps to each family', async ({ page }) => {
  await page.goto('/docs/latest/reference/findings/');
  await expect(page.locator('article h2').first()).toHaveText('Common findings');
  await expect(page.locator('.common a')).toHaveCount(readdirSync('src/docs/latest/pages/reference/findings').length);
  await expect(page.locator('.codes a')).toHaveCount(engine('findings').length);
  await page.getByRole('link', { name: 'AE5 Planning' }).click();
  await expect(page.getByRole('heading', { name: 'Planning', exact: true })).toBeInViewport();
});

test('the menu folds findings and opens the family of the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/latest/reference/findings/ae5006/');
  const menu = page.getByRole('region', { name: 'Section menu' });
  await expect(menu.locator('details[open]')).toHaveCount(1);
  await expect(menu.locator('[aria-current]')).toHaveText('AE5006');
  await expect(menu.locator('[aria-current]')).toBeInViewport();
});

test('documentation search lists commands and findings only once asked', async ({ page }) => {
  await page.goto('/docs/latest/');
  const links = page.locator('[data-group] a:visible');
  await expect(links.filter({ hasText: /^AE\d/ })).toHaveCount(0);
  await page.getByRole('searchbox').fill('would decay');
  await expect(links).toHaveText(/AE4161/);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('every file is readable and dead controls are gone', async ({ page }) => {
    await page.goto('/docs/latest/guides/first-plan/');
    await expect(page.getByText('site first_plan {')).toBeVisible();
    await expect(page.getByText('cells platform {')).toBeVisible();
    await expect(page.getByRole('button')).toHaveCount(0);
    await page.goto('/extensions/');
    await expect(page.locator('.card')).toHaveCount(3);
    await expect(page.getByRole('searchbox')).toHaveCount(0);
  });
});

test('a recording plays while it is on screen, and stays paused once paused', async ({ page }) => {
  await page.goto('/');
  const video = page.getByLabel('Editing a design beside the 3D preview in Studio');
  const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
  await expect.poll(paused).toBe(true);
  await video.scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);

  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(paused).toBe(true);
  await video.scrollIntoViewIfNeeded();
  await expect.poll(paused).toBe(false);

  await video.evaluate((v: HTMLVideoElement) => v.pause());
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await video.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(await paused()).toBe(true);
});

test('recordings wait to be played when the reader asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/extensions/earthworks/');
  const video = page.getByLabel('Drawing a pad in Studio');
  await video.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await expect(video).toHaveAttribute('controls', '');
});

for (const [width, height] of [[1590, 1047], [1440, 900], [1280, 720], [1024, 768], [820, 1180]]) {
  test(`the stage buttons show without scrolling at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    for (const button of await page.getByRole('group', { name: 'Choose a stage' }).getByRole('button').all())
      await expect(button).toBeInViewport({ ratio: 1 });
  });
}
