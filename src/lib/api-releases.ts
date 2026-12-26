/** Finds a release of the authoring, extension, or Studio API on a version's "What changed" page. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Api = 'authoring' | 'extension' | 'studio';

const page = 'extensions/what-changed';

/** The address of a release's entry. Stops the build when the page has none. */
export function releaseUrl(version: string, api: Api, number: string): string {
  const file = `src/docs/${version}/pages/${page}.mdx`;
  const headings = [...readFileSync(join(process.cwd(), file), 'utf8').matchAll(/^## (.+)$/gm)].map(([, text]) => text);
  const heading = headings.find((text) => ` ${text.toLowerCase()} `.includes(` ${api} api ${number} `));
  if (!heading) throw new Error(`${file} has no heading for ${api} API ${number}`);
  const slug = heading.toLowerCase().replaceAll('.', '').replaceAll(' ', '-');
  return `/docs/latest/${page}/#${slug}`;
}
