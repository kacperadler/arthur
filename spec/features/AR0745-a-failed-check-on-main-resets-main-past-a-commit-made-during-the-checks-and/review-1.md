# AR0745 - Review 1

- Job: 2026-12-06-review-b7d67fe5
- Branch: arthur/2026-12-06-worker-547e1b5f
- Commit reviewed: e129e42b5665ddb7ade96b42763d76afc9e9d07f
- Verdict: PASS

## Final message

PASS

AR0745 is mergeable, and I found nothing that blocks it. Taking your five points in order:

**(1) Reset only from its own merge commit.**
- **What the code does:** `packages/delivery/src/merge-reset.ts:15` runs `git update-ref HEAD <before> <made>`. Git refuses that when main has moved off the merge commit. The code then reads `rev-parse HEAD`:
  - Still the merge commit (another git process holds a lock): main stays on the merge and the error gives git's first line.
  - Anything else: main is left as it is, nothing is reinstalled, and the refusal names the new commit.
- **If `read-tree -m -u` refuses** (a local change to a file the merge changed), `:24` puts main back on the merge commit.
- **The three new tests in `packages/delivery/test/merge-checks.test.ts`** cover a commit made during the checks (its file kept), a refused read-tree, and a locked branch.
- **Done means 1 fails on the base:** with `merge-command.ts` checked out from `60788c55`, the new test failed with `check failed on main (npm test); main reset to cecc8bb, branch kept`.
- **Done means 2** still holds: the existing `main reset to …` tests in `merge-steps.test.ts` pass.
- **Done means 3** holds: the reset is in a file of its own, and `merge-command.ts` is at 217 lines, yellow, which the worker's message explains.

**(2) The out-of-scope `coordinator.md` line and the new `merge.md` line are needed and true.**
- The old line said "a refusal or a failed check left main as it was". That was already false for the existing `could not be reset` refusal (a Git config key set during the checks), and the new `was not reset` refusal would make it false again.
- The added clause ("unless its last line says main was not, or could not be, reset") is accurate.
- The new line in `merge.md` says "main still holds the merge whose check failed". That is true in every refusal path: the config refusal, the lock, the read-tree refusal and a commit on top.
- The worker's message explains the change to the file on the held list.

**(3) The line budget raise from 2477 to 2506 is needed.**
- The package was exactly at its budget, and the ticket requires a new file. That file counts 32 lines: 31 lines, plus one more because the refusal line is 252 characters.
- Trimming the four-line header comment would save about two lines, which doesn't change the conclusion.
- Removing the duplicated code (F2) is the real saving, and F2 already records it.

**(4) The refusal wording is accurate and the rebase command is safe when its condition holds.**
- The test runs `git -C <root> rebase --autostash --onto <before> <merge>` through `sh -c` exactly as written. Afterwards main is `before` plus the owner's commit, the merge's file is gone, and `spec/build.json` is still modified.
- The refusal itself qualifies the command with "where <top> is a commit on top of the merge", and `merge.md` tells the coordinator it is the owner's to run.
- Nothing is lost if it goes wrong: a conflict leaves the rebase stoppable with `--abort`, an autostash that fails to reapply stays in the stash list, and the reflog keeps the old commits.

**(5) The surviving mutant `merge-reset.ts:30: return ""; => (deleted)` is harmless.**
- At runtime the caller's `kept || …` treats `undefined` the same as `""`, so no test can tell them apart.
- `tsc` rejects it: I applied it by hand and got `merge-reset.ts(9,83): error TS2366`, then restored the file.

**Hand mutations of the reset condition:** each one made a new test fail, and each was restored with `git checkout --`. The worktree is clean.

| Mutation | New tests failing |
|---|---|
| A: no compare-and-swap (`update-ref HEAD <before>` without the old value) | 1 (the commit made during the checks) |
| B: `top === was` inverted to `!==` | 2 (commit on top, locked branch) |
| C: `if (swap.status !== 0)` changed to `if (false)` | 2 (commit on top, locked branch) |
| D: no undo `update-ref` after read-tree refuses | 1 (the read-tree refusal) |

## Notes
- (risk) packages/delivery/src/merge-reset.ts:16-20: a branch other than main, checked out at a different commit during the checks, is reported as main having moved; this adds to F1. The swap fails and `top` is that branch's commit. The refusal then says "main … moved … to <top>" while main still holds the merge, and its rebase command would rewrite the checked-out branch, not main. A detached HEAD at the merge commit is another case of F1 itself: the swap moves the detached HEAD and the output says `main reset`.
- (minor) packages/delivery/src/merge-reset.ts:19: in the rebase command, `git -C ${root}` is not quoted. A project folder with a space breaks the command when pasted. It is the same convention as the existing `git -C <folder> config` hint.
- (minor) packages/delivery/src/merge-reset.ts:15: `update-ref` without `-m` leaves main's reflog entry blank, where `reset --keep` wrote `reset: moving to <before>`.

## Checks (all on e129e42b)
- `npm run check`: tsc clean.
- `npm test`: 1988 tests, 1919 pass, 4 fail, 65 skipped. All four failures came from `GIT_AUTHOR_*`/`GIT_COMMITTER_*` variables I had exported in my own shell for a scratch repository (actual values `a <a@b>`). After unsetting them, the three files (`packages/core/test/sandbox.test.ts`, `packages/core/test/testing.test.ts`, `test/other-projects.test.ts`) passed alone: 69 tests, 63 pass, 0 fail, 6 skipped. None of them is in the diff.
- `npm run mutate`: four calls until no `not run (time)` was left. Final: `48 mutants, 47 caught, 1 survived` (the `merge-reset.ts:30` mutant above).
- Hand mutations A to D, run against the three new tests: every mutation was caught.
- Done means 1 on the base's `merge-command.ts`: fails as expected.
- Scratch repository (git 2.43.0): a file rewritten with the same content but a new timestamp makes both `read-tree -m -u` and `git reset --keep` refuse (`Entry 'a' not uptodate`), so this is not a regression.

PASS