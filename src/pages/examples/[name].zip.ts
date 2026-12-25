/** The files of each example site, to download and plan. */
import type { APIRoute, GetStaticPaths } from 'astro';
import { exampleFiles, exampleNames } from '../../lib/example-files.mjs';
import { zip } from '../../lib/zip';

export const getStaticPaths: GetStaticPaths = () => exampleNames().map((name) => ({ params: { name } }));

export const GET: APIRoute = ({ params }) => {
  const name = params.name!;
  const files = exampleFiles(name).map(({ path, content }) => ({ path: `${name}/${path}`, content }));
  return new Response(zip(files), { headers: { 'Content-Type': 'application/zip' } });
};
