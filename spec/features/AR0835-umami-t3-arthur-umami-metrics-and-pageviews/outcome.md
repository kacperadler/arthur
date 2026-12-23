# AR0835 - Outcome

- Merged: 2026-12-23, `be47e4cf`
- Branch: arthur/2026-12-23-worker-fed50f9b
- Reviews: review-1.md PASS
- Cost: worker $1.65, reviews $1.72; review rounds 1

## What went in

- packages/umami/src/umami-reads.ts: new; `metrics` (types, `--limit`, city country) and `pageviews` (day or month buckets filled with 0, 62-line cap).
- packages/umami/src/umami-command.ts: runs `metrics` and `pageviews` with the same ranges and who-may rule as `stats`, and lists them in the usage lines.
- packages/umami/src/umami-range.ts: also gives the range query and the range header text that all three commands share.
- packages/umami/src/umami.ts: header comment names the new commands.
- packages/umami/test/umami-reads.test.ts: new; tests `metrics` and `pageviews` on the fake host against the fake Umami.
- packages/umami/test/fake-umami.ts: answers the metrics and pageviews routes.
- packages/umami/test/umami-shapes.json: records the metrics, city metrics and pageviews answer shapes and their sources.
- packages/umami/test/fake-shapes.test.ts: holds the three new answers to those shapes.
- packages/umami/test/umami-stats.test.ts: checks only the `stats` usage line, since the usage now has more lines.
- packages/umami/docs/commands/umami.md: documents `metrics`, `pageviews`, their refusals and Umami's text as data.
- packages/umami/docs/umami.md: names the two new commands.
- packages/orchestration/roles/coordinator.md: the Umami line names `metrics` and `pageviews` and what of their output is data.
- packages/orchestration/roles/project.md: the same for a project's agent.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2268/2341 passed.

## Left open

- Deferred (client summary): F1. The line budget has 78 lines left for T4, not the 108 the final message says
