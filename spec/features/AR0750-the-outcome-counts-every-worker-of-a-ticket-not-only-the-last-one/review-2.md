# AR0750 - Review 2

- Job: 2026-11-29-review-18bb70dc
- Branch: arthur/2026-11-29-worker-703c4e8a
- Commit reviewed: 7ec8d14027764445868ee17be024dfd19194b20b
- Verdict: PASS

## Final message

No blocking findings. AR0750 is done end to end, and every Done means point is met:

- **Two workers sum.** `packages/delivery/src/merge-outcome.ts:56-57` builds the worker list from the merged job plus every other `worker` record of the same project. A record counts when one of its `tickets` resolves through `FEATURE` to the ticket's folder, the same way `merge-command.ts:97` finds the folder. `:66` sums them with `dollars`. The test in `packages/delivery/test/merge-outcome.test.ts:63-92` gets $3.75 from an earlier worker at $2.50 plus the merged one at $1.25. Five other jobs stay out: another ticket's worker ($4), a worker with no ticket ($16), another project's worker ($8) and the review ($0.37). The old code would print $1.25, so the test fails on it.
- **One worker is unchanged.** AC0002's only worker prints `worker $4.00`.
- **A missing cost gives `n/a`.** An earlier worker without a cost file, or a merged worker without one, both make the figure `n/a`. This covers finding 1 of the previous review.
- **Docs match the code.** `merge.md` step 5 and `stats-budget.md:16,19` describe the new sum and when it is `n/a`. A search of the roadmap, the README and the rest of the docs found no other line still describing the old merged-job-only cost.
- **Changes outside the ticket's Scope are all needed:**
  - `merge-setup.ts`: the test helper gets a `cost` argument.
  - The docs: they had to say the new behavior.
  - The delivery line budget, raised from 2473 to 2477: the worker's message says why.
  - `findings.md`: holds F1 and F2.
- **File sizes.** `merge-outcome.ts` is 139 lines, green. No file moves into yellow or red.
- **Worker's claims hold.** The checks and mutate results reproduce with the same counts.

## Notes
- (minor) packages/delivery/src/merge-outcome.ts:57: a worker whose task names several tickets is counted in full. Another worker whose `tickets` include this ticket among others adds its whole cost to this ticket. The merge refuses to merge such a job, but it can still be one of the counted workers.
- (minor) packages/delivery/src/merge-outcome.ts:54: one earlier worker that never wrote a cost turns the whole ticket into `n/a`, so `stats budget` leaves the ticket out. Whether a crashed run can leave no `cost` file at all I did not check (`[INFERENCE]`). This is the opposite risk to F1.

## Checks (on 7ec8d140)
- `npm run check`: tsc clean.
- `npm test`: 1983 tests, 1918 pass, 0 fail, 65 skipped.
- `npm run mutate`: 18 mutants, 18 caught, 0 survived.
- Hand mutations in `merge-outcome.ts`, each run against the new test and each restored with `git checkout`; `git status` was clean afterwards. All four were caught:

| Mutation | Outcome line under the mutant |
|---|---|
| Removed `record.kind === "worker"` | `worker $4.12` |
| Removed `record.project === job.project` | `worker $11.75` |
| Ticket match replaced by `true` | `worker $7.75` |
| Removed `record.id !== job.id` | `worker $5.00` |

PASS