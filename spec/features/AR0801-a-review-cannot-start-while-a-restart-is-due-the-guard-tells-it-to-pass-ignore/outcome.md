# AR0801 - Outcome

- Merged: 2026-12-17, `a1f5c58d`
- Branch: arthur/2026-12-16-worker-b49be136
- Reviews: review-1.md PASS
- Cost: worker $1.38, reviews $0.21; review rounds 1

## What went in

- packages/delivery/src/review-command.ts: `arthur review` takes the `--ignore-restart` switch anywhere among its arguments and passes it to `host.jobs.spawn` as `ignoreRestart`; its usage line names it.
- packages/delivery/test/review.test.ts: tests that a review is refused by a restart-due check without the switch (exit 1, same message), starts with it before or after the job id, and is still refused by other checks; an unknown `--ignore-restart=yes` prints the usage line and exits 2.
- packages/delivery/docs/commands/review.md: the usage line names `--ignore-restart`, and a flags list describes `--round <n>` and `--ignore-restart`.
- packages/session/docs/session.md: the restart guard's step 4 names `arthur review --ignore-restart` beside spawn and continue.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2028/2100 passed.

## Left open

- Findings: none; no findings.md on this ticket.
