# AR0784 - marketing-meta: a campaign from a brief, created paused, shown, started on the owner word, and the cap (roadmap 126)

```json
{
  "id": "AR0784",
  "title": "marketing-meta: a campaign from a brief, created paused, shown, started on the owner word, and the cap (roadmap 126)",
  "date": "2026-12-14"
}
```

## Description

Roadmap entry 126: a project's agent writes a campaign brief from the owner's words, and the plugin creates the whole campaign on Meta, every part of it paused, and shows it to him with a preview link. It starts only on his own recorded yes for that exact campaign, only while the ad account has a spending limit, and never above the project's cap per campaign. This is the first entry with which the owner can run a real ad campaign from Arthur.

## Goal

Roadmap 126 in `spec/roadmap.md` (the AR0773 plan, Approach: Creating a campaign and Money), word for word: what it Delivers and its Done means are this ticket's.

- Kind: feat

## Done means

- Roadmap 126's Delivers, built, and each edge case of its Done means tested against the fake host and AR0783's fake Marketing API, the shapes file gaining each route, each Return Type read from Meta's reference pages with the date.
- Every object created `PAUSED`, `spend_cap` sent on the campaign, never above the project's `capPerCampaign`; `start` refused without the owner's own `outside` decision for the campaign's hash, while the account has neither a spending limit nor `is_prepay_account` true (AR-D803: a prepaid account counts as limited by its balance), or after something changed on Meta; tests for each, a prepaid account with no spending limit started among them.
- No money moves in any test, and the worker never calls the real Meta API.
- The docs describe the brief, the commands and the owner's smoke run.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below (about 250, as roadmap 126 says).

Out:
- Each ad's stats, changes and the money watch, judging the ads (roadmap 127 to 129, later tickets).

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0784, marketing-meta roadmap 126 (a campaign from a brief, created paused, started on his word); the owner: "AR-D796 1, AR-D797 1, AR-D798 1, AR-D799 1, AR-D800 1, AR-D801 1" (AR-D798)
- 2026-12-14: Run AR0784 on the Fable model with no budget limit (--budget 0); the owner: "AR-D796 1, AR-D797 1, AR-D798 1, AR-D799 1, AR-D800 1, AR-D801 1" (AR-D799)
- 2026-12-14: A prepaid ad account (Meta is_prepay_account) counts as limited by its balance: AR0784 starts a campaign on it without an account spending limit, each campaign still gets its own spend_cap, never above the project cap per campaign; the owner: "AR-D803 1" (AR-D803)
- 2026-12-16: marketing-meta's line budget in test/structure.test.ts goes from 1190 to 1665 (+475; +434 over main's 1231 after AR0795; above the ticket's estimate of about 250): the measured size of the checks the ticket requires (money and cap checks, the brief path checks, PAUSED creation, resume without duplicates, the start key), with AR0795's bounded draft claim merged in.
