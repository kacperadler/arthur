# AR0788 - Review 4

- Job: 2026-12-17-review-1db29004
- Branch: arthur/2026-12-14-worker-341bf68d
- Commit reviewed: ec8bd9b3353b85cca3732465defadb3ba25b13d1
- Verdict: PASS

## Final message

No blocking findings. Both merges of main kept main's side, and the budget code matches the ticket.

**Merges (54da152c, ec8bd9b3)**
- Against current main (`8a5909f7`), `git merge-tree --write-tree main ec8bd9b3` ran clean (exit 0, tree `76cf8ceb`).
- The diff from `bc3c395a` to `ec8bd9b3` removes no line of main's. Every `-` line is one the branch rewrote.
- `review-command.ts:20` still filters `--ignore-restart` out before `parse`. `review-command.ts:34` passes both `budgetUsd` and `ignoreRestart`. The usage line at `:12` is kept.
- `delivery.ts:8,64` keeps the `contentSection` import and its use.
- `review.md` keeps "A content ticket" after the new "The budget" section.
- `docs/plugin-api.md:147-150` keeps the AR0786 and AR0799 entries. AR0788's entry comes after them at `:151`.

**Budget code**
- `review-budget.ts:18-20`: $2.50 per 1000 changed lines, rounded to cents, capped at $10 by default. The spawn keeps the core default unless the grown budget is higher. A default of 0 (no limit) never grows.
- Changed lines are insertions plus deletions from `git diff --numstat`. A binary file counts 0, and a file whose name is a number is not counted as lines.
- The review kind registers no budget of its own (`delivery.ts:65`), so starting from the core's `jobs.budgetUsd` is the right floor.
- The two options are refused at config load unless each is a finite number of 0 or more.
- `arthur review` prints the budget from the spawned job's record. The hand-back's next review gets the same budget.
- None of the changed source files reaches 201 lines. The largest is `delivery.ts` at 170.
- The line-budget raises (core 7721, delivery 2610) are recorded in the ticket's Decisions.

## Notes
- (risk) review-command.ts:26-30 / hand-back.ts:87-89: the budget's branch state is computed separately from the one `reviewTask` builds the task from. If the tip moves in between, the budget is sized from a different commit than the one reviewed.
- (minor) delivery-options.ts:32: the `review` option group's description still says "How arthur review-needed decides whether a branch needs a review". It now also holds the two budget options.
- (minor) delivery-options.ts:20-22: the Done means asks the owner to confirm the proposed defaults at review. They are $2.50 per 1000 lines and a $10 cap, based on `arthur stats`: per-round median $0.64, p99 $1.76, while a 30-file branch needed $6 by hand. This reasoning is only in a code comment, not in the worker's final message.
- No `findings.md` exists for this ticket on the branch.

## Checks (on `ec8bd9b3`)
- `git merge-tree --write-tree main ec8bd9b3`: clean, exit 0.
- `npm run check`: passed (tsc, exit 0).
- Five test files run directly with `node --import @arthur/core/testing --test`: 74 tests, 74 pass, 0 fail. The files were `review-budget.test.ts`, `review-needed.test.ts` and `hand-back.test.ts` in delivery, `host.test.ts` in core, and the root `test/structure.test.ts`.
- 12 mutations by hand, each caught by at least one failing test, and each file restored with `git checkout`. `git status` was clean afterwards. The mutations were:
  - removing `usd > 0`;
  - changing `>` to `>=`;
  - removing the cap;
  - dropping `|| 0` from the numstat count;
  - dropping `budgetUsd` from the hand-back spawn;
  - dropping `budgetUsd` from the `arthur review` spawn;
  - removing the budget line;
  - ignoring the configured cap;
  - ignoring the configured scale;
  - changing `>= 0` to `> 0` in the option check;
  - dropping `Number.isFinite` from the option check;
  - setting the core's `defaultBudgetUsd` to a fixed 2.
- Not run, as you asked: `npm run mutate` and the full `npm test`. The worker's claims of 2185 tests with 0 failures and 83 mutants with 6 survivors were not reproduced here.
- Disk and memory stayed steady: 38% of inodes used, about 20 GB of memory available.

PASS