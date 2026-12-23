# AR0841 - Outcome

- Merged: 2026-12-23, `9012501c`
- Branch: arthur/2026-12-23-worker-28709be4
- Reviews: review-1.md PASS
- Cost: worker $1.23, reviews $1.38; review rounds 1

## What went in

- packages/marketing-meta/src/meta-ads.ts: the doctor's ad account line is `missing:` when a prepaid account's funds are unreadable or unknown, names the MANAGE task assignment for a refused permission, and its `without it:` text covers each cause.
- packages/marketing-meta/src/graph-api.ts: a permission refusal (error 10 or 200-299, not 270) carries `cause: "denied"`, with the same message.
- packages/marketing-meta/test/meta-ads.test.ts: tests the doctor line for refused funds (with a long Meta message too), other read failures and a missing or blank display string.
- packages/marketing-meta/docs/marketing-meta.md: says what the doctor shows for unread prepaid funds, and that a prepaid account's system user also needs the MANAGE task.
- packages/marketing-meta/docs/commands/meta.md: says how the doctor's account line differs from `ads status` when the funds are not read.
- test/structure.test.ts: `marketing-meta`'s line budget is 2048.
- spec/features/AR0841-the-doctor-says-ok-while-a-prepaid-ad-account-funds-cannot-be-read/findings.md: new, with F1.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2199/2272 passed.

## Left open

- Deferred (client summary): F1. `ads status` still tells the owner to make a new token for a missing MANAGE task
