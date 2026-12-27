/** The engine's own catalogs of commands and findings, as they are in the version's engine folder. */
import type { APIRoute } from 'astro';
import { versions } from '../../../lib/versions';

const files = import.meta.glob<unknown>('../../../docs/*/engine/{commands,findings}.json', { eager: true, import: 'default' });

export const getStaticPaths = () =>
  versions.flatMap((version) =>
    ['commands', 'findings'].map((data) => ({
      params: { version: version.id, data },
      props: { content: files[`../../../docs/${version.id}/engine/${data}.json`] },
    })),
  );

export const GET: APIRoute<{ content: unknown }> = ({ props }) => Response.json(props.content);
