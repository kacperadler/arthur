# AR0891 - A review tries fewer mutants than the worker did

```json
{
  "id": "AR0891",
  "title": "A review tries fewer mutants than the worker did",
  "date": "2026-12-29"
}
```

## Description

A review runs `npm run mutate` on 100 mutants after the worker already ran 100. This ticket lets a review try fewer, 30 by default, so a review costs less CPU time.

## Goal

Less repeated work per ticket. The worker's run stays the gate at min(100, all its mutants) (AR0637, AR0696). A review tries the mutants the worker did not (AR0873), so a smaller number finds fewer gaps: this is a trade of some control for time, and the owner decides it after the ticket this one waits for is measured.

- Kind: perf

## Done means

- Before the change, the ticket's plan names how many survivors the reviews found since AR0873 merged, and among them how many beyond the first 30 mutants. When those are more than a few, the ticket is dropped.
- In a review job `npm run mutate` without `--max` tries 30 mutants, after the ones the worker tried, or all that are left when fewer; a worker's run still tries 100. A test proves each.
- `arthur review` still refuses a branch whose worker ran fewer than min(100, all its mutants), and a test proves it.

## Scope

In:
- `test/mutate.ts`: the default in a review job.
- `packages/delivery/roles/reviewer.md`, `.agents/arthur/criteria/verify.md`: the number they name.

Out:
- The worker's gate in `packages/delivery/src/review-command.ts`.

## Decisions

- 2026-12-29: Source: a review of the server's load that the owner asked for.
- 2026-12-29: Ticket approved by the owner: AR0891, a review tries 30 mutants after the ones the worker tried, dropped if past reviews found more than a few gaps beyond 30, budget $42.38; the owner: "AR-D975 AR-D976 AR-D977 yes" (AR-D976)
