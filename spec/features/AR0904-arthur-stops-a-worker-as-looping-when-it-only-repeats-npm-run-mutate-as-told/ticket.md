# AR0904 - Arthur stops a worker as looping when it only repeats npm run mutate, as told, until every mutant ran

```json
{
  "id": "AR0904",
  "title": "Arthur stops a worker as looping when it only repeats npm run mutate, as told, until every mutant ran",
  "date": "2026-12-30"
}
```

## Description

Arthur stops a job that repeats the same failed tool call 5 times in a row. `npm run mutate` stops at 25 minutes, goes on where it was when run again, and exits 1 each time, so a worker that follows its instructions is stopped as if it were stuck. A repeated call that gets somewhere no longer counts as a loop.

## Goal

A worker whose mutation run needs five parts or more ends on its own, with its final message.

Evidence:
- `packages/core/src/run-record.ts`: `failures` counts a failed call whose name and arguments equal the last one's, whatever it printed; `LOOP` is 5.
- Job 2026-12-30-worker-406a553f (AR0895), 2026-12-30 20:11: `ended: limit: loop: the agent repeated the same failed tool call 5 times (bash npm run mutate)`. Its five runs printed 20, 32, 48, 74 and 91 mutants, the last with none left to run. The work was whole; its final message was lost.
- `.agents/arthur/criteria/verify.md`, step 3, tells the worker to run it again until it is through.

- Kind: fix

## Done means

- The same failed call counts toward the loop only when it also printed the same as the time before, the line on how long it took (`Wall time: ...`) left out. A test with five failed runs of one command whose output moves on (`20 mutants`, `32 mutants`, ...) is not stopped; it fails before the change.
- Five failed runs of one command with the same output, only their `Wall time` differing, are still stopped, with the same message.
- The other rules stay: a successful call or another call between them starts the count again, and the loop is told once.
- Every doc page, role, criteria file and comment that describes the loop limit says what counts now.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/core/src/run-record.ts`: what makes a failed call the same as the last.
- `packages/core/src/agent-stream.ts`: the output of an ended call, if the event does not carry it yet.
- Their tests in `packages/core/test/`, and the pages that describe the limit.

Out:
- `test/mutate.ts`: its exit code and its 25 minutes stay.
- The number 5, and the time and budget limits.

## Decisions

- 2026-12-30: Source: the end of AR0895's worker, seen by the coordinator. Until this is merged, a worker is told to make one other call between two runs of `npm run mutate`.
- 2026-12-30: Ticket approved by the owner: AR0904, a repeated failed command counts as a loop only when its output repeats too, budget $9.87; the owner: "AR-D1000 1, AR-D1001 1, AR-D995 1, AR-D996 2, AR-D997 1" (AR-D1001)
