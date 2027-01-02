# AR0930 - Outcome

- Merged: 2027-01-02, `22221779`
- Branch: arthur/2027-01-02-worker-53e26c26
- Reviews: review-1.md PASS
- Cost: worker $4.84, reviews $1.38; review rounds 1

## What went in

- packages/core/docs/commands/ticket.md: names `--budget <usd>` in the plan question and in the quoted refusal
- packages/develop/test/scenarios.test.ts: the audit and retro sample turns ask with `--budget`
- packages/orchestration/docs/commands/coordinator.md: says an agent's session must give the budget, and how a `..` path counts
- packages/orchestration/docs/commands/decision.md: describes the new refusal and names `--budget <usd>` for a plan question
- packages/orchestration/docs/commands/plan.md: the quoted refusal names `--budget <usd>`
- packages/orchestration/src/decision-commands.ts: refuses an agent's plan question on a ticket without `--budget`
- packages/orchestration/src/decision-use.ts: the refusal of a move to planned names `--budget <usd>`
- packages/orchestration/src/plans.ts: reads a `Ticket:` path as written and with its `..` followed; its refusal names `--budget <usd>`
- packages/orchestration/src/sessions.ts: `inAgent` tells whether a process runs in an agent's session
- packages/orchestration/src/spawn-rules.ts: uses `inAgent`, behaviour unchanged
- packages/orchestration/test/approved-budget.test.ts: tests the refusal per kind of session, the owner's terminal and `..` paths
- packages/orchestration/test/decision-use.test.ts: expects the new refusal text
- packages/orchestration/test/plans.test.ts: expects the new refusal text, and tests a `..` path to a pre-approved ticket
- spec/features/AR0930-an-agent-can-still-ask-for-a-ticket-approval-without-a-budget-and-that-ticket/findings.md: F1, a `..` path starts a worker on an unapproved ticket
- spec/roadmap.md: entry 26 says what AR0930 adds
- test/structure.test.ts: the line budget of `orchestration` is 4150

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2810/2883 passed.

## Left open

- Deferred (client summary): F1. A `Ticket:` path with `..` starts a worker on a ticket the owner has not approved
- Deferred (client summary): F2. a committed symlink escapes the approved budget
