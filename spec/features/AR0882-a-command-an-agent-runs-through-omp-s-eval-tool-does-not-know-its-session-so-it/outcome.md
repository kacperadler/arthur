# AR0882 - Outcome

- Merged: 2026-12-28, `887d9702`
- Branch: arthur/2026-12-28-worker-5c7c4809
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $8.41, reviews $2.92; review rounds 2

## What went in

- docs/plugin-api.md: "Who acted" says how a session is known; adds the `actor.project` row and the AR0882 change entry.
- packages/core/docs/commands/help.md: says an agent's command takes its project when neither `--project` nor `ARTHUR_PROJECT` names one.
- packages/core/docs/commands/send.md: points to how the session is known.
- packages/core/src/cli.ts: defaults the project from `actor.project` when nothing else names one.
- packages/core/src/host.ts: exposes `ownProject`, the `actor.project` answer.
- packages/core/test/cli.test.ts: tests the default project's order of precedence, refusal of an unknown one and logging.
- packages/orchestration/docs/commands/coordinator.md: new section "Which session a command runs in", with what happens when `ps` is missing or fails; start times are in UTC.
- packages/orchestration/src/actor.ts: comment points to `sessionOf`.
- packages/orchestration/src/context.ts: reads an agent's start time as UTC.
- packages/orchestration/src/coordinator.ts: exports `ps` with a pinned locale and zone, which `startTime` uses.
- packages/orchestration/src/orchestration.ts: provides `actor.project`.
- packages/orchestration/src/sessions.ts: `sessionOf` falls back to the parent processes and their pid files.
- packages/orchestration/test/context.test.ts: tests "up since" with a start time read in another zone.
- packages/orchestration/test/process-session.test.ts: new real process-tree tests for the eval-kernel case, and one pinning the home a job scope is looked up in.
- packages/orchestration/test/project-agents.test.ts: writes pid files with `startTime`.
- packages/session/docs/commands/restart.md: says an agent's `arthur restart` restarts its own session, from any tool.
- packages/session/docs/session.md: same rule in the project agents summary.
- packages/session/src/restart-command.ts: takes the asking session from `actor`.
- packages/session/test/sessions.test.ts: tests restart through `actor` instead of the variable.
- spec/features/AR0882-a-command-an-agent-runs-through-omp-s-eval-tool-does-not-know-its-session-so-it/findings.md: new, with F1.
- test/structure.test.ts: the orchestration line budget is 3900.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2493/2566 passed.

## Left open

- Deferred (client summary): F1. The eval kernel also lacks ARTHUR_JOB and ARTHUR_EVAL, which other refusals read
