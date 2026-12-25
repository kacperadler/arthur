# AR0864 - arthur meta ads start uses up the owner yes before it checks the account limit, and turns on ad sets he paused without saying so

```json
{
  "id": "AR0864",
  "title": "arthur meta ads start uses up the owner yes before it checks the account limit, and turns on ad sets he paused without saying so",
  "date": "2026-12-25",
  "budget": 6
}
```

## Description

`arthur meta ads start` uses up the owner's recorded yes before it checks that the ad account has a spending limit, so a start that is refused for that needs his yes again. And starting a campaign a second time turns on ad sets he paused by hand in Ads Manager, without a word. After this ticket the check comes first, and a paused ad set stays paused and is named.

## Goal

The owner's yes should cover what will happen. Today it is either wasted on a start that was bound to be refused, or it restarts spending he had stopped by hand. Evidence, from the audit of 2026-12-25 at `23bce732` (F2 of AR0860):

- `packages/marketing-meta/src/ads-commands.ts:137-143`: `start` calls `gate`, which uses the decision, and only then reads the account and refuses one with no spending limit.
- Reproduced against the fake API with an account with no limit: `ads start spring` printed the line to ask the owner with; the same command with `--decision SH-D1` was refused with "has no spending limit and is not prepaid", the decision already used.
- The other checks come before the decision: a disapproved ad in `turn`, the money in `budget` (`ads-changes.ts`).
- `ads-commands.ts`, the `for` loop in `start`: on a campaign started before, ads are skipped but every recorded ad set is set `ACTIVE`.
- Reproduced: ad set `krakow` and the campaign paused by hand, then a second start: the ask line did not mention the ad set, `krakow` was sent `ACTIVE`, and the output said only "its ad sets went ACTIVE first".

- Kind: fix

## Done means

- `ads start` on an account with no spending limit, not prepaid, is refused before the decision is used, with and without `--decision`; the same decision then starts the campaign once the limit is set. A test fails before the change.
- `ads start` of a campaign started before leaves an ad set Meta shows `PAUSED` as it is; `ads show`, the ask line and the start's output name it and say it is turned on in Ads Manager, since Arthur has no command for it. A test fails before the change.
- A first start still sets every ad set and ad `ACTIVE`.
- The `ads start` paragraphs of `packages/marketing-meta/docs/commands/meta.md` and the "Since AR0860" line of `spec/roadmap.md` entry 126 say it.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/ads-commands.ts` and what `ads show` and the ask line are written by.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts`, `packages/marketing-meta/test/meta-ads-changes.test.ts`, `packages/marketing-meta/docs/commands/meta.md`, `spec/roadmap.md` entry 126.
- The plugin's line budget in `test/structure.test.ts`, if it needs a raise.

Out:
- Commands that pause or resume an ad set: a new feature nobody asked for.

## Decisions

- 2026-12-25: Source: audit spec/quality/2026-12-25.md
- 2026-12-25: Source: F2 of AR0860
- 2026-12-25: Ticket approved by the owner: AR0864, ads start checks the account limit first and leaves paused ad sets paused, budget $9.87; the owner: "AR-D930 yes" (AR-D930)
- 2026-12-25: Line budget of `marketing-meta` raised from 3192 to 3211 lines (`test/structure.test.ts`): the account limit is checked before the ask line, and the paused ad sets are named.
