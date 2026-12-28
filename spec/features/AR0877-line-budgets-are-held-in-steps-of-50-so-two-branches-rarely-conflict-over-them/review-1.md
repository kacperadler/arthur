# AR0877 - Review 1

- Job: 2026-12-27-review-918488eb
- Branch: arthur/2026-12-26-worker-6885e269
- Commit reviewed: df8888fc4cdc1d8a13975005217fc22a3ea168d4
- Verdict: PASS

## Final message

No blocking findings. The range adds the ticket's "After" code verbatim (`test/structure.test.ts:167-169`). Budgets, `core/testing` included, now hold up to the next 50, and the failure names the held limit.

**Done means**
- **Limit and one line over:** the new test (`test/structure.test.ts:359`) covers budgets 101, 149, 150 and 151, at the held limit and one line over, for both `core` and its test kit. It fails when the rounding is taken out.
- **Real tree:** I added lines to `commit-rules` (budget 184). It passed at 200 source lines. At 201 it failed with `packages/commit-rules: has 201 source lines, over its line budget of 200`.
- **Pages:** the styleguide, review criteria, roadmap entry 1 and `plugin.md` describe the step. My search found no role that says how a budget is raised. `decision.md:34` only names the decision kind, so leaving it unchanged is right.
- **Removed clause in `plugin.md`:** "which the structure test would refuse" had become false, since a budget of 24 now holds 50 lines. The command's own refusal is unchanged.
- **Scope:** all five changed files serve the ticket, and the worker's final message explains each. The `inTree` split is a small refactor that the new test needs.

## Notes

- (minor) .agents/arthur/criteria/styleguide.md:15: the multiple-of-50 rule is written only. No test refuses a raise to, say, 7741; the held limit is the same either way, the ticket's code has no such check, and the worker says so.

## Checks, on `df8888fc`

- **`npm run check && npm test`:** `tsc` printed no errors. 2522 tests: 2456 passed, 0 failed, 66 skipped. The skips I saw were for no systemd user manager or no Unix sockets in this sandbox.
- **`npm run mutate`:** `0 mutants, 0 caught, 0 survived`; it does not reach this change.
- **Mutations by hand of the rounding on line 169:** 10 tried, all caught by the new test:
  - no rounding
  - `floor`
  - `round`
  - `floor` plus 50
  - limit plus 1
  - limit minus 1
  - step of 100
  - step of 25
  - `core/testing` left out
  - `core` left out
- **`test/structure.test.ts` alone, unmutated:** 21 of 21 passed.
- **`packages/develop` tests:** 42 of 42 passed when run alone. An earlier run had 1 failure that I caused: I ran it alongside my mutations, and `plugin-new.test.ts` copied the mutated file.
- **Merge with main at `3cae5c66`:** `git merge-tree` reported no conflict.
- **`arthur plugin --help`:** not checked as printed. This checkout has no `arthur.config.ts`, so the plugin's commands do not load; I read the changes to its doc page in the diff instead.
- **Cleanup:** every mutation and the extra file were removed. `git status --short` is empty and HEAD is unchanged.

PASS