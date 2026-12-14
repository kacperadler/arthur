# AR0779 - Review 1

- Job: 2026-12-14-review-83e3d07d
- Branch: arthur/2026-12-14-worker-56c23f30
- Commit reviewed: 60cf1de446ac4805e7311ade917b423f05189f2f
- Verdict: PASS

## Final message

No finding blocks the merge. The three things you asked me to weigh first all hold:

- **No class answers a merge or plan question, old approved classes included.** `byPolicy` (`packages/orchestration/src/decision-classes.ts:45`) now matches no class when the question's kind is `plan` or `merge`. It makes no difference when the class was approved. `class propose` refuses both kinds before any other check (`packages/orchestration/src/decision-class.ts:18`). There is a test for each kind (`decisions.test.ts`). Another test writes a log from before this change, with an approved plan class and an approved merge class. It then asks a plan question, a take-main question and a ticket merge question, and finds the log's last record is the ask each time. All of this runs through the real `ask` and `decision` command path.
- **No owner answer is lost or rewritten.** The change only affects what happens when a new question is asked; the checks that read old logs (`classProblem`) are unchanged. The same test shows `arthur decisions --classes` still listing the old merge class with its old answer by policy (`AC-D5`). The rewritten test in `decision-use.test.ts` writes an old by-policy merge answer by hand. `arthur take-main`/`arthur merge` still refuse to act on it, and accept it once the owner has answered himself.
- **The coordinator role says only what the code does.** `roles/coordinator.md:38` now says only "never of kind `plan` or `merge`: those questions are only ever the owner's word". That matches the refusal and the matching rule exactly.

The ticket's Done means are all met. `decision.md` covers the merge kind, the Classes section and the Refused list, which is what `arthur decision --help` prints. The diff stays inside the ticket's Scope, plus three small changes the worker's message accounts for: the role line, a comment in `decision-writes.ts`, and the rewritten test in `decision-use.test.ts`. The branch adds no files, so no file's size zone changes.

## Notes
- (minor) packages/orchestration/src/decision-class.ts:18: the refusal names the reasons (`AR-D603`, `AR0779`) but not the kinds a class may be. The next check down, for an unknown kind, lists them.

## Checks (on `60cf1de4`)
- `npm run check`: passed, tsc printed nothing.
- `npm test`: 2036 tests, 1971 passed, 0 failed, 65 skipped. My first run's output was lost to a bad filter, so this count is from a second full run.
- `npm run mutate`: 25 mutants, all 25 caught, 0 survived, none cut short by time.

PASS