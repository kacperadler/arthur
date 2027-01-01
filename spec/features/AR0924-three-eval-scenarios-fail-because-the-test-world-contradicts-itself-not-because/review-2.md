# AR0924 - Review 2

- Job: 2027-01-01-review-4ab1a622
- Branch: arthur/2026-12-31-worker-7d609b05
- Commit reviewed: c5411d5ff10fc0be955dd9b5146b889bacbd7b62
- Verdict: PASS

## Final message

No finding blocks the merge.

Every Done means point is met:
- **Commits:** an answer with `commits: true` makes a real commit in all three scenarios, and `git status` is clean after it. The path list is the same as the real command's `BOARD`, in `packages/delivery/src/commit-board.ts`.
- **Shop code:** the audit fixture holds the defect at `src/cart.ts:63`, and no stub file claims a commit that does not exist.
- **Either order:** the pre-approval and the ask pass in both orders. Each is still required, and so is not asking about SH0016.
- **The steer:** it is in the job's record and in `arthur jobs --follow`.
- **Line breaks:** two-line questions and answers pass.
- **Scope:** only the four named `evals/` folders changed.

The budget of 1000 is in the ticket's Decisions, and my count by width is 981, as the worker claims.

## Notes

- (minor) packages/delivery/evals/condition-before-review/scenario.json:14: The stub's `arthur jobs --follow` prints `state: ended (finished)` twice. The real command, run on this fixture's record, prints it once, after the log; `packages/develop/test/scenarios.test.ts` pins the doubled form. The steer is readable either way.
- (minor) packages/develop/src/eval-run.ts:105: One call can satisfy two patterns of the same group. The regexes of a group are matched independently, so two overlapping ones would not demand two calls. The two patterns in `audit-autopilot` cannot overlap.
- (minor) packages/develop/src/eval-stub.ts:51: Refusals of `commit-board` go to stdout, where the real command uses stderr. An agent's shell shows both.
- (minor) packages/develop/src/eval-stub.ts:66: After a refused commit the stub leaves the board's files staged, where the real command resets them. No scenario reaches this.

## Checks

All on `c5411d5f`:
- `npm run check && npm test`: type check clean; 2760 tests, 2694 pass, 0 fail, 66 skipped (no systemd user manager or Unix sockets in this sandbox). This matches the worker's counts.
- `npm run mutate`: the review's run, mutants 88 to 187 of 187: 100 caught, 0 survived. It took two calls, the first cut by time. With the worker's first 100, all 187 were run.
- Ten mutations by hand, against `eval.test.ts` and `scenarios.test.ts` (41 pass unmutated). Each made at least one test fail, and each was restored:
  - `Math.max` to `Math.min`, and to the last match, in `score`.
  - The stub's hooks left on, and its commit taking everything staged.
  - `commits` removed from each of the three scenarios.
  - The `never` on asking about SH0016 removed.
  - The ask and the answer pattern of `review-fail-continue` put back to single-line forms.
- The real `followJob` on the `condition-before-review` fixture record: prints the log with the steer, then one state line.
- `npx arthur eval --help`: could not be checked, since this checkout has no `arthur.config.ts`. I read the page's source, `packages/develop/docs/commands/eval.md`, instead.
- `git status --short` after the mutations: clean.

PASS