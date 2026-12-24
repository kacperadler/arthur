# AR0861 - A machine-sync test misses the start of its fake copy now and then, fails, and hangs the whole test run

```json
{
  "id": "AR0861",
  "title": "A machine-sync test misses the start of its fake copy now and then, fails, and hangs the whole test run",
  "date": "2026-12-23"
}
```

## Description

The test "a copy that does not answer within 20 s counts as the machine unreachable" in `packages/core/test/machine-sync.test.ts` can miss the start of its own fake copy. It then fails, and its test file never ends, so `npm test`, and an `arthur merge` that runs it, hangs with no time limit. After this ticket the test cannot miss the start, and a failure of it ends the file.

## Goal

A merge must not hang on a test that has nothing to do with it. Evidence, 2026-12-23: the merge of AR0838 (which changes nothing in `packages/core`) stood in `npm test` for 43 minutes, from 21:51 to 22:35, on the one process `--test packages/core/test/machine-sync.test.ts`, until the coordinator killed that process. `npm test` then named the failure: `packages/core/test/machine-sync.test.ts:29:1`, after 32692 ms, `Error: Unexpected end of JSON input at syncMachines (packages/core/src/machine-sync.ts:60:31)`. The same merge run again passed in 4 minutes.

[INFERENCE, read from the code, not reproduced] `watch(folder)` of `node:fs/promises` starts watching only when the `for await` at line 44 asks for its first event, and `jobs.sweep()` at line 43 has started the fake `records` by then. When that writes `copying` first, no event comes: the loop waits for ever, the fake ends by itself after 30 s with an empty answer (the `JSON.parse` error, at about 32 s), and the open watch keeps the file's process alive.

- Kind: test

## Done means

- The test waits until `copying` exists, whether it was written before or after the wait began, while the event loop is still shown free during the copy: a run in which the fake writes `copying` before the wait starts passes, and is shown to hang or fail with the old wait.
- When the test fails, its file ends: nothing it opened (the watch, the fake copy) keeps the process alive. Shown once by a forced failure, said in the final message.
- The same wait elsewhere in `packages/core/test/` (`watch` of `node:fs/promises` begun after what it waits for) is changed too, or the final message says there is none.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/core/test/machine-sync.test.ts`: the wait and what ends with the test.

Out:
- `packages/core/src/machine-sync.ts`: nothing shows a defect there.
- A time limit for the checks of `arthur merge` or for `npm test`.

## Decisions

- 2026-12-23: Source: the coordinator, from the hung merge of AR0838; nothing starts until the owner approves it.
- 2026-12-24: Ticket approved by the owner: AR0861, the machine-sync test waits properly and a failure ends, budget $5.29; the owner: "AR-D926 yes" (AR-D926)
