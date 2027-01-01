# AR0911 - Effort per role and per kind of ticket

```json
{
  "id": "AR0911",
  "title": "Effort per role and per kind of ticket",
  "date": "2026-12-30"
}
```

## Description

The config names the thinking level of each role, and for workers also by the kind of ticket. A ticket can ask for high itself.

## Goal

The levels hold by config and not by a rule only the coordinator's prompt holds. The plan's section "Effort" gives the table and binds this ticket. This is T5 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: feat

## Done means

- `thinkingByKind` in orchestration's worker role gives the level by the ticket's `- Kind:`; a `Plan: yes` ticket and a `security` ticket get high; `--thinking` on a spawn still wins.
- A ticket that touches money, data isolation between customers, or messages sent to customers gets high whatever its kind: a line in the ticket says so (`- Effort: high` under its Goal), and it stays out of the medium and high split.
- The split of 40 tickets by even and odd number can be read back: the job record names the level, and `arthur stats` can group by it or the plan's comparison can be made from the records.
- `arthur roles` shows the levels; a level omp does not know is refused by `arthur config check`.
- Tests for role, kind, `Effort` line, flag and a ticket without a kind.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/core/src/jobs.ts`, `packages/core/src/roles.ts`, `packages/orchestration/src/spawn-rules.ts`, `packages/orchestration/src/orchestration-options.ts`, `arthur.config.example.ts`, `docs/plugin-api.md`, their tests.
- `test/structure.test.ts`: the raises the plan expects.

Out:
- The owner's config: the coordinator sets it once this is live.

## Decisions

- 2026-12-30: Source: T5 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: The owner (AR-D1010): "Workers use high effort, whatever the ticket kind, when the ticket touches money, data isolation between customers, or messages sent to customers. Keep these out of the medium/high split."
- 2026-12-31: Ticket approved by the owner: AR0911, effort per role and per kind of ticket, budget $16.60; the owner: "AR-D1014 1" (AR-D1014)
- 2026-12-31: Line budget of `orchestration` 3900 to 3950, as the plan expected; no file moved into yellow or red.
- 2026-12-31: Line budget of `core` 7900 to 7950: AR0912 had raised it to 7900, and the two branches together need 7906 lines.
- 2027-01-01: AR0911 gets up to $6 more, with a fresh worker that takes over the branch; the owner: "AR-D1032 1, AR-D1033 1" (AR-D1033)
