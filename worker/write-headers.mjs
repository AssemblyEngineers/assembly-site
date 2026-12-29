/* Writes dist/_headers. Wrangler runs this before it serves or deploys the site. */
import { existsSync, writeFileSync } from 'node:fs';
import { everywhere, hashed, page, skills, withCharset } from './headers.mjs';

if (!existsSync('dist/index.html')) throw new Error('Run `pnpm build` first.');

const lines = (headers) => Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`);
writeFileSync('dist/_headers', [
  '/*', ...lines({ ...everywhere, ...page }),
  // A second rule adds to the first, so the first value has to go.
  '/_astro/*', '  ! Cache-Control', ...lines(hashed),
  '/.well-known/agent-skills/*', ...lines(skills),
  // The Worker doesn't see these.
  '/*.txt', '  ! Content-Type', `  Content-Type: ${withCharset('text/plain')}`,
  '',
].join('\n'));
