# AR0811 - Review 2

- Job: 2026-12-18-review-c0320c23
- Branch: arthur/2026-12-18-worker-b949669b
- Commit reviewed: 7882c8ce86c1ffe39808217492421b73dab5eb3b
- Verdict: FAIL

## Final message

Second review of `7882c8ce`, after the FAIL in review-1: F1 is fixed, but one ordering the branch promises in its docs has no test, so it fails.

## Findings

1. **`packages/core/src/job-control.ts:122-128`: nothing tests that a continue refused by the wrapper wait spends nothing.** The Done means asks that a continue failing after its checks leave the decision unspent. `continue.md:38`, `decision.md:90` and `plugin-api.md` all say the spend comes after "the wait for a wrapper still running". I moved `await passed.spend();` from after the wait loop to before it (just after `const env = await steps.prepare(job)`). `job-control.test.ts` and `machine-spawn.test.ts` still passed 57 of 57. With that mutant, a continue refused with `<id>: its wrapper <pid> still runs 5 seconds on` marks the owner's decision used, so his next try asks him again: the bug this ticket fixes. The existing refusal test (`job-control.test.ts:645`) registers no spending check, and the new test has no case where a wrapper is still running. A spend-recording check on that test, asserting nothing is spent, would close it.

## The four risks you named
1. **Continue spends before anything starts or is written:** holds. The spend (`job-control.ts:128`) comes before the `remote-job continue` SSH call, the record writes and `moveJob`. A spend that throws leaves the record unchanged and starts nothing, here or there. Three tests cover it: the local one (`job-control.test.ts`), the other-machine one (`machine-spawn.test.ts`), and my mutant moving the spend after the remote start, which failed 1 test.
2. **Spawn spends after its worktree, record and prepares:** holds. `jobs.ts:156-158` runs `await spend()` after `prepared(job, false)` inside the cleanup try, so a throw removes the worktree and record. Three mutants were each caught (1 failure each): spend before the prepares, spend moved out of the cleanup try, spend not awaited.
3. **Docs:** `decision.md:90`, `spawn.md:147`, `continue.md:38` and `plugin-api.md` match the code. They also claim the wait-before-spend order that finding 1 says is untested.
4. **New tests on the old placement:** with base `a8ac4e6c`'s `packages/core/src` checked out, the new local continue test, the reworded AR0786 spawn test and the new spawn-prepare test fail. The other-machine continue test passes on base, because base spent inside the checks, before anything. The worker says it fails against `87a039b9`; I did not rerun that.

**The 5 mutate survivors the worker lists:**
- Two are type-only (`job-control.ts:97` `spend` member, `spawn-check.ts:15` return type); Node strips types, so no test can see them.
- `Parameters<typeof launch>[7]` → `[6]`/`[8]` is a type on a line older than this branch.
- `jobs.ts:116` `job.free || decision === undefined` → `job.free` is an old condition; it passes `decision: undefined` instead of leaving the key out, which orchestration treats the same.

None is a finding.

## Notes
- (risk) `packages/core/src/job-control.ts:129`: a refusal from `arthur remote-job continue` on the other machine comes after the spend, so it uses up the decision. `continue.md` now says so; review-1 noted the same for a wrapper there that does not start, and this adds the refusal.
- (minor) `packages/core/test/machine-spawn.test.ts:150`: the new other-machine continue test also passes on base, so it only guards against the `87a039b9` placement, not against main.

## Checks
- **Touched test files** (`jobs.test.ts`, `job-control.test.ts`, `machine-spawn.test.ts`, orchestration `decision-use.test.ts`) on `7882c8ce`: 88 tests, 85 passed, 0 failed, 3 skipped.
- **New tests with base `a8ac4e6c`'s `packages/core/src`:** 3 failed, 1 passed (the other-machine one). Sources restored with `git checkout`.
- **Continue mutants by hand** (`job-control.test.ts` + `machine-spawn.test.ts`):
  - spend before the wrapper wait: 57 passed, 0 failed (survived, finding 1).
  - spend before the prepares: 1 failed.
  - spend after the remote start: 1 failed.
- **Spawn mutants by hand** (`jobs.test.ts`): spend before the prepares, spend outside the cleanup try, spend not awaited: each 1 failed.
- All mutants restored with `git checkout -- <file>`; `git status --short` was empty.
- `npm run check` (`tsc`): passed.
- `test/structure.test.ts`: 20 passed, 0 failed; no file the branch changes is yellow or red.
- Not run, as you asked: `npm test` (the full suite) and `npm run mutate`.

FAIL