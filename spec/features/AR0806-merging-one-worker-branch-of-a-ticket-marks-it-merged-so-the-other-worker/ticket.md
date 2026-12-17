# AR0806 - Merging one worker branch of a ticket marks it merged, so the other worker branches of the same ticket can no longer be reviewed or merged

```json
{
  "id": "AR0806",
  "title": "Merging one worker branch of a ticket marks it merged, so the other worker branches of the same ticket can no longer be reviewed or merged",
  "date": "2026-12-17"
}
```

## Description

A plan may split a ticket into parts, each built by its own worker on its own branch, all naming the same ticket. When the first of those branches merges, `arthur merge` moves the ticket to `merged`, a final status; the other branches' reviews are then refused, so their work cannot reach main without a new ticket and a new worker. After this change a ticket with worker branches still open is not stranded by the first merge.

## Goal

Seen on 2026-12-17: AR0799 had four worker branches (2026-12-16-worker-98853571, 2026-12-16-worker-f56fbad7, 2026-12-17-worker-90642595, 2026-12-17-worker-962969cf). The merge of 2026-12-17-worker-90642595 printed `AR0799 merged`; then `arthur review 2026-12-16-worker-98853571` answered `arthur review: refused by delivery: AR0799 is merged; a review is of a ticket in-progress, review or done`. The board's transitions (`arthur ticket status --help`) allow none out of `merged`. The work had to move to a new ticket, AR0805.

- Kind: fix

## Done means

- To be decided with the owner before a worker: either a merge leaves the ticket `done` (not `merged`) while another worker branch of the same ticket is not merged or dropped, and the last one's merge sets it `merged`; or the plan's parts become tickets of their own at approval. A test of the chosen rule fails on main and passes after.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- To be named once the rule is chosen (likely `packages/delivery/src/` merge and review checks, or the plan flow in `packages/orchestration/`).

Out:
- Carrying AR0799's open branches onto main: AR0805.

## Decisions

- 2026-12-17: Source: seen by the coordinator on AR0799's branches; filed for the owner's decision on the rule.
