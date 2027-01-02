import { expect, test } from './site';

/* What coding agents read. The links in it are checked by scripts/check-site.mjs. */

const page = '/docs/latest/guides/first-plan';

test('the index says how to start and lists the pages in reading order', async ({ request }) => {
  const text = await (await request.get('/llms.txt')).text();
  expect(text).toMatch(/^# Assembly Engine\n\n> /);
  expect(text.indexOf('guides/first-plan.md)')).toBeLessThan(text.indexOf('concepts/how-plans-work.md)'));
  expect(text).toContain('ae explain AE4091');
  expect(text).not.toMatch(/^- \[.*findings\/ae\d/m);
  expect(await (await request.get('/docs/latest.md')).text()).toBe(text);
});

test('a copy leads to the index and to other copies', async ({ request }) => {
  const text = await (await request.get(`${page}.md`)).text();
  // The container's copies lead to other copies on the same server.
  expect(text.slice(0, 600)).toMatch(/All pages: (https:\/\/assemblyengine\.org)?\/llms\.txt/);
  expect(text).toContain(`Page: https://assemblyengine.org${page}/`);
  expect(text).toMatch(/\]\((https:\/\/assemblyengine\.org)?\/docs\/latest\/[^)]+\.md/);
  expect(text).not.toMatch(/\]\((https:\/\/assemblyengine\.org)?\/docs\/[^)]+\/\)/);
});

test('a page leads to its copy', async ({ page: tab }) => {
  await tab.goto(`${page}/`);
  await expect(tab.locator('link[rel="alternate"][type="text/markdown"]')).toHaveAttribute('href', `${page}.md`);
  await expect(tab.getByRole('link', { name: 'Read as Markdown' })).toHaveAttribute('href', `${page}.md`);
});

test('the engine’s catalogs are data', async ({ request }) => {
  expect(JSON.stringify(await (await request.get('/docs/latest/findings.json')).json())).toContain('AE4091');
  expect(JSON.stringify(await (await request.get('/docs/latest/commands.json')).json())).toContain('--snapshot');
});

test('robots and search engines find the pages', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://assemblyengine.org/sitemap.xml');
  expect(await (await request.get('/sitemap.xml')).text()).toContain(`<loc>https://assemblyengine.org${page}/</loc>`);
});

/* The rest is the work of nginx or the Worker, which the preview server doesn't do. */
test.describe('from the server', () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await request.get('/healthz')).ok(), 'needs the container or the Worker');
  });
  const markdown = { headers: { Accept: 'text/markdown, text/html, */*' } };

  test('an agent that asks for Markdown gets it at the page’s address', async ({ request }) => {
    const copy = await (await request.get(`${page}.md`)).text();
    for (const address of [`${page}/`, page]) {
      const answer = await request.get(address, markdown);
      expect(answer.headers()['content-type']).toBe('text/markdown; charset=utf-8');
      expect(answer.headers()['vary']).toContain('Accept');
      expect(answer.headers()['content-security-policy']).toBeTruthy();
      expect(await answer.text()).toBe(copy);
    }
    const index = await (await request.get('/llms.txt')).text();
    for (const address of ['/', '/docs/', '/docs/latest/']) {
      const answer = await request.get(address, markdown);
      expect(answer.headers()['content-type']).toBe('text/markdown; charset=utf-8');
      expect(await answer.text()).toBe(index);
    }
    expect((await request.get('/docs/latest/search.json', markdown)).headers()['content-type']).toContain('application/json');
  });

  test('a browser gets the page', async ({ request }) => {
    const answer = await request.get(`${page}/`, { headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
    expect(answer.headers()['content-type']).toBe('text/html; charset=utf-8');
    expect(answer.headers()['vary']).toMatch(/Accept(,|$)/);
    expect((await request.get('/')).headers()['content-type']).toBe('text/html; charset=utf-8');
  });

  test('a copy has two other addresses that agents try', async ({ request }) => {
    const copy = await (await request.get(`${page}.md`)).text();
    for (const address of [`${page}/index.md`, `${page}/.md`]) expect(await (await request.get(address)).text()).toBe(copy);
    expect((await request.get('/docs/latest/index.md')).headers()['content-type']).toContain('text/markdown');
  });

  test('a missing page answers in the form it was asked for', async ({ request }) => {
    for (const [address, options] of [['/docs/latest/guides/nothing.md', {}], ['/docs/latest/guides/nothing/', markdown]] as const) {
      const answer = await request.get(address, options);
      expect(answer.status()).toBe(404);
      expect(answer.headers()['content-type']).toContain('text/markdown');
      expect(await answer.text()).toContain('/llms.txt');
    }
    const answer = await request.get('/docs/latest/guides/nothing/');
    expect(answer.status()).toBe(404);
    expect(answer.headers()['content-type']).toContain('text/html');
  });

  test('a film can be had in parts, which Safari needs', async ({ request }) => {
    const html = await (await request.get('/docs/latest/guides/studio/shape-ground/')).text();
    const film = html.match(/\/_astro\/[^"]+\.mp4/)![0];
    const whole = await (await request.get(film)).body();
    for (const [range, part] of [['0-1', whole.subarray(0, 2)], ['100-', whole.subarray(100)], ['-50', whole.subarray(-50)]] as const) {
      const answer = await request.get(film, { headers: { Range: `bytes=${range}` } });
      expect(answer.status()).toBe(206);
      expect(answer.headers()['content-range']).toMatch(new RegExp(`/${whole.length}$`));
      expect((await answer.body()).equals(part)).toBe(true);
      expect(answer.headers()['cache-control']).toContain('immutable');
    }
    expect((await request.get(film, { headers: { Range: `bytes=${whole.length}-` } })).status()).toBe(416);
  });

  test('ae can read the newest versions', async ({ request }) => {
    const answer = await request.get('/releases.json', { maxRedirects: 0 });
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toContain('application/json');
    const text = await answer.text();
    // `ae` reads no more than this. See contracts/new-versions.md in the Engine.
    expect(text.length).toBeLessThanOrEqual(4096);
    const { format, releases } = JSON.parse(text);
    expect(format).toBe('releases-1');
    for (const product of ['ae', 'studio']) expect(releases[product]).toMatch(/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/);
  });

  test('tools can find the skill', async ({ request }) => {
    const answer = await request.get('/.well-known/agent-skills/index.json');
    expect(answer.headers()['content-type']).toContain('application/json');
    expect(answer.headers()['access-control-allow-origin']).toBe('*');
    const [skill] = (await answer.json()).skills;
    const archive = await request.get(skill.url);
    expect(archive.headers()['content-type']).toBe('application/zip');
    expect((await archive.body()).subarray(0, 2).toString()).toBe('PK');
    expect((await request.get('/.well-known/agent-skills/assembly-engine/SKILL.md')).headers()['content-type']).toContain('text/markdown');
    expect((await request.get('/.git/config')).status()).toBe(404);
  });
});
