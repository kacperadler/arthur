# AR0868 - Outcome

- Merged: 2026-12-25, `3fad6c2b`
- Branch: arthur/2026-12-25-worker-0bd5c6c0
- Reviews: none
- Cost: worker $1.07, reviews $0.00; review rounds 0

## What went in

- packages/discord/test/discord.test.ts: the test of the outbox's direct fallback waits until the plugin knows the server's channels before it sends to a project's channel.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2376/2449 passed.

## Left open

- Findings: none; no findings.md on this ticket.
