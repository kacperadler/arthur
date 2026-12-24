# AR0836 - umami T4: arthur umami report and a Monday traffic section in the morning report

```json
{
  "id": "AR0836",
  "title": "umami T4: arthur umami report and a Monday traffic section in the morning report",
  "date": "2026-12-20"
}
```

## Description

T4 of the umami plugin's plan (AR0831): `arthur umami report`: one line per project comparing the last whole week with the week before, `DROP` at -30% or worse with at least 50 visitors the week before, `NO DATA` when the week had none after one that had some; the morning report's seventh section, Traffic, on Mondays only; the vision row, README and config example.

## Goal

T4 of the plan the owner approved, `spec/features/AR0831-plan-an-umami-plugin-that-reads-the-owner-self-hosted-umami-analytics-and-gives/plan.md` at ca44c84b (AR-D888): its "Tickets, in order" entry T4, its Approach and its Risks are this ticket's. The plan's recommendations hold: a view-only Umami user's API key, named instances, Monday-only report, DROP at -30% with 50 visitors, never in jobs, first line budget 650.

- Kind: feat

## Done means

- Changes of exactly -30% and -29%, 49 and 50 visitors the week before, `NO DATA`, a project whose calls fail (its own line, the rest printed), an agent seeing only its own line, the week boundary on a Monday in `core.timeZone`.
- The morning report procedure gets section 7, left out on other days and when `umami` is not loaded; its eval stubs `^arthur umami` so it does not depend on the weekday.
- `spec/vision.md` gets an umami row in the plugin table, `README.md` a Features line, `arthur.config.example.ts` an example with a made-up url.
- Tests against the fake host and the fake Umami.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/umami/src/umami-report.ts` (new), `packages/orchestration/roles/coordinator/morning-report.md`, `packages/orchestration/docs/commands/coordinator.md`, `packages/orchestration/evals/morning-report/scenario.json`, `spec/vision.md`, `README.md`, `arthur.config.example.ts`.

Out:
- The other parts of the plan: each is its own ticket, in order.
- Any write to Umami.

## Decisions

- 2026-12-20: Source: T4 of the AR0831 plan (plan.md at ca44c84b), approved by the owner (AR-D888).
- 2026-12-21: Ticket approved by the owner: AR0836, umami T4 of the AR0831 plan, budget $16.60; the owner: "AR-D892 approve" (AR-D892)
- 2026-12-24: Merge AR0836 (weekly website traffic report) into main; the owner: "AR-D925 yes" (AR-D925)
