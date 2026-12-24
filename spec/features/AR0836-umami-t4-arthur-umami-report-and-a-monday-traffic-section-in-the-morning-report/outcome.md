# AR0836 - Outcome

- Merged: 2026-12-24, `7e229bfb`
- Branch: arthur/2026-12-24-worker-1d5ef5e8
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $4.51, reviews $2.21; review rounds 2

## What went in

- packages/umami/src/umami-report.ts: new; prints each project's last week against the week before, with `DROP` and `NO DATA`, and a failed project's error on its own line.
- packages/umami/src/umami-command.ts: adds the `report` verb and its usage line; an agent gets only its own line.
- packages/umami/src/umami-reads.ts: now holds the stats counts, the percent change and the top rows that `stats`, `metrics` and `report` share.
- packages/umami/src/umami-range.ts: adds `lastWeek`, Monday to Sunday in `core.timeZone`.
- packages/umami/src/umami.ts: header comment names `report`.
- packages/umami/test/umami-report.test.ts: new tests for the thresholds, `NO DATA`, failures, agents, the Monday boundary and wrong usage.
- packages/umami/test/umami-reads.test.ts: the usage assertion allows for the added `report` line.
- packages/umami/docs/commands/umami.md: documents `report`, its thresholds and who may run it.
- packages/umami/docs/umami.md: intro and setup step name `report`.
- packages/orchestration/roles/coordinator/morning-report.md: section 7, Traffic, on Mondays only.
- packages/orchestration/roles/coordinator.md: names `arthur umami report`.
- packages/orchestration/roles/project.md: names `arthur umami report`.
- packages/orchestration/docs/commands/coordinator.md: the morning report has seven sections.
- packages/orchestration/evals/morning-report/scenario.json: stubs `^arthur umami`.
- spec/vision.md: adds the umami row to the plugin table.
- README.md: adds the umami Features line and merges two "What Arthur is not" bullets.
- arthur.config.example.ts: adds a `umami(...)` example with made-up URLs and a project's website line.
- spec/features/AR0836-umami-t4-arthur-umami-report-and-a-monday-traffic-section-in-the-morning-report/findings.md: new, with F1 and F2.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2327/2400 passed.

## Left open

- Deferred (client summary): F1. The diagrams and the setup guide do not name the umami plugin
- Deferred (client summary): F2. The vision's order of the later plugins leaves umami out
