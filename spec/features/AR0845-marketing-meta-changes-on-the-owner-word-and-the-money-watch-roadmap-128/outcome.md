# AR0845 - Outcome

- Merged: 2026-12-23, `a4899510`
- Branch: arthur/2026-12-23-worker-980e41f9
- Reviews: review-1.md PASS
- Cost: worker $7.12, reviews $2.18; review rounds 1

## What went in

- README.md: the marketing-meta line names the ad changes, the new paused ad and the spend warning.
- arthur.config.example.ts: the marketing-meta comment names entry 128's commands and the hourly watch.
- packages/marketing-meta/docs/commands/meta.md: usage, the changes and their keys, `ads add`, the money watch, the `ended` state and the refusals.
- packages/marketing-meta/docs/marketing-meta.md: names entry 128 and adds the owner's smoke run for it.
- packages/marketing-meta/src/ads-add.ts: new; creates one checked ad, paused, and adds it to the campaign's record.
- packages/marketing-meta/src/ads-brief.ts: the ad's field and picture checks are shared with `ads add`.
- packages/marketing-meta/src/ads-campaign.ts: adds the `ended` state, a state write that keeps other commands' changes, and shared creative and upload helpers.
- packages/marketing-meta/src/ads-changes.ts: new; `pause`, `resume`, `budget` and `end` on the owner's decision.
- packages/marketing-meta/src/ads-commands.ts: refuses to start or discard an ended campaign, records `started` before the final request, and shares the key hashing.
- packages/marketing-meta/src/ads-watch.ts: new; the hourly spend and disapproval notices.
- packages/marketing-meta/src/draft-command.ts: exports the file reader that `ads add` uses.
- packages/marketing-meta/src/graph-api.ts: the budget-change limit says to wait an hour.
- packages/marketing-meta/src/marketing-meta.ts: `start()` runs the money watch at once and then hourly.
- packages/marketing-meta/src/meta-command.ts: routes the five new verbs.
- packages/marketing-meta/src/meta-usage.ts: new; the usage lines and each verb's flags, split from `meta-command.ts` to keep it under 200 lines.
- packages/marketing-meta/test/fake-graph.ts: the fake answers the ad read, spend, disapproval and update routes.
- packages/marketing-meta/test/fake-shapes.test.ts: checks the shapes of the new routes.
- packages/marketing-meta/test/marketing-meta-shapes.json: records the new routes, their Meta reference pages and the date.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: expects the new discard refusal.
- packages/marketing-meta/test/meta-ads-changes.test.ts: new; tests the changes and `ads add`.
- packages/marketing-meta/test/meta-ads-watch.test.ts: new; tests the money watch.
- packages/marketing-meta/test/meta-command.test.ts: checks the new usage lines.
- packages/orchestration/docs/commands/decision.md: the `outside` kind names the ad campaign's start and changes.
- spec/features/AR0845-marketing-meta-changes-on-the-owner-word-and-the-money-watch-roadmap-128/findings.md: new; findings F1 to F3.
- test/structure.test.ts: `marketing-meta`'s line budget is 2563.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2255/2328 passed.

## Left open

- Deferred (client summary): F1. The vision still says roadmap 128 is to come
- Deferred (client summary): F2. ads add lets two campaigns have an ad of the same name
- Deferred (client summary): F3. An ad whose create Meta never answered is on Meta and in no record
- Deferred (client summary): F4. A failed ads read silences the spend notices
- Deferred (client summary): F5. Starting a campaign again turns on ads the owner had paused
- Deferred (client summary): F6. Raising `capPerCampaign` does not bring the notices back
