/** The blocks of a design file, by the lines they take, such as `cells floor { … }`. */
export interface Element {
  kind: string;
  name: string;
  /** The first and last line, counted from 0. */
  first: number;
  last: number;
}

export function elementsOf(code: string): Element[] {
  const elements: Element[] = [];
  let depth = 0;
  let line = 0;
  const tokens = /\n|#[^\n]*|"(?:\\.|[^"\\])*"|([a-z][a-z0-9_]*)\s+([a-z][a-z0-9_]*)\s*\{|[{}]/g;
  for (const [text, kind, name] of code.matchAll(tokens)) {
    if (kind) {
      if (depth++ === 0) elements.push({ kind, name, first: line, last: line });
    } else if (text === '{') depth++;
    else if (text === '}' && --depth === 0 && elements.length) elements.at(-1)!.last = line;
    if (text[0] !== '#' && text[0] !== '"') line += text.split('\n').length - 1;
  }
  return elements;
}
