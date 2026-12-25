# AR0871 - Outcome

- Merged: 2026-12-25, `bf398232`
- Branch: arthur/2026-12-25-worker-a1314e9b
- Reviews: review-1.md PASS
- Cost: worker $1.33, reviews $0.65; review rounds 1

## What went in

- packages/dokploy/src/dokploy-api.ts: hides every place a sent value stands in Dokploy's error, whatever the values' order or overlap, and the API key with them on a write that hides values.
- packages/dokploy/src/dokploy-env.ts: passes the hidden values unsorted and unfiltered, since `call` handles both.
- packages/dokploy/test/dokploy-setup.test.ts: one test with rows for both orders of the ticket's values, overlap, a shared space, self-overlap, a value inside the API key and a value at the start of the line.
- packages/dokploy/docs/commands/dokploy.md: says that values in, across or against each other show as one `[hidden]`, and that the key shows as `[hidden]` in the error of a write that hides values.
- spec/features/AR0871-dokploy-can-show-the-end-of-an-env-value-in-an-error-line-when-a-shorter-value/findings.md: F1, only values quoted as sent are hidden.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2377/2450 passed.

## Left open

- Deferred (client summary): F1. dokploy hides a sent env value only where Dokploy quotes it as it was sent
