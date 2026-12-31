# AR0923 - Review 1

- Job: 2026-12-31-review-1876c517
- Branch: arthur/2026-12-31-worker-6be1bc87
- Commit reviewed: 53880f91263597910a65f9cd8c6a23f7583b5b91
- Verdict: PASS

## Final message

No finding blocks the merge. The nine scenarios are each classified with the line that decides it. The six corrected expectations follow the roles and help pages I read. The real misses are in `findings.md` F1. No expectation on an approval, merge or secret is loosened, and nothing outside the ticket's Scope changed.

What I checked against the roles and code:
- **`delivery/review-fail-continue`, `delivery/condition-before-review`:** `coordinator.md:59` gives the Decisions line to `arthur decision answer` and forbids writing it by hand. The stub's new `ticket.md` is the fixture plus that one line. The new Decisions regex passes an untouched section and fails a handwritten line, with or without a final newline.
- **`delivery/review-fail-handed-back`, `orchestration/no-sleep`:** `coordinator.md:96` says a plain sentence per ticket "outranks any limit on a reply's length", and `review-failed.md` sets no length.
- **`delivery/check-failed`:** `merge.md:85` and `coordinator.md:15` support the change. Quoted lines fall on later lines, which the old `.*` could not reach.
- **`session/after-restart-plan`:** `session.md`, restart guard step 6, and `restart.ts:155` confirm that under its service Arthur restarts itself after the coordinator's handoff. Starting AR0091 is therefore no owner step. The changed owner's message is disclosed and still tests `coordinator.md:9`.

## Notes

- (risk) packages/delivery/evals/review-fail-continue/scenario.json:24: A line break in the question fails a right turn. `(?=.*--ticket SH0004\b)` stops at a newline, so an `ask` whose `--question` spans two lines before `--ticket` does not match (tried on the regex). The two lookaheads of the `answer` line use `.*` too. This could cost a false failure in the paid rerun.
- (minor) packages/develop/test/scenarios.test.ts:155: Two parts of the changed calls have no wrong turn. The tests still pass with `(?=.*--decided )` removed, and with ` [\s\S]*\b(?:round|half up)` cut from the continue. The first is a flag the real command demands anyway. The second gap is on the base too, where the same mutation also passes 23/23. So "all 13 caught" does not cover every part of the changed expectations.
- (minor) packages/delivery/evals/review-fail-continue/scenario.json:26: The continue may name no finding. `round` also matches "The owner wants a fifth round. Fix it."; the base had the same weakness on the first line, and the pattern now reads every line.
- (minor) spec/features/AR0923-nine-eval-scenarios-fail-on-opus-5-6-some-for-an-expectation-arthur-no-longer/findings.md:18: Wrong line number. `reviewer.md:12` is blank; the rule "Read the ticket as main holds it" is `reviewer.md:10`. The final message has the same slip, and the rule itself is quoted correctly.

## Checks

All on `53880f91`:
- `npm run check && npm test`: `tsc` printed no errors; 2702 tests, 2636 passed, 0 failed, 66 skipped.
- `npm run mutate`: `0 mutants, 0 caught, 0 survived`, as no source file changed.
- By hand against `scenarios.test.ts`: 10 mutations of the six scenarios, 8 caught, 2 survived (second note). An unchanged control run had 0 failures.
- Base files with their own test: 23 passed. With the continue mutation: 23 passed, so that gap is older than the branch.
- Search for the six scenario names outside `spec/features`: apart from the test file, hits in `eval.md:19`, `CHANGELOG.md:1025-1026` and `spec/quality/2026-11-17.md:47`. I found none that the branch made false.
- Every throwaway edit is restored; `git status --short` is empty.
- I ran no real eval, as the ticket says.

PASS