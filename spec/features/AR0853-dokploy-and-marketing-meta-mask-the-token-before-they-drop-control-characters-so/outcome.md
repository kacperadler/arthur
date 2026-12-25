# AR0853 - Outcome

- Merged: 2026-12-25, `0f5f1360`
- Branch: arthur/2026-12-25-worker-4bb19565
- Reviews: review-1.md PASS
- Cost: worker $1.93, reviews $0.81; review rounds 1

## What went in

- packages/dokploy/src/dokploy-api.ts: the failure line cleans whitespace and control characters before it masks the token and cuts; values sent are hidden in text cleaned the same way.
- packages/dokploy/test/dokploy-setup.test.ts: rows for env values split by control characters, and for values that clean to nothing.
- packages/dokploy/test/dokploy.test.ts: rows for a split token, including at the 300-character cut, and for a blank message falling back to the HTTP reason.
- packages/marketing-meta/src/graph-api.ts: the failure line cleans Meta's text before it masks the tokens and cuts.
- packages/marketing-meta/test/meta-command.test.ts: a row for a Page token split by control characters, including at the 300-character cut.
- spec/features/AR0853-dokploy-and-marketing-meta-mask-the-token-before-they-drop-control-characters-so/findings.md: new, with F1 on the unmasked marketing-meta failure lines and F2 on the intermittent money watch test.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2376/2449 passed.

## Left open

- Deferred (client summary): F1. Some marketing-meta failure lines hold Meta's text without any token mask
- Deferred (client summary): F2. meta-ads-watch.test.ts failed once under npm run mutate with no mutant applied
- Deferred (client summary): F3. cleaning after the sort can leave the tail of a sent value visible
