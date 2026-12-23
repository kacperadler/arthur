# AR0845 - marketing-meta: changes on the owner word, and the money watch (roadmap 128)

```json
{
  "id": "AR0845",
  "title": "marketing-meta: changes on the owner word, and the money watch (roadmap 128)",
  "date": "2026-12-21"
}
```

## Description

Roadmap entry 128: a started campaign's ads are paused, resumed or given a new budget, and a campaign ended, each only on the owner's own recorded decision for that exact change, and the plugin watches the money spent against the caps. The owner changes a running campaign from his chat, not in Ads Manager.

## Goal

Roadmap 128 in `spec/roadmap.md` (the AR0773 plan, Approach: Commands, Improving and Money), word for word: what it Delivers and its Done means are this ticket's.

- Kind: feat

## Done means

- Roadmap 128's Delivers, built, and each edge case of its Done means tested against the fake host and the plugin's fake Graph and Marketing APIs, the shapes file gaining each route it calls, each read from Meta's reference pages with the date.
- Every change refused without the owner's own decision for that exact change; no new decision kind.
- The docs describe the new commands and the owner's smoke run.
- No money moves in any test, and the worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below (about 150, as roadmap 128 says).

Out:
- Judging the ads and proposals (roadmap 129, AR0846).

## Decisions
- 2026-12-22: Ticket approved by the owner: AR0845, ad changes on the owner word and the money watch (roadmap 128), budget $16.60, started after the weekly usage reset; the owner: "AR-D902 yes, AR-D904 yes, AR-D905 yes - but start after weekly reset" (AR-D904)
- 2026-12-23: Line budget of `marketing-meta` raised 2228 to 2563 (+335, estimated about 150): about 270 of the lines are the three new files `ads-changes.ts`, `ads-watch.ts` and `ads-add.ts`. One file outside the Scope, `packages/orchestration/docs/commands/decision.md`, names the ad changes as `outside` writes. (coordinator, from the worker's report)
