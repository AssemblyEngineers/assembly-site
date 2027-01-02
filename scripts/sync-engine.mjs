/**
 * Copies the command and finding data out of an assembly-engine checkout into
 * src/docs/latest/engine, which the reference pages are built from.
 *
 *   node scripts/sync-engine.mjs ../assembly-engine
 *
 * The checkout must have no uncommitted changes to tracked files, so that the
 * commit recorded in source.json is the one the data came from.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

if (!process.argv[2]) {
  console.error('Usage: node scripts/sync-engine.mjs <assembly-engine checkout>');
  process.exit(2);
}
const engine = resolve(process.argv[2]);
const git = (...args) => execFileSync('git', ['-C', engine, ...args], { encoding: 'utf8' }).trim();

if (git('status', '--porcelain', '--untracked-files=no')) {
  console.error('The checkout has uncommitted changes. Commit or stash them first.');
  process.exit(1);
}
execFileSync('./gradlew', ['-q', ':cli:commandReference'], { cwd: join(engine, 'engine'), stdio: 'inherit' });

const read = (path) => JSON.parse(readFileSync(join(engine, path), 'utf8'));
const write = (name, value) =>
  writeFileSync(new URL(`../src/docs/latest/engine/${name}.json`, import.meta.url), `${JSON.stringify(value, null, 2)}\n`);

const { commands } = read('engine/cli/build/command-reference/commands.json');
/** An option that leaves again before the next release. */
const passing = '--fix-confidence';
for (const command of commands) {
  command.options = command.options?.filter(({ name }) => name !== passing);
  command.usage = command.usage?.map((line) => line.replace(` [${passing}]`, ''));
}
/** Findings of several assemblies in one world (ASS-736), which no command turns on yet. */
const internal = /^AE44\d\d$/;
const findings = Object.entries(read('contracts/findings.json'))
  .filter(([code]) => !internal.test(code))
  .map(([code, finding]) => ({ code, ...finding }))
  .sort((a, b) => a.code.localeCompare(b.code));
const commit = git('rev-parse', 'HEAD');
const apiVersion = (name) => {
  const file = `engine/${name}-api/build.gradle.kts`;
  const found = /^version = "([\d.]+)"$/m.exec(readFileSync(join(engine, file), 'utf8'));
  if (!found) throw new Error(`${file} has no version`);
  return found[1];
};
const api = { authoring: apiVersion('authoring'), extension: apiVersion('extension') };
write('commands', commands);
write('findings', findings);
write('source', { repository: 'AssemblyEngineers/assembly-engine', commit, api });
console.log(`${commands.length} commands and ${findings.length} findings from ${commit.slice(0, 8)}, authoring API ${api.authoring}, extension API ${api.extension}`);
