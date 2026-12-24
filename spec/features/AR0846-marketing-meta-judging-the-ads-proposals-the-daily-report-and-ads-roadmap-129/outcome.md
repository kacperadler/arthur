# AR0846 - Outcome

- Merged: 2026-12-24, `493ad530`
- Branch: arthur/2026-12-23-worker-6580846d
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md PASS
- Cost: worker $16.07, reviews $6.67; review rounds 3

## What went in

- README.md: the marketing-meta line says it judges the ads, on `/ads` and in a daily report.
- arthur.config.example.ts: shows `ads: { reportAt: "09:00" }` and describes the report.
- docs/plugin-api.md: lists marketing-meta as a `schedule.register` caller.
- packages/marketing-meta/docs/commands/ads.md: new page for `arthur ads`, `/ads` and the daily report.
- packages/marketing-meta/docs/commands/meta.md: documents `ads report`, its thresholds, verdicts, proposals and order.
- packages/marketing-meta/docs/marketing-meta.md: the `ads.reportAt` option and the owner's smoke run for entry 129.
- packages/marketing-meta/src/ads-changes.ts: shares the remaining-budget arithmetic with the report.
- packages/marketing-meta/src/ads-judge.ts: the verdicts within one ad set, reach costs per 1000.
- packages/marketing-meta/src/ads-proposals.ts: end, pause, new ad and budget move proposals.
- packages/marketing-meta/src/ads-report.ts: reads each campaign and prints all proposals, then all verdicts.
- packages/marketing-meta/src/ads-send.ts: `/ads`, `arthur ads`, the daily message and the cut to one message.
- packages/marketing-meta/src/ads-stats.ts: shares its campaign reads with the report and reads more ad set fields.
- packages/marketing-meta/src/marketing-meta.ts: registers `ads` and the daily entry, and loads after `schedule`.
- packages/marketing-meta/src/meta-command.ts: handles `ads report`.
- packages/marketing-meta/src/meta-options.ts: the `ads.reportAt` option and its check.
- packages/marketing-meta/src/meta-usage.ts: usage line and words for `ads report`.
- packages/marketing-meta/test/fake-shapes.test.ts: asks the ad sets with the added fields.
- packages/marketing-meta/test/marketing-meta-shapes.json: records those ad set fields, read from Meta's reference on 2026-12-23.
- packages/marketing-meta/test/marketing-meta.test.ts: tests the `ads.reportAt` option.
- packages/marketing-meta/test/meta-ads-report.test.ts: tests the verdicts, proposals, limits, `/ads`, the daily report and the plugin's load order.
- packages/marketing-meta/test/meta-command.test.ts: the usage test includes `ads report`.
- spec/features/AR0846-marketing-meta-judging-the-ads-proposals-the-daily-report-and-ads-roadmap-129/findings.md: F1 (the vision's words for 129) and F2 (mutate's false "caught").
- test/structure.test.ts: marketing-meta's line budget is 2970.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2320/2393 passed.

## Left open

- Deferred (client summary): F1. The vision still says roadmap 129 is to come
- Deferred (client summary): F2. `npm run mutate` reports every marketing-meta mutant as caught
