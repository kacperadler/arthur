# AR0860 - arthur meta ads: a failed read of the ads silences the money notices, and starting a campaign again turns on ads the owner paused

```json
{
  "id": "AR0860",
  "title": "arthur meta ads: a failed read of the ads silences the money notices, and starting a campaign again turns on ads the owner paused",
  "date": "2026-12-23"
}
```

## Description

The money watch of a started ad campaign (AR0845) can miss the notices at 80% and 100% of the cap, and starting a campaign a second time turns on ads the owner had paused. This closes both, with three smaller gaps in changing and adding ads, for the owner who pays for the ads.

## Goal

The review of AR0845 (2026-12-23-review-511d7b8e, PASS at `caf9767`) showed the first three with temporary tests against the fake API and read the fourth from the code; the last two are its worker's findings F2 and F3 (`spec/features/AR0845-marketing-meta-changes-on-the-owner-word-and-the-money-watch-roadmap-128/findings.md`). Lines as of `caf9767`:

- `packages/marketing-meta/src/ads-watch.ts:57`: the campaign's ads are read before its spend is judged, so when Meta refuses that read no spend notice is sent, though the spend is known: 600 of 600 PLN spent, no notice, each hour again.
- `packages/marketing-meta/src/ads-commands.ts:29`: `ads start` takes a `started` campaign that Meta shows paused and sets every recorded ad `ACTIVE`, also one the owner paused with `ads pause`; the line he is asked with does not say so.
- `packages/marketing-meta/src/ads-watch.ts:67`: `watch.json` keeps `near` and `reached` without the cap they were told for, so after `capPerCampaign` is raised from 600 to 1000 nothing is told at 1000.
- `packages/marketing-meta/src/ads-changes.ts:94`: `ads budget` checks only today's `capPerCampaign`, not the `spend_cap` Meta holds for the campaign since its creation, so a budget can pass though Meta stops the campaign earlier.
- F2: `ads add` takes an ad name another campaign of the project uses, so their sign-ups cannot be told apart. AR0858 closes this for `ads create` only.
- F3: an ad whose create Meta never answered can exist on Meta, paused, and in no record; `ads resume` cannot name it, and `ads start` refuses the campaign.

- Kind: fix

## Done means

- With the spend read and the ads read refused, the 80% and the 100% notice are each sent once, and the failed read is logged; the next pass that reads the ads sends the disapproval notices. With the spend read refused, a disapproved ad is still told.
- `ads start` of a campaign started before leaves each ad paused with `ads pause` paused, and says so before the owner decides and after the start; an ad resumed since goes `ACTIVE`. A first start still sets every ad `ACTIVE`.
- After `capPerCampaign` is raised, the 80% and 100% notices are sent once each for the new cap; with the cap unchanged neither repeats. A `watch.json` written by AR0845 is still read, and does not repeat what was told for an unchanged cap where that can be known; the worker writes in its final message which way it chose where it cannot.
- `ads budget` refuses, before anything is sent, a budget with which the campaign could spend more than the `spend_cap` Meta holds for it, naming that amount and that it was set at creation.
- `ads add` refuses, before anything is sent to Meta, an ad name another kept campaign of the project uses, naming that campaign, by the same check as AR0858's for `ads create`.
- `ads add` run again after an unanswered create takes up the paused ad of that name Meta holds in the same campaign and the record lacks, and makes no second one; an ad of that name that is not paused, or shows something else than the brief says, is refused with one line.
- Each behaviour above has a test that fails before the change. `packages/marketing-meta/docs/commands/meta.md` says all of it.
- The worker never calls the real Meta API. `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, if it needs a raise.

Out:
- Raising the `spend_cap` on Meta: no command does it, and none is added.
- The two reads an hour of a campaign past its end date until `ads end`: harmless, left as it is.
- The sign-ups in `ads stats`, and the name check of `ads create`: AR0858.
- Judging the ads and proposals: AR0846.

## Decisions
- 2026-12-23: Ticket approved by the owner: AR0860, the ad money notices always go out and paused ads stay paused on a second start, budget $9.87, after AR0858 merges; the owner: "AR-D924 yes, approve it" (AR-D924)
- 2026-12-24: Line budget of `marketing-meta` raised 3108 to 3182 (+74) by the branch (2026-12-24-worker-7e4bdf1b), for the separate reads of the watch, the notices per cap, the held `spend_cap` in `ads budget` and the take-up in `ads add`. An old `watch.json` without a cap counts as told for the cap of today, unless the spend is now under that mark. The branch also states the new behaviour in `spec/roadmap.md`, entries 126 and 128.
