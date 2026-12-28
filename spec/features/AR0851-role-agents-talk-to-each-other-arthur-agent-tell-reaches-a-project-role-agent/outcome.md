# AR0851 - Outcome

- Merged: 2026-12-28, `7d7a0c90`
- Branch: arthur/2026-12-26-worker-4096139f
- Reviews: review-1.md PASS
- Cost: worker $3.62, reviews $1.09; review rounds 1

## What went in

- README.md: the orchestration line says any session can tell another, role agents too, with a hop limit.
- docs/plugin-api.md: `agent-told` lists `hop` and `chain` and may target a role agent; a change note for AR0851.
- packages/activity/docs/activity.md: the `agent-told` row.
- packages/activity/src/activity-line.ts: logs `agent-told` as `to <session>, hop <n>: <text>`.
- packages/activity/test/activity-line.test.ts: a row for `agent-told`; 24 logged events.
- packages/orchestration/docs/commands/agent.md: role agent targets, the notice, the hop limit and the refusals.
- packages/orchestration/docs/commands/coordinator.md: role agents can be told, with the hop limit.
- packages/orchestration/docs/orchestration.md: says `tell` works between sessions, with the limit and the notice.
- packages/orchestration/roles/coordinator.md: how to tell a role agent, and to ask the owner when the limit refuses.
- packages/orchestration/roles/project.md: agents tell each other directly, at most 4 in a row.
- packages/orchestration/src/agent-command.ts: resolves role agents, refuses a fifth hop, emits `agent-told` and the notice.
- packages/orchestration/src/hops.ts: new; keeps each turn's chain in `<session folder>/inbox/chain`.
- packages/orchestration/src/inbox-extension.ts: saves the chain at each hand-over and resets it on the session plugin's `[Arthur]` prompts.
- packages/orchestration/src/inbox.ts: a queued tell keeps its chain.
- packages/orchestration/src/orchestration.ts: header comment names the limit.
- packages/orchestration/test/agent-tell.test.ts: new; the hop limit, resets, refusals, notice, removed agent and two fake agents.
- packages/orchestration/test/project-agents.test.ts: new usage line, self-refusal list and `chain` in queued tells.
- packages/orchestration/test/role-agents.test.ts: a role agent is now a valid target.
- spec/features/AR0851-role-agents-talk-to-each-other-arthur-agent-tell-reaches-a-project-role-agent/findings.md: new; F1, the vision still says "Planned".
- test/structure.test.ts: orchestration budget 3802.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2473/2546 passed.

## Left open

- Deferred (client summary): F1. The vision still calls role agents planned
- Deferred (client summary): F2. words the owner types in an attached session do not restart the hop count
