<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/readme/assembly-engine-dark.svg">
    <img src="brand/readme/assembly-engine-light.svg" alt="Assembly Engine" height="72">
  </picture>
</h1>

This is the source of [assemblyengine.org](https://assemblyengine.org), the website and
documentation of Assembly Engine, which builds in Minecraft from code. To use the engine, start at
[its repository](https://github.com/AssemblyEngineers/assembly-engine) or with
[your first plan](https://assemblyengine.org/docs/latest/guides/first-plan/).

If a page is wrong or unclear, please open an
[issue](https://github.com/AssemblyEngineers/assembly-site/issues) with its address.

The pages are static and built with [Astro](https://astro.build). The build examples in 3D are
plans that the real engine made. Cloudflare Workers serves the public site, and nginx serves QA.

## Work on it

You need Node 22.23.4 or newer and pnpm.

```sh
pnpm install
pnpm dev
```

Searching the text of pages needs an index that only a build makes, so `pnpm dev` finds titles and summaries. For the rest, use `pnpm build && pnpm preview`.

## Check it

```sh
pnpm check                          # types
pnpm build && pnpm check:site       # links, ae commands, inline styles and scripts, media still to record
pnpm exec playwright install chromium
pnpm test                           # accessibility and behavior, at 1440 and 390 pixels
```

## Run the container

```sh
docker build -t assembly-site .
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 assembly-site
SITE_URL=http://127.0.0.1:8080 pnpm test
```

Testing the container also tests `nginx/default.conf`, which QA uses. In the container, the links of the Markdown copies stay on the server, so that QA doesn't lead to the public site. Its content security policy refuses inline styles and scripts, so don't use `style` attributes.

## Run the Worker

```sh
pnpm build
pnpm worker                         # Cloudflare's runtime, on this computer
SITE_URL=http://127.0.0.1:8787 pnpm test
```

`wrangler.jsonc` and `worker/` do for the public site what `nginx/default.conf` does for QA. Only the script for Web Analytics differs. When you change a header or an address in one, change the other, and run the tests on both.

## Publish it

`main` holds the pages for the next release, and a push to it goes to QA. `release` holds the pages for what people can download, and a push to it goes to assemblyengine.org: Cloudflare builds it and runs `pnpm worker:deploy`.

Write about unreleased features on `main`. While its pages are ahead of the release, `src/docs/latest/version.json` has `"unreleased": true`, and every page says so. `pnpm worker:deploy` stops when the build has that mark or a page that says "Not released yet".

To fix a live page between releases, commit on `release`, bring the commit to `main` with `git cherry-pick -x`, and push both with `git push origin release main`. Don't merge `release` into `main`: it has a commit that leaves out the pages about extensions that aren't released.

`scripts/check-branches.mjs` finds commits on `release` that `main` doesn't have. Run it after `git fetch` when you have pushed a live fix, and before a release. GitHub also runs it on pull requests and on every push to the two branches. Push a live fix to both branches in one command, or that run fails. A commit that belongs on `release` only says why in its message, in a line that starts with `Only on release:`. The script doesn't look into merge commits, so make no other changes in them.

When the engine is released:

1. On `main`, set `release` in `version.json` to the new number and remove `unreleased`. For a new version such as 0.7, run `scripts/new-version.mjs` instead. See [Versions](#versions).
2. Search for "Not released yet" and replace it with the date. Pages about an extension that still isn't released have an `<Unreleased>` note and stay on `main`. Find them with `grep -rl "<Unreleased" src/docs`.
3. Run `git fetch && node scripts/check-branches.mjs`. Then merge `main` into `release`, and delete those pages there when they are new.
4. Run `pnpm build && pnpm check:site && node scripts/check-release.mjs` and the tests on `release`, and push it.
5. Run `SITE_URL=https://assemblyengine.org pnpm test` with the tests of `release`.
6. When the downloads are public, run `node scripts/set-release.mjs ae 0.7.0` with the product (`ae` or `studio`) and its new version on `release`, commit it, and bring it to `main` like any live fix. It changes `public/releases.json`, where `ae` looks for a newer version of itself. Afterwards, check the public file with `ae` too.

Cloudflare Web Analytics counts the visits to the public site. Cloudflare adds its script to the pages, and the security policy in `worker/headers.mjs` allows it. The tests load the script but send nothing, so they don't count as visits. The policy blocks the other scripts that Cloudflare can add, so keep email obfuscation and Rocket Loader off for the zone.

## Add a documentation page

Put an `.mdx` file under `src/docs/latest/pages/`. Its path becomes its address under `/docs/latest/`, and its frontmatter places it in the menus; `src/content.config.ts` lists the fields. Sections and groups are in `src/data/docs.ts`. A group appears in the menus once it has a page.

Pages can use these components:

- `Files` and `File`: a box of code with one tab per file
- `Steps` and `Step`: numbered steps
- `Table`: a Markdown table with set column widths
- `Diagram`: a drawing with its Mermaid source
- `Callout` and `Stills`
- `PlanViewer`: an example site in 3D beside its source. See [Examples](#examples)

Link to other pages as `/docs/latest/...`. In an older version, those links lead to that version's pages.

Put option names in backticks. Elsewhere, `--` turns into a dash.

## What agents read

The build writes a Markdown copy of each page at the same address with `.md`. `src/lib/markdown-copies.mjs` makes them from the finished HTML, so a new component may need a handler there. The index at `/llms.txt`, and the one of each version at `/docs/<version>.md`, come from `src/lib/agent-index.ts`.

The skill for coding agents is `src/skills/assembly-engine/SKILL.md`. The build packs it with the copies of the language, recipe and command pages, and lists it in `/.well-known/agent-skills/index.json`. Its last two lists of rules are also in the `AGENTS.md` of the guide "Work with an agent", and `pnpm check:site` stops when the two differ.

nginx and the Worker answer `Accept: text/markdown` with a page's copy. `tests/agents.spec.ts` tests that only against the container, the Worker, or QA, since the preview server ignores the header.

## Glossary and search

`src/docs/latest/glossary.ts` holds the words that `<Term>` explains and that the glossary lists. The build stops at a `Term` that isn't in it. `src/docs/latest/answers.ts` holds what the search says about words the pages don't use, such as things the engine doesn't have. Check those answers when the engine gains a feature.

## Examples

`examples/` holds small sites that the real engine plans. The top of `scripts/examples.mjs` lists what each one's `example.json` can say. A page shows an example with:

```mdx
<PlanViewer name="path-5-shore" alt="A teahouse on the shore of a lake." open="teahouse.ae" />
```

After you add or change an example, export its plan and commit what that writes to `src/data/plans`:

```sh
export AE=~/engine/ae                       # the engine's program
export PYTHON=~/venv/bin/python             # with numpy, for examples in the valley
export EARTHWORKS=~/earthworks.jar          # for examples that use Earthworks
node scripts/examples.mjs --export path-5-shore # every example when you name none
```

Building the site reads those files and runs no engine. It stops when a page shows an example that has no export, or whose files have changed since. The export also draws the picture that shows before the viewer loads, so it needs the Chromium that the tests use.

Without `--export`, the script only checks that every example still plans and reports the findings it should.

- `scripts/blocks.mjs` gives each block its colors and shape. The export stops at a block it doesn't know. Export every example again after a change there.
- `scripts/export-plan.mjs` cuts the world to the plan's surroundings and packs it. `PlanData` in `src/scripts/plan-viewer-scene.ts` describes the format.
- `src/scripts/plan-viewer-gl.ts` draws. The exported pictures use it too, so export again after a change to the light or the camera.

Each example's design files are also served as `/examples/<name>.zip`.

## Samples

`samples/paths` is the extension that the solver and Studio pages build, as a Gradle project. The site serves it as `/samples/paths.zip`. After a change to it or to the code on those pages, keep both the same and run `gradle jar test` in it.

## Reference pages

The pages for commands and findings are made from the engine's own data in `src/docs/latest/engine`. Bring it up to date from a clean checkout of the engine:

```sh
node scripts/sync-engine.mjs ../assembly-engine
```

Every `ae` command that a page shows is checked against the options in that data, by `scripts/check-commands.mjs` as part of `pnpm check:site`. After a sync, also give the commands to the released `ae`, which knows more than the list of options:

```sh
pnpm build && node scripts/check-commands.mjs --ae <path to ae>
```

The order, descriptions and examples of commands are in `src/docs/latest/commands.ts`, and the titles of findings in `src/docs/latest/findings.ts`. The build stops when either misses something the engine has, or describes something it doesn't. An `.mdx` file at the same address, such as `reference/commands/plan.mdx`, takes the place of a made page.

The same command records the versions of the authoring and extension APIs. The build stops when `extensions/what-changed.mdx` has no heading for one of them, so write its entry then. Nothing checks this for the Studio API, so look at its releases yourself. Elsewhere, mark a newer call with `<Since version="0.2.9" />`, `<Since api="extension" version="0.5.24" />` or `<Since api="studio" version="2.1.0" />`, which links to the entry.

A finding has either a title in `findings.ts` or a written page, never both. The written ones are listed first on the page of all findings.

## Versions

Each version of the documentation is a folder in `src/docs` with its pages, engine data, and notes. `/docs/latest/` shows `latest`, and `/docs/` leads there. So do addresses with its number, such as `/docs/0.6/`, until it has a folder of its own.

Its `version.json` also has the exact release that the pages describe, which every page shows and the download links use. Change `release` there when the engine releases a patch. When the engine releases a new version, check out its tag and run:

```sh
node scripts/new-version.mjs 0.7
node scripts/sync-engine.mjs ../assembly-engine
```

The first command keeps a copy of the public pages, from `origin/release`, as the version they described, such as `src/docs/0.6`, and names the latest 0.7. The menu to switch versions appears once there are two. The first release has no earlier version to keep, so it only gets its number.

Older pages use the same components and pictures as the latest, so keep those working for them. To stop publishing a version, delete its folder. `scripts/try-versions.sh` tests all of this on a copy of the site with two sample versions.

## What the copy says

Never sell identical output, determinism or reproducibility. Say what people get. Menus list only pages that exist. The story on the home page is told as "I" and has no signature.

## Recordings

`MediaSlot` shows a Studio film from `src/assets/media`. It plays while it is on screen and waits for a click when the reader asks for less motion. `film/README.md` says how the films were made and how to film them again.
