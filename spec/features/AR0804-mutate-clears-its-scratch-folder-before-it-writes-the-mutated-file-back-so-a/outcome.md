# AR0804 - Outcome

- Merged: 2026-12-17, `578bf9e7`
- Branch: arthur/2026-12-17-worker-bf6e0a4f
- Reviews: none
- Cost: worker $0.70, reviews $0.00; review rounds 0

## What went in

- test/mutate.ts: on exit, writes the kept file back before stopping the test group and clearing the scratch folder, so a SIGKILL during a long clear leaves the tree whole.
- test/mutate.test.ts: a test that hangs the clear with a fake `chmod` on `PATH`, sends SIGTERM and then SIGKILL, and checks the file holds its original bytes at both points.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2113/2186 passed.

## Left open

- Findings: none; no findings.md on this ticket.
