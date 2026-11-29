# AR0751 - Outcome

- Merged: 2026-11-29, `74b95f9a`
- Branch: arthur/2026-11-29-worker-4606ddc3
- Reviews: none
- Cost: worker $0.95, reviews $0.00; review rounds 0

## What went in

- packages/core/src/config.ts: a config without `core.jobs.timeoutMinutes` loads with a job time limit of 240 minutes
- packages/core/src/core-options.ts: the core option table gives `jobs.timeoutMinutes` a default of "240"
- packages/core/test/config.test.ts: the loaded-defaults test expects `timeoutMinutes: 240`
- packages/core/test/spawn.test.ts: `arthur spawn` with no timeout set records `timeout` 240
- packages/core/docs/core.md: the example config and the `jobs.timeoutMinutes` line say 240
- packages/core/docs/commands/spawn.md: `--timeout` falls back to `core.jobs.timeoutMinutes` (default 240)
- arthur.config.example.ts: `core.jobs.timeoutMinutes` shows 240

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1910/1982 passed.

## Left open

- Findings: none; no findings.md on this ticket.
