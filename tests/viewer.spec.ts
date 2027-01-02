import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from './site';

/** The first page with a viewer whose open file has two elements or more to choose from. */
async function findPage(page: Page): Promise<string> {
  const index = await (await page.request.get('/llms.txt')).text();
  for (const [, path] of index.matchAll(/\]\((?:https:\/\/assemblyengine\.org)?(\/docs\/[^)]*)\.md\)/g)) {
    const html = await (await page.request.get(`${path}/`)).text();
    const viewer = html.split('data-plan=')[1]?.split('</figure>')[0] ?? '';
    const shown = viewer.split('data-file="').find((file, i) => i > 0 && !/^[^"]*" hidden/.test(file));
    if (shown && shown.split('data-element=').length > 2 && viewer.includes('data-show="planned"')) return `${path}/`;
  }
  throw new Error('No page has a plan viewer to test');
}

async function open(page: Page): Promise<Locator> {
  await page.goto(await findPage(page));
  const viewer = page.locator('.plan').first();
  await viewer.scrollIntoViewIfNeeded();
  await expect(viewer).toHaveAttribute('data-ready', '');
  return viewer;
}

/** A sum over the picture, which changes when the picture does. */
const picture = (viewer: Locator) =>
  viewer.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum = (Math.imul(sum, 31) + data[i]) | 0;
    return sum;
  });

test('the three views draw three pictures', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const viewer = await open(page);
  const seen = new Set<number>();
  for (const name of ['After', 'Planned', 'Before']) {
    const button = viewer.getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    // Without motion, the next frame is already the last.
    await page.waitForTimeout(300);
    seen.add(await picture(viewer));
  }
  expect(seen.size).toBe(3);
});

test('pointing at source lights its element, and a click keeps it lit', async ({ page }) => {
  const viewer = await open(page);
  const element = viewer.locator('[data-element]:visible').first();
  const name = (await element.getAttribute('data-element'))!;
  const before = await picture(viewer);
  await element.hover();
  await expect(element).toHaveAttribute('data-lit', '');
  await expect(viewer.locator('[data-note]')).toContainText(name);
  await expect.poll(() => picture(viewer)).not.toBe(before);
  await element.click();
  await page.mouse.move(0, 0);
  await expect(element).toHaveAttribute('data-lit', '');
  await expect(viewer.locator('[data-said]')).toContainText(name);
});

test('pointing at a block lights its source', async ({ page }) => {
  const viewer = await open(page);
  const box = (await viewer.locator('canvas').boundingBox())!;
  // Somewhere on a grid over the picture there is a planned block.
  for (let i = 0; i < 80; i++) {
    await page.mouse.move(box.x + box.width * (0.2 + 0.06 * (i % 10)), box.y + box.height * (0.2 + 0.07 * Math.floor(i / 10)));
    if (await viewer.locator('[data-element][data-lit]').count()) break;
  }
  const lit = viewer.locator('[data-element][data-lit]');
  await expect(lit).toHaveCount(1);
  await expect(lit).toBeInViewport();
  await expect(viewer.locator('[data-note]')).toContainText((await lit.getAttribute('data-element'))!);
});

test('the keyboard reaches elements and turns the scene', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const viewer = await open(page);
  const names = viewer.locator('[data-file]:not([hidden]) [data-name]');
  await viewer.locator('[data-file]:not([hidden]) pre').focus();
  await page.keyboard.press('Tab');
  await expect(names.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(names.nth(1)).toBeFocused();
  await expect(viewer.locator('[data-said]')).toContainText((await names.nth(1).textContent())!);
  await page.keyboard.press('Enter');
  await expect(names.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(names.nth(1)).toHaveAttribute('aria-pressed', 'false');

  await viewer.locator('canvas').focus();
  await page.waitForTimeout(300);
  const before = await picture(viewer);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => picture(viewer)).not.toBe(before);
  await page.keyboard.press('0');
  await expect.poll(() => picture(viewer)).toBe(before);
});

test('the wheel scrolls the page until someone clicks in the scene', async ({ page }) => {
  const viewer = await open(page);
  const canvas = viewer.locator('canvas');
  await canvas.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await canvas.hover({ position: { x: 8, y: 8 } });
  const top = () => page.evaluate(() => scrollY);
  const start = await top();
  await page.mouse.wheel(0, 40);
  await expect.poll(top).toBeGreaterThan(start);
  const moved = await top();
  const before = await picture(viewer);
  await page.mouse.down();
  await page.mouse.up();
  await page.mouse.wheel(0, -40);
  await expect.poll(() => picture(viewer)).not.toBe(before);
  expect(await top()).toBe(moved);
});

test('a page with a viewer is accessible', async ({ page }) => {
  await open(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join('\n')}`)).toEqual([]);
});

test('the download is a zip with the design files', async ({ page }) => {
  const viewer = await open(page);
  const answer = await page.request.get((await viewer.getByRole('link', { name: 'Download the files' }).getAttribute('href'))!);
  expect(answer.headers()['content-type']).toContain('zip');
  const body = await answer.body();
  expect(body.subarray(0, 4).toString('latin1')).toBe('PK\x03\x04');
  expect(body.toString('latin1')).toContain('/world.ae');
});

test.describe('without WebGL', () => {
  test('the picture and the source stay', async ({ page }) => {
    await page.addInitScript(() => {
      const { getContext } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return kind === 'webgl2' ? null : Reflect.apply(getContext, this, [kind, ...rest]);
      } as typeof getContext;
    });
    await page.goto(await findPage(page));
    const viewer = page.locator('.plan').first();
    await viewer.scrollIntoViewIfNeeded();
    await expect(viewer).toHaveAttribute('data-still', '');
    await expect(viewer.getByRole('img')).toBeVisible();
    await expect(viewer.getByRole('button', { name: 'Planned' })).toBeHidden();
    await expect(viewer.locator('pre:visible')).toHaveCount(1);
  });
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('the picture and every file show', async ({ page }) => {
    await page.goto(await findPage(page));
    const viewer = page.locator('.plan').first();
    await expect(viewer.getByRole('img')).toBeVisible();
    await expect(viewer.getByText(/^world /)).toBeVisible();
    await expect(viewer.getByRole('button')).toHaveCount(0);
  });
});

test('the bars of a viewer fit at every width', async ({ page }) => {
  for (const path of ['/docs/latest/', '/docs/latest/guides/gallery/']) {
    await page.goto(path);
    await expect(page.locator('.plan').first()).toBeAttached();
    for (let width = 320; width <= 1680; width += 40) {
      await page.setViewportSize({ width, height: 900 });
      const wrong = await page.locator('.plan').evaluateAll((plans) =>
        plans.flatMap((plan) => {
          const bar = plan.querySelector('.plan-bar')!;
          const edge = bar.getBoundingClientRect().right;
          const out = [...bar.querySelectorAll('button')].filter((button) => button.offsetWidth && button.getBoundingClientRect().right > edge + 0.5);
          const rows = new Set([...plan.querySelectorAll<HTMLElement>('.files-tabs button')].map((tab) => tab.offsetTop));
          return [...out.map((button) => button.ariaLabel ?? button.textContent), ...(rows.size > 1 ? ['tabs wrap'] : [])];
        }),
      );
      expect(wrong, `${path} at ${width}`).toEqual([]);
    }
  }
});

test('choosing a file brings its tab into the row', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/docs/latest/guides/gallery/');
  const row = page.locator('.plan .files-tabs').first();
  const last = row.getByRole('button').last();
  await last.focus();
  await page.keyboard.press('Enter');
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  const fits = await last.evaluate((tab) => tab.getBoundingClientRect().right <= tab.parentElement!.getBoundingClientRect().right + 1);
  expect(fits).toBe(true);
});
