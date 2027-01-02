# AR0914 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A plan question asked without `--budget` leaves its ticket with no approved budget

- Kind: security
- Found by: 2027-01-01-worker-6cdd2d9c (worker), 2027-01-01
- Where: `packages/orchestration/src/decision-writes.ts:24`
- What: `arthur decision ask --kind plan --ticket <id>` without `--budget` is accepted, as before AR0914, and the owner's approval of it records no budget, so an agent may start that ticket's worker at any. The role lines name `--budget <usd>`, and nothing checks it. `packages/orchestration/test/approved-budget.test.ts` holds it ("approved with no budget").
- Suggestion: refuse a plan question on a ticket without `--budget` from an agent's session; tickets approved before stay as they are.
- Status: deferred (client summary)

## F2. two refusals name a plan question without `--budget`

- Kind: fix
- Found by: 2027-01-02-review-64909631 (review), 2027-01-02
- Where: `packages/orchestration/src/decision-use.ts:40`
- What: Adds to F1: this line and `plans.ts:113` print `arthur decision ask --kind plan ...` with no `--budget`, as does `packages/core/docs/commands/ticket.md:9`. An agent that copies them gets an approval that records no limit.
- Status: deferred (client summary)

## F3. a `Ticket:` path with `..` is read as the first ticket it names

- Kind: fix
- Found by: 2027-01-02-review-64909631 (review), 2027-01-02
- Where: `packages/orchestration/src/plans.ts:155`
- What: `spec/features/SH0002-logo/../SH0001-cart/ticket.md` matches SH0002, so SH0001's approved budget is not applied. The pattern is older than this branch, and the docs call these checks a guard against a slip, not a boundary.
- Status: deferred (client summary)
