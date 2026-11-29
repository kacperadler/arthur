# AR0750 - Review 1

- Job: 2026-11-29-review-43277f09
- Branch: arthur/2026-11-29-worker-703c4e8a
- Commit reviewed: 03fbc3928210f68ad959cc13e91c92e5ef0120ac
- Verdict: FAIL

## Final message

FAIL

## Findings

1. **packages/delivery/src/merge-outcome.ts:66, packages/delivery/docs/commands/merge.md:67: no test covers an earlier worker that has no cost.** The branch added this rule to the `arthur merge --help` page: the figure is `n/a` when "one of those workers has no cost". No test checks it. I changed the code to `dollars(workers.map(live).filter((cost, i) => i === 0 || cost !== undefined))`, which drops a missing cost from the other workers instead of printing `n/a`. All `packages/delivery/test/merge-*.test.ts` still passed with that change (51 tests: 50 pass, 0 fail). That change brings back the bug this ticket fixes: the worker figure comes out too low and `arthur stats budget` takes it as a real cost. The review criteria FAIL a key behavior whose removal the tests do not catch. The fix is to add a row to the new test in `merge-outcome.test.ts`: an earlier worker on AC0001 with no cost (with `cost` left `undefined`, or its cost file removed), expecting `worker n/a`.

## The line budget, 2473 → 2477

Justified, and no larger than needed:
- The branch adds exactly 4 source lines to `merge-outcome.ts`: one `FEATURE` import, one comment and two filter lines. Each is under 160 characters (147, 127 and 150), so each counts once.
- The worker says the package was already at 2473, so any addition needed a raise.
- Without the comment the raise could be 3. Putting both filter lines on one line would go past 160 characters, count 2, and save nothing.
- `merge-outcome.ts` is 139 lines, in the green zone.
- The styleguide wants an existing package's budget raise to show in the merge's outcome.md. The worker's final message already flags it for that.

The fix above only adds a test, so it does not touch this budget.

## What matches the ticket
- Reusing `FEATURE` matches how `merge-command.ts`, `ticket-prune.ts` and `auto-merge.ts` find a ticket's folder.
- The `kind === "worker"` and `project` filters, and the switch back to the old one-worker line, are all caught by the new test. I applied each change by hand:
  - without the project filter the test reads `$11.75`;
  - without the kind filter it reads `$4.12`;
  - with the old code it reads `$1.25`.
- The one-worker case (AC0002 at `$4.00`) is covered.
- No other doc still says the figure is the merged job's cost alone. I searched packages, roadmap, README and `.agents`. The changed text in `stats-budget.md` only touches its doc, not how stats computes the figure.

## Notes
- (risk) packages/delivery/src/merge-outcome.ts:57: a worker of the ticket still running at the merge (a hand-back, or a second worker spawned by mistake) adds its partial cost so far to the figure, which then never changes. No test or doc covers this.
- (minor) packages/delivery/src/merge-outcome.ts:55: the comment's "the merged one by its id, so its record gone is n/a" is hard to follow. Something like "the merged job is always counted, n/a if its record is gone" would say it more clearly.

## Checks (on 03fbc392)
- `npm run check`: tsc clean.
- `node --import @arthur/core/testing --test packages/delivery/test/merge-outcome.test.ts test/structure.test.ts`: 29 tests, 29 pass, 0 fail. `merge-command.ts` printed as yellow at 220 lines; the branch does not change that file.
- Hand mutations of `merge-outcome.ts`, each run against the new test (the last against every `merge-*.test.ts`) and each restored with `git checkout --`:
  - project filter removed: caught;
  - kind filter removed: caught;
  - old `[live(job.id)]` put back: caught;
  - missing cost of an earlier worker filtered out: survived. That is the finding above.
- `git status` is clean after the restores.
- I did not run the full suite or `npm run mutate`, as you asked.

FAIL