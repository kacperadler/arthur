# AR0786 - A spawn another plugin refuses after the budget check still spends the owner budget decision, so --budget 0 needs a new yes

```json
{
  "id": "AR0786",
  "title": "A spawn another plugin refuses after the budget check still spends the owner budget decision, so --budget 0 needs a new yes",
  "date": "2026-12-14"
}
```

## Description

`arthur spawn --budget 0 --decision <id>` runs every plugin's `beforeSpawn` check. Orchestration's check marks the owner's budget decision used as soon as it passes, even when another plugin's check (the session's restart guard, a resources refusal, a feature cap) then refuses the spawn. No job starts, and the decision is spent: the next spawn is refused as "used already", and the owner is asked the same budget question again. After this ticket a decision is spent only by a spawn or continue that starts its job.

## Goal

Evidence (2026-12-14):
- `arthur spawn --model fable --budget 0 --decision AR-D793 ...` for an approved ticket was refused `by session: restart due: ... changed Arthur's code`; no job started.
- After the restart, the same command was refused `by orchestration: AR-D793 was used already (spawn); ask the owner again`; `.arthur/orchestration/used/AR-D793` holds `spawn`, written at the refused spawn's time.
- `packages/orchestration/src/decision-use.ts:22` passes the budget check with `use: "spawn"`, and `refusal()` writes `used/<id>` (`decision-use.ts:60-63`) before the core knows whether every other `beforeSpawn` check passes (`packages/session/src/restart-guard.ts:69`).

- Kind: fix

## Done means

- A `--budget 0` spawn or continue refused by any other check (a test with a fake plugin whose `beforeSpawn` refuses after orchestration's) leaves the decision unused: the same command with the same `--decision` starts the job once the refusal is gone. A test that fails on main.
- A spawn that starts its job still spends the decision once; a second spawn with it is refused, as today. A test.
- `arthur spawn --help` / `arthur decision --help` say a decision is spent by the spawn that starts.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/orchestration/src/decision-use.ts` (and where the core runs the `beforeSpawn` checks, if the mark must move after them: `packages/core/src/`).
- Their tests and docs pages.

Out:
- Merge and planned decisions: their use already passes again for the same merge or move.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0786, a refused spawn spends no budget decision, budget $9.69; the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D808)
- 2026-12-14: AR0786 total budget raised to $14: it commits the line budget raise, runs check, test and mutate on its tip and goes to review; the owner: "AR-D813 1, AR-D814 1" (AR-D814)
- 2026-12-16: AR0786 total budget raised to $18: it merges main in, resolves the decision-use.ts conflict, reruns the checks and goes to a re-review; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D824)
- 2026-12-16: AR0786 total budget raised to $24: it resolves the decision-use.ts conflict, commits the merge, reruns the checks and goes to a re-review; the owner: "AR-D836 1, AR-D835 1, AR-D834 1" (AR-D835)
