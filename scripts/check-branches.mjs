/**
 * Finds fixes to the public site that never reached `main`. A commit on
 * `release` has to be on `main` too, as the same change or as a cherry-pick
 * made with -x. See "Publish it" in the README.
 *
 *   node scripts/check-branches.mjs [<main> <release>]
 */
import { execFileSync } from 'node:child_process';

const [main = 'origin/main', release = 'origin/release'] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 2 ** 28 });

/** Commits from before the rule that belong on `release` only. */
const onlyOnRelease = [
  '47f81a3dde8e20f0725ad8ee11345ba0f746c1e1', // Leaves the Roadways pages out.
  '0ac55571331a860776a856d7e8d9141afddf7c2c', // Serves the site at assemblyengine.org.
];

const picked = new Set([...git('log', '--format=%B', main).matchAll(/\(cherry picked from commit ([0-9a-f]{40})\)/g)].map(([, hash]) => hash));
const title = (hash) => git('show', '-s', '--format=%s', hash).trim();
const change = (hash) => execFileSync('git', ['patch-id', '--stable'], { encoding: 'utf8', input: git('diff-tree', '-p', hash) }).split(' ')[0];
/**
 * Whether main has a commit with the same title and the same change. After a
 * release has merged main into `release`, `git cherry` no longer looks at the
 * commits from before that merge.
 */
const sameOnMain = (hash) =>
  git('log', '--no-merges', '--fixed-strings', `--grep=${title(hash)}`, '--format=%H', main)
    .split('\n')
    .some((other) => other && title(other) === title(hash) && change(other) === change(hash));
// `git cherry` leaves out merges, and marks a commit with + when no commit on main makes the same change.
const missing = git('cherry', main, release)
  .split('\n')
  .filter((line) => line.startsWith('+ '))
  .map((line) => line.slice(2))
  .filter((hash) => !picked.has(hash) && !onlyOnRelease.includes(hash))
  .filter((hash) => !/^Only on release: \S/m.test(git('show', '-s', '--format=%B', hash)))
  .filter((hash) => !sameOnMain(hash));

if (missing.length) {
  console.error(`${release} has changes that ${main} doesn't:`);
  for (const hash of missing) console.error(`  ${git('show', '-s', '--format=%h %s', hash).trim()}`);
  console.error('Bring each to main with `git cherry-pick -x <commit>`.');
  process.exit(1);
}
console.log(`${main} has every change of ${release}`);
