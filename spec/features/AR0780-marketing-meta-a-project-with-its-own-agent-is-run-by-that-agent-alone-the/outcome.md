# AR0780 - Outcome

- Merged: 2026-12-14, `efdabb29`
- Branch: arthur/2026-12-14-worker-d4860338
- Reviews: review-1.md PASS
- Cost: worker $12.65, reviews $0.63; review rounds 1

## What went in

- `packages/marketing-meta/src/meta-command.ts`: refuses a non-agent session for a project an `orchestration.sessions` entry names, before any Meta request; header comment states the rule.
- `packages/marketing-meta/test/meta-command.test.ts`: `load` takes a `sessions` answer and exposes the registered command; tests covering the coordinator refused (read, draft, write; Graph saw nothing), both agent forms passing, another project's agent still refused, a project without an agent and the owner's shell still passing, and `meta` registered without `inJob`.
- `packages/marketing-meta/docs/commands/meta.md`: "Who may run it" states the own-agent rule and its exact refusal line.
- `packages/marketing-meta/docs/marketing-meta.md`: one paragraph saying who may run `arthur meta`, pointing at the command's page.
- `packages/orchestration/roles/coordinator.md`: the coordinator's `arthur meta` line now limits it to projects without their own agent.
- `docs/plugin-api.md`: marketing-meta added as a consumer in the `orchestration.sessions` row.
- `spec/roadmap.md`: entry 122's "Who may run them" clause updated to the AR0780 rule.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1980/2052 passed.

## Left open

- Deferred (client summary): F1. the coordinator can get past the refusal by changing one environment variable
