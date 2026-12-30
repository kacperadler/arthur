# AR0902 - A test of two processes writing the event log at once fails when one of them starts late

```json
{
  "id": "AR0902",
  "title": "A test of two processes writing the event log at once fails when one of them starts late",
  "date": "2026-12-30"
}
```

## Description

One core test starts two processes that write to the same event log and expects their writes to overlap. When one of them starts late, the other has already finished, and the test fails although the log is right. The test should start both writers on one signal, so CI and merges stop failing on it by chance.

## Goal

CI on main does not fail for a reason that is not in the code.

- Kind: test

Evidence:
- CI run 52740491804, attempt 1, on main at 28a89950, a merge that changed only `spec/vision.md` and records: 634 of 637 tests of shard 4/4 passed, 2 were skipped, 1 failed: `packages/core/test/events.test.ts:97`, `two processes appending at once never interleave a line nor repeat a sequence number`, with `AssertionError: the two ran at once` at line 124.
- Its asserts on the log itself (whole lines, sequence numbers, each writer's order) come before that line and passed.
- The cause, read in the test and not reproduced: both children wait for a time set 1 s after the parent's clock, `startAt`, then write 300 events each. A child whose Node starts more than 1 s later begins only then, and the other may be done.

## Done means

- Both writers begin on a signal the test gives once each has said it is ready (its core import done), not at a set time, and the test has no fixed wait.
- With one child held back by 2 s before it is ready (a throwaway edit, its output in the final message), the old test fails with `the two ran at once` and the new one passes.
- The test still fails when the event log's lock is taken away (a throwaway edit of the source, restored, its output in the final message): the asserts on whole lines, sequence numbers and order stay as they are, and so does the one that both ran at once.
- The file passes 20 runs in a row, its command and counts in the final message.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/core/test/events.test.ts`: how the two writers of that one test start.

Out:
- `packages/core/src/events.ts` and any other source.
- Other tests that wait for a set time.

## Decisions

- 2026-12-30: Source: the coordinator, from the failed CI run 52740491804 on main.
- 2026-12-30: Ticket approved by the owner: AR0902, the test of two programs writing the event log starts both on one signal, budget $4.53; the owner: "AR-D994 1" (AR-D994)
