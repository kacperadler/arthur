# AR0909 - Review 2

- Job: 2026-12-31-review-1806c161
- Branch: arthur/2026-12-31-worker-0e0781a0
- Commit reviewed: 0d361863233f2c9447d5b31c57c2d6e3ed380e7a
- Verdict: PASS

## Final message

No finding blocks the merge. Both findings of review 1 are fixed, and the ticket's Done means hold on `0d361863`.

- **A replay runs on this machine:** I removed `machine: "local"` at `packages/develop/src/review-replay.ts:101`, and the first test in `packages/develop/test/review-replay.test.ts` now fails. In review 1 it passed.
- **A review opened with the grep or read tool:** I ran the branch's own leak check over real tool calls from this session. It caught every call that showed a set ticket's review:
  - a verdict search on AR0792's folder
  - a search across all `AR08*` reviews, which showed AR0800, AR0807 and AR0811
  - finding lines of AR0834, AR0800, AR0811 and AR0833
  - a ranged read of AR0879's review
- **False alarms:** none in 110 ordinary Git outputs, 11 for each of the ten commits (range diff and log, ticket, findings, plan, roadmap, ticket search, history).
- **What it should catch:** `git show` of `review-1.md` and `outcome.md`, and `git log -p` on the ticket's folder, were caught for all ten tickets.
- **The set:** the ten tickets and expected results match the plan. At each `main` the ticket exists and its `review-1.md` does not yet.
- **Line budget of 950:** accepted. The ticket's Decisions give the reason, and I saw no code beyond what the command, its set and the leak check need.

## Notes

- (risk) test/mutate.ts:118: a replay's `npm run mutate` runs as a worker's, not a review's. The pattern `-review-[0-9a-f]+$` does not match an id like `...-review-replay-1a2b3c4d`, so the reviewer tries the first mutants where a real review tries the next ones. Of the ten commits only AR0885's `16ae02c` holds that rule. Review 1 noted it, and it is not in `findings.md`.
- (minor) packages/develop/src/review-replay.ts:47: `git log --oneline` on the folder of AR0885 or AR0860 shows `spec: <ticket> merged` and still counts. It names no verdict, but it hints that the ticket passed in the end.
- (minor) packages/develop/src/review-replay.ts:115: `prepare` still ignores `continued`, as review 1 noted. It is harmless while HEAD is the old commit.

## Checks, on 0d361863

- **`npm run check && npm test`:** the type check passed. 2736 tests: 2670 pass, 0 fail, 66 skipped.
- **`npm run mutate`:** mutants 101 to 200 of 228, 99 caught, 1 survived. The survivor is `core.fsmonitor=false` to `true` at line 18. The worker and review 1 both report that Git answers "not supported on this platform" for that daemon, so it changes nothing here.
- **The worker's other survivors:** `sleep(250)` to 249 and 251 change only how often the command polls.
- **Mutations by hand:** 15 tried, 14 caught.
  - Caught: `machine: "local"`, each part of the leak check, `readOnly`, the missing-transcript check, the refusal of another task, and the cut at the notes.
  - Survived: a lazy match made greedy in the leak pattern, which cannot change whether it matches.
- **The command:** in a temporary project, `arthur review-replay --help` prints the doc page and exits 0. Running the command itself inside this job is refused, as `test/job-gate.test.ts` expects.
- **Stale lines:** I searched `arthur eval` (53 hits), `review-replay` (46), `coordinator.wake` (52) and `reviewReplay` (8) in `*.md`, `*.ts` and `*.mmd`, outside `spec/features`. No line is made false by the branch.
- **Merge with main:** `git merge-tree` shows no conflict.
- **Not run:** a replay with the real reviewer. The worker says so too, and the plan asks for that run before anything is compared with it.

All throwaway edits are restored and the checkout is clean.

PASS