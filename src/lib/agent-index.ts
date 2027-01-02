/** The index that coding agents read: /llms.txt for the latest version, and one beside each version's first page. */
import { sections } from '../data/docs';
import { allDocs, docLabel, type Doc } from './docs';
import type { Version } from './versions';

/** Whether a page describes an extension that nobody can get yet. */
const unreleased = (doc: Doc) => /^<Unreleased /m.test(doc.written?.body ?? '');

export async function agentIndex(version: Version, site: URL): Promise<string> {
  const at = (path: string) => new URL(path, site).href;
  const docs = await allDocs(version);
  const line = (doc: Doc) =>
    `- [${docLabel(doc)}](${at(`${version.base}${doc.id}.md`)}): ${unreleased(doc) ? '(Not released yet.) ' : ''}${doc.data.description}`;

  const lists = sections.flatMap(({ id, label, groups }) =>
    groups.flatMap((group) => {
      // The page of all findings lists them. Here they would be more than a third of the file.
      const pages = docs.filter(({ data }) => data.section === id && data.group === group && !data.finding);
      return pages.length ? [`## ${label}: ${group}\n\n${pages.map(line).join('\n')}`] : [];
    }),
  );

  return `# Assembly Engine

> Assembly Engine builds in Minecraft Java worlds from text. You describe a build in \`.ae\` files, the \`ae\` program turns it into a plan that lists every block it would change, and a person looks at the plan, applies it, and can roll it back.

${version.release ? `This documentation is for ${version.unreleased ? 'the unreleased version after' : 'version'} ${version.release}. ` : ''}These links lead to Markdown. Any documentation page is also Markdown when you add \`.md\` to its address, or ask for it with \`Accept: text/markdown\`.

- To write a design, read [The .ae language](${at(`${version.base}reference/language.md`)}), [cells](${at(`${version.base}reference/language/cells.md`)}), and [Block states](${at(`${version.base}reference/language/block-states.md`)}) first. ${docs.some(({ id }) => id === 'reference/language/templates') ? `Elements that repeat can share a [template](${at(`${version.base}reference/language/templates.md`)}). The language has no loops or calculations.` : 'The language has no variables, loops, or functions.'}
- To work with someone’s designs, follow [Work with an agent](${at(`${version.base}guides/agents.md`)}). Make plans, and leave \`ae apply\` and \`ae rollback\` to a person unless they told you to run them.
- To look up a finding such as AE4091, run \`ae explain AE4091\`, or read ${at(`${version.base}reference/findings/ae4091.md`)}. Every code has a page at that address, in lower case.
- To write an extension, start with [What you can build](${at(`${version.base}extensions/overview.md`)}). A complete project to copy is at ${at('/samples/paths.zip')}.
- All findings and commands are also data: ${at(`${version.base}findings.json`)} and ${at(`${version.base}commands.json`)}.
- A skill with the language and command reference inside, for use without a network, is at ${at('/.well-known/agent-skills/assembly-engine.zip')}.

Pages marked “Not released yet” describe extensions that nobody can install so far. Don’t use their elements unless the lock file already has them.

${lists.join('\n\n')}
`;
}
