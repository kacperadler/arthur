# AR0825 - Outcome

- Merged: 2026-12-23, `b3ee8116`
- Branch: arthur/2026-12-23-worker-6fe09877
- Reviews: none
- Cost: worker $3.08, reviews $0.00; review rounds 0

## What went in

- docs/setup.md: step 9 gains the optional one-year `CLAUDE_CODE_OAUTH_TOKEN` login for `claude -p` in jobs; step 8 keeps the other lines of `~/.config/arthur.env` and shows only the `PATH` line.
- docs/deploy.md: the threat model says why a sandboxed job writes nothing under `~/.claude`, and that the long-lived token reaches jobs, their tool calls and the coordinator, and is not redacted.
- packages/core/docs/commands/spawn.md: "The sandbox" says a job's `claude` cannot refresh the login under `~/.claude` and points to the token setup.
- spec/features/AR0825-claude-p-inside-a-job-fails-with-an-expired-oauth-token-since-the-job-cannot/findings.md: new, F1, the token is not redacted from logs and messages.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2199/2272 passed.

## Left open

- Deferred (client summary): F1. The long-lived Claude token is not named out of logs and messages
