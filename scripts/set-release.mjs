/**
 * Names the newest version of a product in public/releases.json, which
 * `ae` reads. This is the last step of a release, when the downloads
 * are public. See "Publish it" in the README.
 *
 *   node scripts/set-release.mjs <product> <version>
 */
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../public/releases.json', import.meta.url);
const { format, releases } = JSON.parse(readFileSync(file, 'utf8'));
const stop = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};

const [product, version, ...rest] = process.argv.slice(2);
if (!product || !version || rest.length) stop('Usage: node scripts/set-release.mjs <product> <version>, such as ae 0.7.0', 2);
if (!Object.hasOwn(releases, product)) stop(`${product} is not a product in releases.json. It has ${Object.keys(releases).join(' and ')}.`);
// The Engine reads only this form. See contracts/new-versions.md there.
if (!/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(version)) stop(`${version} is not a version. It has to be three numbers, such as 0.7.0.`);

const current = releases[product];
const order = (text) => text.split('.').map(Number);
const difference = order(version).map((number, index) => number - order(current)[index]).find((step) => step !== 0) ?? 0;
if (difference < 0) stop(`releases.json already names ${product} ${current}, which is newer than ${version}.`);

releases[product] = version;
const entries = Object.entries(releases).map(([name, number]) => `${JSON.stringify(name)}: ${JSON.stringify(number)}`);
writeFileSync(file, `{"format": ${JSON.stringify(format)}, "releases": {${entries.join(', ')}}}\n`);
console.log(difference ? `${product} ${current} -> ${version}` : `releases.json already names ${product} ${version}`);
