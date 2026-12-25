# AR0871 - dokploy can show the end of an env value in an error line when a shorter value padded with spaces is part of it

```json
{
  "id": "AR0871",
  "title": "dokploy can show the end of an env value in an error line when a shorter value padded with spaces is part of it",
  "date": "2026-12-25"
}
```

## Description

When Dokploy echoes env values in an error, Arthur writes `[hidden]` in their place. Since AR0853 one narrow case leaves the end of a value readable: when another sent value, padded with spaces or control characters, is part of it. After this ticket no part of a sent value stays in the line.

## Goal

An error line of `arthur dokploy` never shows a sent env value, whole or in part. Evidence, from the review of AR0853 (2026-12-25-review-a0099f0c, run on its tip `ab072d3d`): with `"s3cr3t         "` and `"s3cr3t Tail"` hidden, the code before AR0853 printed `params: [hidden]`, and AR0853 prints `params: [hidden]Tail`.

`packages/dokploy/src/dokploy-env.ts` sorts the hidden values longest first by their raw length; the line that builds `said` in `packages/dokploy/src/dokploy-api.ts` then cleans them, which can shorten one, and does not sort again. So a short value goes first and breaks the longer one that holds it.

- Kind: security

## Done means

- With the two values above, in either order, the line reads `params: [hidden]`: one test row for each order, failing before the change.
- The values are ordered by their length after the cleaning, for every caller that hides values (`env set`, `postgres create`).
- The line budget of dokploy is not raised.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/dokploy/src/dokploy-api.ts`: the order of the cleaned values.
- `packages/dokploy/test/dokploy-setup.test.ts`: the rows.

Out:
- A sent value of only spaces, which is no longer masked since AR0853: spaces hold no secret.

## Decisions

- 2026-12-25: Source: the first note of the review of AR0853; nothing starts until the owner approves it.
- 2026-12-25: Ticket approved by the owner: AR0871, a dokploy error line no longer shows the end of a sent env value, budget $8.64; the owner: "AR-D935 yes" (AR-D935)
- 2026-12-25: The coordinator, on Done means point 2: marking every place a sent value stands, in place of sorting by cleaned length, meets it, since no order of the values can leave a part of one readable. The API key hidden as `[hidden]` on a write that hides values is part of the same Goal.
