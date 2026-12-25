# AR0864 - Outcome

- Merged: 2026-12-25, `6435c518`
- Branch: arthur/2026-12-25-worker-f61ec888
- Reviews: review-1.md PASS
- Cost: worker $1.08, reviews $0.87; review rounds 1

## What went in

- packages/marketing-meta/src/ads-commands.ts: `ads start` checks the account limit before the ask line and the decision; a restart writes only the campaign; `ads show`, the ask line and the output name paused ad sets and ads.
- packages/marketing-meta/docs/commands/meta.md: the `ads start` paragraphs describe the new order and the paused ad sets.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: covers the no-limit refusal with and without `--decision`, then the same decision starting once the limit is set.
- packages/marketing-meta/test/meta-ads-changes.test.ts: covers ad sets paused by hand, and restarts that write only the campaign.
- spec/roadmap.md: entry 126's "Since" line now covers AR0864.
- test/structure.test.ts: the `marketing-meta` line budget is 3211.
- spec/features/AR0864-arthur-meta-ads-start-uses-up-the-owner-yes-before-it-checks-the-account-limit/findings.md: new, with F1 about a start after a failed first start.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2385/2458 passed.

## Left open

- Deferred (client summary): F1. A start after a failed first start turns on an ad set paused by hand meanwhile
