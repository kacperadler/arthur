# AR0844 - marketing-meta: arthur meta ads history, every past campaign of an ad account with its spend and results over a date range

```json
{
  "id": "AR0844",
  "title": "marketing-meta: arthur meta ads history, every past campaign of an ad account with its spend and results over a date range",
  "date": "2026-12-21"
}
```

## Description

`arthur meta ads history` lists every campaign an ad account ran in a date range the owner picks, those Arthur did not create included, each with its dates, objective, spend, impressions, reach, link clicks, the result it optimized for and its cost per result; `--campaign <id>` lists that campaign's ads the same way. The owner learns from past campaigns, such as the two years a client's account holds, without opening Ads Manager.

## Goal

The owner asked on 2026-12-21 whether the Meta plugin reads an ad account's history, for example the last two years of a client's account that already ran campaigns. Today it cannot: `arthur meta ads status` reads the account's money and `ads show` only campaigns Arthur created (`packages/marketing-meta/src/ads-commands.ts:25`, `has no campaign`), and roadmap 127 (AR0843) reads the ads of Arthur's own campaigns only. Meta's Insights API keeps undivided totals for 37 months, and returns no reach with breakdowns for a start date more than 13 months back (https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights/best-practices, read 2026-12-21). This ticket reads, it never writes: `ads_read` only.

- Kind: feat

## Done means

- `arthur meta ads history [--since <YYYY-MM-DD>] [--until <YYYY-MM-DD>]` prints every campaign of the project's ad account with delivery in the range, from `GET /<account>/insights` with `level=campaign` and `time_increment=all_days`, each with its name, id, objective, status, first and last day, spend in the account's currency, impressions, reach, link clicks, CTR, its result (AR0843's mapping of `actions` to the optimization goal) and cost per result; a total line; tested against the fake Marketing API, the insights route in the shapes file read from Meta's reference with the date.
- `--campaign <id>` prints that campaign's ads the same way (`level=ad`), a campaign Arthur never created included.
- Defaults and limits: no `--since` means 37 months back, the oldest Meta keeps; a `--since` older than that, a `--since` after `--until`, a date in the future or not a date, each refused with its reason; a range with no delivery prints `no campaign delivered between <since> and <until>`; Meta's paging (`paging.next`) followed until the end, tested with two pages; an async report used when Meta answers a range as too large (error 100, subcode 1487534 or `Please reduce the amount of data`), tested.
- Edge cases tested: a campaign with spend and no result; a result with no cost; reach missing for an old range (printed as `-`, never 0); an account in another currency; error 200 for a token without `ads_read`, naming it.
- The docs give the command, what it reads, the 37 and 13 month limits, and the owner's steps to read another business's ad account: that business grants his portfolio access to its ad account, he assigns Arthur's system user the account with the view task, and the project's piece names the account.
- No write route is called, tested by the fake API refusing every method but GET.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below.

Out:
- Breakdowns by age, gender, country or placement: a later ticket if the owner asks.
- Any change on a client's account: read only.
- A project piece without `capPerCampaign`, `payor` and `beneficiary` for an account Arthur only reads: the owner fills them as for any project.
- Adding the client's project and ad account to the owner's config: his steps, then a config chore.

## Decisions
- 2026-12-25: Not yet: AR0844, the history of an ad account past campaigns, stays in planning; the owner: "AR-D903 not yet" (AR-D903)
