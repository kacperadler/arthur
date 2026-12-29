# AR0727 - Outcome

- Merged: 2026-12-29, `33badf7c`
- Branch: arthur/2026-12-29-worker-08f139d6
- Reviews: review-1.md PASS
- Cost: worker $0.78, reviews $0.59; review rounds 1

## What went in

- `packages/orchestration/roles/coordinator.md`: the coordinator's outside-text rule reads a job's finding quoted in a ticket as data, in the same words as `every-job.md`.
- `packages/orchestration/roles/project.md`: the project agent's outside-text rule holds the same exception, word for word.
- `test/outside-text.test.ts`: asserts that both role files hold the rule once, with the exception every job's prompt has; its header comment says so.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2495/2568 passed.

## Left open

- Findings: none; no findings.md on this ticket.
