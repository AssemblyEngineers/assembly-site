import latest from '../src/docs/latest/version.json';
import { everywhere, hashed, page, withCharset } from './headers.mjs';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/*
 * Does what nginx does for QA: an agent that asks for Markdown gets a page's
 * Markdown copy at the page's own address, and Safari gets films in parts, which
 * it needs to play them. wrangler.jsonc says which addresses
 * come here. Cloudflare serves the rest without running this.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/healthz') return answer(new Response('ok\n', { headers: { 'Content-Type': 'text/plain' } }));

    if (/\.(mp4|webm)$/.test(pathname)) return film(request, env);

    const versioned = versionedPage(pathname);
    if (versioned) return answer(new Response(null, { status: 302, headers: { Location: versioned + url.search } }));

    const wantsMarkdown = /text\/markdown/i.test(request.headers.get('Accept') ?? '');
    const file = (path: string) => env.ASSETS.fetch(new Request(new URL(path, url), request));

    // Other sites put the Markdown of /page/ at /page/index.md, and adding .md to
    // an address that ends in a slash gives /page/.md.
    const alias = pathname.match(/^(\/docs\/.+)\/(?:index)?\.md$/);
    if (alias) return found(await file(`${alias[1]}.md`), true);
    if (pathname.endsWith('.md')) return found(await file(pathname), true);

    // Not permanent, so that a browser asks again.
    if (/^\/docs\/?$/.test(pathname)) return answer(new Response(null, { status: 302, headers: { Location: '/docs/latest/' } }));

    if (wantsMarkdown) {
      const copy = await file(pathname === '/' ? '/docs/latest.md' : `${pathname.replace(/\/$/, '')}.md`);
      if (copy.status !== 404) return found(copy, true);
    }
    return found(await file(pathname + url.search), wantsMarkdown);

    async function found(response: Response, markdown: boolean): Promise<Response> {
      if (response.status !== 404 || !markdown) return answer(response);
      // Without the request's headers, which could ask for only a part.
      const missing = await env.ASSETS.fetch(new Request(new URL('/404.md', url)));
      return answer(new Response(request.method === 'HEAD' ? null : missing.body, { status: 404, headers: missing.headers }));
    }
  },
};

/**
 * Where an address with a version leads, if it isn't a folder of its own. The
 * version that is the latest has its pages under /docs/latest/, and a release such
 * as 0.5.2 has them with its version, 0.5.
 */
function versionedPage(pathname: string): string | undefined {
  const [, version, patch, rest = '/'] = pathname.match(/^\/docs\/(\d+\.\d+)(\.\d+)?(\/[\w./-]*)?$/) ?? [];
  if (version === latest.version) return `/docs/latest${rest}`;
  // ae 0.7.0 prints addresses with its own version, and it is out a little before its pages are.
  if (version === '0.7') return `/docs/latest${rest}`;
  return patch && `/docs/${version}${rest}`;
}

/** Cloudflare always sends a file whole. The films are a few megabytes, so one fits in memory. */
async function film(request: Request, env: Env): Promise<Response> {
  const whole = await env.ASSETS.fetch(request);
  if (whole.status !== 200) return answer(whole, whole.status === 304 ? hashed : page);
  const headers = new Headers(whole.headers);
  headers.set('Accept-Ranges', 'bytes');

  // Several ranges at once, or a range of an older file, get the whole film.
  const [, first, last] = request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  const older = request.headers.get('If-Range');
  if (request.method !== 'GET' || (!first && !last) || (older && older !== headers.get('ETag'))) {
    return answer(new Response(whole.body, { headers }), hashed);
  }

  const bytes = await whole.arrayBuffer();
  const size = bytes.byteLength;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  headers.delete('Content-Length');
  if (start > end) {
    headers.set('Content-Range', `bytes */${size}`);
    return answer(new Response(null, { status: 416, headers }), page);
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  return answer(new Response(bytes.slice(start, end + 1), { status: 206, headers }), hashed);
}

function answer(response: Response, cache: Record<string, string> = page): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries({ ...everywhere, ...cache })) headers.set(name, value);
  const type = headers.get('Content-Type');
  if (type) headers.set('Content-Type', withCharset(type));
  // Caches must keep the two forms of an address apart.
  if (cache === page) headers.set('Vary', 'Accept');
  return new Response(response.body, { status: response.status, headers });
}
