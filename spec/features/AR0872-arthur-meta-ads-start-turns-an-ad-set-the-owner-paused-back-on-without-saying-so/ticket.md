# AR0872 - arthur meta ads start turns an ad set the owner paused back on without saying so, when the first start failed partway

```json
{
  "id": "AR0872",
  "title": "arthur meta ads start turns an ad set the owner paused back on without saying so, when the first start failed partway",
  "date": "2026-12-25",
  "budget": 5
}
```

## Description

When Meta refuses a campaign's first start partway, some ad sets are already turned on. If the owner then pauses one in Ads Manager and the campaign is started again, that ad set is turned back on without a word. After this ticket it stays paused and is named, as on any later start.

## Goal

A start must not turn back on what the owner turned off. AR0864 made that true for a campaign that was started before, not for one whose first start failed partway. Evidence, F1 of AR0864, read from the code at `b2576f9e`, not reproduced:

- `packages/marketing-meta/src/ads-commands.ts`, `start`: `const before = kept.state === "started"` decides whether the ad sets and ads are written. The record becomes `started` only after every ad and ad set was sent `ACTIVE`, and goes back to its old state when Meta refuses the campaign's own POST.
- So after a refusal partway the record still says `paused`, and the next start sends `ACTIVE` to every recorded ad set and ad, one paused by hand in between included, and names none.

- Kind: fix

## Done means

- The record keeps which ad sets and ads a start has sent `ACTIVE`, each written before its POST, so an answer that never came counts as sent.
- On the next start, one of those that Meta does not show `ACTIVE` is left as it is; `ads show`, the ask line and the start's output name it in the words AR0864 uses.
- The ad sets and ads the failed start never reached are still turned on, and then the campaign.
- Tests, failing before the change: the campaign's POST refused, then an ad set paused by hand, then a start; and a later ad set's POST refused, then an earlier one paused by hand, then a start.
- A record written before this change reads as today.
- The `ads start` paragraphs of `packages/marketing-meta/docs/commands/meta.md`, the "Since AR0860 and AR0864" line of `spec/roadmap.md` entry 126 and the comment at `ads-commands.ts:48` (true of a first start only) say it.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/ads-commands.ts`, `packages/marketing-meta/src/ads-campaign.ts` and the record it writes.
- `packages/marketing-meta/test/`, `packages/marketing-meta/docs/commands/meta.md`, `spec/roadmap.md` entry 126.
- The plugin's line budget in `test/structure.test.ts`, if it needs a raise.

Out:
- Commands that pause or resume an ad set.
- Undoing a start that failed partway: nothing delivers while the campaign is paused.

## Decisions

- 2026-12-25: Source: F1 of AR0864
- 2026-12-25: Ticket approved by the owner: AR0872, a start after a failed first start leaves what he paused off and names it, budget $9.87; the owner: "AR-D936 yes" (AR-D936)
- 2026-12-26: marketing-meta's line budget in `test/structure.test.ts` goes from 3248 to 3264, 16 more, for the record of what a start sent `ACTIVE`; the package was at its budget. AR0847 raises the same line on its own branch: the second merge adds both.
