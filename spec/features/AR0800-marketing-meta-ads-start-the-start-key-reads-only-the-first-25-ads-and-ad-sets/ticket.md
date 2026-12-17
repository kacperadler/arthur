# AR0800 - marketing-meta ads start: the start key reads only the first 25 ads and ad sets, and leaves out their status, the objective and the ad set of each ad

```json
{
  "id": "AR0800",
  "title": "marketing-meta ads start: the start key reads only the first 25 ads and ad sets, and leaves out their status, the objective and the ad set of each ad",
  "date": "2026-12-16"
}
```

## Description

`arthur meta ads start` turns a paused campaign on only when the owner's decision names the key of what `ads show` showed him. That key does not yet cover everything `start` turns on or everything Meta could change, so a campaign can differ from what he approved and still start. This ticket makes the key and the read-back cover the whole campaign.

## Goal

Evidence, the AR0784 review 2026-12-16-review-a9761d02 (PASS on 2e4c9c6), its two risk notes:
- `packages/marketing-meta/src/ads-commands.ts:47-53`: `readBack` reads only the first page of `<campaign>/adsets` and `<campaign>/ads`, and Meta answers 25 per page by default. `start` turns on every ad and ad set in Arthur's record, not the ones read back, so in a campaign of more than 25 ads or ad sets `show` and the key leave some out while `start` still turns them on. The fake Graph API does not page, so no test covers it.
- `packages/marketing-meta/src/ads-commands.ts:58-66`: the key leaves out the campaign's `objective`, `special_ad_categories` and status, each ad's and ad set's `status`, each ad's `adset_id`, and `dsa_payor`/`dsa_beneficiary`. A change on Meta to one of these between `show` and the owner's yes keeps the same key.
- Kind: fix

## Done means

- `readBack` follows `paging.next` (only on graph.facebook.com, the token never printed) or asks with a limit above the campaign's count; a test with a fake API that pages at 25 shows a 30-ad campaign shown and keyed whole.
- `start` refuses when the ids read back differ from the record's, with no POST; tested.
- The key covers the fields named above; a test changes each on the fake API after `show` and sees `start` refused with no POST.
- `npm run check`, `npm test` and `npm run mutate` pass on the tip.

## Scope

In:
- `packages/marketing-meta/src/ads-commands.ts`: the read-back paging, the id check, the key's fields.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts` and its fake Graph API: paging and the new refusals.
- `packages/marketing-meta/docs/commands/meta.md`: what the key covers.

Out:
- Instagram writes: AR0782.

## Decisions

- 2026-12-16: AR0800 approved: ads start rereads the whole campaign, refuses on a changed id list, and its key covers the objective, statuses and ad sets; the owner: "AR-D849 1, AR-D850 1" (AR-D849)
- 2026-12-16: Run the AR0800 worker with no budget limit (--budget 0); the owner: "AR-D849 1, AR-D850 1" (AR-D850)
- 2026-12-16: marketing-meta's line budget in test/structure.test.ts goes up by 16 for the paged read-back, the id check and the wider key: 1665 to 1681 on the branch, 1935 to 1951 after merging main with AR0782; recorded by the coordinator from the worker's report.
