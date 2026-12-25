# AR0866 - arthur meta ads create makes a second campaign or ad set after an answer Meta never gave, though its docs say it never does

```json
{
  "id": "AR0866",
  "title": "arthur meta ads create makes a second campaign or ad set after an answer Meta never gave, though its docs say it never does",
  "date": "2026-12-25",
  "budget": 7
}
```

## Description

When Meta's answer to a creation is lost on the way, `arthur meta ads create` does not know whether the campaign, ad set or ad exists, and run again it makes a second one. The start then fails, or a stray paused campaign stays in Ads Manager. After this ticket it stops instead and says what may exist and what to do.

## Goal

The agent is told the campaign is ready, and the start then fails for a reason that dates from the creation. A lost campaign answer can also leave a stray paused campaign in Ads Manager that Arthur never mentions. Evidence, from the audit of 2026-12-25 at `23bce732`:

- `packages/marketing-meta/src/ads-campaign.ts:12` and `packages/marketing-meta/docs/commands/meta.md:53` both promise that a creation cut short is picked up "never creating anything twice".
- `ads-campaign.ts`, `create`: an id is recorded only once Meta's answer arrives; after a lost answer the record does not know the object may exist, and the next run posts it again.
- Reproduced against the fake API for the campaign: with the answer to its POST lost, the second `ads create` sent another campaign POST and reported success.
- Reproduced for an ad set: with the answer for `warsaw` lost, the second run posted `warsaw` again and said "created paused ... the key to start it"; `ads start` then refused with "Meta holds other ad sets or ads than its record".
- `packages/marketing-meta/test/meta-ads-campaign.test.ts:298` covers only answers where Meta refused (error 613), never a lost one. AR0860 fixed the same case for `ads add` only.

- Kind: fix

## Done means

- After the answer to a campaign, ad set or ad creation is lost, the next `ads create` of that brief sends nothing to Meta and says in one line which one may exist and the way out: `ads discard` and create again; for a lost campaign also to delete the one of that name in Ads Manager.
- One test each for a lost campaign, ad set and ad answer, all failing before the change.
- `ads discard` works on such a record, and a creation after it starts clean; tested.
- A creation Meta refused with an error is still picked up as today.
- The header comment of `packages/marketing-meta/src/ads-campaign.ts`, `packages/marketing-meta/docs/commands/meta.md` and `spec/roadmap.md` entry 126 say it.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/ads-campaign.ts` and the record it writes.
- `packages/marketing-meta/test/`, `packages/marketing-meta/docs/commands/meta.md`, `spec/roadmap.md` entry 126.
- The plugin's line budget in `test/structure.test.ts`, if it needs a raise.

Out:
- Pictures and creatives: a second one delivers nothing and blocks no start.
- Taking up the lost object by itself, as `ads add` does: discarding a campaign never started costs nothing.

## Decisions

- 2026-12-25: Source: audit spec/quality/2026-12-25.md
- 2026-12-25: Ticket approved by the owner: AR0866, ads create stops after a lost answer instead of making a second campaign, budget $9.87; the owner: "AR-D931 yes" (AR-D931)
- 2026-12-25: Line budget of `marketing-meta` raised from 3211 to 3240 lines (`test/structure.test.ts`): a creation is noted before it is sent, and its refusal line. `ads-campaign.ts` goes yellow, 219 lines: the note and its line live with the record; the split is F3.
