# AR0863 - arthur meta ads: a campaign Meta stops at its old spending limit after the cap is raised ends without a money notice

```json
{
  "id": "AR0863",
  "title": "arthur meta ads: a campaign Meta stops at its old spending limit after the cap is raised ends without a money notice",
  "date": "2026-12-25",
  "budget": 6
}
```

## Description

When the owner raises `capPerCampaign`, a campaign created before keeps the spending limit Meta was given at its creation, and Meta stops it there. Neither the money watch nor the daily report says so. After this ticket both judge a campaign by the lower of the two limits and name which one it is.

## Goal

The owner raises the cap so the ads keep running. Meta stops them at the old limit, and neither the watch nor the daily report tells him. Evidence, from the audit of 2026-12-25 at `23bce732` (F1 of AR0860):

- `packages/marketing-meta/src/ads-watch.ts`, `spending` in `watch`: the spend is compared with `capPerCampaign` alone; the campaign's `spend_cap` on Meta is never read there.
- `packages/marketing-meta/src/ads-campaign.ts:128`: `spend_cap` is set once, from the `capPerCampaign` of that day; `ads-changes.ts:115` says "no command raises it".
- Reproduced against the fake API: a campaign created and started at 600 PLN, the cap raised to 1000, the spend set to 600, one watch pass: no notice, though 600 is where Meta stops it.
- `packages/marketing-meta/test/meta-ads-watch.test.ts:236-241` pins this silence ("600 is 60% of the new cap").
- `packages/marketing-meta/src/ads-report.ts:95` computes the lower of the two limits (`most`) only for budget moves; its campaign line and the "end the campaign" proposal (`ads-proposals.ts`, `why`) use `capPerCampaign`, so they show 600 of 1000 PLN.

- Kind: fix

## Done means

- A campaign created at 600 PLN, with `capPerCampaign` raised to 1000 since, gets its 80% notice at 480 PLN and its 100% notice at 600 PLN, each once, and each names the limit it is about: Meta's, set at creation. The test that pins the silence today is changed to this and fails before the change.
- When `capPerCampaign` is the lower one, the notices are sent as today, for that cap.
- With the read of `spend_cap` refused, the notices for `capPerCampaign` are still sent, and the failed read is logged; tested.
- `ads report` shows the spend against the lower limit in the campaign line, and its "end the campaign" proposal uses the same; tested.
- `packages/marketing-meta/docs/commands/meta.md` ("The money watch", "The report") and `spec/roadmap.md` entries 128 and 129 say it.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/ads-watch.ts`, `packages/marketing-meta/src/ads-report.ts`, `packages/marketing-meta/src/ads-proposals.ts`, with `spendCap` of `packages/marketing-meta/src/ads-changes.ts`.
- `packages/marketing-meta/test/`, `packages/marketing-meta/docs/commands/meta.md`, `spec/roadmap.md` entries 128 and 129.
- The plugin's line budget in `test/structure.test.ts`, if it needs a raise.

Out:
- A command that raises `spend_cap` on Meta: a new write, for the owner to ask for.

## Decisions

- 2026-12-25: Source: audit spec/quality/2026-12-25.md
- 2026-12-25: Source: F1 of AR0860
- 2026-12-25: Ticket approved by the owner: AR0863, ad money messages and the report go by the lower limit, budget $9.87; the owner: "AR-D929 yes" (AR-D929)
- 2026-12-25: Line budget of `marketing-meta` raised from 3182 to 3192 lines (`test/structure.test.ts`): the lower limit and its name, read by the money watch and the report.
