# AR0778 - Review 3

- Job: 2026-12-14-review-bb0df10a
- Branch: arthur/2026-12-14-worker-46c93687
- Commit reviewed: 1e581e811ee7a6a205dcaec15d984036d1bf788c
- Verdict: PASS

## Final message

I found no blocking findings. The merge of main (AR0779) kept both sides intact: no class answers or is proposed for `plan`, `merge` or `outside`. No test from either side was lost. A Meta write still needs the owner's own `outside` answer for that exact key, used once.

**Merge resolution (`86f3d51a`, `1e581e81`)**
- The merge brought in main's AR0779 changes as they were. In `decision-class.ts:18`, `propose` still refuses `plan` and `merge`, and now also refuses `outside` ("an outside question is only ever the owner's word"). In `decision-classes.ts:46`, `byPolicy` matches no class for any of the three kinds.
- `decision-writes.ts`, `decision-commands.ts` and `decision.md` differ from 060efac only in comments and doc wording. The merged doc keeps main's `merge` bullet, the Classes paragraph and the `class propose` refusal row, with `outside` added to each.
- **Tests:** I compared the `test("…")` names in orchestration and marketing-meta across main (`aba103e1`), the branch before the merge (`060efac5`) and the tip. Every test name on main is still on the tip. Two branch names changed:
  - Main's rename of the plan test to "plan or merge".
  - The worker's outside test, rewritten in main's post-AR0779 style. It now uses a hand-written old log with an approved outside class. That log's by-policy answer is refused at use, the owner's later answer of his own counts, `class propose --kind outside` is refused, a new outside ask stays open, and a recommendation answer is refused.
- **The write gate (`decision-use.ts:41-59`):**
  - The decision's kind must match `outside`.
  - It must be answered, not by policy and not by recommendation, and backed by the owner's message.
  - It must belong to the same ticket or job.
  - He must have picked option 1.
  - The key must be among the ask's `--what`.
  - It can be used only once.
  - `ask` requires exactly one `--what` and an approval option for an `outside` question.

## Notes
- (risk) `packages/orchestration/src/silent.ts:25`: the owner's grant still auto-answers an `outside` ask by recommendation (its exclusion list covers class, plan, budget and merge, not outside). Use refuses that answer, so no write goes through. But the question shows as answered, and the owner has to answer it again himself. Adding `outside` to that list would keep it open for him, as AR0779 does for policy.
- (minor) `packages/orchestration/test/decision-use.test.ts`: the reworked test's owner-words fixtures are not English ("AC-D1 zawsze", "tak, sam"). The removed version had the same, so this is an existing pattern in the test data.

## Checks (on `1e581e81`)
- **`npm run check`:** passed (tsc, no errors).
- **`npm test`:** 2051 tests, 1986 passed, 0 failed, 65 skipped. This matches the worker's count.
- **Hand mutation 1:** I removed `outside` from `byPolicy`'s no-class list (`decision-classes.ts:46`). The test "no class answers an outside question or is proposed for one…" failed (1 of 55). Restored with `git checkout`.
- **Hand mutation 2:** I removed the `outside` refusal from `propose` (`decision-class.ts:18`). The same test and "a proposal is refused, naming why…" failed (2 of 55). Restored with `git checkout`; the tree is clean.
- **`npm run mutate`:** I did not run it, to keep the review within the budget you set. The worker reports 100 mutants, 96 caught and 4 survived, and says the two earlier reviews agreed those 4 change no behavior. I have not reproduced that.

PASS