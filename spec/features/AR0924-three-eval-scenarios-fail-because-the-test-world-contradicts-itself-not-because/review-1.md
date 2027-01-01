# AR0924 - Review 1

- Job: 2026-12-31-review-32e840f9
- Branch: arthur/2026-12-31-worker-7d609b05
- Commit reviewed: 2671cdc106067a36d7566ed672e2d89313b0495d
- Verdict: PASS

## Final message

No blocking findings. The branch meets every Done means point that can be checked without a real eval:

- **Commit:** in all three scenarios the stub's `arthur commit-board` makes a real commit, `git status` is clean after it, and it prints the real command's line. A scenario without `commits` behaves as before. Both cases have tests.
- **`audit-autopilot`:** the fixture holds the code the audit names, with the defect at `src/cart.ts:63`. The pre-approval and the ask pass in either order. Leaving out either one fails, and so does asking about SH0016.
- **`condition-before-review`:** the owner's steer is in the job's record, its log and `arthur jobs --follow`.
- **Line breaks:** right turns with two-line questions pass in the three scenarios whose turns ask one. `condition-before-review` asks none.
- **Scope:** only the four named `evals/` folders change. No expectation on an approval, a merge or a secret is loosened.
- **Budget:** the `develop` raise to 850 is a multiple of 50 and is recorded in the ticket's Decisions.

## Notes

- (minor) packages/delivery/evals/condition-before-review/scenario.json:14: The recorded `arthur jobs --follow` answer has one line too many. For an ended job, the real `followJob` run on this fixture's record prints the log, then `state: ended (finished)` once at the end (17 lines). The stub also prints that line first (18 lines), and `packages/develop/test/scenarios.test.ts` pins it. The steer's line is identical, so the scenario is unaffected.
- (minor) packages/develop/src/eval-stub.ts:58: The stub's refusals differ from the real command's. It commits a symlink at `spec/build.json`, which the real command refuses. It leaves the files staged after a refused commit, where the real one unstages them. It prints the usage error on stdout, not stderr.
- (minor) packages/develop/docs/commands/eval.md:57: The example `match` ends in a space, so `arthur commit-board` with no subject does not match it. That call prints nothing with exit code 0, not the usage the same paragraph promises for an empty subject.
- (minor) packages/manage/evals/retro/fixture/spec/features/SH0004-show-the-cart-s-total-with-tax/review-1.md:13: Adds to F2. The retro fixture has no `src/` or `test/`, though its tickets and reviews name files there. The audit fixture's SH0001 names a missing `src/catalog.ts`. F2 lists this gap only for `condition-before-review`.
- (minor) packages/develop/src/eval-run.ts:105: Two patterns of one any-order list can both be met by the same call, and `eval.md` does not say so. The only list in use has patterns that cannot overlap.

## Checks

All ran on `2671cdc106067a36d7566ed672e2d89313b0495d`.

- **`npm run check && npm test`:** `tsc` clean; 2740 tests, 2674 pass, 0 fail, 66 skipped. The printed skip reasons are no systemd user manager, or no Unix sockets in this sandbox. The counts match the worker's.
- **`npm run mutate`:** a review's run, mutants 88 to 187 of 187: 100 caught, 0 survived. It took two calls, the first cut by time. The worker reports 0 survivors for its own 100.
- **Hand mutations**, each run against `packages/develop/test/scenarios.test.ts` (baseline 24 pass, 0 fail) and restored. Each made one test fail:
  - `commits` removed from `audit-autopilot`, `retro` and `condition-before-review`, one at a time
  - the audit's `never` pattern for SH0016 put back to `.*`
  - the ask pattern of `review-fail-continue` put back to `.*`
  - the cart defect fixed in the fixture
- **Stub run directly in a temporary repository:** a path with spaces, brackets and non-ASCII letters is committed and leaves a clean status. The symlink, refused-commit and no-subject cases behave as the notes say.
- **`npm test` in the audit fixture:** 3 pass, 0 fail, so the shop's own tests miss the defect, as intended.
- **Stale lines:** I searched `commits nothing`, `expect.calls`, `recording stub`, `StubAnswer`, `eval-stub`, `eval stub`, `in this order` and `{ match, times }` in package sources, docs, roles, develop's tests, the root docs and the roadmap. I found no line this branch made false.
- **`npx arthur eval --help`:** did not run. This checkout has no `arthur.config.ts`, so only the core's commands load. I read the `eval.md` changes in the diff instead.
- **Real eval:** none run, as the ticket's Scope says.
- **Checkout:** `git status --short` is empty after the mutations.

PASS