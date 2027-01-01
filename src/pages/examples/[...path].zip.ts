/** The files of each example, to download and plan. Those of an older version are under its number. */
import type { APIRoute, GetStaticPaths } from 'astro';
import { exampleFiles, exampleNames } from '../../lib/example-files.mjs';
import { versions } from '../../lib/versions';
import { zip } from '../../lib/zip';

export const getStaticPaths: GetStaticPaths = () =>
  versions.flatMap(({ id }) =>
    exampleNames(id).map((name) => ({ params: { path: id === 'latest' ? name : `${id}/${name}` }, props: { name, version: id } })),
  );

export const GET: APIRoute = ({ props: { name, version } }) => {
  const files = exampleFiles(name, version).map(({ path, content }) => ({ path: `${name}/${path}`, content }));
  return new Response(zip(files), { headers: { 'Content-Type': 'application/zip' } });
};
