# Launching the site

The site is ready to launch and waits for the user's go-ahead. The engine, Studio and Urban Infrastructure are released, and people have followed the main guides with the released files. Until the launch, assemblyengine.org shows an under construction page.

Delete this file when the site launches.

## What is done

- The home page, the extension pages, and the first documentation pages, including the guides to install Studio, connect a server, and make a first plan
- The command and finding reference, made from the engine's own data
- Versions of the documentation, search, and Markdown copies
- Three Studio films, and the scripts to make them again

The site links to downloads of `ae`, the sync mod, and Studio 0.5.1. `ae` and the mod are at 0.5.1. All three were released on 2026-12-29, and the links work. The installer of `ae` was tried on a Mac. The server, first plan and infrastructure guides were followed with the released files on a Linux test server, using `ae` alone. The three Studio guides for installing, planning and building a bridge were followed in the released Studio 0.5.1 on a virtual Mac. Textures, renders, sign-off and a server that isn’t a sandbox are untried.

## Before launch

1. `ae`, the sync mod, and Studio are released.
2. Bring the site up to date with those releases. See below.
3. In the Cloudflare dashboard, look at the settings of the assemblyengine.org zone that rewrite pages, such as email obfuscation and Rocket Loader, and turn them off. The content security policy blocks the scripts they add.
4. Put the site on Cloudflare Workers:
   1. Bring the `release` branch up to the commit to launch, with the `routes` line in `wrangler.jsonc`. `main` goes to QA on every push, so it must not be the branch that Cloudflare deploys. The route answers before the tunnel does, so the DNS record stays.
   2. In the settings of the Worker `assembly-site`, under Build, check that the production branch is `release`, the build command is `pnpm check && pnpm build && pnpm check:site`, and the deploy command is `pnpm worker:deploy`. Turn preview builds off, because previews are public. The build's API token needs Workers Routes (edit) for assemblyengine.org.
   3. Push `release`. That puts the site live.
   4. Run the tests on the live site: `SITE_URL=https://assemblyengine.org pnpm test`. Play a film in Safari.
   To go back to the under construction page, delete the route. Once the site has settled, retire that page in the homelab repository, under `stacks/zima/assemblyengine`.
5. Send the pages of docs.assemblyengine.org to the matching pages under `/docs/latest/`, then archive `assembly-docs`. The web server that has them is set up in the homelab repository, in `stacks/vps/ghost/assembly-docs.caddy`.
6. Make this repository public. Its history becomes public too, so never commit drafts, credentials, or personal details.

## Bring the site up to date

- Run the commands under "Reference pages" and "Versions" in the README. The build stops if a command or finding has no description.
- Set the versions in `src/docs/latest/downloads.ts` and follow each download link.
- Follow all three guides from start to finish with the released files, on a new flat world. An ordinary world gave findings that stopped the first plan.
- Check what the pages say about systems. They say Studio needs a Mac with Apple silicon and macOS 12 or later, and that `ae` has no Windows version. Studio was only tried on macOS 27.
- Check the extension pages and `src/data/extensions.ts`. Urban Infrastructure 0.1.0 is released. Roadways is not, so its pages are left out. Revert the commit "Leave Roadways out until its release" to bring them back.
- Before the launch, and any time `main` is published publicly, look for pages about unreleased extensions: `grep -rl "<Unreleased" src/docs`. Update them for the release, or leave them out.
- Watch the films next to the current Studio. If it looks different, make them again with `film/README.md`.
- The home page has a new opening on QA since 2026-12-28. The user has yet to approve it.

## Check what couldn't be captured

The documentation was written without a Minecraft server and without opening Studio. Before launch, follow these with the released files and correct what differs:

- The output of `ae fetch`, `ae apply`, and `ae rollback` in the first plan guide came from the real `ae` talking to a stand-in server. In the recipes, the output of applies, rollbacks, and `ae index` came from the engine's own tests and source.
- The Studio guides and the tour of the sample take their labels from Studio's source.
- The path of the block pack in `block-states.mdx` and `ae4160.mdx` comes from the installer, and `ae4160.mdx` names version 0.5.1.
- The 3D viewer and the films were tried on QA in Chromium, Firefox 159 and Playwright's WebKit 27.2, at the width of a desktop and of a phone. Safari itself and a real phone are untried.
- The links under each page to report a problem or edit it work once this repository is public.

## Decisions

- The public site runs on Cloudflare Workers, so it stays up when the homelab doesn't. This changed on 2026-12-27; before that, the plan was a container on the homelab. QA stays in the container, because only the tailnet may see it.
- The Worker keeps the answer to `Accept: text/markdown`. Those requests count toward the daily limit of the free plan, which is far more than the site needs.
- Documentation lives in this repository. The separate documentation site goes away.
- Addresses name their version. `/docs/` leads to `/docs/latest/`.
- Menus list only pages that exist.
- Copy never sells identical output, determinism, or reproducibility. It says what people get.
- The story on the home page is told as "I" and has no signature.

## After launch

- Write the rest of the documentation pages.
- Publish a signed index of extensions. Who holds the signing key is not decided.

## Icon

`brand/assembly-engineers.svg` is the picture of the GitHub organization. GitHub only accepts it as a PNG, uploaded in the organization's settings.
