# AR0850 - Review 3

- Job: 2026-12-25-review-04470edf
- Branch: arthur/2026-12-25-worker-7fb97695
- Commit reviewed: 4cc2d0c2bd563c912bcccbb9612550db51977c67
- Verdict: FAIL

## Final message

## Findings

1. **`packages/orchestration/docs/commands/silent.md:43`: the `arthur silent` page still gives the old destination for a removed agent's `silent-ask` mark.**
   - It says "a removed agent's goes to the coordinator at `arthur run`'s start (`arthur coordinator --help`, "Project agents")".
   - Before this branch that held for every removed agent: the base's `inbox.ts:112` renamed the mark into the coordinator's folder.
   - Now `packages/orchestration/src/removed-agents.ts:23` moves a removed role agent's mark to its project's lead. It goes to the coordinator only when the project has no lead. The branch's own test in `project-routing.test.ts` asserts that `silent-ask` lands in `blog`, the lead's folder.
   - The branch corrected the same statement in `coordinator.md:132`, the section this line points to, so the two pages now contradict each other. `arthur silent --help` prints the wrong one.
   - The ticket's Out does not name the file, and neither `findings.md` nor the final message mentions it. The review criteria count a doc line that still says what the branch changed as a FAIL. Reviews 1 and 2 did not name this line.
   - Fix, text only: "a removed agent's goes to its project's lead when it still has one (a role agent's), else to the coordinator, at `arthur run`'s start".

I found no bug in the code. Both findings of review 2 and its three minor notes are fixed. I searched the docs, roles and source comments for other lines with the old routing and found none beyond this one and the vision lines already in F1 and F2.

## Notes

- (minor) packages/orchestration/test/decisions.test.ts:1146: old wording in test titles. This title and the one at line 1161 say a failed policy continue "tells the coordinator why"; it now goes to the job's owner.
- (minor) ticket.md, Decisions: the budget raise names no owner decision. The 3651 to 3756 line cites no decision id or words of the owner, while Done means asks for it "as the owner's decision before the merge".

## Checks on `4cc2d0c2`

- **`npm run check && npm test`:** `tsc` gave no errors. 2461 tests: 2395 pass, 0 fail, 66 skipped, because this sandbox has no Unix socket or systemd user manager. This matches the worker's claim.
- **`npm run mutate`, three calls until no `not run (time)` was left:** 100 mutants, 100 caught, 0 survived; 104 not run (`--max 100`). This matches too.
- **11 mutations by hand**, each run against its package's relevant test files: all caught, each restored. They covered:
  - the heir of a removed agent, and its `silent-ask` mark alone
  - a tell for a removed role agent
  - an owner rewritten by a later start
  - the starter's precedence over an earlier job
  - the continue refusal's condition on role agents
  - the blocked notice's owner
  - `job` on two hand-back messages, the merge recovery's message and the merge result's message
- **Size and budget:** `orchestration.ts` is yellow at 214 lines, which review 1 recorded as already yellow. The structure test passes with the budget of 3756.
- **`git merge-tree --write-tree --name-only`** of the main commit the task names (`577b177a`) and the tip: no conflicts.
- **Not checked:** a real `omp`, tmux session or chat, which this sandbox cannot run. I did not repeat the worker's end-to-end script.
- `git status` is clean after the mutations.

FAIL