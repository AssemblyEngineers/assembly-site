/** The sample projects of the extension pages, to download and build. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import { zip } from '../../lib/zip';

const folder = join(process.cwd(), 'samples');

export const getStaticPaths: GetStaticPaths = () =>
  readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => ({ params: { name } }));

export const GET: APIRoute = ({ params }) => {
  const root = join(folder, params.name!);
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
    .filter((path) => !/(^|\/)(\.|build\/)/.test(path))
    .sort()
    .map((path) => ({ path, content: readFileSync(join(folder, path)) }));
  return new Response(zip(files), { headers: { 'Content-Type': 'application/zip' } });
};
