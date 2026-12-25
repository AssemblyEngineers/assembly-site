/**
 * The values a reader can fill in to commands: what each looks like in a
 * command, and what it may hold. Only plain tokens pass, so nothing pasted
 * into a field can turn into shell syntax. The server key is not one of them
 * and never may be.
 */
export interface Value {
  id: string;
  label: string;
  /** Finds its places in a command. The first group is what stays in front. */
  find: RegExp;
  /** What may be filled in, whole. */
  valid: RegExp;
  /** Takes the value out of a path or a file name that the engine printed. */
  clean?: RegExp;
  hint: string;
  example: string;
}

const hash = {
  valid: /^[0-9a-f]{1,64}$/,
  clean: /^(?:.*\/)?(?:sha256:)?([0-9a-f]{1,64})(?:\.json)?$/,
  hint: 'Paste the file’s name or path. It has only the digits 0 to 9 and the letters a to f.',
  example: 'bda553…',
};

export const values: Value[] = [
  { id: 'snapshot', label: 'Snapshot', find: /()<snapshot-hash>|(--snapshot\s+)<hash>/g, ...hash },
  { id: 'registry', label: 'Registry', find: /()<registry-hash>|(--registry\s+)<hash>/g, ...hash },
  {
    id: 'plan',
    label: 'Plan',
    find: /()<plan>/g,
    valid: /^p-[0-9a-f]{16}$/,
    clean: /^(?:.*\/)?(p-[0-9a-f]{16})\/?$/,
    hint: 'A plan’s id is p- and 16 more digits or letters from a to f.',
    example: 'p-…',
  },
  {
    id: 'receipt',
    label: 'Receipt',
    find: /()<receipt>/g,
    valid: /^r-[0-9]{12}$/,
    clean: /^(?:.*\/)?(r-[0-9]{12})\/?$/,
    hint: 'A receipt’s id is r- and 12 digits.',
    example: 'r-…',
  },
  {
    id: 'server',
    label: 'Server name',
    find: /(--server\s+)(?:sandbox(?![\w-])|<name>)/g,
    valid: /^[a-z][a-z0-9_-]{0,63}$/,
    hint: 'Use the server’s name from servers.json. It has only small letters, digits, _ and -, and starts with a letter.',
    example: 'sandbox',
  },
];

/** The value in what someone typed or pasted, or nothing when it isn't one. */
export function read(value: Value, text: string): string | undefined {
  const trimmed = text.trim();
  const found = value.clean ? value.clean.exec(trimmed)?.[1] : trimmed;
  return found !== undefined && value.valid.test(found) ? found : undefined;
}

export interface Piece {
  text: string;
  /** The value that stands here. */
  value?: Value;
}

/** Cuts a command at the places a value goes. */
export function cut(command: string): Piece[] {
  let pieces: Piece[] = [{ text: command }];
  for (const value of values)
    pieces = pieces.flatMap((piece) => {
      if (piece.value) return [piece];
      const cuts: Piece[] = [];
      let end = 0;
      for (const match of piece.text.matchAll(value.find)) {
        const from = match.index + (match[1] ?? match[2] ?? '').length;
        cuts.push({ text: piece.text.slice(end, from) }, { text: match[0].slice(from - match.index), value });
        end = match.index + match[0].length;
      }
      return [...cuts, { text: piece.text.slice(end) }].filter(({ text }) => text);
    });
  return pieces;
}
