# AR0811 - A spawn that fails after its checks still uses up the owner budget decision

```json
{
  "id": "AR0811",
  "title": "A spawn that fails after its checks still uses up the owner budget decision",
  "date": "2026-12-18",
  "budget": 6
}
```

## Description

When the owner approves a job with `--budget 0`, his decision is marked used as the spawn's checks pass, before the worktree and the job record exist. A spawn that fails after that (machine offline, Git config refused, disk full) has spent his yes for nothing, and the next try asks him again. This ticket marks the decision used only once the job exists.

## Goal

AR0786 was meant to stop a spawn that never starts from spending the owner's yes; a failure after the checks still spends it.

Evidence:
- `packages/core/src/spawn-check.ts:21-28`: each check's returned function, orchestration's decision spend among them, runs inside `pass()`.
- `packages/core/src/jobs.ts:141-146`: `checks.pass(spawn)` runs, then `reach(...)` and `addWorktree(...)`, which throws on a `checkConfig` refusal or a full disk; `:158-159` removes the worktree, but the decision is already marked.
- `packages/orchestration/src/decision-use.ts:73-85`: `spend` writes `used/<id>` with `wx`; the next spawn with the same `--decision` gets `<id> was used already ...; ask the owner again`.
- `packages/core/src/jobs.ts:116` (continue) runs `checks.pass` the same way.

- Kind: fix

## Done means

- `pass()` returns the spends with its release, and `jobs.ts` runs them only once the job record exists (beside the `release()` at `:156`); a continue runs them once its record is back to `working` (`job-control.ts:137-138`).
- Core tests: a spawn whose `addWorktree` is refused, and a continue that fails after its checks, both leave the decision unspent; each fails on main.
- The `Spawn` comment at `jobs.ts:45` says when a spend runs.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/core/src/spawn-check.ts`, `jobs.ts`, `job-control.ts` and their tests.

Out:
- Several spend functions where a later one throws (AR0786 F1).

## Decisions

- 2026-12-18: Source: audit spec/quality/2026-12-18.md
- 2026-12-18: Source: F2 of AR0786
- 2026-12-18: AR0811 approved, budget $10.48; the owner: "AR-D864: approve" (AR-D864)
