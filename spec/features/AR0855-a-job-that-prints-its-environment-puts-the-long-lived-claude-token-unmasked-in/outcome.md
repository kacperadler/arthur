# AR0855 - Outcome

- Merged: 2026-12-23, `0c0379bb`
- Branch: arthur/2026-12-23-worker-c888ccbf
- Reviews: review-1.md PASS
- Cost: worker $2.31, reviews $1.26; review rounds 1

## What went in

- docs/deploy.md: the threat model says Arthur writes the variable's name in place of the Claude token, and that what a program or agent sends itself is not replaced.
- docs/plugin-api.md: the `secrets` row includes `CLAUDE_CODE_OAUTH_TOKEN`, with an AR0855 entry in the change list.
- packages/core/docs/commands/config.md: "Where a value never goes" includes the Claude token from the writing process's environment.
- packages/core/src/agent-stream.ts: a tool call's detail is masked before it is cut to 100 characters.
- packages/core/src/host.ts: the load's masking and `host.secrets` include the shell's Claude token.
- packages/core/src/job-stop.ts: a stray process's command line is masked before it is cut.
- packages/core/src/plugin.ts: the `secrets` comment names the Claude token.
- packages/core/src/secret-names.ts: `envFileNames` also names `CLAUDE_CODE_OAUTH_TOKEN` from the given environment.
- packages/core/src/wrapper.ts: passes its masking to the agent stream and the process-group stop.
- packages/core/test/host.test.ts: tests the token when set, empty or unset, inside a job, and through a spawned job.
- packages/core/test/job-control.test.ts: tests that a stray process's command line keeps no part of the token.
- packages/core/test/wrapper.test.ts: tests that a job printing and quoting the token leaves only the variable's name in its record and events.
- packages/orchestration/docs/commands/coordinator.md: the wake's redacted values include the Claude token.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2216/2289 passed.

## Left open

- Deferred (client summary): F1. omp's own transcript in the job record is not masked
