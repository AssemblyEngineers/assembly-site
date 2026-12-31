/**
 * The versions of the documentation. Each is a folder in src/docs with its
 * pages, the engine's data, and the notes on commands and findings.
 */
export interface Version {
  /** The folder's name: `latest`, or a number such as `0.6`. */
  id: string;
  /** The engine version it describes. The latest has none until a release. */
  number: string | null;
  /** The exact release that the pages and the reference were made from, such as 0.6.2. */
  release?: string;
  /** The address its pages are under, such as /docs/0.6/. */
  base: string;
}

const files = import.meta.glob<{ version: string | null; release?: string }>('../docs/*/version.json', { eager: true, import: 'default' });

/** Newest first. */
export const versions: Version[] = Object.entries(files)
  .map(([path, { version, release }]) => {
    const id = path.split('/').at(-2)!;
    return { id, number: version, release, base: `/docs/${id}/` };
  })
  .sort((a, b) =>
    a.id === 'latest' ? -1 : b.id === 'latest' ? 1 : b.id.localeCompare(a.id, 'en', { numeric: true }),
  );

export const [latest] = versions;
export const versionName = ({ number }: Version) => number ?? 'Latest';
