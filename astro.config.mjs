import mdx from '@astrojs/mdx';
import { defineConfig } from 'astro/config';
import { markdownCopies } from './src/lib/markdown-copies.mjs';
import { shikiConfig } from './src/lib/shiki.mjs';

export default defineConfig({
  site: 'https://assemblyengine.org',
  trailingSlash: 'always',
  // nginx does this too. This one serves `pnpm dev` and `pnpm preview`.
  redirects: {
    '/docs/': '/docs/latest/',
    '/docs/latest/reference/language/site/': '/docs/latest/reference/language/world/',
  },
  // The content security policy allows no inline styles or scripts.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
  markdown: { shikiConfig },
  integrations: [mdx(), markdownCopies()],
});
