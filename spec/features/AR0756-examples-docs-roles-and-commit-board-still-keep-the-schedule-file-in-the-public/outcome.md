# AR0756 - Outcome

- Merged: 2026-12-30, `8cd467d7`
- Branch: arthur/2026-12-30-worker-3aaf5217
- Reviews: review-1.md PASS
- Cost: worker $2.20, reviews $0.91; review rounds 1

## What went in

- arthur.config.example.ts: the schedule `file` example is `.arthur/schedule.json`, noted as outside Git
- packages/delivery/docs/commands/commit-board.md: lists the committed paths without the schedule file
- packages/delivery/src/commit-board.ts: no longer commits `spec/schedule.json`; the comment says why (AR-D741)
- packages/delivery/test/commit-board.test.ts: checks that a changed, tracked `spec/schedule.json` stays uncommitted
- packages/orchestration/roles/coordinator.md: the `commit-board` line drops `spec/schedule.json` and names `CHANGELOG.md`
- packages/orchestration/roles/project.md: the same change to its `commit-board` line
- packages/schedule/docs/commands/schedule.md: names `.arthur/schedule.json` throughout and explains the list inside a job
- packages/schedule/docs/schedule.md: the example names `.arthur/schedule.json`
- packages/schedule/src/schedule-command.ts: the refusal without a `file` option suggests `.arthur/schedule.json`
- packages/schedule/test/registered.test.ts: uses the new path and expects the new refusal text
- packages/schedule/test/schedule.test.ts: uses the new path in the sweep tests
- spec/features/AR0756-examples-docs-roles-and-commit-board-still-keep-the-schedule-file-in-the-public/findings.md: new, holds F1
- test/job-gate.test.ts: its test project keeps the schedule file in `.arthur/`
- test/job-home.test.ts: its test home keeps the schedule file in `.arthur/`

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2507/2580 passed.

## Left open

- Deferred (client summary): F1. Inside a job `arthur schedule` says none of the file's entries run, when the job only cannot read the file
