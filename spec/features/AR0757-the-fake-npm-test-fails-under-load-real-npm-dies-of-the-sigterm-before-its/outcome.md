# AR0757 - Outcome

- Merged: 2026-12-01, `5d755630`
- Branch: arthur/2026-12-01-worker-b732b2f7
- Reviews: none
- Cost: worker $0.77, reviews $0.00; review rounds 0

## What went in

- packages/delivery/test/fake-npm.test.ts: the SIGTERM case holds only the fake npm to handing the signal to its script (status 5, `caught`), with a comment on why the real npm is left out; the header comment notes that this case is not held against the real npm.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1911/1983 passed.

## Left open

- Findings: none; no findings.md on this ticket.
