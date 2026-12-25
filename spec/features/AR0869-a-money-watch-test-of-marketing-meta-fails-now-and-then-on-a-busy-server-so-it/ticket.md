# AR0869 - A money watch test of marketing-meta fails now and then on a busy server, so it can undo a merge or stop a mutate run

```json
{
  "id": "AR0869",
  "title": "A money watch test of marketing-meta fails now and then on a busy server, so it can undo a merge or stop a mutate run",
  "date": "2026-12-25"
}
```

## Description

The test "start() reads the spend at once and each hour after, not before, and stop() ends it" in `packages/marketing-meta/test/meta-ads-watch.test.ts` moves its clock an hour on as soon as the first notice is out, when the first pass of the money watch may still be reading the ads. The hourly read is then skipped, the test waits 20 seconds and fails. After this ticket the test waits until the first pass has ended.

## Goal

A merge, a review or a mutate run must not fail on a test that has nothing to do with it. Evidence, 2026-12-25: this test timed out once in the full `npm test` of AR0852's review, on a branch that changes only reels-editor, and passed alone; the same file failed once under `npm run mutate` with no mutant applied (F2 of AR0853, which names the file, not the test).

[INFERENCE, read from the code, not reproduced] Line 189 waits for `told().length === 1`. The watch emits that notice after the spend read and before the ads read of the same pass (`packages/marketing-meta/src/ads-watch.ts`, `spending` then `disapproving`). A pass that starts while another runs returns at once (`busy` in `spendWatch`), so a tick that comes before the ads answer starts no read, and the notices line 194 waits for never come.

- Kind: test

## Done means

- The test waits until the first pass has ended (its `watch.json` is written last) before it moves the clock on. With the fake's answer to the ads read held back for a moment, the old wait fails and the new one passes: shown once, said in the final message.
- Every other test of that file that starts a pass without awaiting it and then starts another gets the same wait, or the final message says there is none.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/test/meta-ads-watch.test.ts`: the wait.

Out:
- The money watch itself: that a pass is skipped while the last one still waits for Meta is meant.

## Decisions

- 2026-12-25: Source: F2 of AR0853
- 2026-12-25: Pre-approved by policy: test from F2 of AR0853, 1 Scope file, budget $3 of the $3 cap
