# AR0911 - Review 1

- Job: 2027-01-01-review-ef65ca6b
- Branch: arthur/2027-01-01-worker-f5a13763
- Commit reviewed: 5c36a9e1e12e97e2ea35bc5dda440b825e5a2b07
- Verdict: PASS

## Final message

No finding blocks the merge. The branch meets every Done means point of AR0911 and its Decisions.

- **Levels:** the worker's level comes from `thinkingByKind`. `security`, `- Plan: yes` and `- Effort: high` get at least high, and `--thinking` wins.
- **Read back:** the job record and each `runs.jsonl` line hold the level, and `arthur stats` groups by it.
- **Config:** `arthur roles` shows the levels by kind, and `arthur config check` refuses an unknown one.
- **Former review's gap:** all five `Effort` spellings that the tests attribute to the earlier review are refused, each with a test row.
- **Boundaries and size:** orchestration gets the kinds through `@arthur/core`'s published export. No file entered yellow or red. `roles.ts` (206 to 211 lines), `job-records.ts` (208 to 209) and `orchestration.ts` (216 to 218) were already yellow. Both budget raises are in the ticket's Decisions.

## Notes

- (risk) packages/orchestration/src/plans.ts:145: a misspelled security Kind line runs below high. `* Kind: security`, `- kind: security` and `- **Kind**: security` read as no kind, and `notPlanned` lets them through, so the worker silently gets `roles.worker.thinking`. The docs do say a ticket without the line gets that level, but `Effort` and `Plan` misspellings are refused and these are not.
- (minor) packages/orchestration/src/plans.ts:21: a few unusual `Effort` spellings still pass unread. `- <b>Effort</b>: high`, `‣ Effort is high` and `a) Effort: high` are neither read nor refused. `coordinator.md:247` says a bullet is refused "whatever its emphasis", which the HTML form escapes.
- (minor) spec/roadmap.md:291: the refusal is stated too broadly. It says "any other line there that names Effort refuses the worker", but `- We judged the effort: small.` runs, as the tests pin. `coordinator.md:247` has the exact rule.
- (minor) packages/orchestration/docs/commands/plan.md:38: same overstatement. "A line there that opens with Effort" is refused, yet the prose line `Effort is small, ...` is not. It links to the exact rule.

## Checks

All ran on `5c36a9e1`; the checkout was clean afterwards.

| Check | Result |
|---|---|
| `npm run check && npm test` | check passed; 2765 tests: 2699 passed, 0 failed, 66 skipped |
| `npm run mutate`, three calls until no `not run (time)` was left | mutants 62 to 161 of 161: 98 caught, 2 survived |
| 14 hand mutations of the `Effort` pattern, its refusal, the level rules, the core's `roles.model` question and the `security` option check | all 14 caught |
| 25 `Effort` spellings run through a copy of the pattern | the gaps are in the notes; three 100,000-character-scale inputs took 3 ms in all, so no slow matching |
| `Effort` lines in existing `ticket.md` files | one, AR0903 line 58; the worker reports it is under Done means, which the refusal does not read |

- **Survivor `autopilot.ts:59`, hunk reverted:** equivalent. `goalKind(text)` holds the same expression as the line it replaced, as the worker said.
- **Survivor `orchestration-options.ts:146`, hunk reverted:** equivalent at run time. The hunk changes only types.
- **Worker's claims:** the test counts match mine, and its one survivor appeared in my run too. I did not repeat its throwaway script of 18 pattern changes.

PASS