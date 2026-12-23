# AR0835 - umami T3: arthur umami metrics and pageviews

```json
{
  "id": "AR0835",
  "title": "umami T3: arthur umami metrics and pageviews",
  "date": "2026-12-20"
}
```

## Description

T3 of the umami plugin's plan (AR0831): `arthur umami metrics <type>` (top pages, referrers, countries, events and the other types the plan lists) and `arthur umami pageviews` (one line per day or month), with Umami's text treated as data: control characters removed, each value cut at 120 characters.

## Goal

T3 of the plan the owner approved, `spec/features/AR0831-plan-an-umami-plugin-that-reads-the-owner-self-hosted-umami-analytics-and-gives/plan.md` at ca44c84b (AR-D888): its "Tickets, in order" entry T3, its Approach and its Risks are this ticket's. The plan's recommendations hold: a view-only Umami user's API key, named instances, Monday-only report, DROP at -30% with 50 visitors, never in jobs, first line budget 650.

- Kind: feat

## Done means

- Every type the plan lists is accepted; `distinctId`, `query` and an unknown type are refused before any request.
- `--limit` 0, 1, 50 and 51 behave as the plan says (default 10, at most 50); a value with control characters and one over 120 characters are cleaned and cut.
- `pageviews` fills missing buckets with 0, stops at 62 lines and asks for `--unit month` past them.
- Tests against the fake host and the fake Umami.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/umami/src/umami-reads.ts` (new), its tests, `docs/commands/umami.md`.

Out:
- The other parts of the plan: each is its own ticket, in order.
- Any write to Umami.

## Decisions

- 2026-12-20: Source: T3 of the AR0831 plan (plan.md at ca44c84b), approved by the owner (AR-D888).
- 2026-12-21: Ticket approved by the owner: AR0835, umami T3 of the AR0831 plan, budget $16.60; the owner: "AR-D891 approve" (AR-D891)
- 2026-12-23: Built on 5bb72061. Beyond the Scope: the umami line of `packages/orchestration/roles/coordinator.md` and `roles/project.md` names the two new commands and what of their output is data; `umami-command.ts`, `umami-range.ts` and `umami.ts` run and share the ranges. No line budget raised (umami 572 of 650, as `test/structure.ts` counts by width).
- 2026-12-23: Merge AR0835 (arthur umami metrics and pageviews); the owner: "AR-D922 yes, merge it." (AR-D922)
