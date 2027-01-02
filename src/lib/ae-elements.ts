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
  /** The `each` row whose braces are open, and the depth it stands at. */
  let row: Element | undefined;
  let depth = 0;
  let line = 0;
  const tokens =
    /\n|#[^\n]*|"(?:\\.|[^"\\])*"|\btemplate\s+[a-z][a-z0-9_]*\s+[a-z][a-z0-9_]*(?:\s*\((?:"[^"]*"|[^")])*\))?(?:\s*=\s*[a-z][a-z0-9_.]*(?:\s*\((?:"[^"]*"|[^")])*\))?)?|\beach\s+([a-z][a-z0-9_]*)\s*(?:\((?:"[^"]*"|[^")])*\)\s*)?\{|([a-z][a-z0-9_]*)\s+([a-z][a-z0-9_]*)\s*(?:\{|=\s*[a-z][a-z0-9_.]*\b(?:\s*\((?:"[^"]*"|[^")])*\))?)|[{}]/g;
  for (const [text, rowName, kind, name] of code.matchAll(tokens)) {
    const lines = text[0] === '#' || text[0] === '"' ? 0 : text.split('\n').length - 1;
    if (depth === 0 && text.startsWith('template')) open = undefined;
    else if (kind && depth === 0) elements.push((open = { kind, name, first: line, last: line + lines }));
    else if (rowName && depth === 1 && open) {
      // The rows are the elements. The block they stand in makes none itself.
      if (elements.at(-1) === open) elements.pop();
      elements.push((row = { kind: open.kind, name: `${open.name}_${rowName}`, first: line, last: line + lines }));
    }
    if (text === '{' || ((kind || rowName) && text.endsWith('{'))) depth++;
    else if (text === '}') {
      depth--;
      if (depth === 1 && row) {
        row.last = line;
        row = undefined;
      } else if (depth === 0) {
        if (open) open.last = line;
        open = undefined;
      }
    }
    line += lines;
  }
  return elements;
}
