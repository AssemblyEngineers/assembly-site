/** How the search reads words: which ones count, and when two are the same. */

/** Words that say nothing about which page someone wants. */
const filler = new Set(
  'a an and are as at be by can do does for from get how i in is it make my of on or that the this to use using want what when where which why with you your minecraft assembly engine build'.split(' '),
);

const split = (text: string) => text.toLowerCase().replace(/[’']s\b/g, '').match(/[a-z0-9]+/g) ?? [];

/** The words of a question that count, or all of them when none does. */
export function significant(text: string): string[] {
  const words = split(text);
  const rest = words.filter((word) => !filler.has(word));
  return rest.length ? rest : words;
}

/** The front of a word, which its other forms share: plan for plans and planning. */
export function stem(word: string): string {
  if (word.length < 4 || /\d/.test(word)) return word;
  const short = word.replace(/(?:ies|y)$/, 'i').replace(/(?<=...)(?:ing|ed|es|s|e)$/, '');
  return short.replace(/([bdgklmnprt])\1$/, '$1');
}

const starts = (text: string, front: string) => split(text).some((word) => word === front || (front.length > 2 && (stem(word).startsWith(front) || word.startsWith(front))));

/** Whether a text has each of the words, in some form. */
export const covers = (text: string, words: string[]) => words.length > 0 && words.every((word) => starts(text, stem(word)));

/** A finding's code or part of one, or its name, such as physical.leaf_decay. */
export const isCode = (text: string) => /^(?:ae)?\d{1,4}$/i.test(text.trim()) || /^[a-z]+\.[a-z_]+$/i.test(text.trim());

/** How well a page's title and description answer, from 0 for not at all. Text matches score up to 6. */
export function scoreTitle(
  page: { title: string; text: string; finding?: { code: string; name: string } },
  asked: string,
  words: string[],
): number {
  const text = asked.trim().toLowerCase();
  const { title, finding } = page;
  if (finding && isCode(text)) {
    const code = text.replace(/^(?=\d)/, 'ae');
    return finding.code.toLowerCase() === code || finding.name === text ? 100 : finding.code.toLowerCase().startsWith(code) || finding.name.startsWith(text) ? 50 : 0;
  }
  if (!words.length || !covers(`${title} ${page.text}`, words)) return 0;
  const name = split(title).filter((word) => word !== 'ae').join(' ');
  if (name === split(text).filter((word) => word !== 'ae').join(' ')) return 40;
  const inTitle = words.filter((word) => starts(title, stem(word))).length / words.length;
  const opens = name.startsWith(words.join(' ')) ? 4 : 0;
  return 5 + inTitle * 10 + opens;
}

/** Cuts a text at the words asked for. */
export function marked(text: string, words: string[]): { text: string; on: boolean }[] {
  const fronts = words.map(stem);
  return text.split(/([A-Za-z0-9]+)/).map((piece, i) => {
    const word = piece.toLowerCase();
    return { text: piece, on: i % 2 === 1 && fronts.some((front) => word.startsWith(front) || stem(word).startsWith(front)) };
  });
}
