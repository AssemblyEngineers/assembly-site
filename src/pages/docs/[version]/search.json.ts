import type { APIRoute } from 'astro';
import { searchData } from '../../../lib/search';
import { versions, type Version } from '../../../lib/versions';

export const getStaticPaths = () => versions.map((version) => ({ params: { version: version.id }, props: { version } }));

export const GET: APIRoute<{ version: Version }> = async ({ props }) => Response.json(await searchData(props.version));
