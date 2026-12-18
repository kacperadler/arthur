# AR0813 - A campaign from a brief fails at its first call: Meta requires is_adset_budget_sharing_enabled since v24, and the error hides Meta own reason

```json
{
  "id": "AR0813",
  "title": "A campaign from a brief fails at its first call: Meta requires is_adset_budget_sharing_enabled since v24, and the error hides Meta own reason",
  "date": "2026-12-18"
}
```

## Description

`arthur meta ads create <brief>` cannot create any campaign: Meta refuses its very first call, the campaign, with "error 100: Invalid parameter". After the fix a brief's campaign is created paused as `arthur meta --help` describes, and a refusal from Meta names Meta's own reason, so the owner and the agent see what to change.

## Goal

- Seen 2026-12-18 by a project agent on a real ad account: `arthur meta ads create <brief>` stopped at its first request with `error 100 for the campaign <project>/<name>: Invalid parameter`; nothing was created on Meta.
- Cause: `packages/marketing-meta/src/ads-campaign.ts:96` POSTs the campaign with `name`, `objective`, `special_ad_categories`, `status` and `spend_cap` only, and every ad set then gets its own `daily_budget` or `lifetime_budget` (`ads-campaign.ts:101`). Meta's Marketing API changelog for v24.0 ("Ad set budget sharing field conditionally required", https://developers.facebook.com/documentation/ads-commerce/marketing-api/marketing-api-changelog/version24.0): "Beginning with v24.0, the `is_adset_budget_sharing_enabled` field is now required if you are planning to set a budget at the ad set level", on `POST /{ad-account-id}/campaigns`. The plugin calls v27.0, so the field is required and missing.
- The second defect hid the cause: `packages/marketing-meta/src/graph-api.ts:97-108` builds the error from `message` alone ("Invalid parameter"), dropping Meta's `error_user_title` and `error_user_msg`, which carry the reason a human can act on (https://developers.facebook.com/docs/graph-api/guides/error-handling/).
- The value: `false`, so each ad set spends exactly the budget its brief gives; `true` lets Meta move up to 20% of one ad set's budget to another, which the brief does not ask for. A brief with one ad set behaves the same either way.

- Kind: fix

## Done means

- The campaign POST of `create` sends `is_adset_budget_sharing_enabled=false`. A test in `packages/marketing-meta/test/meta-ads-campaign.test.ts` against the fake Graph API, changed to refuse a campaign POST without that field with Meta's own error 100 body (subcode 4834011, with `error_user_title` and `error_user_msg`), fails on main and passes after the change.
- An error Meta answers with `error_user_msg` (and `error_user_title` when present) names them in the refusal after `message`; one without them reads as today. A test proves both; the 190, 270, permission and throttled messages keep their shape.
- `packages/marketing-meta/test/fake-graph.ts` answers in the shape Meta documents, every field of the error body included.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/marketing-meta/src/ads-campaign.ts`: the campaign POST sends `is_adset_budget_sharing_enabled: "false"`.
- `packages/marketing-meta/src/graph-api.ts`: the error names `error_user_title` and `error_user_msg` when Meta sends them.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts` and `packages/marketing-meta/test/fake-graph.ts`: the tests above.

Out:
- A brief key to turn budget sharing on: not asked for; a later ticket if the owner wants it.
- Any other v24 to v27 change Meta made to ad sets, creatives or ads: if the next call fails on one, the error now names it, and it is a new ticket.

## Decisions

- 2026-12-18: AR0813 approved, budget $10.48; the owner: "AR-D869 1" (AR-D869)
- 2026-12-18: Line budget: marketing-meta's line budget rises by 4, from 2014 to 2018, for the campaign field and Meta's reason in the refusal line; the package was at its budget before this branch.
- 2026-12-18: Review the AR0813 ads fix now, past the pending restart, with --ignore-restart; the owner: "AR-D871 1" (AR-D871)
