# AR0902 - Outcome

- Merged: 2026-12-30, `433c610e`
- Branch: arthur/2026-12-30-worker-f0ddcea8
- Reviews: none
- Cost: worker $0.93, reviews $0.00; review rounds 0

## What went in

- packages/core/test/events.test.ts: the test of two processes appending at once starts both writers on one signal, sent once each has said it is ready, instead of at a set time; a writer that exits before it is ready fails the test by name.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2518/2591 passed.

## Left open

- Findings: none; no findings.md on this ticket.
