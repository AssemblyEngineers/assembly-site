/**
 * Syntax highlighting for Markdown fences and for CodeBlock.astro.
 *
 * Shiki writes colours as inline styles, which the site's content security
 * policy refuses. The theme below names one placeholder colour per kind of
 * token, and the transformer swaps each for a class in styles/base.css.
 */

const CLASSES = {
  '#000001': 'tk-kind',
  '#000002': 'tk-name',
  '#000003': 'tk-string',
  '#000004': 'tk-number',
  '#000005': 'tk-command',
  '#000006': 'tk-dim',
  '#000007': 'tk-output',
};
const [KIND, NAME, STRING, NUMBER, COMMAND, DIM, OUTPUT] = Object.keys(CLASSES);
const PLAIN = '#000008';

const color = (foreground, scope) => ({ scope, settings: { foreground } });

export const theme = {
  name: 'assembly',
  type: 'dark',
  colors: { 'editor.foreground': PLAIN, 'editor.background': '#0b0c0e' },
  settings: [
    { settings: { foreground: PLAIN } },
    color(DIM, ['punctuation', 'keyword.operator', 'comment', 'meta.brace']),
    color(KIND, ['keyword', 'storage.modifier', 'storage.type.primitive', 'constant.language']),
    color(DIM, ['keyword.operator', 'punctuation']),
    color(NAME, [
      'storage.type.java',
      'storage.type.annotation',
      'storage.type.generic',
      'entity.name.type',
      'entity.other.inherited-class',
      'variable.other.member',
      'constant.other.option',
    ]),
    color(STRING, ['string', 'support.type.property-name', 'punctuation.definition.string', 'punctuation.support.type.property-name']),
    color(NUMBER, ['constant.numeric']),
    color(KIND, ['source.kotlin entity.name.function']),
    color(COMMAND, ['entity.name.command']),
    color(OUTPUT, ['markup.output']),
  ],
};

/** The `.ae` design language, as far as colouring needs to know it. */
const ae = {
  name: 'ae',
  scopeName: 'source.ae',
  patterns: [
    { match: '#.*$', name: 'comment.line.ae' },
    { match: '"[^"]*"', name: 'string.quoted.double.ae' },
    {
      match: '^\\s*([a-z][a-z0-9_]*)\\s+([a-z][a-z0-9_]*)(?=\\s*\\{)',
      captures: { 1: { name: 'keyword.other.kind.ae' }, 2: { name: 'entity.name.element.ae' } },
    },
    {
      match: '^\\s*(template)\\s+([a-z][a-z0-9_]*)\\s+([a-z][a-z0-9_]*)',
      captures: { 1: { name: 'keyword.other.kind.ae' }, 2: { name: 'keyword.other.kind.ae' }, 3: { name: 'entity.name.element.ae' } },
    },
    {
      match: '^\\s*([a-z][a-z0-9_]*)\\s+([a-z][a-z0-9_]*)(?=\\s*=\\s*[a-z])',
      captures: { 1: { name: 'keyword.other.kind.ae' }, 2: { name: 'entity.name.element.ae' } },
    },
    {
      match: '\\b(each)\\s+([a-z][a-z0-9_]*)(?=\\s*[({])',
      captures: { 1: { name: 'keyword.other.kind.ae' }, 2: { name: 'entity.name.element.ae' } },
    },
    { match: '\\b[a-z][a-z0-9_]*(?=\\s*=)', name: 'variable.other.member.ae' },
    { match: '-?\\b[0-9]+(?:\\.[0-9]+|/[0-9]+)?\\b', name: 'constant.numeric.ae' },
    { match: '[{}\\[\\](),=]', name: 'punctuation.ae' },
  ],
  repository: {},
};

/** Commands to type, and what they print. */
const console = {
  name: 'console',
  scopeName: 'text.console',
  patterns: [
    {
      match: '^(\\$ )?((?:[A-Z_]+=\\S+ )*)(ae|git|cd|\\./\\S+)(?=\\s|$)',
      captures: { 1: { name: 'comment.prompt' }, 3: { name: 'entity.name.command' } },
    },
    { match: '^[^\\s$].*$', name: 'markup.output' },
    { match: '--[a-z][a-z-]*', name: 'constant.other.option' },
  ],
  repository: {},
};

const mermaid = {
  name: 'mermaid',
  scopeName: 'source.mermaid',
  patterns: [
    { match: '"[^"]*"', name: 'string.quoted.double.mermaid' },
    {
      match: '^\\s*(flowchart|sequenceDiagram|stateDiagram-v2|subgraph|direction|participant|classDef|class|alt|else|end)\\b(?:\\s+(LR|TB)\\b)?',
      captures: { 1: { name: 'keyword.mermaid' }, 2: { name: 'keyword.mermaid' } },
    },
    { match: '[-=<>|:\\[\\]{}*]+', name: 'punctuation.mermaid' },
  ],
  repository: {},
};

export const langs = [ae, console, mermaid];

/** Removes a leftover inline style and marks the block with its language. */
export const classes = {
  name: 'assembly-classes',
  enforce: 'post',
  span(node) {
    const found = /color:(#[0-9a-f]{6})/i.exec(String(node.properties.style ?? ''));
    delete node.properties.style;
    let name = found && CLASSES[found[1].toLowerCase()];
    // The Java grammar leaves a type plain where it's called or built, as in `Part.of`.
    if (!name && this.options.lang === 'java' && /^\s*[A-Z]\w*$/.test(node.children[0]?.value ?? '')) name = 'tk-name';
    if (name) node.properties.class = name;
  },
  pre(node) {
    delete node.properties.style;
    node.properties.class = 'code';
    node.properties['data-lang'] = this.options.lang;
    node.properties.tabindex = '0';
  },
};

export const shikiConfig = { theme, langs, transformers: [classes] };
