# AR0786 - Outcome

- Merged: 2026-12-16, `02fc4de6`
- Branch: arthur/2026-12-14-worker-22c24a45
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $22.29, reviews $1.07; review rounds 2

## What went in

- `packages/core/src/jobs.ts`: `SpawnCheck` may return a function; the comment says it runs once every check passed, under the spawn lock.
- `packages/core/src/spawn-check.ts`: collects returned functions and runs them after all checks pass, each through `pluginStep`; a throw refuses the spawn and releases the lock.
- `packages/core/test/jobs.test.ts`: tests the deferred function runs only on a full pass, a later refusal leaves it unrun, and a throwing one refuses and frees the lock.
- `packages/core/docs/commands/spawn.md`: says the decision is spent only by the spawn that starts; a refused one leaves it unused.
- `packages/core/docs/commands/continue.md`: same for a continue.
- `packages/orchestration/src/decision-use.ts`: `refusal` validates without writing (AR0785's project check kept); `spend` writes the `used/<id>` mark, deferred for `--budget 0` spawns/continues, immediate for `decision.owner`; a mark taken meanwhile throws instead of double-spending.
- `packages/orchestration/test/decision-use.test.ts`: tests a spawn/continue refused by another plugin's check leaves the decision unused and the retry starts once (fails on main), and a mark taken during the checks refuses at the start.
- `packages/orchestration/docs/commands/decision.md`: the gate section says a `--budget 0` decision's mark waits until every check passed, replacing "refused by a later plugin's check has used it too".
- `docs/plugin-api.md`: `jobs.beforeSpawn` and `SpawnCheck` rows note the returned function; AR0786 entry under "Changes since entry 51".
- `test/structure.test.ts`: line budgets raised, core 7697 and orchestration 3350.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2011/2083 passed.

## Left open

- Deferred (client summary): F1. if more than one check returns a function and a later one throws, the earlier ones have already run, so their spend stays on a spawn that never started
- Deferred (client summary): F2. the decision is spent before the worktree and job record exist, so a failure after the checks (for example, making the worktree) still uses it up
