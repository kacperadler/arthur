# AR0730 - Outcome

- Merged: 2026-12-27, `b0dcd9cb`
- Branch: arthur/2026-12-27-worker-0c921cc2
- Reviews: review-1.md PASS
- Cost: worker $0.26, reviews $0.40; review rounds 1

## What went in

- packages/core/roles/worker.md: lets a surviving mutant stay only when it changes no behaviour, explained in the final message; a hard-to-reach guard gets a test by another way in.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2458/2531 passed.

## Left open

- Findings: none; no findings.md on this ticket.
