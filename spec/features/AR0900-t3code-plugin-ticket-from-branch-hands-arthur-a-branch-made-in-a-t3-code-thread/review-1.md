# AR0900 - Review 1

- Job: 2027-01-01-review-9ca0ec2a
- Branch: arthur/2027-01-01-worker-f355b7b6
- Commit reviewed: 02a045689e1a3f5315f833354df31b4191ffd708
- Verdict: PASS

## Final message

No finding blocks the merge. The diff does what AR0900 and the AR0894 plan's T6 ask, and each row of the plan's branch table has a test with real Git. The budget raise to 1000 is in the ticket's Decisions.

I did not repeat the worker's trial of the worktree guard. Its output is in its final message, as the ticket asks.

## Notes

- (bug) packages/t3code/src/branch.ts:38: Uncommitted changes go unseen while the thread's worktree is mid-rebase or detached. Git then lists no worktree for the branch, so `at` falls back to the main checkout and the thread's `git status` is never asked. With a conflicted rebase and a new uncommitted file, the tool still answered `AC0001 planning, from t3/x at af18c02`. The same happened on a detached HEAD. Nothing is lost, but the ticket takes the branch's old tip without a warning.
- (risk) packages/t3code/src/hand-over.ts:43: A failed `update-ref` leaves a half-made ticket. `board.create` runs before `keepTip`, so with a locked ref the tool refused, yet `AC0001` stayed on the board in `planning`. It had only the template's text, and no coordinator message was sent.
- (risk) packages/t3code/src/hand-over.ts:74: One missing `ticket.md` of an open hand-over blocks every later hand-over in that repository. With AC0001's file removed, handing over another branch was refused with a bare `ENOENT: no such file or directory, open '.../ticket.md'`.
- (minor) packages/t3code/src/hand-over.ts:88: In a project that is no Git repository, each ticket move prints `plugin t3code: handler of ticket-moved ... failed: git for-each-ref in ...: fatal: not a git repository`. The move itself goes through.
- (minor) packages/t3code/src/branch.ts:45: `--write-tree` and `--no-messages` can each be removed with no test failing. By my reading both mutants are equivalent: that mode is Git's default for two commits, and a conflict never equals the tree alone.
- (minor) packages/t3code/src/branch.ts:30: The `ref` pattern can be removed with no test failing, as the next line filters by the exact name. The `KEPT` pattern on line 53 also survives: `letGo` only deletes under `refs/arthur/handover/`, so I saw no harmful effect.

## Checks

All on `02a04568`, with the checkout clean at the end.

- **`npm run check && npm test`:** `tsc` gave no errors. 2822 tests: 2756 pass, 0 fail, 66 skipped. The skips shown name no systemd user manager or no Unix sockets in this sandbox. The counts match the worker's.
- **`npm run mutate`** (mutants 101 to 200 of 413): 100 caught, 0 survived.
- **`npm run mutate -- --max 213`** (mutants 201 to 413): the first call left 26 not run for time. The second finished with 209 caught and 4 survived, the four in the two notes on `branch.ts:45` and `branch.ts:30`.
- **Mutations by hand**, run against `ticket-from-branch.test.ts`, `t3code.test.ts` and `hand-over.test.ts`; each made at least one test fail and was restored:
  - the hand-over lock removed
  - the ref not kept
  - `dropped` no longer a final status
  - the Git config refusal disabled
  - the 10-file limit set to 11
  - the uncommitted-changes check disabled
- **Edge cases by hand**, in a throwaway test with real Git, since removed:
  - A merge in progress is refused, as it should be.
  - A rebase in progress, a detached HEAD, a locked ref, a missing `ticket.md` and a project without Git behave as the notes say.
  - A file marked `assume-unchanged` is not seen, as Git itself hides it.
- **Autopilot:** the new Source line still starts with `Source: written by `, which `packages/orchestration/src/autopilot.ts:18` matches, so such a ticket still waits for the owner's word.
- **Stale lines:** I searched `ticket_new`, `ticket_from_branch` and `137 to 140` outside `spec/features` and the package's tests, and `t3code` in the docs, the roadmap and the vision. The only stale line is `spec/vision.md:99`, already filed as F1.

PASS