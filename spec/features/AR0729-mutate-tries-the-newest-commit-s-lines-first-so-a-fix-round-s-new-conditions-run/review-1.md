# AR0729 - Review 1

- Job: 2026-12-27-review-344c7c64
- Branch: arthur/2026-12-26-worker-ecfc5748
- Commit reviewed: 24f0cb2387dc18da4c248e161db3603979011989
- Verdict: PASS

## Final message

No blocking findings. The branch does what the ticket's Done means asks, and every claim in the worker's message that I checked reproduces.

- **Order:** `test/mutate.ts:93-115` groups hunks by the newest commit among their lines, newest group first. It goes round-robin within a group, and delete-only hunks come last.
- **Departure from the ticket's "After" sketch:** ranking uses `git rev-list --topo-order` instead of `committer-time`. The worker gives the reason (commits in the same second, skewed clocks), and a test covers it. It still satisfies "newest commit among each hunk's lines".
- **Test the ticket asked for:** "a run takes the newest commit's hunks first..." uses a cap of 15 of 28 mutants, and it fails with the base's `mutate.ts`.
- **Docs:** `verify.md` and `review-needed.md` described the old order and are now correct. Outside `spec/` and `CHANGELOG.md`, which I left out of the search, I found no other line that still states it. The `verify.md` edit is needed because of this change, and the final message explains it.

## Notes

- (minor) test/mutate.ts:94: older commits' files can go untried. On a branch where the newest commit alone has 100 or more mutants, a default run reaches no file changed only in older commits, where the old order spread over every file. This follows from the ticket's own rule; reviewers should try those files by hand.
- (minor) test/mutate.ts:101: a fix that only removes lines ranks last. Its hunk revert is then the first thing the cap cuts, even in the newest commit. The ticket specifies this.

## Checks

All ran on `24f0cb2387dc18da4c248e161db3603979011989`.

- **`npm run check && npm test`:** `tsc` gave no errors. Tests: 2523 run, 2457 passed, 0 failed, 0 cancelled, 66 skipped.
- **`npm run mutate`:** 9 mutants, 9 caught, 0 survived.
- **Hand mutations of the ordering:** I ran the three ordering tests in `test/mutate.test.ts` against each, and at least one test failed every time:
  - the base's old ordering
  - oldest group first
  - `--topo-order` removed
  - `--reverse` removed
  - a hunk ranked by its oldest line
  - delete-only hunks ranked first
  - only a hunk's first line read
- **Fix-round scenario in a temporary repository:** it had a feature commit, a fix commit, a renamed file with a space in its name, and `main` merged in. With `--max 16`, the fix's 4 mutants came first, then the feature's 8, then the renamed file's unchanged lines. The tree was clean afterwards.
- **AR0706 replay, order only, no tests run:** the worker's numbers reproduce. Dropping `"outbox/held"` moves from 357 to 4 of 461. Dropping the `.json` outbox filter moves from 419 to 39 of 451.
- **Merge with main:** `git merge-tree --write-tree main 24f0cb23` reports no conflict.
- **Cleanup:** `git status --short` is empty after restoring each mutation, and the temporary repositories are removed.

PASS