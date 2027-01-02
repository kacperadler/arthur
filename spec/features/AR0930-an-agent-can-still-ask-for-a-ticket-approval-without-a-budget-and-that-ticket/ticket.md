# AR0930 - An agent can still ask for a ticket approval without a budget, and that ticket then has no limit

```json
{
  "id": "AR0930",
  "title": "An agent can still ask for a ticket approval without a budget, and that ticket then has no limit",
  "date": "2027-01-02"
}
```

## Description

When an agent asks the owner to approve a ticket, it has to name the budget. Today it may leave it out, and the limit AR0914 brought then does not hold for that ticket.

## Goal

AR0914 refuses an agent's worker above the budget the owner approved, but only when the approval question recorded one. `arthur decision ask --kind plan --ticket <id>` without `--budget` is still accepted (`packages/orchestration/src/decision-writes.ts:24`, F1 of AR0914), so an agent may then start that ticket's worker at any budget. Only the role files tell agents to pass it, and two of Arthur's own texts name the command without it: the refusals at `packages/orchestration/src/decision-use.ts:40` and `packages/orchestration/src/plans.ts:113` (AR0914's review).

- Kind: security

## Done means

- From an agent's session (the coordinator's, a project agent's, a role agent's), `arthur decision ask --kind plan --ticket <id>` without `--budget` is refused, nothing recorded, and the refusal names `--budget <usd>` and `arthur stats budget`. With it the question is recorded as before. A test per kind of session.
- The owner's own terminal is not held to it, and a ticket approved before with no recorded budget still starts; a test for each.
- Every refusal and help page that names `arthur decision ask --kind plan` for a ticket names `--budget <usd>` with it.
- A `Ticket:` path with `..` in it does not escape the approved budget of the ticket it leads to; a test holds it (AR0914's review, `packages/orchestration/src/plans.ts:155`).
- The eval scenarios whose turn asks for a ticket's approval still describe a right turn: their expectations accept the command with `--budget`.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/src/decision-writes.ts`, `decision-use.ts`, `plans.ts`: the refusal, the texts, the path.
- `packages/orchestration/docs/commands/decision.md`, `packages/core/docs/commands/ticket.md`: what the command asks for.
- `packages/manage/evals/`: only where an expectation would fail a right turn.
- Tests.

Out:
- The role files: they already name `--budget` (AR0914).
- A limit on all workers of a ticket together: the approved budget is per worker.

## Decisions

- 2027-01-02: Source: F1 of AR0914, and two notes of its review (2027-01-02-review-64909631).
- 2027-01-02: Ticket approved by the owner: AR0930, an approval question of an agent must name the budget, budget $8.64; the owner: "AR-D1046 1, AR-D1047 1" (AR-D1047)
- 2027-01-02: The line budget of `orchestration` goes from 4100 to 4150: the package counted 4098 lines before this ticket and 4108 with the new refusal.
