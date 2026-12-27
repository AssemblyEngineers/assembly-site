import type { APIRoute } from 'astro';
import { agentIndex } from '../../lib/agent-index';
import { versions, type Version } from '../../lib/versions';

export const getStaticPaths = () => versions.map((version) => ({ params: { version: version.id }, props: { version } }));

export const GET: APIRoute<{ version: Version }> = async ({ props, site }) => new Response(await agentIndex(props.version, site!));
