# AR0888 - Outcome

- Merged: 2026-12-29, `c34405c8`
- Branch: arthur/2026-12-29-worker-e13bbebd
- Reviews: review-1.md PASS
- Cost: worker $7.70, reviews $1.40; review rounds 1

## What went in

- arthur.config.example.ts: the schedule comment says who gets an action's message, with an example entry for a role agent
- docs/plugin-api.md: the `coordinator-message` row takes `agent`, an AR0888 entry, and the `orchestration.sessions` and `schedule.message` rows name the new use
- packages/orchestration/docs/commands/coordinator.md: says which session gets a `coordinator-message` that names a project or a role agent
- packages/orchestration/src/inbox.ts: passes the message's `agent` to the routing
- packages/orchestration/src/owners.ts: `ownerOf` picks the job's owner, then the role agent named, then the lead, then the coordinator
- packages/orchestration/test/job-owners.test.ts: a job's owner comes before the role agent named, which comes before the lead
- packages/orchestration/test/project-routing.test.ts: coordinator, lead and role agent routing, with the removed-session cases
- packages/schedule/docs/commands/schedule.md: the new keys, flags, refusals, `list` form and where each message goes
- packages/schedule/docs/schedule.md: the plugin page names the new action keys
- packages/schedule/src/entry.ts: an action's type takes `project` and `agent`
- packages/schedule/src/schedule-command.ts: `add` takes `--project` and `--agent` for a message and refuses one no session would get; `list` names the target
- packages/schedule/src/schedule-options.ts: checks the two keys and refuses `agent` without `project`
- packages/schedule/src/sweep.ts: emits the entry's project and agent, and the project of a job that did not start
- packages/schedule/test/registered.test.ts: `add` and `list` with a project and a role agent, and every refusal
- packages/schedule/test/schedule.test.ts: what the sweep emits, the option checks and the option texts
- spec/features/AR0888-a-schedule-entry-wakes-only-the-coordinator-so-a-project-agent-gets-its/findings.md: F1 to F3
- spec/roadmap.md: entry 39 says an action may name a project and a role agent

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2499/2572 passed on the second run; the first failed, 2498/2572 passed.

## Left open

- Deferred (client summary): F1. In a project agent's session arthur schedule lists nothing: its own project counts as --project
- Deferred (client summary): F2. The vision says a schedule action is a message to the coordinator only
- Deferred (client summary): F3. The coordinator's role does not say that a schedule entry can name a project's agent
