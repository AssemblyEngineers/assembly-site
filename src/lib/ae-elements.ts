/** The blocks of a design file, by the lines they take, such as `cells floor { … }` or `cells post = column(at = [4, -60, 5])`. */
export interface Element {
  kind: string;
  name: string;
  /** The first and last line, counted from 0. */
  first: number;
  last: number;
}

export function elementsOf(code: string): Element[] {
  const elements: Element[] = [];
  /** The element whose braces are open. A template has none, because it builds nothing itself. */
  let open: Element | undefined;
  let depth = 0;
  let line = 0;
  const tokens =
    /\n|#[^\n]*|"(?:\\.|[^"\\])*"|\btemplate\s+[a-z][a-z0-9_]*\s+[a-z][a-z0-9_]*(?:\s*\((?:"[^"]*"|[^")])*\))?(?:\s*=\s*[a-z][a-z0-9_.]*(?:\s*\((?:"[^"]*"|[^")])*\))?)?|([a-z][a-z0-9_]*)\s+([a-z][a-z0-9_]*)\s*(?:\{|=\s*[a-z][a-z0-9_.]*\b(?:\s*\((?:"[^"]*"|[^")])*\))?)|[{}]/g;
  for (const [text, kind, name] of code.matchAll(tokens)) {
    const lines = text[0] === '#' || text[0] === '"' ? 0 : text.split('\n').length - 1;
    if (depth === 0 && text.startsWith('template')) open = undefined;
    else if (kind && depth === 0) elements.push((open = { kind, name, first: line, last: line + lines }));
    if (text === '{' || (kind && text.endsWith('{'))) depth++;
    else if (text === '}' && --depth === 0) {
      if (open) open.last = line;
      open = undefined;
    }
    line += lines;
  }
  return elements;
}
