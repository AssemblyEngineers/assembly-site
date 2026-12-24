# assembly-site

The website and documentation at assemblyengine.org: static pages built with [Astro](https://astro.build) and served by nginx.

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

Put an `.mdx` file under `src/content/docs/`. Its path becomes its address, and its frontmatter places it in the menus; `src/content.config.ts` lists the fields. Sections and groups are in `src/data/docs.ts`. A group appears in the menus once it has a page.

Pages can use these components:

- `Files` and `File`: a box of code with one tab per file
- `Steps` and `Step`: numbered steps
- `Table`: a Markdown table with set column widths
- `Diagram`: a drawing with its Mermaid source
- `Callout` and `Stills`

Put option names in backticks. Elsewhere, `--` turns into a dash.

The build writes a Markdown copy of each page at the same address with `.md`, and lists the copies in `/llms.txt`.

## Recordings

`MediaSlot` shows a Studio film from `src/assets/media`. It plays while it is on screen and waits for a click when the reader asks for less motion. `film/README.md` says how the films were made and how to film them again.
