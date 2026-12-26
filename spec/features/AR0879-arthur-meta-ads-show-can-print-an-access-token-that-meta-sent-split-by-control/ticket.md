# AR0879 - arthur meta ads show can print an access token that Meta sent split by control or invisible characters

```json
{
  "id": "AR0879",
  "title": "arthur meta ads show can print an access token that Meta sent split by control or invisible characters",
  "date": "2026-12-26",
  "budget": 3
}
```

## Description

When Meta sends text that holds Arthur's access token with an odd character in the middle, `arthur meta ads show` can still print it, and so can any other line for some rarer invisible characters. After this ticket such a token is printed as `[token]` everywhere.

## Goal

AR0870 made every line of marketing-meta mask a token, also one split by control or formatting characters. Two gaps are left, F1 and F2 of AR0870:

- `packages/marketing-meta/src/ads-commands.ts:135`, the `targeting:` line of `ads show`, is `JSON.stringify` of the targeting Meta holds, which writes a control character as `\u0001`, so `mask` does not see the token around it. The worker of AR0870 ran it: `mask(["SECRETTOKEN"], JSON.stringify({ name: "SECR\u0001ETTOKEN" }))` returns the string unchanged. `packages/marketing-meta/docs/commands/meta.md:19` already says every printed line masks a split token.
- `mask` in `packages/marketing-meta/src/graph-api.ts` allows only `\p{Cc}` and `\p{Cf}` between a token's characters. The review of AR0870 found that one split by U+034F, U+FE0F, U+3164, U+2028 or U+2029 comes back whole.

- Kind: fix

## Done means

- A test of `ads show` fails before the change and passes after it: a targeting whose text, and one whose key, holds the token split by U+0001 prints `[token]`, and nothing of the token.
- A test fails before the change for a token split by each of U+034F, U+FE0F, U+3164, U+2028 and U+2029, and passes after it.
- A targeting without a token prints as today, and the key `ads show` prints for a campaign does not change.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/ads-commands.ts`
- `packages/marketing-meta/src/graph-api.ts`
- `packages/marketing-meta/test/meta-ads-campaign.test.ts`

Out:
- `mask` of other plugins.

## Decisions

- 2026-12-26: Source: F1 of AR0870
- 2026-12-26: Source: F2 of AR0870
- 2026-12-26: Pre-approved by policy: fix from F1 of AR0870, 3 Scope files, budget $3 of the $3 cap
