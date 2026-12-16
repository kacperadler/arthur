# AR0786 - Review 1

- Job: 2026-12-14-review-a318ccc7
- Branch: arthur/2026-12-14-worker-22c24a45
- Commit reviewed: dcebb105d09e3d4560b1cc2d3f328fdb95d256e0
- Verdict: PASS

## Final message

I stopped the 12 leftover wrapper and fake-agent processes from my `npm test` and `npm run mutate` runs; `ps` shows none left, and the checkout is still clean.

I found nothing that blocks the merge. The branch does what AR0786 asks, and every risk named in the review request holds.

- **Spend only after every check passed, under the spawn lock:** in `packages/core/src/spawn-check.ts:21-28`, a check that returns a function has it queued. The queued functions run only after the loop over every check finishes, and still inside the `try` that holds the `spawn.lock` lock. A later refusal (`typeof reason === "string"`) throws before any of them runs. The test at `packages/core/test/jobs.test.ts` ("a check's returned function runs only when every check passed…") shows a later refusal leaves the function unrun.
- **A throwing spend refuses and releases the lock:** the throw goes through `pluginStep` into the same `catch`, which calls `release()`. The same core test spawns again right after the throw and that spawn goes on.
- **Merge, planned, take-main and outside spent at once:** `decision.owner` is now `refusal(...) || spend(...)` (`packages/orchestration/src/decision-use.ts:18`), so the mark is still written immediately. A retried merge or move to planned still passes only when the stored mark equals the new use, now checked inside `spend`, with the same message as before. The existing merge, planned and outside tests pass.
- **No double spend when two spawns race:** the spends of one project home run one at a time under the cross-process lock. On top of that, `spend` writes the mark with `flag: "wx"` (create only if missing), so a second writer gets `EEXIST` and is refused. The new test "a decision taken while the checks ran refuses the spawn at its start" covers a mark that appears between the check and the spend.
- **Done means:**
  - The new `decision-use.test.ts` test covers both spawn and continue: a fake plugin refuses after orchestration's check, the decision stays unused, the retry starts the job, and a second use is refused `used already (spawn)`.
  - `spawn.md`, `continue.md` and `decision.md` say the decision is spent by the spawn that starts.
  - No stale wording is left: the gate sentence in `decision.md:90` still says "A pass marks it used", but the new AR0786 sentence right after it qualifies that for `--budget 0`.
- **Line raises:** core +5 matches the change. `spawn-check.ts` gains 4 lines, and the longer `jobs.ts` comment line goes from about 426 to 629 characters, so it counts one more 160-character unit. Orchestration +14 against a raw +15 lines in `decision-use.ts` (+21/-6). I take it that the shorter `refusal` comment line dropped one unit. I didn't measure that, but the structure test passed under the raised budgets. Both raises are in `test/structure.test.ts`, and the worker's final message explains them. No source file moved into yellow or red.

## Notes
- (risk) packages/core/src/spawn-check.ts:28: deferred spends are not rolled back together. If an earlier plugin's spend ran and a later plugin's spend throws, the earlier one stays spent. Orchestration is the only plugin returning a function today.
- (minor) packages/orchestration/src/decision-use.ts:27: a decision taken while the checks ran refuses with `plugin orchestration: beforeSpawn failed: <id> was used already …`, not with `refused by orchestration: …` like the other refusals.
- (risk) packages/core/src/spawn-check.ts:28: a failure after the spend but before the job record exists (worktree creation) still spends the decision. The worker's final message names this edge, and it falls outside the ticket's Done means.

## Checks (all on dcebb105, clean tree)
- `npm run check`: pass (tsc, no output).
- `npm test`: 2054 tests, 1989 pass, 0 fail, 0 cancelled, 65 skipped. The structure test passes; the yellow files it prints are none of the files this branch touches.
- `npm run mutate`, rerun on the same commit as verify.md says: 6 caught with 32 `not run (time)`, then 16 caught with 22 not run, then `38 mutants, 38 caught, 0 survived`.
- I made no mutations by hand: the automatic run reached every changed hunk with no survivors.

PASS