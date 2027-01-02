/**
 * Checks every `ae` command the built site shows against the options of the
 * `ae` its pages are for: src/docs/<version>/engine/commands.json, which
 * scripts/sync-engine.mjs takes from the engine. check-site.mjs runs it, so a
 * page with an unknown, misspelled or missing option stops the build.
 *
 *   node scripts/check-commands.mjs                 checks dist
 *   node scripts/check-commands.mjs --ae <path>     also gives each command to a
 *                                                   real ae, in an empty folder,
 *                                                   and compares the two answers
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { glob } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { select, selectAll } from 'hast-util-select';
import { toText } from 'hast-util-to-text';
import rehypeParse from 'rehype-parse';
import { unified } from 'unified';

/** Commands that are wrong on purpose, with the page, in any version, that explains the mistake. */
const wrongOnPurpose = [
  ['/reference/findings/ae1003/', 'ae plan --assembly garden --snapshot <snapshot-hash>'],
  ['/reference/findings/ae1003/', 'ae plan --snapshot <snapshot-hash>'],
  ['/reference/findings/ae1003/', 'ae plan --assembly garden --snapshot 00bcae6d'],
  ['/reference/findings/ae1003/', 'ae plna'],
  ['/reference/findings/ae1003/', 'ae plan --asembly garden'],
  ['/reference/findings/ae1003/', 'ae plan --assembly garden --json'],
  ['/reference/findings/ae1003/', 'ae plan --assembly=garden'],
  ['/reference/findings/ae1003/', 'ae plan --assembly --snapshot <hash>'],
];

/** Splits a command line into words as a shell does, up to a pipe or redirection. `<two words>` stays one word. */
function words(line) {
  const found = line.match(/(?:<[^<>\s][^<>]*>|"[^"]*"|'[^']*'|\\.|[^\s"'\\])+/g) ?? [];
  const end = found.findIndex((word) => /^(?:\||\|\||&&|;|<|>|>>|#.*)$/.test(word));
  return end < 0 ? found : found.slice(0, end);
}

/** The ways to call a command, each as the options and arguments it can't do without. */
function forms(command) {
  return command.usage.flatMap((usage) => {
    let rest = usage.slice(command.name.length);
    while (/\[[^[\]]*\]/.test(rest)) rest = rest.replace(/\[[^[\]]*\](?:\.\.\.)?/g, ' ');
    return rest.split(' | ').map((form) => {
      const needed = { options: [], arguments: 0 };
      const parts = form.match(/--[\w-]+|<[^>]+>/g) ?? [];
      parts.forEach((part, i) => {
        if (part.startsWith('--')) needed.options.push(part);
        else if (!command.options.find(({ name }) => name === parts[i - 1])?.value) needed.arguments++;
      });
      return needed;
    });
  });
}

/** An option, or a word like `rollback --stage` that the engine lists only in the usage line. */
const optionOf = (command, word) =>
  command.options.find(({ name }) => name === word) ??
  (command.usage.some((usage) => usage.match(/--[\w-]+/g)?.includes(word)) ? { name: word } : undefined);

/** What is wrong with a command line, or nothing. A mention in a sentence may leave out what it needs. */
function faultOf(line, commands, mention) {
  const byName = new Map(commands.map((command) => [command.name, command]));
  const root = byName.get('ae');
  const rest = words(line).slice(1);
  // `ae help plan` and `ae plan -h` are `ae plan --help`.
  const asks = rest[0] === 'help';
  if (asks) rest.shift();
  for (const [i, word] of rest.entries()) if (word === '-h') rest[i] = '--help';
  let help = false;
  while (rest[0]?.startsWith('-')) {
    const word = rest.shift();
    if (!root.options.some(({ name }) => name === word)) return `ae has no option ${word}`;
    if (word === '--help' || word === '--version') help = true;
  }
  let command = root;
  while (rest.length && byName.has(`${command.name} ${rest[0]}`)) command = byName.get(`${command.name} ${rest.shift()}`);
  if (asks) return rest.length ? `${command.name} has no command ${rest[0]}` : undefined;
  if (help) return;
  if (command.subcommands.length) {
    if (rest.includes('--help') || (!rest.length && mention)) return;
    return rest.length ? `${command.name} has no command ${rest[0]}` : `${command.name} needs a command`;
  }
  const given = [];
  let count = 0;
  let open = false;
  let element;
  while (rest.length) {
    const word = rest.shift();
    if (/^(?:…|\.\.\.)$/.test(word)) open = true;
    else if (word.startsWith('--')) {
      const option = optionOf(command, word);
      if (!option) return `${command.name} has no option ${word}`;
      if (given.includes(word) && !option.repeatable) return `${command.name} takes ${word} once`;
      given.push(word);
      if (option.value && (!rest.length || rest[0].startsWith('--'))) {
        if (!mention) return `${word} needs a value, ${option.value}`;
      } else if (option.value) rest.shift();
    } else {
      element ??= word;
      count++;
    }
  }
  if (given.includes('--help') || open) return;
  const most = command.arguments.some(({ repeatable }) => repeatable) ? Infinity : command.arguments.length;
  if (count > most) return `${command.name} has too many arguments`;
  const assembly = command.options.find(({ name, description }) => name === '--assembly' && /local element name/.test(description));
  if (assembly && element && !/[.<]/.test(element) && !given.includes('--assembly')) return `${command.name} needs --assembly for the element ${element}`;
  // A sentence can name a command, or one option of it. With two options it shows how to call it.
  if (mention && given.length < 2) return;
  const lacks = forms(command).map((form) => [
    ...form.options.filter((name) => !given.includes(name)),
    ...(count < form.arguments ? ['an argument'] : []),
  ]);
  if (lacks.every((list) => list.length)) return `${command.name} needs ${lacks.sort((a, b) => a.length - b.length)[0].join(' and ')}`;
}

/** The command lines in a block of code, with lines that end in a backslash joined. */
const linesOf = (code) =>
  code
    .replace(/\\\n\s*/g, ' ')
    .split('\n')
    .map((line) => line.trim().replace(/^\$ /, ''))
    .filter((line) => /^ae (?!\d|was |no longer |says )/.test(line));
const quotedIn = (text) =>
  [...text.matchAll(/`(ae [^`]+)`/g)].map(([, line]) => line.replace(/\\?\n\s*/g, ' ')).filter((line) => !/^ae \d|\$\{/.test(line));

/** Every command of the built site and of the texts that aren't pages. */
async function shown(root) {
  const found = [];
  for await (const file of glob('**/*.html', { cwd: root })) {
    const page = `/${file.replace(/(^|\/)index\.html$/, '$1')}`;
    const tree = unified().use(rehypeParse).parse(readFileSync(join(root, file), 'utf8'));
    const version = page.match(/^\/docs\/([^/]+)\//)?.[1] ?? 'latest';
    const add = (line, mention) => found.push({ page, version, line, mention });
    const synopsis = /\/reference\/commands\/./.test(page) && select('#usage ~ * pre', tree);
    if (synopsis) found.push({ page, version, usage: toText(synopsis, { whitespace: 'pre' }) });
    for (const node of selectAll('pre', tree)) {
      if (node === synopsis) continue;
      const code = toText(node, { whitespace: 'pre' });
      for (const line of linesOf(code)) add(line, false);
      for (const line of quotedIn(code)) add(line, true);
    }
    for (const node of selectAll(':not(pre) > code', tree)) {
      const line = toText(node).trim();
      if (/^ae (?!\d|was |no longer |says )/.test(line)) add(line, true);
    }
  }
  for (const file of await Array.fromAsync(glob(['src/skills/**/*.md', 'src/docs/*/*.ts', 'README.md']))) {
    const text = readFileSync(file, 'utf8');
    const version = file.match(/^src\/docs\/([^/]+)\//)?.[1] ?? 'latest';
    for (const line of file.endsWith('.md') ? linesOf(text) : []) found.push({ page: file, version, line, mention: false });
    for (const line of quotedIn(text)) found.push({ page: file, version, line, mention: true });
  }
  return found;
}

const versions = () => new Map(readdirSync('src/docs', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => [name, JSON.parse(readFileSync(`src/docs/${name}/engine/commands.json`, 'utf8'))]));

const isOnPurpose = ({ page, line }) => wrongOnPurpose.some(([at, command]) => page.endsWith(at) && line === command);

export async function checkCommands(root = 'dist') {
  const known = versions();
  const found = await shown(root);
  const problems = [];
  for (const entry of found) {
    const commands = known.get(entry.version);
    if (entry.usage) {
      // The usage of a page can be written by hand. It has to name the options of the engine.
      const command = commands.find(({ name }) => name.replaceAll(' ', '-') === `ae-${entry.page.split('/').at(-2)}`);
      const shownOptions = new Set(entry.usage.match(/--[\w-]+/g));
      const names = [...new Set([...command.options.map(({ name }) => name), ...command.usage.flatMap((usage) => usage.match(/--[\w-]+/g) ?? [])])].filter((name) => name !== '--help');
      for (const name of names) if (!shownOptions.has(name)) problems.push(`${entry.page} leaves ${name} out of the usage`);
      for (const name of shownOptions) if (!names.includes(name)) problems.push(`${entry.page} has ${name} in the usage, which ${command.name} doesn't have`);
      continue;
    }
    const fault = faultOf(entry.line, commands, entry.mention);
    if (fault && !isOnPurpose(entry)) problems.push(`${entry.page} shows "${entry.line}": ${fault}`);
    if (!fault && isOnPurpose(entry)) problems.push(`${entry.page} shows "${entry.line}" as a mistake, but it is right`);
  }
  return { count: found.length, problems: [...new Set(problems)], found, known };
}

/** These would change the settings of whoever runs the check: Java finds the home folder without HOME. */
const changesSettings = (line) => /^ae update .*--notice/.test(line);

/** Gives the commands for the latest version to a real ae. Nothing can happen: each runs in an empty folder without a server, and `ae update` finds no newer version. */
async function compare(ae, { found, known }) {
  const lines = [...new Set(found.filter(({ version, line, mention }) => version === 'latest' && line && !mention && !changesSettings(line)).map(({ line }) => line))];
  const samples = { hash: '00bcae6d', code: 'AE1003', plan: 'p-0119754bd6bcf718', receipt: 'r-000000000001', fingerprint: 'a'.repeat(64), path: '.ae-world/plans/p-0119754bd6bcf718/renders/iso.after.png' };
  const sample = (word) => word.replace(/<([^>]+)>/g, (_, name) => samples[Object.keys(samples).find((key) => name.endsWith(key))] ?? 'sample').replace(/^["']|["']$/g, '').replace(/^x,y,z$/, '0,0,0');
  const base = mkdtempSync(join(tmpdir(), 'ae-commands-'));
  const wrong = [];
  const queue = lines.map((line, i) => [line, i]);
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 3)) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [line, i] = next;
      const cwd = join(base, String(i), 'world');
      mkdirSync(cwd, { recursive: true });
      const answer = await new Promise((done) => {
        const child = execFile(ae, words(line).slice(1).map(sample), { cwd, timeout: 60_000, env: { ...process.env, HOME: join(base, String(i)), AE_LOG: 'off', AE_RELEASES: 'http://127.0.0.1:9/' } }, (_, out, err) => done(out + err));
        child.stdin.end();
      });
      const refused = answer.match(/^.*AE1003.*$/m)?.[0];
      const fault = faultOf(line, known.get('latest'), false);
      const explains = /^ae (--json )?explain /.test(line);
      if (!explains && Boolean(refused) !== Boolean(fault)) wrong.push(`"${line}": this check says ${fault ?? 'it is right'}, ae says ${refused ?? 'nothing about the options'}`);
    }
  }));
  rmSync(base, { recursive: true });
  return { count: lines.length, wrong };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await checkCommands();
  console.log(`${result.count} commands checked`);
  const at = process.argv.indexOf('--ae');
  if (at > 0) {
    const { count, wrong } = await compare(resolve(process.argv[at + 1]), result);
    console.log(`${count} of them given to ae`);
    result.problems.push(...wrong);
  }
  if (result.problems.length) {
    console.error(`${result.problems.length} problems:\n${result.problems.map((problem) => `  ${problem}`).join('\n')}`);
    process.exit(1);
  }
}
