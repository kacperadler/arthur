# AR0853 - dokploy and marketing-meta mask the token before they drop control characters, so a server text can rebuild a token in the error line

```json
{
  "id": "AR0853",
  "title": "dokploy and marketing-meta mask the token before they drop control characters, so a server text can rebuild a token in the error line",
  "date": "2026-12-22"
}
```

## Description

When a Dokploy server or Meta answers with an error whose text holds a token split by a control character, the dokploy and marketing-meta plugins replace the token with `[token]` first and drop the control characters after, so the token comes back whole in the error line the coordinator reads and logs. After this ticket both clean the text first, then mask, then cut, as the umami plugin already does, and the token never shows.

## Goal

Both plugins' docs promise the token never appears in a failure line; for Meta's Page token and the temporary photo URL the plugin's own mask is the only one, since the core's mask covers only env values. Evidence, from the audit of 2026-12-22 (F1 of AR0833):

- `packages/dokploy/src/dokploy-api.ts:28`: `fail` runs `said.replaceAll(token, "[token]")` first, then `text()` (`:68-69`), which drops C0 and C1 control characters.
- `packages/marketing-meta/src/graph-api.ts:71-72`: the same order; `hide.reduce(... replaceAll(secret, "[token]"))`, then `text()` (`:139-140`).
- `packages/umami/src/umami-api.ts:36-37`: fixed in AR0833, clean, then mask, then cut.
- A throwaway local server answering 500 with the token split by `\u0001` made dokploy's `call` print `... echo dokKEYabcdef123456 ...` and marketing-meta's `call` print the same, token whole.
- `packages/marketing-meta/src/meta-page.ts:37-39`, `instagram-post.ts:36`: the Page's `access_token` and the photo URL come from Meta's answers and go only into `instance.hide`.
- Existing tests only echo the whole token: `dokploy.test.ts:202-203`, `meta-command.test.ts:292-298`.

- Kind: security

## Done means

- dokploy's failure line for a server text holding the instance token split by a control character shows `[token]`, not the token; a test row in `packages/dokploy/test/dokploy.test.ts` fails before the change and passes after.
- marketing-meta's failure line for a Meta text holding the Page's `access_token` split by a control character shows `[token]`; a test row in `packages/marketing-meta/test/meta-command.test.ts` fails before and passes after.
- What both plugins print otherwise is unchanged; existing tests pass.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/dokploy/src/dokploy-api.ts`, `packages/marketing-meta/src/graph-api.ts`: `fail` cleans first (whitespace and control characters), then masks, then cuts.
- `packages/dokploy/test/dokploy.test.ts`, `packages/marketing-meta/test/meta-command.test.ts`: one row each.

Out:
- `github-api.ts:65` and `youtrack-api.ts:42`: they drop no control characters, so nothing rebuilds a token there.
- Any other change to what the plugins print.

## Decisions

- 2026-12-22: Source: audit spec/quality/2026-12-22.md
- 2026-12-22: Source: F1 of AR0833
- 2026-12-25: Ticket approved by the owner: AR0853, a server error line can no longer show a token whole, budget $8.64; the owner: "AR-D912 yes" (AR-D912)
