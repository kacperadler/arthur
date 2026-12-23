# AR0834 - Outcome

- Merged: 2026-12-23, `f7c2e032`
- Branch: arthur/2026-12-23-worker-9c1d57a6
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $2.95, reviews $2.76; review rounds 2

## What went in

- packages/umami/src/umami-range.ts: new; turns `--days`, `--from` and `--to` into whole days of `core.timeZone` as `startAt` and `endAt`, and refuses bad ranges.
- packages/umami/src/umami-command.ts: adds `stats`, its flags and output, and the who-may refusals; `sites` behaves as before.
- packages/umami/src/umami.ts: passes the clock, main project and `--project` to the command, and adds the `coordinator.context` line.
- packages/umami/test/umami-stats.test.ts: new; covers ranges, DST days, numbers and their formatting, zero visits, each actor, refusals, usage and the context line.
- packages/umami/test/umami-command.test.ts: the wrong-usage row and the project argument now match `stats` existing.
- packages/umami/test/fake-umami.ts: the fake answers `websites/<id>/stats`.
- packages/umami/test/fake-shapes.test.ts: the shape test includes the stats route.
- packages/umami/test/umami-shapes.json: records the stats answer from docs.umami.is, read 2026-12-23.
- packages/umami/docs/commands/umami.md: documents `stats`, ranges, the comparison period, a reset website, who may run it and the new usage.
- packages/umami/docs/umami.md: mentions `arthur umami stats` in the overview and setup.
- packages/orchestration/roles/coordinator.md: one line on reading website traffic with `arthur umami`.
- packages/orchestration/roles/project.md: one line on `arthur umami stats` for the agent's own project.
- docs/plugin-api.md: adds umami to the `coordinator.context` row.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2212/2285 passed.

## Left open

- Findings: none; no findings.md on this ticket.
