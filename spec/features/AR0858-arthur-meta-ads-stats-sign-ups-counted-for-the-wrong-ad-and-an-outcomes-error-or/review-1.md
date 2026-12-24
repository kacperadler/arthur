# AR0858 - Review 1

- Job: 2026-12-24-review-05956bc7
- Branch: arthur/2026-12-24-worker-f961334e
- Commit reviewed: 2c7d4bf961158444d0f401a6d169cf71df6c39ea
- Verdict: FAIL

## Final message

## Findings

1. **`spec/roadmap.md:1147`: the roadmap still says the sign-ups command's output is shown.** Entry 127 reads: "anything else makes the sign-ups "unavailable", with the command's first line shown, never a guess".
   - This branch removes exactly that behaviour, because the first line may hold a database URL with its password. `packages/marketing-meta/src/ads-outcomes.ts` now prints only the reason and how to run the command by hand. The roadmap therefore still specifies the leak that F5 closes.
   - The review criteria fail a branch when a roadmap line "still says what the branch changed", in a file the Scope's Out does not name. Out names only the command's contract and AR0859. The worker's final message does not mention the line.
   - Earlier fixes did edit this roadmap (`5c4ea3cd` for AR0813, `7248104a` for AR0802).
   - Fix: replace "with the command's first line shown, never a guess" with, for example, "with why and how to see the command's output by hand, never the output itself, never a guess".

I found no fault in the code against the ticket's Done means. The added `ads add` refusal, the `ads report` rule, the budget of 3108 and "122 to 129 built" are all recorded in the ticket's Decisions on main.

## Notes

- (minor) packages/marketing-meta/docs/commands/meta.md:79: the list of `<why>` is incomplete. The code also prints Node's own error code, such as `ERR_CHILD_PROCESS_STDIO_MAXBUFFER` for output over the buffer limit, which the new test expects.
- (minor) packages/marketing-meta/src/ads-add.ts:37: repeating an `ads add` that failed at Meta records the name twice. The test pins `["b1", "c1", "c1"]`. It is harmless, since names are read as a set.

## Checks

All on `2c7d4bf961158444d0f401a6d169cf71df6c39ea`, unless noted.

- **`npm run check && npm test`:** the type check passed. 2405 tests: 2339 pass, 0 fail, 66 skipped, which matches the worker's numbers.
- **`npm run mutate`, one call:** 24 mutants, 24 caught, 0 survived, 76 not run (time), 124 not run (`--max 100`). I did not rerun it for the other 76, so this check is incomplete. AR0862 reports that mutate can count every mutant as caught, so I relied on hand mutations instead.
- **Hand mutations:** 35 of 35 caught, using the names, stats, report, campaign and watch test files (84 pass, 0 fail unchanged). They covered:
  - the names a campaign holds, the refusals and their undo
  - all four own-key filters
  - the process ending at 60 s and closing stdout
  - unprinted output
  - Meta refusals, with and without a campaign named
  - visitor-text cleaning and both limits
  - the shared sign-ups note and the report rule
- **The new tests on the base's `src/`:** 16 of 61 fail in the names, stats and report files, including tests for each behaviour in Done means.
- **The real 60 s limit:** I ran `signups()` through `npm run signups` with a plain, a detached and a detached empty-environment child. All four processes were alive at 10 s and none after the answer at 60 s. The made-up password was not in the answer.
- **`npx arthur meta --help`:** not verified. It answers `unknown command meta`, because this checkout has no `arthur.config.ts`. I read the doc page's diff instead, where some long lines were cut.
- **State left behind:** every mutation was restored, `git status --short` is empty, and no test process is left running.

FAIL