# AR0787 - Review 2

- Job: 2026-12-14-review-f54dbb63
- Branch: arthur/2026-12-14-worker-0d414b04
- Commit reviewed: 24d51bff9ccf05f4a56402e7528da1b6ceb160b1
- Verdict: PASS

## Final message

No finding blocks the merge. The earlier FAIL is fixed: a dirty worker's worktree is never force-removed unless the record says `branch` is empty and Git itself shows the checkout detached.

**The earlier FAIL (a forged record force-removing a worker's work)**
- `packages/core/src/job-records.ts:168-172`: `--force` is passed only when both hold. The record's `branch` is `""`, and the block for that exact path in `git -C <root> worktree list --porcelain` contains a `detached` line. If the path isn't found in Git's list, `shown` is `""` and nothing is forced, so a symlinked or differently spelled path errs on the side of keeping.
- The config-key check (`checkConfig`), the `unpruned` check (AR0610) and the cleanup hooks still run before the removal, for both kinds.
- `packages/core/test/job-records.test.ts:390-403` covers four forged-record cases: `branch` emptied, the `branch` file deleted, `kind` forged to `review`, and a worker's worktree detached by hand. Each asserts the exact `kept its worktree, branch and record: ... use --force to delete it` line, and that `notes.txt` and the record survive.
- I mutated the code by hand to `const force = branch === "";` (detached check removed). That test then failed (25 pass, 1 fail). I restored it with `git checkout -- packages/core/src/job-records.ts`, and `git status --short` was clean.
- The ticket's Done means are met:
  - A dirty or untracked review checkout is removed and its record freed. The test fails on main, since main never forces.
  - A dirty worker is kept.
  - A planted `filter.x.clean` keeps both, checked before any removal.
  - `prune.md:9` now says what changed.

**The +5 core lines and the yellow `job-records.ts`**
Both are justified. The Git-side check is new code: the porcelain line counts twice for width, plus the `force` line and a two-line comment explaining why. That takes the file from 198 to 203 counted lines (yellow) and the core budget from 7687 to 7692. The worker's final message gives the reason, and F2 already records the split (moving `prune` into its own file). Under `review.md` a yellow file with an obvious split is a finding, not a FAIL. The budget raise has to show in the merge's outcome.md.

**Other changes**
`testing.test.ts` changed outside the Scope's In list, but only because the fake host's review prune now removes the review worktree. That follows directly from the fix, so the change is warranted.

## Notes
- (risk) packages/core/src/job-records.ts:171: Two edits together still force the removal. If someone both empties a worker record's `branch` and detaches its worktree by hand, the uncommitted work is deleted. Each edit alone is caught; only the pair gets through, and it needs a write into `<home>/jobs/<id>`.
- (minor) packages/core/docs/commands/prune.md:15: "Git deciding there as above" now reads as if the remote path also forces a read-only kind's removal, which it does not. This adds to F1, whose fix should reword the line.
- (minor) packages/core/src/job-records.ts:170: The `worktree list` call skips the hardening flags the local `git` helper uses (`--no-replace-objects`, `core.hooksPath`). `worktree list` runs no hook or filter, so nothing is exposed today.

## Checks (all on 24d51bff)
- `npm run check`: passed (tsc, no errors).
- `npm test`: 2053 tests, 1988 pass, 0 fail, 65 skipped. The structure test passes and prints `packages/core/src/job-records.ts: 203 lines, yellow (over 200)`.
- `npm run mutate`: `12 mutants, 12 caught, 0 survived`, with no `not run (time)`.
- Hand mutation (detached check removed) with `node --import @arthur/core/testing --test packages/core/test/job-records.test.ts`: 25 pass, 1 fail (the forged-record test), then restored.
- A leftover `sleep 30` (pid 3731900, parent 879), which looks left over from the test runs, was killed; it is gone.

PASS