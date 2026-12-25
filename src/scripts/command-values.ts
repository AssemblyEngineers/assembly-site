/**
 * Puts a small form under each command that has places to fill in. What the
 * reader enters goes into every command on the page, and so into what Copy
 * copies. Values stay in this tab, in sessionStorage, and go nowhere else.
 */
import { cut, read, values, type Value } from '../lib/placeholders';

const key = 'command-values';
const chosen = new Map<string, string>();

try {
  const kept = JSON.parse(sessionStorage.getItem(key) ?? '{}');
  // What storage holds is checked like anything a reader types.
  for (const value of values) {
    const known = typeof kept[value.id] === 'string' && read(value, kept[value.id]);
    if (known) chosen.set(value.id, known);
  }
} catch {
  // Storage can be off or hold something else. The page starts empty then.
}

function keep() {
  try {
    if (chosen.size) sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(chosen)));
    else sessionStorage.removeItem(key);
  } catch {
    // The values still work on this page.
  }
}

const places: { value: Value; node: HTMLElement; blank: string }[] = [];
const copies: { file: HTMLElement; blank: string }[] = [];
const inputs: { value: Value; input: HTMLInputElement; hint: HTMLElement }[] = [];
const clears: HTMLButtonElement[] = [];

/** Marks each place in a block of commands and returns the values it asks for. */
function markPlaces(code: HTMLElement): Set<Value> {
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  const pieces = cut(texts.map(({ data }) => data).join(''));
  const used = new Set<Value>();
  // A place never spans two text nodes: the colours only change at options and spaces.
  let at = 0;
  const spots = pieces.flatMap(({ text, value }) => {
    const from = at;
    at += text.length;
    return value ? [{ from, to: at, value }] : [];
  });
  let start = 0;
  for (const text of texts) {
    const end = start + text.length;
    for (const { from, to, value } of spots.filter((spot) => spot.from >= start && spot.to <= end).reverse()) {
      const range = document.createRange();
      range.setStart(text, from - start);
      range.setEnd(text, to - start);
      const node = document.createElement('span');
      node.className = 'fill';
      node.dataset.value = value.id;
      range.surroundContents(node);
      places.push({ value, node, blank: node.textContent! });
      used.add(value);
    }
    start = end;
  }
  return used;
}

function update() {
  for (const { value, node, blank } of places) {
    node.textContent = chosen.get(value.id) ?? blank;
    node.toggleAttribute('data-filled', chosen.has(value.id));
  }
  for (const { file, blank } of copies)
    file.dataset.copyText = cut(blank)
      .map(({ text, value }) => (value && chosen.get(value.id)) ?? text)
      .join('');
  for (const button of clears) button.hidden = !chosen.size;
}

/** Shows a value in the fields other than the one it is typed in. */
function show(from?: HTMLInputElement) {
  for (const { value, input, hint } of inputs) {
    if (input === from) continue;
    input.value = chosen.get(value.id) ?? '';
    input.removeAttribute('aria-invalid');
    hint.hidden = true;
  }
}

let fields = 0;
function form(used: Value[]) {
  const box = document.createElement('div');
  box.className = 'fill-form';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Your values for this command');
  box.dataset.pagefindIgnore = '';
  for (const value of used) {
    const label = document.createElement('label');
    const name = document.createElement('span');
    name.textContent = value.label;
    const input = document.createElement('input');
    Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: value.example, autocapitalize: 'off' });
    const hint = document.createElement('p');
    hint.id = `fill-hint-${++fields}`;
    hint.textContent = value.hint;
    hint.hidden = true;
    input.dataset.for = value.id;
    input.setAttribute('aria-describedby', hint.id);
    input.addEventListener('input', () => {
      const text = input.value.trim();
      const known = read(value, text);
      if (known) chosen.set(value.id, known);
      else chosen.delete(value.id);
      if (known || !text) {
        hint.hidden = true;
        input.removeAttribute('aria-invalid');
      }
      keep();
      update();
      show(input);
    });
    // The hint waits until someone leaves the field, so it doesn't flash while they type.
    input.addEventListener('change', () => {
      const known = read(value, input.value);
      const wrong = !known && Boolean(input.value.trim());
      if (known) input.value = known;
      input.toggleAttribute('aria-invalid', wrong);
      if (wrong) input.setAttribute('aria-invalid', 'true');
      hint.hidden = !wrong;
    });
    inputs.push({ value, input, hint });
    label.append(name, input);
    box.append(label, hint);
  }
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = 'Clear values';
  clear.addEventListener('click', () => {
    chosen.clear();
    keep();
    update();
    show();
    box.querySelector('input')!.focus();
  });
  clears.push(clear);
  box.append(clear);
  return box;
}

for (const file of document.querySelectorAll<HTMLElement>('main .prose [data-file]:not([data-file="Synopsis"])')) {
  const used = new Set<Value>();
  for (const code of file.querySelectorAll<HTMLElement>('pre[data-lang=console]')) for (const value of markPlaces(code)) used.add(value);
  if (file.dataset.copyText !== undefined && cut(file.dataset.copyText).some(({ value }) => value))
    copies.push({ file, blank: file.dataset.copyText });
  if (used.size) file.append(form(values.filter((value) => used.has(value))));
}

document.addEventListener('click', ({ target }) => {
  const place = (target as Element).closest<HTMLElement>('.fill');
  // Selecting part of the command is not a click on the place.
  if (place && getSelection()?.isCollapsed)
    place.closest('[data-file]')!.querySelector<HTMLInputElement>(`input[data-for="${place.dataset.value}"]`)?.focus();
});

update();
show();
