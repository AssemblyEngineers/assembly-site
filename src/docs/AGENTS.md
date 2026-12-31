# Assembly Engine Documentation Style Guide

Follow these rules whenever writing or editing documentation under `src/docs/`.

## Target voice

Write clear, direct, neutral technical prose. Aim for **invisible prose** that gets the reader to the answer quickly rather than memorable or literary prose.

Match the register of these anchor pages:
- Guides: `latest/pages/guides/roads.mdx`, `latest/pages/guides/first-plan.mdx`, `latest/pages/guides/agents.mdx`
- Extensions / API: `latest/pages/extensions/write-a-solver.mdx`
- Findings / Reference: `latest/pages/reference/findings/ae1001.mdx`, `latest/pages/reference/commands/plan.mdx`
- Short definitions: `latest/glossary.ts`

## Hard rules

1. **No em dashes (`—`) or en dashes (`–`).** Use commas, colons, semicolons, parentheses, or separate sentences instead.
2. **Never claim builds are reproducible or byte-for-byte identical.** Do not advertise determinism, bit-for-bit reproducibility, or identical outputs across runs.
3. **Never edit `src/docs/latest/engine/`.** Those files are synced from the Engine repo and overwritten on the next sync.
4. **Keep quoted output and code samples verbatim.** Error messages, solver summaries, CLI outputs, `.ae` files, and Java/JSON code blocks are captured from real tool runs and linked to generated renders. Do not alter their wording or coordinates.
5. **Preserve heading anchors.** Other pages link to `#heading-slug` anchors, and Playwright tests check specific page text and headings. After editing, always build the site, run `node scripts/check-site.mjs`, and run Playwright tests (`SITE_URL=http://127.0.0.1:<port> node_modules/.bin/playwright test`).

## Avoiding LLM / "literary plain-style" tics

Do not use marketing fluff (`seamlessly`, `effortlessly`, `powerful`, `leverage`, `delve`), **and** do not overcorrect into performative, folksy minimalism. Specifically avoid:

- **Aphoristic mic-drop endings.** Do not end paragraphs with dramatic 3 to 6 word stubs.
  - Avoid: *"Leave room between the pad and the edge of the area. The banks need it."*
  - Prefer: *"Leave room between the pad and the edge of the area so the graded banks have space to slope down."*
- **Binary contrast crutches (`Not X, Y` / `It does A. It doesn't do B.`).** Only contrast two things when correcting a real misconception.
  - Avoid: *"An empty list means the engine has nothing to say about the plan. It doesn't mean the stall looks good. For that, somebody has to look."*
  - Prefer: *"An empty `findings` list only confirms that the plan passed validation; you still need to render and inspect it visually."*
- **Folksy verb substitutions.** Use standard, neutral engineering verbs instead of quaint circumlocutions:
  - `computes`, `calculates`, `generates` (not `works out`)
  - `fails`, `aborts`, `rejects`, `conflicts with` (not `stops`, `stops at`)
  - `removes`, `deletes`, `restores` (not `takes it out`, `puts it back`)
  - `encounters` or `reports` (not `meets a finding`)
  - `even when` / `including where` (not `also when` / `also where`)
- **Generic `somebody`.** Use `you` or the concrete actor (`a player`, `an agent`, `another user`, `the server`) instead of `somebody`.
- **Rhetorical questions and winking asides.** Remove `"Can you see where?"`, `"These are all real:"`, `"Most good views aren't that kind."`.
- **Staccato sentence chopping.** Vary sentence length and use normal subordinate clauses (`because`, `when`, `unless`, `while`, `although`) instead of chopping every thought into two short declaratives glued with `"Then"` or `"So"`.
- **Ambiguous pronoun chains.** When two or three nouns are active (such as a road, a bridge, and an earthwork), repeat the concrete noun instead of chaining `it`, `that`, and `them`.

## Domain terminology and structure

- **World vs. server:** An Assembly Engine `world` is the local project folder (`world.ae`, assemblies, `.ae-world/`). When referring to the running Minecraft server or in-game blocks, say `server`, `Minecraft world`, or `in-game` so the two are never confused.
- **Keep onboarding flows clean:** Put version-specific upgrade notes and legacy workarounds in a dedicated `After an update` / `Update` section or a `<Callout>` rather than interrupting the main walkthrough.
- **Table headers and facts:** Use direct, scannable labels (`Solver message` / `How to fix it`, `Cross-section`, `Minimum radius`, `Maximum grade`) rather than conversational fragments (`What it says`, `What's across it`, `It works out`).
- **Coordinates and hashes:** Format inline coordinates consistently (e.g., `y = -61` or `Y 69` consistently within a page) and refer to hash prefixes consistently as `6 to 8 characters` or `first 8 characters`.
