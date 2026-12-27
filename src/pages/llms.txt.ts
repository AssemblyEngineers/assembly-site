import type { APIRoute } from 'astro';
import { agentIndex } from '../lib/agent-index';
import { latest } from '../lib/versions';

export const GET: APIRoute = async ({ site }) => new Response(await agentIndex(latest, site!));
