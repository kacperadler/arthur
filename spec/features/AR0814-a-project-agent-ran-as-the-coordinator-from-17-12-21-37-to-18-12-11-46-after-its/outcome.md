# AR0814 - Outcome

- Merged: 2026-12-28, `053b4193`
- Branch: arthur/2026-12-28-worker-eef6d94c
- Reviews: review-1.md PASS
- Cost: worker $1.33, reviews $1.14; review rounds 1

## What went in

- packages/orchestration/src/coordinator.ts: every session, the coordinator included, starts with `--session-dir <its folder>/sessions`.
- packages/orchestration/docs/commands/coordinator.md: says where the coordinator's conversations are, that a restart goes on with its own, and what the first start after the update reads.
- packages/orchestration/test/coordinator.test.ts: expects the coordinator's `--session-dir` in its start command, fresh starts included.
- packages/orchestration/test/project-agents.test.ts: expects the coordinator's `--session-dir` beside the project agents'.
- spec/features/AR0814-a-project-agent-ran-as-the-coordinator-from-17-12-21-37-to-18-12-11-46-after-its/findings.md: F1, the owner's own `omp --continue` in Arthur's folder.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2473/2546 passed.

## Left open

- Deferred (client summary): F1. An omp the owner starts with --continue in Arthur's folder can take a session's conversation
