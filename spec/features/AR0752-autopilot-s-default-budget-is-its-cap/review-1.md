# AR0752 - Review 1

- Job: 2026-11-29-review-7806b24f
- Branch: arthur/2026-11-29-worker-a5fd6689
- Commit reviewed: 70b8443035bb4947db8cdd25813d2db456707584
- Verdict: PASS

## Final message

PASS

No finding blocks the merge. The branch does what AR0752 asks: `AUTOPILOT_BUDGET` is 3 (`packages/orchestration/src/autopilot.ts:11`), `AUTOPILOT_CAP` is still 3, and every doc line that said the default was 1 now says 3. The new test fails on the old code.

**The side effect: acceptable.** A config that sets only `autopilot.budgetMaxUsd` to anything from 1 up to just under 3 now stops Arthur from starting. The check that does this is `packages/orchestration/src/orchestration-options.ts:79-81`, and the message is `autopilot.budgetUsd: expected at most autopilot.budgetMaxUsd (2), got 3`. Before this branch only a cap below 1 did this.
- It is not a new rule. `coordinator.md` already said a default budget over the cap refuses the start ("either left out at its default").
- It fails loudly at load and names the option and both values. Nothing runs with a wrong budget and no work is lost.
- The worker named it, and `options.test.ts:184` tests the `budgetMaxUsd: 2` case.
- The only config in the repo, `arthur.config.example.ts`, sets the cap to 3, so nothing here breaks. Whether the owner's own config lowers the cap I can't see from the repo [INFERENCE].
- There was a gentler option: when `budgetUsd` is unset, use the cap as the default (`options.budgetUsd ?? cap`, and the same in the start check). That matches the title "default budget is its cap" more literally and avoids the refusal. But the ticket's Scope says `AUTOPILOT_BUDGET = 3`, which is what the branch does, so not doing it is no reason to fail.

**Done means:**
- **The command prints $3:** `autopilot.test.ts:55-56` asserts `budget $3 of the $3 cap` and `--budget 3`. The worker could not run the real `arthur ticket status <id> planned --autopilot` inside a job, and I did not run it either.
- **A configured budget still wins:** `autopilot.test.ts:121-122` covers it.
- **The cap stays $3:** lines 101 and 123 still refuse $3.5 and $4.
- **Checks:** `npm run check` passes; results below. The full `npm test` was left out as you asked.

**Hand mutations,** each restored with `git checkout`, `git status` clean afterwards:
- Default set back to 1: 2 tests fail in `autopilot.test.ts` and `options.test.ts` (16 pass). So the new test fails on the current code.
- Configured `budgetUsd` ignored (`options.budgetUsd ?? AUTOPILOT_BUDGET` replaced by `AUTOPILOT_BUDGET`): 2 tests fail in `autopilot.test.ts` (9 pass). So the precedence row is real.

**Size:** the new comment at `autopilot.ts:10` is 155 characters, so it counts as one line. No file moved into yellow or red. The ticket has no `findings.md`.

## Notes
- (risk) `packages/orchestration/src/orchestration-options.ts:79`: a lone `autopilot.budgetMaxUsd` from 1 up to just under 3 now refuses the start, where before it started with $1. That will break an owner's config that lowered only the cap, and the refusal does not say to set `autopilot.budgetUsd` too. Using the cap as the default when `budgetUsd` is unset would avoid both.
- (minor) `packages/manage/evals/audit-autopilot/scenario.json:37,71` and `packages/develop/test/scenarios.test.ts:83,261`: the faked autopilot output still says `budget $1 ... --budget 1`. Each is consistent on its own, but it no longer looks like what a default config prints.

## Checks (on 70b84430)
- `npm run check`: `tsc` passed with no errors.
- `node --import @arthur/core/testing --test packages/orchestration/test/autopilot.test.ts packages/orchestration/test/options.test.ts test/structure.test.ts`: 38 tests, 38 pass, 0 fail.
- Both hand mutations above, run against the same test files: each caught by 2 failing tests.
- Not run, as you asked: the full `npm test` and `npm run mutate`.

PASS