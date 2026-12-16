# AR0786 - Review 2

- Job: 2026-12-16-review-86f1cead
- Branch: arthur/2026-12-14-worker-22c24a45
- Commit reviewed: 2f882acc31394dee3291d2a7571030dc464c8206
- Verdict: PASS

## Final message

I stopped the three leftover processes (pids 868722, 869254, 869429). They were left behind by my own test and mutation runs in this checkout, and `ps` shows none of them still running.

I found nothing that blocks the merge. All three areas you named hold up.

**1. Merge of main and the conflict in `packages/orchestration/src/decision-use.ts`.** Both pieces are there on the tip.
- AR0785's project check is still in `refusal()` at `decision-use.ts:47`, before the "used already" check.
- `refusal()` now only checks and never writes the `used/<id>` mark.
- Merges and moves to planned still go through `decision.owner`, which checks and then writes the mark at once (`decision-use.ts:18`). That gives the same result as before: the same merge or move passes again, and a different use is refused in `spend()` (`decision-use.ts:76-79`).
- A `--budget 0` spawn or continue gets back a function that writes the mark later (`decision-use.ts:26-30`). If another process takes the decision in the meantime, the spawn is refused instead of spending the decision twice. The test "a decision taken while the checks ran refuses the spawn at its start" covers this.

**2. Delayed `SpawnCheck` functions run under the spawn lock.** In `packages/core/src/spawn-check.ts:22-28` the returned functions are collected and run only after every check has passed, including the core's own ticket check. They run inside the same `try` as the checks, so a throw releases the lock and refuses the spawn. The test in `jobs.test.ts` shows that the next spawn then goes ahead. The fake host in the tests uses this same code path, so the orchestration tests run it for real.

**3. Line budget raises.** Core went from 7692 to 7697 and orchestration from 3336 to 3350, both in `test/structure.test.ts`, and the structure test passes. The ticket's decision AR-D814 explicitly asks for this raise to be committed. No changed source file is in the yellow or red size zone.

**Done means.** All four points are met.
- Spawn and continue refused by a fake plugin's check after orchestration's: covered in `decision-use.test.ts`, which leaves the decision unused and then starts the job with the same decision.
- Spending only once: the second spawn is refused with "used already (spawn)".
- Help pages: `spawn.md`, `continue.md` and `decision.md` say the decision is spent only by the spawn that starts. Searching the repo finds no copy of the old "has used it too" wording.
- Checks: below.

## Notes
- (risk) packages/core/src/spawn-check.ts:28: if more than one check returns a function and a later one throws, the earlier ones have already run, so their spend stays on a spawn that never started. `jobs.test.ts` treats this as intended. Today only orchestration returns a function, so it can't happen yet; it matters once a second plugin does.
- (risk) packages/core/src/spawn-check.ts:28: the decision is spent before the worktree and job record exist, so a failure after the checks (for example, making the worktree) still uses it up. The worker says so in the final message; it is outside the ticket's Done means.
- (minor) outside the range: a test run in this checkout left a fake worker running, which I stopped by hand (its temporary folder was `/tmp/arthur-test-RM6wvL/...`). I did not find which test leaves it.

## Checks (on 2f882acc)
- `npm run check`: passes (tsc, no errors).
- `npm test`: exit 0; 2080 tests, 2015 pass, 0 fail, 65 skipped.
- `npm run mutate`: run three times on the same commit until nothing was left unrun for time. The runs gave 6/6 caught with 32 not run, then 16/16 with 22 not run, then the final summary `38 mutants, 38 caught, 0 survived`.
- `git status --short` after the runs: clean.

PASS