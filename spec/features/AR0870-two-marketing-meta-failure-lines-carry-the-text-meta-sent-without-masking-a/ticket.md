# AR0870 - Two marketing-meta failure lines carry the text Meta sent without masking a token in it

```json
{
  "id": "AR0870",
  "title": "Two marketing-meta failure lines carry the text Meta sent without masking a token in it",
  "date": "2026-12-25"
}
```

## Description

Two failure lines of marketing-meta carry text that Meta sent, cleaned of control characters but with no token masked in it. If Meta ever echoed a token there, the line would show it whole. After this ticket both lines mask the instance's tokens, as every other failure line of the plugin does.

## Goal

No token reaches a message, a log or a draft, whatever text Meta sends. Evidence (F1 of AR0853, read from the code, not run):

- `packages/marketing-meta/src/instagram-post.ts:57` puts the Instagram container's `status` in the line it throws. `instagram-post.ts:41` throws it again, `meta-writes.ts:63` keeps it in the draft, and `instagram-slots.ts` tells and logs it for a scheduled post. None of these goes through the mask in `meta-command.ts:65`.
- `packages/marketing-meta/src/ads-changes.ts:105` puts an ad set's `name`, as Meta answers it, in the line it throws.

- Kind: security

## Done means

- A token of the instance (`instance.hide`: the Page's, the ads token, the Page's own access token) in the container's `status` or in the ad set's `name` shows as `[token]` in the thrown line, also when control characters split it. One test row for each line, each failing before the change.
- A scheduled Instagram post that fails so holds no token in its draft, its notice or its log line: one test.
- The other lines of `packages/marketing-meta/src/` that put Meta's text in a thrown or logged line without going through the mask are masked too, or the final message says there is none.
- The line budget of marketing-meta is not raised without its reason in the final message.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/instagram-post.ts` and `packages/marketing-meta/src/ads-changes.ts`: the two lines.
- `packages/marketing-meta/src/graph-api.ts`: a shared mask, if the two lines can use the one its `fail` has.
- The tests of these in `packages/marketing-meta/test/`.

Out:
- The wording of the lines beyond the mask.

## Decisions

- 2026-12-25: Source: F1 of AR0853; nothing starts until the owner approves it.
- 2026-12-25: Ticket approved by the owner: AR0870, two more marketing-meta failure lines mask a token, budget $8.64; the owner: "AR-D934 yes" (AR-D934)
- 2026-12-26: Line budget of `marketing-meta` raised from 3240 to 3248 lines (`test/structure.test.ts`): one shared `mask` that also catches a token split by control characters.
