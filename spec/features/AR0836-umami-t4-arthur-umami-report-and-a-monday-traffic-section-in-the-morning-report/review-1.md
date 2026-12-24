# AR0836 - Review 1

- Job: 2026-12-24-review-76dd72b8
- Branch: arthur/2026-12-24-worker-1d5ef5e8
- Commit reviewed: ca70425a4e84a9bdb83db81657e8c4e87cf50e42
- Verdict: PASS

## Final message

No finding fails the branch. It meets the ticket's Done means and T4 of the AR0831 plan:

- **Thresholds:** `DROP` and `NO DATA` are decided on raw counts (`packages/umami/src/umami-report.ts`). Tests cover 70 and 71 after 100, 35 after 50, 34 after 49, and 0 after 1, 500 and 0.
- **Failed calls:** a failing project gets its own error line on stderr, the others still print, and the exit code is 1. Tests cover both a `stats` and a `metrics` failure.
- **Who may read:** an agent, role agents included, gets only its own line, and naming another project is refused before any request. The coordinator gets every project, because only project agents' sessions set `ARTHUR_PROJECT` (`packages/orchestration/src/coordinator.ts:143`).
- **Week boundary:** tests cover Sunday 23:30 and Monday 00:30 in Warsaw. My own run of `lastWeek` gave the right Monday to Sunday for both DST weeks, the year's end, New York and Auckland.
- **Morning report:** section 7 is Monday-only and left out when the command is unknown. The eval stub makes the result independent of the weekday.
- **Files outside the Scope's In list:** the final message gives a reason for each group. The merged README bullets keep their meaning, and the README is at its 120-line limit.

## Notes

- (minor) arthur.config.example.ts:131: The morning report comment lists only some sections. It names built, merged, waiting and health; Spend was already missing before this branch, and Traffic now is too.
- (minor) packages/orchestration/evals/morning-report/scenario.json:22: No eval covers the Traffic section. The stub answers `unknown command umami`, as the ticket's weekday independence allows, so no scenario checks that the coordinator prints the lines on a Monday and explains a `DROP`.
- (minor) packages/umami/src/umami-report.ts:44: A fall of 29.5% to just under 30% prints `-30%` without `DROP`. This is documented and tested, but may puzzle a reader of the morning report, which does not carry the explanation.

## Checks

All ran on `ca70425a`.

- **`npm run check && npm test`:** `tsc` clean; 2361 tests, 2295 passed, 0 failed, 66 skipped. The skip reasons shown are no systemd user manager or no Unix socket in the job sandbox.
- **`npm run mutate`:** 100 mutants, 100 caught, 0 survived, 60 not run because of the cap.
- **`npm run mutate -- --max 200`:** 160 mutants, 160 caught, 0 survived. I made no mutations by hand.
- **`node --import @arthur/core/testing --test test/structure.test.ts`:** 20 passed, 0 failed. No umami file is in yellow, and the package is within its budget of 650.
- **Example config:** the two `umami` instances and the `client` project piece, checked with made-up keys, pass the plugin's own `check` and `piece`.
- **Not verified live:** `arthur umami --help` and `arthur umami report` both answered `unknown command umami` with exit 2, because this checkout has no `arthur.config.ts`. The report was therefore exercised only through the package's tests against the fake host and fake Umami. I did not re-run the worker's throwaway script, a real Umami or `arthur eval`.
- **Checkout:** `git status --short` was empty at the end.

PASS