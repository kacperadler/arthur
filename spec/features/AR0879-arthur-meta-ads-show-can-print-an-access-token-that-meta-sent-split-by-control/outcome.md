# AR0879 - Outcome

- Merged: 2026-12-27, `4173da65`
- Branch: arthur/2026-12-27-worker-4212790b
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $2.79, reviews $1.16; review rounds 2

## What went in

- packages/marketing-meta/src/graph-api.ts: `mask` also catches a token split by anything outside printable ASCII or by a `JSON.stringify` escape
- packages/marketing-meta/docs/commands/meta.md: says which split tokens are written `[token]`, the `targeting:` line of `ads show` included
- packages/marketing-meta/test/meta-ads-campaign.test.ts: tests `ads show` on tokens split in the targeting's strings and keys by JSON escapes and invisible characters, DEL included; that `!` and `~` splits print unchanged; and that a targeting without a token prints as before
- spec/features/AR0879-arthur-meta-ads-show-can-print-an-access-token-that-meta-sent-split-by-control/findings.md: new file with F1 and F2

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2461/2534 passed.

## Left open

- Deferred (client summary): F1. `mask` throws an error that quotes the token when the token is thousands of characters long
- Deferred (client summary): F2. The `targeting:` and `special [...]` lines of `ads show` print DEL, C1 and bidi characters as Meta sent them
