# AR0836 - Review 2

- Job: 2026-12-24-review-4d0f6b54
- Branch: arthur/2026-12-24-worker-1d5ef5e8
- Commit reviewed: 463531e05bffecfa1fe2f9b0eaf8ec530d20ac7d
- Verdict: PASS

## Final message

No finding blocks the merge.

The diff does what AR0836 and T4 of the AR0831 plan ask:
- **Report thresholds:** `DROP` at exactly -30% and not at -29%, the 49 and 50 visitor limits, and `NO DATA` are all implemented and tested.
- **Other Done means points:** a failing project gets its own line while the rest print. An agent sees only its own line. The Monday boundary follows `core.timeZone`. Each has a test.
- **Traffic section:** the morning report shows it on Mondays only, and leaves it out when `umami` is not loaded. The eval stubs `^arthur umami`.
- **Docs and config:** the vision row, README line, config example and doc pages are present and match the code.
- **Files outside the Scope's In list:** the umami source and docs, and both role files. The final message gives the reason, and the new verb needs them.
- **Merge commit:** it brings nothing extra; the diff against main is the same 18 files.
- **Line budget:** umami counts 646 of 650 lines by width, and no source file leaves green.

## Notes

- (minor) packages/umami/src/umami-report.ts:37: a failed top-page or top-referrer call hides the project's counts. The three calls share one `Promise.all`, so if only a `metrics` call fails, the line is just the error, and a `DROP` or `NO DATA` that `stats` did answer is not shown that Monday. This is documented and matches the ticket.
- (minor) packages/orchestration/roles/coordinator/morning-report.md:13: section 7 has the coordinator copy the lines "as they print", including a page path and a referrer that any visitor can write. The text is cleaned and cut at 120 characters, and `roles/coordinator.md` calls it data, but the procedure does not repeat that.
- (minor) packages/orchestration/evals/morning-report/scenario.json:22: the stub always answers `unknown command umami`, so no eval checks that Traffic appears on a Monday. The ticket asks for this stub, and the worker says so.

## Checks

All ran on `463531e0`.

- **`npm run check && npm test`:** the type check passed. 2400 tests: 2334 passed, 0 failed, 66 skipped. The skips I saw name no systemd user manager, or no Unix socket or tmux in this sandbox.
- **`npm run mutate -- --max 200`:** 160 mutants, 160 caught, 0 survived. This includes the 60 the worker's capped run on the tip left out.
- **Site (`npm ci && npm test && npm run build` in `site/`):** 36 tests passed, 0 failed, and 36 pages were built. I removed the generated files afterwards.
- **Throwaway test of `report` on the fake host and fake Umami (removed):**
  - On Monday 2026-12-21 it read 2026-12-14 to 2026-12-20.
  - On Sunday 2026-04-05 at 23:30 in Warsaw it read 2026-03-23 to 2026-03-29, a week that ends on the DST change. The request ran from local midnight to 21:59:59.999Z.
  - On Monday 2026-10-26 it read 2026-10-19 to 2026-10-25.
  - A project answered with 401 printed its own error line, the other project still printed, and the exit code was 1.
- **Real CLI, not verified:** I tried `arthur umami --help` and `arthur umami report` in a temporary folder. The projects plugin refused to load inside a review job, so neither reached the umami command. As the worker says, `report` has not been run through the CLI or against a real Umami.
- **`arthur eval`:** not run.
- **Checkout:** `git status --short` was empty at the end.

PASS