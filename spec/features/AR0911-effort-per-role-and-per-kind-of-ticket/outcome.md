# AR0911 - Outcome

- Merged: 2027-01-01, `73a48863`
- Branch: arthur/2027-01-01-worker-f5a13763
- Reviews: review-1.md PASS
- Cost: worker $17.93, reviews $1.53; review rounds 1

## What went in

- README.md: names the thinking level among the views of stats.
- arthur.config.example.ts: shows `thinkingByKind` on the worker and says which tickets get at least high.
- docs/plugin-api.md: records the second argument of `roles.model`, `thinkingByKind`, `JobRecord.thinking` and `ticketKinds`.
- docs/setup.md: names the thinking level among the views of stats.
- packages/core/docs/commands/roles.md: says how a worker's level depends on its ticket and how `arthur roles` shows it.
- packages/core/docs/commands/spawn.md: says a worker's level left out also comes from its ticket.
- packages/core/docs/commands/ticket.md: says which tickets get `- Effort: high`.
- packages/core/src/config.ts: exports `ticketKinds`, the kinds of the ticket template.
- packages/core/src/job-records.ts: `host.jobs.list()` gives each job's `thinking`.
- packages/core/src/jobs.ts: a spawn asks `roles.model` with the job's project and tickets.
- packages/core/src/roles-command.ts: `arthur roles` prints the levels by ticket kind after the role's own.
- packages/core/src/roles.ts: passes the project and tickets to `roles.model`, and checks and returns `thinkingByKind`.
- packages/core/templates/ticket.md: the Goal's guidance says when to add `- Effort: high`.
- packages/core/test/config.test.ts: tests that `ticketKinds` is the board's kinds.
- packages/core/test/job-records.test.ts: tests `thinking` in the job list.
- packages/core/test/roles.test.ts: tests what `roles.model` is asked, a wrong `thinkingByKind`, and the printed levels.
- packages/manage/test/health-checks.test.ts: its job record has the new `thinking` field.
- packages/orchestration/docs/commands/coordinator.md: documents the option, the order of the rules, and the refusal of every Goal bullet whose first word is Effort but the accepted form.
- packages/orchestration/docs/commands/plan.md: names the refusal of a wrong Effort line beside the plan refusals.
- packages/orchestration/docs/orchestration.md: names `thinkingByKind` and the tickets that get at least high.
- packages/orchestration/src/autopilot.ts: reads the ticket's kind with the shared `goalKind`.
- packages/orchestration/src/decision-classes.ts: reads the ticket's kind with the shared `goalKind`.
- packages/orchestration/src/orchestration-options.ts: accepts and checks `roles.worker.thinkingByKind`, with `security` at high or above.
- packages/orchestration/src/orchestration.ts: the options type has `thinkingByKind`.
- packages/orchestration/src/plans.ts: refuses a worker on any Goal bullet whose first word is Effort, or other line that opens with Effort and a `:`, a `=` or high, that is not `- Effort: high`; exports `committed` and `goalKind`.
- packages/orchestration/src/spawn-rules.ts: works out a worker's level from its tickets.
- packages/orchestration/test/context.test.ts: tests the levels in `arthur roles` and the refusal in `arthur config check`.
- packages/orchestration/test/options.test.ts: tests the option's keys, values and refusals.
- packages/orchestration/test/spawn-rules.test.ts: expects the worker's levels in the `roles.model` answer.
- packages/orchestration/test/worker-level.test.ts: tests the level by kind, Plan line, Effort line, flag, several tickets and no kind, and the refused spellings, the review's five among them, beside the prose and quotes left alone.
- packages/stats/docs/commands/stats.md: documents "By thinking level" and the level in `--ticket` lines.
- packages/stats/docs/stats.md: documents `thinking` in each run's line.
- packages/stats/src/spend-read.ts: reads each run's level, `not recorded` for turns and older lines.
- packages/stats/src/spend.ts: prints the spend by thinking level and each run's level under `--ticket`.
- packages/stats/src/stats.ts: writes the job's level into each run's line.
- packages/stats/test/spend.test.ts: tests the new section and the level in ticket lines.
- packages/stats/test/stats.test.ts: tests the level in the written and backfilled lines.
- spec/features/AR0911-effort-per-role-and-per-kind-of-ticket/findings.md: holds F1 and F2.
- spec/roadmap.md: entries 26, 109 and 111 name what this ticket added.
- test/option-tables.test.ts: expects the worker's own keys in the option table.
- test/structure.test.ts: line budgets are 7950 for core and 3950 for orchestration.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2696/2769 passed.

## Left open

- Deferred (client summary): F1. The vision names neither the worker's level by ticket kind nor the spend by thinking level
- Deferred (client summary): F2. The coordinator's and the project agent's roles do not say when a ticket gets `- Effort: high`
- Deferred (client summary): F3. a misspelled security Kind line runs below high
