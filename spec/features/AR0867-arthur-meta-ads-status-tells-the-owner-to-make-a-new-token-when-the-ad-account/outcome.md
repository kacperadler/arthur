# AR0867 - Outcome

- Merged: 2026-12-26, `8c7f4f59`
- Branch: arthur/2026-12-26-worker-e2b72b6c
- Reviews: none
- Cost: worker $0.98, reviews $0.00; review rounds 0

## What went in

- packages/marketing-meta/src/meta-ads.ts: `ads status` and the doctor both name the MANAGE task assignment in Business Settings when the prepaid funds read is refused for a permission.
- packages/marketing-meta/test/meta-ads.test.ts: the `ads status` row for refused funds expects the Business Settings step, not a new token.
- packages/marketing-meta/docs/commands/meta.md: says `ads status` prints that step for a refused permission, and the doctor shows the same words.
- packages/marketing-meta/docs/marketing-meta.md: the spending limit step of the ads setup gives the `ads status` line and says the doctor shows the same words.
- spec/features/AR0867-arthur-meta-ads-status-tells-the-owner-to-make-a-new-token-when-the-ad-account/findings.md: new file with F1, open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2392/2465 passed.

## Left open

- Deferred (client summary): F1. A long refusal of the prepaid funds leaves a cut piece of the token advice before the Business Settings step
