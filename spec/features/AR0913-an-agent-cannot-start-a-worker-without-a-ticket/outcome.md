# AR0913 - Outcome

- Merged: 2027-01-01, `9c8e4a32`
- Branch: arthur/2027-01-01-worker-03ea2a74
- Reviews: review-1.md PASS
- Cost: worker $5.61, reviews $1.67; review rounds 1

## What went in

- packages/core/docs/commands/spawn.md: lists the new refusal among those of `arthur spawn`.
- packages/orchestration/docs/commands/coordinator.md: describes the rule, whom it holds and what it does not check, a schedule entry's job included.
- packages/orchestration/roles/coordinator.md: says every change a worker makes gets a ticket, a one-line fix too.
- packages/orchestration/roles/project.md: says the same for a project's agents.
- packages/orchestration/src/spawn-rules.ts: refuses a worker on no ticket from any agent's session.
- packages/orchestration/test/process-session.test.ts: tests the refusal from an agent's eval kernel, where the session is known only by its parent processes.
- packages/orchestration/test/project-agents.test.ts: its two spawns from agent sessions now use a read-only kind, since a worker without a ticket is refused there.
- packages/orchestration/test/ticketless-worker.test.ts: tests each session type, a removed agent's, and the owner's terminal.
- spec/features/AR0913-an-agent-cannot-start-a-worker-without-a-ticket/findings.md: holds F1, the way round through a schedule entry.
- spec/roadmap.md: entry 26 names the new rule.
- test/structure.test.ts: the line budget of `orchestration` is 4000.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2717/2790 passed.

## Left open

- Deferred (client summary): F1. An agent can start a worker on no ticket through a schedule entry
