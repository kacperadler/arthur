# AR0834 - umami T2: arthur umami stats, date ranges in the configured time zone, and who may run it

```json
{
  "id": "AR0834",
  "title": "umami T2: arthur umami stats, date ranges in the configured time zone, and who may run it",
  "date": "2026-12-20"
}
```

## Description

T2 of the umami plugin's plan (AR0831): `arthur umami stats` with its ranges (`--days`, `--from`, `--to`, `--compare prev|yoy`), days read in `core.timeZone`, the actor rule (the owner and the coordinator any project, a project agent or role agent only its own), the `coordinator.context` line, and one line each in the coordinator and project roles.

## Goal

T2 of the plan the owner approved, `spec/features/AR0831-plan-an-umami-plugin-that-reads-the-owner-self-hosted-umami-analytics-and-gives/plan.md` at ca44c84b (AR-D888): its "Tickets, in order" entry T2, its Approach and its Risks are this ticket's. The plan's recommendations hold: a view-only Umami user's API key, named instances, Monday-only report, DROP at -30% with 50 visitors, never in jobs, first line budget 650.

- Kind: feat

## Done means

- `stats` prints visitors, visits, pageviews, bounce rate and average visit length, each with its change against the comparison period; zero visits divides by nothing.
- Ranges: default the last 7 whole days to yesterday; refused when `--from` is after `--to`, in the future, over 366 days or malformed; the DST days 2026-03-29 and 2026-10-25 in Europe/Warsaw give whole local days.
- Each actor tested: owner, coordinator on any project, an agent on its own and on another project, a role agent; a project without a piece is refused naming its project file.
- Tests against the fake host and the fake Umami of T1.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/umami/src/umami-range.ts` (new), `src/umami-command.ts`, `src/umami.ts`, `packages/orchestration/roles/coordinator.md`, `packages/orchestration/roles/project.md`, the tests and both doc pages.

Out:
- The other parts of the plan: each is its own ticket, in order.
- Any write to Umami.

## Decisions

- 2026-12-20: Source: T2 of the AR0831 plan (plan.md at ca44c84b), approved by the owner (AR-D888).
- 2026-12-21: Ticket approved by the owner: AR0834, umami T2 of the AR0831 plan, budget $16.60; the owner: "AR-D890 approve" (AR-D890)
- 2026-12-23: The project agents read the public landing page website in Umami; the owner: "AR-D914 landing" (AR-D914)
