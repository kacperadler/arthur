# AR0910 - Review 1

- Job: 2027-01-01-review-5c68ee68
- Branch: arthur/2027-01-01-worker-410b49ec
- Commit reviewed: c908427cec8199cfa4c715b0a6a76cfbbb05d524
- Verdict: FAIL

## Final message

The code at this commit does what the ticket asks; I found no wrong behaviour. The branch fails because four conditions of the new gate can be removed or loosened and all of `packages/delivery/test` still passes. Two of them, findings 1 and 2, would let through a fix the ticket says needs a full round.

## Findings

1. **`packages/delivery/src/fix-diff.ts:49`: nothing tests that the published pages come from the job's own project.**
   - **Mutation:** `each.name === job.project` => `each.name !== ""` (the first project always matches).
   - **Why it matters:** with two or more projects, a fix to a published page of any project but the first would be judged by the first project's list and could get a short check. AR-D1010 and the ticket's "Never a short check" line forbid that.
   - **Cause:** in `review-setup.ts` the job's project `acme` is first in the list, and `beta` has no piece.
   - **Missing test:** a job whose project is not first, with different `published` lists in the two projects.

2. **`packages/delivery/src/fix-diff.ts:33`: nothing tests where the name of a `test/` folder starts.**
   - **Mutation:** `/(?:^|\/)test\//` => `/(?:^|)test\//`.
   - **Why it matters:** `src/latest/pay.ts` then counts as a test file, so a new code file there gets a short check and skips `mutate`.
   - **Cause:** the "only begins like a folder of tests" row uses `testing/a.ts`. No row has a folder that only ends in `test`, such as `latest/` or `contest/`.

3. **`packages/delivery/src/fix-diff.ts:35`: the row "a path Git reads as a pattern" passes with its guard removed.**
   - **Mutation:** drop `:(literal)`.
   - **Why it matters:** the row's `src/*.ts` also matches itself as a pattern, so it proves nothing. The form that needs the guard is a folder named `:`. In a throwaway repository with `:/shop.ts` (code) and `shop.ts` (a `//` change), Git without `:(literal)` shows only the patch of `shop.ts`. The code in `:/shop.ts` would go unjudged.
   - **Missing test:** a row with those two files.

4. **`packages/delivery/src/fix-diff.ts:47`: nothing tests that a review without a verdict is skipped.**
   - **Mutation:** `verdict === "PASS" || verdict === "FAIL"` => `verdict !== "x"`.
   - **Why it matters:** `review.md` says "The newest review with a verdict counts". With the mutation, a short check that was stopped or hit its limit makes the next review a full round, with no reason given. This errs on the safe side, but it is a documented behaviour.
   - **Missing test:** a FAIL with `Recheck: fix`, then a review that ends without a verdict, then the next task still has `Follows:`.

## Notes

- (minor) packages/delivery/src/auto-merge.ts:19: The refusal hides the new key. A misspelled `published` gets `expected { autoMerge }, true or false`, which does not say that `published` is allowed.
- (minor) packages/delivery/src/hand-back.ts:89: Two instructions in one message. After a `Recheck: fix` it asks for `npm run mutate`, then the added note says it need not run again.
- (minor) packages/delivery/test/fix-diff.test.ts:131: Some flags are not proved by this test. It still passes without `--text`, `--no-ext-diff`, `--no-textconv` or `--ignore-submodules=none`. Without `--text`, a file marked `-diff` shows no lines and gets a full round, so that one is safe; I did not trace the other three.
- (minor) docs/plugin-api.md:153: Now only partly true. It says the hand-back's next review budget grows with the branch's changed lines; for a short check it grows with the fix's.

## Checks, on `c908427c`

- **`npm run check && npm test`:** passed. 2783 tests: 2717 passed, 0 failed, 66 skipped, the same counts as the worker's. The line-budget test passes with `delivery` at 2800, which the ticket's Decisions record.
- **`npm run mutate`: incomplete.** It took mutants 101 to 200 of 311. Two calls of 1500 s tried 18: 18 caught, 0 survived, 82 not run (time). The second call added only 7, so I stopped and mutated by hand.
- **Mutations by hand:** about 50, one at a time, each against the test files that cover it. The four above also survived the whole delivery package. Apart from those and the four flags in the notes, one survived: dropping the `typeof result` check in `review-wake.ts`, which still gives no verdict. The rest were caught, among them:
  - the merge-commit, deletion, mode and ancestry rules
  - the always-review and published-page checks
  - the `mutate` exemption
  - the `Recheck:` line
- **The worker's survivor, `delivery.ts:141`:** equivalent, as it says. The hunk is a comment and a return type.
- **Stale lines:** I searched for the piece, the next review, `mutate` and `Recheck`. I found nothing false beyond the `plugin-api.md` note.
- **Not checked:** `npx arthur review --help` does not run in this checkout, which has no `arthur.config.ts`, so I read the page's source instead. I did not repeat the worker's run in a temporary project.
- **Tree:** every mutation is restored and `git status` is clean.

FAIL