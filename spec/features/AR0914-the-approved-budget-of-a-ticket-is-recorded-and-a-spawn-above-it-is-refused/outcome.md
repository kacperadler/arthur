# AR0914 - Outcome

- Merged: 2027-01-02, `d367a7db`
- Branch: arthur/2027-01-01-worker-6cdd2d9c
- Reviews: review-1.md PASS
- Cost: worker $8.23, reviews $1.97; review rounds 1

## What went in

- packages/core/docs/commands/spawn.md: lists the refusal of a worker above its ticket's approved budget
- packages/delivery/docs/commands/review.md: says the approved budget does not hold back the hand-back's continue, only an agent's own
- packages/manage/roles/coordinator/audit-ended.md: the plan question for an audit's ticket passes `--budget <usd>`
- packages/manage/roles/coordinator/retro-ended.md: the plan question for a retro's ticket passes `--budget <usd>`
- packages/orchestration/docs/commands/coordinator.md: describes the limit, its message, and who is held to it
- packages/orchestration/docs/commands/decision.md: documents `--budget`, raises and `No limit`, joined with AR0922's text on Dokploy writes
- packages/orchestration/docs/commands/decisions.md: says one plan question printed whole shows its budget
- packages/orchestration/docs/commands/plan.md: the plan's approval question passes `--budget <usd>`
- packages/orchestration/docs/commands/silent.md: from AR0922, an outside question covers a write to Meta or Dokploy
- packages/orchestration/roles/coordinator.md: records the budget with the question; from AR0922, each Dokploy write takes `--decision <id>`
- packages/orchestration/roles/coordinator/plan-ended.md: the plan's question names and records the worker's budget
- packages/orchestration/roles/project.md: records the budget with the question, for project agents
- packages/orchestration/src/decision-commands.ts: takes `--budget` on `ask`, only with `--kind plan`
- packages/orchestration/src/decision-log.ts: holds `budgetUsd` on an ask and refuses a broken one
- packages/orchestration/src/decision-use.ts: from AR0922, the ask it names carries `--project`, and the outside refusal is worded for any write
- packages/orchestration/src/decision-views.ts: prints the recorded budget of a question
- packages/orchestration/src/decision-writes.ts: checks and records the budget, and names it in the owner's notice
- packages/orchestration/src/plans.ts: works out a ticket's approved budget from the log, raises included, and the refusal above it
- packages/orchestration/src/spawn-rules.ts: applies that refusal in agents' sessions and to workers `arthur run` starts
- packages/orchestration/test/approved-budget.test.ts: new tests for recording, limits, raises, sessions, the terminal and schedule entries
- packages/orchestration/test/decision-use.test.ts: expects the new usage line; from AR0922, the new outside wording and a Dokploy key
- packages/orchestration/test/decisions.test.ts: expects the new usage line
- packages/schedule/docs/commands/schedule.md: says an entry's worker is held to the approved budget
- spec/features/AR0914-the-approved-budget-of-a-ticket-is-recorded-and-a-spawn-above-it-is-refused/findings.md: new, with F1
- spec/roadmap.md: entry 26 names AR0914; from AR0922, the Dokploy writes that need a decision
- test/hand-back-refusals.test.ts: tests that the hand-back goes above the approved budget and an agent's continue does not
- test/structure.test.ts: orchestration's line budget is 4100, dokploy's 950 (AR0922)
- README.md: AR0922's change, as on its branch
- arthur.config.example.ts: AR0922's change, as on its branch
- docs/plugin-api.md: AR0922's change, as on its branch
- docs/setup.md: AR0922's change, as on its branch
- packages/dokploy/docs/commands/dokploy.md: AR0922's change, as on its branch
- packages/dokploy/docs/dokploy.md: AR0922's change, as on its branch
- packages/dokploy/src/dokploy-api.ts: from AR0922, asks for the owner's decision before a write's first request
- packages/dokploy/src/dokploy-args.ts: from AR0922, takes `--decision` on writes and tells reads from writes
- packages/dokploy/src/dokploy-command.ts: AR0922's change, as on its branch
- packages/dokploy/src/dokploy-decision.ts: from AR0922, the new check of the owner's decision for a write
- packages/dokploy/src/dokploy.ts: AR0922's change, as on its branch
- packages/dokploy/test/dokploy-decision.test.ts: from AR0922, new tests of that check
- packages/dokploy/test/dokploy.test.ts: AR0922's change, as on its branch
- packages/marketing-meta/test/meta-writes.test.ts: AR0922's change, as on its branch
- packages/uptime/docs/uptime.md: AR0922's change, as on its branch
- packages/uptime/roles/coordinator/site-down.md: AR0922's change, as on its branch

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2804/2877 passed.

## Left open

- Deferred (client summary): F1. A plan question asked without `--budget` leaves its ticket with no approved budget
- Deferred (client summary): F2. two refusals name a plan question without `--budget`
- Deferred (client summary): F3. a `Ticket:` path with `..` is read as the first ticket it names
