# AR0863 - Outcome

- Merged: 2026-12-25, `0063fb5a`
- Branch: arthur/2026-12-25-worker-de24acae
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $4.71, reviews $2.53; review rounds 2

## What went in

- arthur.config.example.ts: the `marketing-meta` comment says the watch goes by the lower of `capPerCampaign` and Meta's `spend_cap`.
- packages/marketing-meta/docs/commands/meta.md: "The money watch" and "The report" describe the lower limit, its two names, what a refused `spend_cap` read does in each, and when notices are sent again.
- packages/marketing-meta/docs/marketing-meta.md: intro, the `spend_cap` note and the entry 128 smoke run say the same; raising the cap does not move Meta's limit.
- packages/marketing-meta/src/ads-campaign.ts: holds `spendCap` and the new `lowerLimit`, which picks the lower limit and names it.
- packages/marketing-meta/src/ads-changes.ts: imports `spendCap` from `ads-campaign.ts`; `ads budget` behaves as before.
- packages/marketing-meta/src/ads-proposals.ts: "end the campaign" and budget moves go by the lower limit.
- packages/marketing-meta/src/ads-report.ts: the campaign line shows spend against the lower limit and names it; a refused `spend_cap` read leaves the report judged by the cap, with a line saying why.
- packages/marketing-meta/src/ads-watch.ts: the 80% and 100% notices go by the lower limit; `watch.json` also keeps `meta` and the last-read `held`.
- packages/marketing-meta/test/meta-ads-report.test.ts: covers the report line and end proposal under Meta's limit, and the refused read for started, paused and ended campaigns.
- packages/marketing-meta/test/meta-ads-watch.test.ts: covers the raised cap, a lower or missing limit, the refused read and older `watch.json` files; the test that pinned the silence now expects Meta's notice.
- spec/roadmap.md: entries 128 and 129 describe the lower limit and the report's refused read.
- test/structure.test.ts: `marketing-meta` line budget is 3192.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2384/2457 passed.

## Left open

- Findings: none; no findings.md on this ticket.
