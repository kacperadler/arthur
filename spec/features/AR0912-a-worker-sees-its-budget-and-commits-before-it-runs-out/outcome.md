# AR0912 - Outcome

- Merged: 2026-12-31, `b7331f19`
- Branch: arthur/2026-12-31-worker-e86834f4
- Reviews: review-1.md PASS
- Cost: worker $7.81, reviews $1.41; review rounds 1

## What went in

- docs/plugin-api.md: says plugin extensions load after the core's own, and records that the fake agent asks `before_agent_start` at a `-p` run's start
- packages/core/docs/commands/spawn.md: documents the budget extension, its two messages and its one refusal, under "Limits" and in the agent's command line
- packages/core/src/budget.ts: new extension that tells a worker its budget at each run's start, tells it once to commit from 75% on, and from 90% on refuses one non-git call while tracked files are uncommitted
- packages/core/src/fake-agent.ts: asks extensions' `before_agent_start` at a `-p` run's start and keeps the messages they return; one comment is rewrapped to stay within 220 lines
- packages/core/src/wrapper.ts: loads `budget.ts` into every job after `steer.ts`
- packages/core/test/budget.test.ts: tests the thresholds, wording, refusal, git commands and jobs with no limit, and whole runs on local and on the fake machine
- packages/core/test/job-control.test.ts: expects `budget.ts` in the agent's arguments
- packages/core/test/limits.test.ts: expects `budget.ts` in the agent's arguments
- packages/core/test/testing.test.ts: tests that the fake agent asks `before_agent_start` with `-p` and not without it
- packages/core/test/wrapper.test.ts: expects `budget.ts` in the agent's arguments
- spec/roadmap.md: entry 12 names the budget messages and the one refusal
- test/structure.test.ts: raises the core's line budget from 7850 to 7900

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2663/2736 passed.

## Left open

- Findings: none; no findings.md on this ticket.
