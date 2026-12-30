/*
 * The headers that nginx/default.conf sends, for Cloudflare. index.ts puts them
 * on what the Worker answers, and write-headers.mjs on the files that Cloudflare
 * serves without it. Change them there too: QA runs on nginx.
 *
 * nginx also says no-transform. Cloudflare would then send the pages uncompressed.
 */
export const everywhere = {
  // Search runs a WebAssembly module, which wasm-unsafe-eval allows and nothing else.
  // Cloudflare adds the Web Analytics script, which sends to the site's own address. QA has none, so nginx doesn't allow it.
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com; connect-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; media-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export const page = { 'Cache-Control': 'public, max-age=300' };
export const hashed = { 'Cache-Control': 'public, max-age=31536000, immutable' };
/** Cloudflare leaves the charset out, and a browser may then guess wrong. */
export const withCharset = (type) => (/^text\/[\w.+-]+$/.test(type) ? `${type}; charset=utf-8` : type);
/** Lets tools that run in a browser read the skills. */
export const skills = { 'Access-Control-Allow-Origin': '*' };
