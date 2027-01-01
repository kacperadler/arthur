# AR0927 - Outcome

- Merged: 2027-01-01, `1288887b`
- Branch: arthur/2027-01-01-worker-a01e4d55
- Reviews: review-1.md PASS
- Cost: worker $3.24, reviews $1.10; review rounds 1

## What went in

- `packages/schedule/src/schedule-command.ts`: `add` refuses an agent's worker entry whose task names no file in a ticket's folder, before the file is changed.
- `packages/schedule/test/ticketless-worker.test.ts`: tests the refusal per session type, the owner's terminal, and the approval check when an entry starts.
- `packages/schedule/docs/commands/schedule.md`: states the rule, its message, what is not checked and the removed-agent gap.
- `packages/orchestration/docs/commands/coordinator.md`: says `arthur schedule add` refuses an agent such an entry, no longer that the schedule is a way round AR0913.
- `docs/plugin-api.md`: the `actor` row lists schedule as a reader.
- `spec/roadmap.md`: entry 40 records the AR0927 extension.
- `test/structure.test.ts`: the line budget of `schedule` is 700.
- `spec/features/AR0927-an-agent-can-still-start-a-worker-without-a-ticket-through-arthur-schedule-add/findings.md`: new, holds F1 and F2.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2736/2809 passed.

## Left open

- Deferred (client summary): F1. The session of a removed agent can still schedule a worker on no ticket
- Deferred (client summary): F2. A project agent can schedule a job of another project
