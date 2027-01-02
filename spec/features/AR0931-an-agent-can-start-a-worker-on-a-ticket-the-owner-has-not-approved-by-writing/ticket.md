# AR0931 - An agent can start a worker on a ticket the owner has not approved by writing its path with two dots

```json
{
  "id": "AR0931",
  "title": "An agent can start a worker on a ticket the owner has not approved by writing its path with two dots",
  "date": "2027-01-02"
}
```

## Description

A worker starts only on a ticket the owner approved. An agent can get past that check by writing the ticket's path as a detour through an approved ticket's folder.

## Goal

The core's `beforeSpawn` check reads the ticket from the path as written (`packages/core/src/board-jobs.ts:21`), not from where the path leads. With SH0001 `planned` and SH0002 `planning`, `Ticket: ./spec/features/SH0001-cart/../SH0002-logo/ticket.md` starts a worker, where `Ticket: spec/features/SH0002-logo/ticket.md` is refused; `./spec/features/SH0001-cart/../../../README.md`, a file of no ticket, starts one too (F1 of AR0930, seen in a throwaway test of its worker). A committed symlink does the same: with SH0001 approved at $3, `Ticket: spec/features/SH0002-logo/link.md`, a symlink to `../SH0001-cart/ticket.md`, started a worker at $4, past SH0001's approved budget (AR0930's review, confirmed by a test). Nobody is known to have used either.

- Kind: security

## Done means

- From an agent's session, a worker whose `Ticket:` path leads through an approved ticket's folder to another ticket is held to the status of the ticket it leads to: refused while that one is `planning`, with the message its plain path gets. The test fails on main.
- The same for a path that leads to a file of no ticket: it is treated as its plain path is, and a test holds it.
- A worker started by such a path to an approved ticket moves that ticket to in-progress, and not the one it passes through; a test holds it.
- The path is normalized in one place, `taskTickets`, which the core's checks, the board's move and the plugins read; the second reading AR0930 added in `packages/orchestration/src/plans.ts` goes, and its tests of the approved budget still pass.
- A `Ticket:` path that is a committed symlink, or passes through one, gets a worker past neither the approval nor the approved budget of the ticket it leads to: it is refused or held to that ticket; a test each, which fails on main.
- A plain path, one in backticks and one starting with `./` work as before.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/core/src/board-jobs.ts`: the path.
- `packages/orchestration/src/plans.ts`: the second reading goes.
- `packages/core/docs/commands/spawn.md`, `packages/orchestration/docs/commands/coordinator.md`: only where they say how such a path counts.
- Tests.

Out:
- The budget and approval rules themselves: only which ticket a path counts for.

## Decisions

- 2027-01-02: Source: F1 of AR0930 (2027-01-02-worker-53e26c26).
- 2027-01-02: The symlink case is in, from a note of AR0930's review (2027-01-02-review-a216b7db), which confirmed it: the same hole by another path.
