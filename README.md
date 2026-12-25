# assembly-site

The website and documentation at assemblyengine.org: static pages built with [Astro](https://astro.build) and served by nginx.

The site has not launched. [LAUNCH.md](LAUNCH.md) says what is done, what is left, and what was decided.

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
pnpm build && pnpm check:site       # links, inline styles and scripts, media still to record
pnpm exec playwright install chromium
pnpm test                           # accessibility and behaviour, at 1440 and 390 pixels
```

## Run the container

```sh
docker build -t assembly-site .
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 assembly-site
SITE_URL=http://127.0.0.1:8080 pnpm test
```

Testing the container also tests `nginx/default.conf`. Its content security policy refuses inline styles and scripts, so don't use `style` attributes.

## Add a documentation page

Put an `.mdx` file under `src/docs/latest/pages/`. Its path becomes its address under `/docs/latest/`, and its frontmatter places it in the menus; `src/content.config.ts` lists the fields. Sections and groups are in `src/data/docs.ts`. A group appears in the menus once it has a page.

Pages can use these components:

- `Files` and `File`: a box of code with one tab per file
- `Steps` and `Step`: numbered steps
- `Table`: a Markdown table with set column widths
- `Diagram`: a drawing with its Mermaid source
- `Callout` and `Stills`

Link to other pages as `/docs/latest/...`. In an older version, those links lead to that version's pages.

Put option names in backticks. Elsewhere, `--` turns into a dash.

The build writes a Markdown copy of each page at the same address with `.md`, and lists the copies in `/llms.txt`.

## Reference pages

The pages for commands and findings are made from the engine's own data in `src/docs/latest/engine`. Bring it up to date from a clean checkout of the engine:

```sh
node scripts/sync-engine.mjs ../assembly-engine
```

The order, descriptions and examples of commands are in `src/docs/latest/commands.ts`, and the titles of findings in `src/docs/latest/findings.ts`. The build stops when either misses something the engine has, or describes something it doesn't. An `.mdx` file at the same address, such as `reference/commands/plan.mdx`, takes the place of a made page.

## Versions

Each version of the documentation is a folder in `src/docs` with its pages, engine data, and notes. `/docs/latest/` shows `latest`, and `/docs/` leads there. When the engine releases a new version, check out its tag and run:

```sh
node scripts/new-version.mjs 0.7
node scripts/sync-engine.mjs ../assembly-engine
```

The first command keeps a copy of the current pages as the version they described, such as `src/docs/0.6`, and names the latest 0.7. The menu to switch versions appears once there are two. The first release has no earlier version to keep, so it only gets its number.

Older pages use the same components and pictures as the latest, so keep those working for them. To stop publishing a version, delete its folder. `scripts/try-versions.sh` tests all of this on a copy of the site with two sample versions.

## Recordings

`MediaSlot` shows a Studio film from `src/assets/media`. It plays while it is on screen and waits for a click when the reader asks for less motion. `film/README.md` says how the films were made and how to film them again.
