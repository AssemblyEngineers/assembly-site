/** The pages for search engines. Older versions of the documentation stay out, since their pages point to the latest. */
import type { APIRoute } from 'astro';
import { allDocs, docUrl } from '../lib/docs';
import { latest } from '../lib/versions';

export const GET: APIRoute = async ({ site }) => {
  const pages = ['/', '/extensions/', '/extensions/earthworks/', latest.base, ...(await allDocs(latest)).map(docUrl)];
  const urls = pages.map((page) => `  <url><loc>${new URL(page, site)}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
};
