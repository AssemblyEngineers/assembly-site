#!/usr/bin/env bash
# Builds a copy of the site with two versions of the documentation and tests
# switching between them. The version menu shows only once there are two.
#
#   scripts/try-versions.sh           test it
#   scripts/try-versions.sh --keep    also leave the copy, to look at with `pnpm astro preview --root <copy>`
set -euo pipefail
cd "$(dirname "$0")/.."
site=$PWD
copy=$(mktemp -d "${TMPDIR:-/tmp}/assembly-site-versions.XXXXXX")
[[ ${1:-} == --keep ]] || trap 'rm -rf "$copy"' EXIT

git ls-files -z --cached --others --exclude-standard | while IFS= read -r -d '' file; do
  [[ -f $file ]] && printf '%s\0' "$file"
done | tar --null -T - -cf - | tar -xf - -C "$copy"
ln -s "$site/node_modules" "$copy/node_modules"
cd "$copy"

echo '{"version":null}' > src/docs/latest/version.json
node scripts/new-version.mjs 0.1
node scripts/new-version.mjs 0.2
# A page that only one of the versions has.
page() {
  printf -- '---\ntitle: %s\ndescription: A sample page.\nsummary: A sample page\nsection: guides\ngroup: Start here\norder: 9\nfacts: []\n---\n\nThe word %s is only here. Read [your first plan](/docs/latest/guides/first-plan/).\n' "$1" "$2"
}
page 'Removed page' zygomorphic > src/docs/0.1/pages/guides/removed.mdx
page 'Added page' quokka > src/docs/latest/pages/guides/added.mdx

# pnpm would try to install into the linked node_modules, so these run without it.
bin=node_modules/.bin
{ $bin/astro build && $bin/pagefind --site dist; } > build.log 2>&1 || { tail -40 build.log; exit 1; }
node scripts/check-site.mjs

port=${PORT:-4391}
if curl -so /dev/null "http://127.0.0.1:$port/"; then
  echo "Port $port is in use. Choose another with PORT=<port>."
  exit 1
fi
# When a coding agent runs it, Astro detaches the server unless it gets --ignore-lock.
node node_modules/astro/bin/astro.mjs preview --ignore-lock --port "$port" --host 127.0.0.1 > preview.log 2>&1 &
preview=$!
trap 'kill $preview 2>/dev/null || true; [[ ${1:-} == --keep ]] || rm -rf "$copy"' EXIT
for _ in {1..50}; do curl -sfo /dev/null "http://127.0.0.1:$port/" && break; sleep 0.1; done
VERSIONS=1 SITE_URL=http://127.0.0.1:$port $bin/playwright test tests/versions.spec.ts
[[ ${1:-} != --keep ]] || echo "The copy is in $copy"
