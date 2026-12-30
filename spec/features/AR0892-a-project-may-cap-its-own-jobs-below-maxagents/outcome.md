# AR0892 - Outcome

- Merged: 2026-12-30, `33ae9f9c`
- Branch: arthur/2026-12-30-worker-da7f8c41
- Reviews: review-1.md PASS
- Cost: worker $5.23, reviews $1.57; review rounds 1

## What went in

- `arthur.config.example.ts`: shows a project's own `maxAgents` in the Arthur project file example and explains it in the comments.
- `packages/core/docs/commands/spawn.md`: lists the refusals at the global cap and at a project's own.
- `packages/orchestration/docs/commands/coordinator.md`: describes the project cap in the option's line, its own bullet, the load refusal and the `### Slots` line.
- `packages/orchestration/docs/orchestration.md`: says in the `maxAgents` option line that a project's file may cap its own jobs.
- `packages/orchestration/src/context.ts`: ends a project agent's `### Slots` line with its project's own cap in use, when set.
- `packages/orchestration/src/orchestration-options.ts`: shares one `maxAgents` check between the option and the project file, and mentions the project cap in the option table.
- `packages/orchestration/src/orchestration.ts`: lets `orchestration.project(...)` take `maxAgents`, alone or beside `chat`.
- `packages/orchestration/src/sessions.ts`: checks `maxAgents` in a project's piece at load and holds the piece's type.
- `packages/orchestration/src/spawn-rules.ts`: refuses a spawn or continue at the project's own cap, after the global one.
- `packages/orchestration/test/context.test.ts`: tests the `### Slots` line with a project cap.
- `packages/orchestration/test/options.test.ts`: tests that the option table's `maxAgents` line mentions the project cap.
- `packages/orchestration/test/project-agents.test.ts`: expects the new wrong-shape message.
- `packages/orchestration/test/project-cap.test.ts`: tests the project cap, its edge cases and its load refusals.
- `packages/orchestration/test/role-agents.test.ts`: expects the new wrong-shape message.
- `spec/roadmap.md`: notes the project cap under entries 26, 85 and 87.
- `test/hand-back-cap.test.ts`: tests that a hand-back refused at a project's cap starts once a job of that project ends.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2518/2591 passed.

## Left open

- Findings: none; no findings.md on this ticket.
