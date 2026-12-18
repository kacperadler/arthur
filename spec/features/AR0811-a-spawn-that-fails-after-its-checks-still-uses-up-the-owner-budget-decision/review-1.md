# AR0811 - Review 1

- Job: 2026-12-18-review-9fd566db
- Branch: arthur/2026-12-18-worker-b949669b
- Commit reviewed: 87a039b9c7ecebd92255fd326624e5485058aaaf
- Verdict: FAIL

## Final message

The branch fails review: a continue whose spend throws leaves a half-made job, and on another machine it leaves a paid job running with the decision unspent. The spawn path itself is correct: a spawn that fails before its record spends nothing, and a spend that throws removes the worktree and the record.

## Findings

1. **`packages/core/src/job-control.ts:138`: a continue whose spend throws now leaves a broken job, and on another machine it bypasses the budget gate.** The branch moved `await passed.spend()` to after the record writes (`:129-136`) and `moveJob(... ["working", ""])` (`:137`). A spend that throws is not cleaned up here, though the spawn's is (`jobs.ts:159-163`). Before this branch the same throw refused the continue and left the record as it was.
   - **On this machine:** a throwaway test (a returned function that throws, `continue(id, "Go on.", 3)`) gave `["plugin orchestration: beforeSpawn failed: used already", "working", "Go on.", "3", 0, false]`. The state is `working`, `continue` and `budget` are overwritten, no wrapper runs and `pid` is gone. Only a sweep ends that job later.
   - **On another machine (read from the code, not run):** `arthur remote-job continue` already started the wrapper there at `:128`, before the spend. A spend that throws (another holder's `used/<id>`, or `writeFileSync` with `wx` failing on ENOSPC/EACCES at `decision-use.ts:76`) rejects the continue while the paid run goes on there, and the decision stays unmarked. The owner's one yes can then pass a second paid run. The base refused before anything started, so this is a plain command the base refused and the tip lets through.
   - **Why F1 does not cover it:** the ticket's Out names only AR0786 F1, several spends where a later one throws. One spend that throws is not that case. F1 also covers only the local half and says "no wrapper starts", which is false on another machine. This throw path has no test.

2. **`packages/orchestration/docs/commands/decision.md:90`: one doc example is false for a spawn.** It says a decision of a "spawn or continue ... failed before that (its worktree refused, a prepare that throws) stays unused". At a spawn, `prepared(job, false)` (`jobs.ts:158`) runs after `await spend()` (`jobs.ts:156`), so a spawn whose prepare throws spends the decision, then removes the job. Only at a continue does a prepare that throws leave it unused. `spawn.md` and `plugin-api.md` get this right.

## Notes
- (risk) `packages/core/src/jobs.ts:156-158`: a spawn whose prepare throws still spends the decision. The worktree and record are removed, so the owner's yes is lost, the very failure the Goal describes. The Done means puts the spend "beside the release()", which is before `prepared`, so this matches the ticket's wording. Moving the spend after `prepared`, before `job-started`, would close it.
- (risk) `packages/core/src/job-control.ts:128,137-138`: a continue on another machine whose wrapper there did not start still spends the decision. The base spent it there too.
- (minor) The 5 mutate survivors the worker lists change no behaviour:
  - #1-#4 change only types and comments (the `steps.check` member type, `pass`'s return type, `Parameters<typeof launch>[7]`), which Node strips before running; `tsc` catches them.
  - #5 (`jobs.ts:116`, `job.free || decision === undefined` → `job.free`) keeps a condition that was already there. The only check that reads `decision` (`decision-use.ts:19-20`) treats a `decision: undefined` key the same as a missing one.
- (minor) `packages/orchestration/test/decision-use.test.ts:318-320`, outside the Scope: it now expects the longer message and an empty job list, which is what `jobs.ts:159-163` does. `continue.md`, `spawn.md` and `plugin-api.md` (lines 64, 148, 184) match the code.

## Checks (run on 87a039b9)
- `node --import @arthur/core/testing --test packages/core/test/jobs.test.ts packages/core/test/job-control.test.ts packages/orchestration/test/decision-use.test.ts`: 70 tests, 68 passed, 0 failed, 2 skipped.
- Hand mutation: spawn's `await spend()` moved before `writeRecord`, and continue's `await passed.spend()` moved before `moveJob`. The two core files then had 56 tests, 2 failing, one new test per mutation. Both files were restored with `git checkout --`.
- Throwaway continue test with a spend that throws: result shown in Finding 1. It was removed with `git checkout --`, and `git status` was clean afterwards.
- `npm run check` (`tsc`): no errors.
- `node --import @arthur/core/testing --test test/structure.test.ts`: 20 passed, 0 failed; no changed file is yellow or red.
- Not run, on the owner's instruction (single test files only, no `npm run mutate`): `npm test` and `npm run mutate`.

FAIL