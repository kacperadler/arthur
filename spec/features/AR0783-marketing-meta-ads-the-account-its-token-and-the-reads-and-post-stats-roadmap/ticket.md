# AR0783 - marketing-meta: ads, the account, its token and the reads, and post stats (roadmap 125)

```json
{
  "id": "AR0783",
  "title": "marketing-meta: ads, the account, its token and the reads, and post stats (roadmap 125)",
  "date": "2026-12-14"
}
```

## Description

Roadmap entry 125: the ad account, its system user token and the reads. The owner then runs `arthur meta ads status` and sees his ad account, its currency, its spending limit and what was spent, whether a payment method is on file and which permissions the token has; `arthur meta stats` shows each recent post's reach and engagement. Nothing here creates or spends.

## Goal

Roadmap 125 in `spec/roadmap.md` (the AR0773 plan, Approach: "What the owner does once", Commands and Stats), word for word: what it Delivers and its Done means are this ticket's.

One addition from the owner's setup of 2026-12-14: his instance is named, so `adsTokenEnv` sits in each instance beside `tokenEnv` (`ARTHUR_MARKETING_META_<INSTANCE>_ADS_TOKEN` for a named one, `ARTHUR_MARKETING_META_ADS_TOKEN` for the unnamed one), never only at the plugin's top.

- Kind: feat

## Done means

- Roadmap 125's Delivers, built, and each edge case of its Done means tested against the fake host and the fake Graph and Marketing APIs, the shapes file gaining each route, each Return Type read from Meta's reference pages with the date.
- `adsTokenEnv` per instance: a named instance's `ARTHUR_MARKETING_META_<INSTANCE>_ADS_TOKEN` loads, and the core's env check holds the name; tests for a named and an unnamed instance.
- The ads token travels only in the `Authorization` header, never printed or logged; a test.
- `arthur doctor` has a line for the ads token and the account (no spending limit, no payment method each named); a prepaid account (`is_prepay_account`) with no spending limit is ok, and `arthur meta ads status` shows it as prepaid with its balance (AR-D803).
- The docs and `arthur.config.example.ts` show the option; `spec/vision.md`'s marketing-meta row names ads.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`, `arthur.config.example.ts`, `spec/vision.md` (the plugin row).
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below (about 120, as roadmap 125 says).

Out:
- Creating or starting a campaign (roadmap 126, AR0784).

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0783, marketing-meta roadmap 125 (ads account, token, reads, post stats); the owner: "AR-D796 1, AR-D797 1, AR-D798 1, AR-D799 1, AR-D800 1, AR-D801 1" (AR-D796)
- 2026-12-14: Run AR0783 on the Fable model with no budget limit (--budget 0); the owner: "AR-D796 1, AR-D797 1, AR-D798 1, AR-D799 1, AR-D800 1, AR-D801 1" (AR-D797)
