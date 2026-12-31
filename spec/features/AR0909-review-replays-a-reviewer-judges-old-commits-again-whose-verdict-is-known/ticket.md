# AR0909 - Review replays: a reviewer judges old commits again whose verdict is known

```json
{
  "id": "AR0909",
  "title": "Review replays: a reviewer judges old commits again whose verdict is known",
  "date": "2026-12-30"
}
```

## Description

A read-only kind of job reviews an old commit again, as a real review does, and its verdict is compared with the known one. It shows whether a change of the reviewer's prompt or effort makes it miss something.

## Goal

No eval covers the reviewer today, so nothing would show that a shorter prompt or a lower level made it worse. The ten commits are listed in the plan, section "Measuring". This is T2 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: feat

## Done means

- One command replays a review at a given commit, or the whole set, and prints per commit the expected and the given verdict, whether the known finding was named, and the cost.
- A replay moves no ticket, files no review, hands nothing back and never merges; a test holds each.
- The task names only the old commit and the ticket. A run whose transcript opens a later `review-N.md` of that ticket does not count, and says so.
- The ten commits of the plan are in the set, each with its expected result: six wrong behaviours, two missing tests, two PASS.
- A doc page describes the command.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/develop/src/review-replay.ts` (new), `packages/develop/src/develop.ts`, its doc page and test.
- `test/structure.test.ts`: `develop` to 900, as the plan expects.

Out:
- `packages/delivery/`: the real reviews and the merge gate.

## Decisions

- 2026-12-30: Source: T2 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0909, review replays of ten old commits, budget $16.60; the owner: "AR-D1012 1" (AR-D1012)
- 2026-12-31: Line budget of `develop` 769 to 950, past the plan's expected 900: the package already counted 800 lines by width, and the replay command, its set and the check that a run did not read the known answer need about 150 (worker's final message; the coordinator accepts it, the review judges it).
