/**
 * The reference pages of each version, made from the engine's own data. A page
 * in the version's pages folder with the same address takes the place of a made one.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { releaseUrl } from './api-releases';
import type { Doc } from './docs';
import type { Version } from './versions';

export interface CommandNotes {
  name: string;
  description: string;
  summary: string;
  reads: string;
  writes: string;
  contacts: string;
  example: string;
  /** Replaces the engine's usage line. */
  usage?: string[];
  /** Paragraphs under the usage. `code` marks code. */
  notes?: string[];
}

interface EngineCommand {
  name: string;
  description: string;
  usage: string[];
  arguments: { name: string; description: string; required: boolean; repeatable: boolean }[];
  options: { name: string; description: string; required: boolean; repeatable: boolean; value?: string }[];
  subcommands: string[];
}

export interface Command extends EngineCommand {
  notes: CommandNotes;
}

export interface Finding {
  code: string;
  name: string;
  severity: string;
  downgradable: boolean;
  causes: string[];
  message: string;
  remedy: string;
  /** One short instruction per cause, for some findings. */
  steps?: Record<string, string>;
  explanation: string;
  example: string;
  /** A known problem that ends in this finding, in the site's own words. */
  problem?: { title: string; text: string[]; steps?: string[]; after?: string };
  fixes?: { cause: string; title: string; effect: string; mechanical: boolean }[];
}

/** Stops the build when the hand-written notes and the engine's data name different things. */
function mustMatch(what: string, file: string, noted: string[], known: string[]) {
  const missing = known.filter((name) => !noted.includes(name));
  const extra = noted.filter((name) => !known.includes(name));
  if (missing.length) throw new Error(`${file} has no entry for the ${what} ${missing.join(', ')}`);
  if (extra.length) throw new Error(`${file} describes the ${what} ${extra.join(', ')}, which the engine doesn't have`);
}

/** The findings with a page written by hand, whose title and description are in that page. */
function writtenFindings(version: Version): string[] {
  const folder = join(process.cwd(), 'src/docs', version.id, 'pages/reference/findings');
  const files = existsSync(folder) ? readdirSync(folder) : [];
  return files.filter((file) => /^ae\d{4}\.mdx$/.test(file)).map((file) => file.slice(0, -4).toUpperCase());
}

type Folder<T> = Record<string, T>;
const files = {
  commands: import.meta.glob<EngineCommand[]>('../docs/*/engine/commands.json', { eager: true, import: 'default' }),
  findings: import.meta.glob<Finding[]>('../docs/*/engine/findings.json', { eager: true, import: 'default' }),
  commandNotes: import.meta.glob<{ commandNotes: CommandNotes[]; exitStatuses: readonly (readonly [number, string, string])[] }>(
    '../docs/*/commands.ts',
    { eager: true },
  ),
  source: import.meta.glob<{ api: { authoring: string; extension: string } }>('../docs/*/engine/source.json', {
    eager: true,
    import: 'default',
  }),
  findingNotes: import.meta.glob<{
    families: Record<string, string>;
    findingNotes: Record<string, [string, string]>;
    knownProblems?: Record<string, { title: string; text: string[]; steps?: string[]; after?: string }>;
    nameSlots?: Record<string, string>;
    correctedExamples?: Record<string, { engine: string; shown: string }>;
  }>('../docs/*/findings.ts', { eager: true }),
};

export const commandUrl = (name: string) => `/docs/latest/reference/commands/${name.replace(/^ae /, '').replaceAll(' ', '-')}/`;
export const findingUrl = (code: string) => `/docs/latest/reference/findings/${code.toLowerCase()}/`;
export const optionsOf = (command: EngineCommand) => command.options.filter(({ name }) => name !== '--help');

const idOf = (url: string) => url.slice('/docs/latest/'.length, -1);
const fact = (label: string, value: string) => ({ label, value, mono: /^(\.?[\w-]+[./])+\S*$/.test(value) });
const heading = (text: string) => ({ text, slug: text.toLowerCase().replaceAll(' ', '-') });

function read(version: Version) {
  const from = <T>(folder: Folder<T>, file: string) => folder[`../docs/${version.id}/${file}`];
  const engineCommands = from(files.commands, 'engine/commands.json');
  const findings = from(files.findings, 'engine/findings.json');
  const { commandNotes, exitStatuses } = from(files.commandNotes, 'commands.ts');
  const { families, findingNotes, knownProblems = {}, nameSlots = {}, correctedExamples = {} } = from(files.findingNotes, 'findings.ts');
  const runnable = engineCommands.filter((command) => !command.subcommands.length);
  const folder = `src/docs/${version.id}`;

  mustMatch('command', `${folder}/commands.ts`, commandNotes.map(({ name }) => name), runnable.map(({ name }) => name));
  // Stops the build when the page of API releases is missing one the engine has.
  const { api } = from(files.source, 'engine/source.json');
  releaseUrl(version.id, 'authoring', api.authoring);
  releaseUrl(version.id, 'extension', api.extension);

  for (const [code, { engine }] of Object.entries(correctedExamples)) {
    const now = findings.find((entry) => entry.code === code)?.example.trim();
    if (now !== engine) throw new Error(`${folder}/findings.ts corrects an example of ${code} that the engine has changed. Remove the correction.`);
  }

  const written = writtenFindings(version);
  const lost = Object.keys(knownProblems).filter((code) => !findingNotes[code]);
  if (lost.length) throw new Error(`${folder}/findings.ts has known problems for ${lost.join(', ')}, which have no generated page`);
  const twice = written.filter((code) => findingNotes[code]);
  if (twice.length) throw new Error(`${folder}/findings.ts describes ${twice.join(', ')}, which has a page of its own`);
  mustMatch('finding', `${folder}/findings.ts`, [...Object.keys(findingNotes), ...written], findings.map(({ code }) => code));

  /** The commands that do something, in the order of their pages. */
  const commands: Command[] = commandNotes.map((notes) => ({
    ...runnable.find(({ name }) => name === notes.name)!,
    notes,
  }));

  const indexes: Doc[] = [
    {
      version,
      id: 'reference/commands',
      index: 'commands',
      data: {
        title: 'All commands',
        description: 'Everything the ae command can do, what each exit status means, and how to get JSON out of it.',
        summary: `The ${commands.length} commands, with options and exit codes`,
        section: 'reference',
        group: 'Commands',
        order: 0,
        mono: false,
        facts: [
          { label: 'Requires', value: 'macOS or Linux', mono: false },
          { label: 'Runs from', value: 'The folder with your designs', mono: false },
          { label: 'Help', value: 'ae plan --help', mono: true },
        ],
      },
      contents: ['Commands', 'JSON output', 'Exit status'].map(heading),
    },
    {
      version,
      id: 'reference/findings',
      index: 'findings',
      data: {
        title: 'All findings',
        description: 'A finding is how the engine tells you something is wrong. Each has a code you can look up here.',
        summary: `The ${findings.length} finding codes and what to do about them`,
        section: 'reference',
        group: 'Findings',
        order: 0,
        mono: false,
        facts: [
          { label: 'Codes', value: String(findings.length), mono: false },
          { label: 'First digit', value: 'What the engine was doing', mono: false },
          { label: 'In the terminal', value: 'ae explain <code>', mono: true },
        ],
      },
      contents: ['Common findings', 'Reading a finding', ...Object.values(families)].map(heading),
    },
  ];

  const commandDocs: Doc[] = commands.map((command, i) => ({
    version,
    id: idOf(commandUrl(command.name)),
    command,
    data: {
      title: command.name,
      description: command.notes.description,
      summary: command.notes.summary,
      section: 'reference',
      group: 'Commands',
      order: i + 1,
      mono: true,
      facts: [
        fact('Reads', command.notes.reads),
        fact('Writes', command.notes.writes),
        fact('Contacts a server', command.notes.contacts),
      ],
    },
    contents: [
      'Usage',
      command.arguments.some(({ description }) => description) && 'Arguments',
      optionsOf(command).length && 'Options',
      'Example',
      'Exit status',
    ]
      .filter((text) => typeof text === 'string')
      .map(heading),
  }));

  const findingDocs: Doc[] = findings
    .filter(({ code }) => findingNotes[code])
    .map((entry) => ({ ...entry, example: correctedExamples[entry.code]?.shown ?? entry.example, problem: knownProblems[entry.code] }))
    .map((entry) => ({
      version,
      id: idOf(findingUrl(entry.code)),
      entry,
      data: {
        title: findingNotes[entry.code][0],
        description: findingNotes[entry.code][1],
        summary: findingNotes[entry.code][0],
        section: 'reference',
        group: 'Findings',
        order: Number(entry.code.slice(2)),
        mono: false,
        finding: {
          code: entry.code,
          family: `${entry.code.slice(0, 3)}xxx`,
          familyName: families[entry.code.slice(0, 3)],
        },
        facts: [
          { label: 'Severity', value: entry.severity === 'error' ? 'Error' : 'Warning', mono: false },
          { label: 'Name', value: entry.name, mono: true },
          { label: 'Can be downgraded', value: entry.downgradable ? 'Yes' : 'No', mono: false },
        ],
      },
      contents: [
        heading('What you see'),
        heading('How to fix it'),
        entry.problem && { text: entry.problem.title, slug: 'known-problem' },
        entry.fixes && heading('Automatic fixes'),
        entry.causes.length > 1 && heading('Causes'),
        { text: 'An example that raises it', slug: 'example' },
        { text: 'The full explanation', slug: 'details' },
      ].filter((entry) => typeof entry === 'object'),
    }));

  return {
    commands,
    families,
    exitStatuses,
    nameSlots,
    docs: [...indexes, ...commandDocs, ...findingDocs],
    /** Every command's name, longest first, so that a search finds `ae fetch registry` before `ae fetch`. */
    names: engineCommands
      .map(({ name }) => name)
      .filter((name) => name !== 'ae')
      .sort((a, b) => b.length - a.length),
    codes: new Set(findings.map(({ code }) => code)),
    /** The engine's name for each finding, by code. */
    findingNames: new Map(findings.map(({ code, name }) => [code, name])),
    warnings: new Set(findings.filter(({ severity }) => severity === 'warning').map(({ code }) => code)),
  };
}

const known = new Map<string, ReturnType<typeof read>>();

/** The reference of one version. */
export function referenceOf(version: Version) {
  if (!known.has(version.id)) known.set(version.id, read(version));
  return known.get(version.id)!;
}

/** A usage line broken at its options, so it fits a box of code. */
export function wrapUsage(usage: string, width = 64): string {
  const lines = [''];
  for (const part of usage.split(/ (?=--|\[|\|)/)) {
    const line = lines.at(-1)!;
    if (line && line.length + part.length >= width) lines.push(`        ${part}`);
    else lines[lines.length - 1] = line ? `${line} ${part}` : part;
  }
  return lines.join('\n');
}

export interface Piece {
  text: string;
  /** Plain text has no kind. */
  kind?: 'code' | 'cause';
  href?: string;
}

/** Finds the code, commands, findings and causes in a sentence of the catalog, which has no markup. */
export function pieces(text: string, version: Version, finding?: Finding): Piece[] {
  const { names, codes, commands } = referenceOf(version);
  const causes = finding?.causes ?? [];
  const words = causes.filter((cause) => !cause.includes('_')).join('|') || '(?!)';
  const pattern = new RegExp(
    [
      String.raw`(?<code>\bAE[1-8]\d{3}\b)`,
      String.raw`(?<command>\b(?:${names.join('|')})\b(?!/))`,
      // A one-word cause is also an ordinary word, so only where the catalog defines or lists it.
      String.raw`(?<=^|[.] |For |\b(?:${causes.join('|') || '(?!)'})(?:,|,? and|,? or) )(?<word>${words})(?=[ ,.])`,
      String.raw`(?<=[:;,] )(?<defined>${words})(?= (?:is|means|names|covers)\b)`,
      String.raw`(?<plain>--[a-z][a-z-]*|(?:GET|PUT|POST) /\S*[\w>]|ae/scene/\w+|(?<![\w/])(?:\.ae|data|index|accepted|receipts|renders|reports)/(?:(?:<[a-z0-9 ]+>|[\w*./-])*(?:>|[\w*/]))?|[\w<>-]*(?:\.\w+)*\.(?:json|ae|lock|jar|sig)\b|\b[a-z]+(?:_[a-z0-9]+)+\b)`,
    ].join('|'),
    'g',
  );
  const found: Piece[] = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const [all] = match;
    const { code, command, word, defined } = match.groups!;
    if (match.index > end) found.push({ text: text.slice(end, match.index) });
    end = match.index + all.length;
    if (code) found.push({ text: all, kind: 'code', href: codes.has(code) && code !== finding?.code ? findingUrl(code) : undefined });
    else if (command) found.push({ text: all, kind: 'code', href: commands.some(({ name }) => name === command) ? commandUrl(command) : undefined });
    else found.push({ text: all, kind: word || defined || causes.includes(all) ? 'cause' : 'code' });
  }
  if (end < text.length) found.push({ text: text.slice(end) });
  return found;
}

/** A finding's message, with what the engine fills in as <words in angle brackets>. A finding's only cause is filled in. */
export function filledMessage({ code, causes, message }: Finding, version: Version): string {
  const { nameSlots } = referenceOf(version);
  const words: Record<string, string> = { name: nameSlots[code] ?? 'name', type: 'block type' };
  return message.replace('{cause}', causes.length === 1 ? causes[0] : '<cause>').replace(/\{(\w+)\}/g, (_, slot) => `<${words[slot] ?? slot}>`);
}

/**
 * What the catalog says each cause is, where it says so in words that stand on their own, such as
 * "row_length is a row that is longer or shorter than the first". A cause that shares its
 * definition with others, or whose definition leans on the sentence before, is left out.
 */
export function causeMeanings({ causes, explanation }: Finding): Map<string, string> {
  const any = [...causes].sort((a, b) => b.length - a.length).join('|');
  const start = new RegExp(`(^|[:;,] | and | or )((?:${any})(?:(?:, and |, | and | or )(?:${any}))*) (?:(is|are|means?) )?`, 'g');
  /** Another cause that the sentence goes on to, in words the pattern above doesn't know. */
  const next = new RegExp(`(?:,|,? and) (?:${any})\\b`);
  const found = new Map<string, string>();
  for (const sentence of explanation.split(/(?<=\.) (?=[A-Za-z])/)) {
    const marks: { from: number; to: number; causes: string[] }[] = [];
    for (const match of sentence.matchAll(start)) {
      const to = match.index + match[0].length;
      // After "a is an x," the next one can do without its verb: "b a y, and c a z".
      if (match[3] || (marks.length && /^(an?|one|two|the|no) /.test(sentence.slice(to))))
        marks.push({ from: match.index, to, causes: match[2].match(new RegExp(any, 'g'))! });
    }
    marks.forEach(({ to, causes }, i) => {
      const meaning = sentence
        .slice(to, marks[i + 1]?.from)
        .replace(/((?<!sha256): |; |, and the finding is |, placed at ).*$/, '')
        .replace(/[.,;]?( and)?$/, '');
      const whole = /^(an?|no|the|ids|entries) /.test(meaning) && !leaning.test(meaning);
      if (causes.length === 1 && whole && !found.has(causes[0]) && !next.test(meaning)) found.set(causes[0], meaning);
    });
  }
  return found;
}

/** Words that mean something only after the sentence before. */
const leaning = /\banother (type|form)\b|\bnames several\b|\bany other\b|\bthe two\b|\bno such (file|record)\b|\bholds one$|^the same\b/;

/** Breaks an explanation before each sentence or clause that defines a cause, and wherever it runs long. */
export function paragraphs(text: string, causes: string[]): string[] {
  const starts = new RegExp(`^(?:For )?(?:${causes.join('|')})\\b`);
  const found: string[] = [];
  for (const sentence of text.split(new RegExp(`(?<=[.]) (?=[A-Z]|(?:${causes.join('|')})\\b)|(?<=;) (?=(?:${causes.join('|')}) (?:is|means)\\b)`))) {
    const last = found.at(-1);
    if (last === undefined || starts.test(sentence) || last.length + sentence.length > 460) found.push(sentence);
    else found[found.length - 1] = `${last} ${sentence}`;
  }
  return found;
}

type Lang = 'ae' | 'console' | 'json' | 'java' | 'text';

/** The catalog's examples are designs, commands, JSON or Java, and don't say which. */
export function exampleKind(example: string): { lang: Lang; name: string } {
  if (/^ae [a-z-]/.test(example)) return { lang: 'console', name: 'Terminal' };
  if (/^\{/.test(example)) return { lang: 'json', name: 'JSON' };
  if (/^(registry\.|List\.of)/.test(example)) return { lang: 'java', name: 'Java' };
  if (/\{[\n }]| = /.test(example)) return { lang: 'ae', name: 'Design' };
  return { lang: 'text', name: 'Example' };
}
