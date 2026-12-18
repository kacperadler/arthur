# AR0805 - Review 1

- Job: 2026-12-17-review-c4846d9b
- Branch: arthur/2026-12-17-worker-b77dcb4b
- Commit reviewed: 34bea98c2667a91f9eb09766a81dd5c825ced3fc
- Verdict: FAIL

## Final message

The merges are clean and the new code works, but one claimed behaviour has no test, so the branch fails.

## Findings

1. **`packages/discord/src/discord.ts:110`: the unsaved-message lines can be dropped and no test notices.** When the outbox also has a slice waiting over 5 minutes, the answer is built by the third return, `return [...lines, \`${count} Discord ... not sent since ...\`]`. I removed `...lines` from that return, so the unsaved-message lines are dropped whenever the outbox line shows. All 59 tests of `packages/discord/test/**/*.test.ts` still pass. Swapping the order (outbox line first) is not tested either.
   - Why it matters: in that state, `messages.stuck` would no longer report the owner's messages that the event log did not take. That is the piece the ticket's Done means asks for, and the worker's final message states it as a behaviour ("`discord.ts` puts these lines ahead of the outbox line"). The new test only covers the early return, where the outbox is empty or fresh.
   - The review criteria count a mutation of a key behaviour that the tests miss as a FAIL. The fix is to add a test that has an unsaved message and an outbox slice older than 5 minutes at the same time, and checks both lines in order.

## Notes
- (minor) `test/structure.test.ts:16`: merge `215c808b` resolves the budgets to core 7713 and discord 1047, which that commit's own structure test would fail. `b10601b5` raises them to 7716 and 1081, as the ticket's Decisions record, so the tip is right.
- (minor) `packages/discord/src/receive.ts:107`: `at` is the time the message was first queued, not the time of its last failure. The comment says "each with when it failed"; the two are the same moment for the first try only. The line it builds, "since <oldest>", is what the docs promise.

## Checks run (all on `34bea98c`)
- **Merges.** The part tips match the ticket: `5979a590`, `ed9f6bd0`, `20c7685c`. For each merge commit I compared `git merge-tree --write-tree <parent1> <parent2>` with the commit's tree:
  - Only the conflicted files differ: AR0799 `findings.md` in `5487628a`, `docs/plugin-api.md` in `2f0c222d`, and `docs/plugin-api.md` plus `test/structure.test.ts` in `215c808b`. No other code from any part was lost or changed.
  - `findings.md`: main's F1 kept; part 1's findings renumbered F2 and F3, text unchanged.
  - `docs/plugin-api.md`: the T1, T2 and T4 lines are all kept.
  - Budgets from base to tip: core 7700→7716, core/testing 413→461, discord 983→1081, manage 1477→1556, orchestration 3350→3476. These match the ticket's Decisions.
- **`npm run check`:** passed, no output.
- **`npm test`:** 2160 tests, 2095 pass, 0 fail, 65 skipped.
- **`npm run mutate`, one call (1500 s):** 26 mutants, 25 caught, 1 survived (`packages/core/src/events.ts:60: hunk reverted to the base`), 74 not run (time). I did not rerun it to finish the 100, so mutate's own run is incomplete.
- **Hand mutations of the new piece**, each run against the new test and restored with `git checkout`. These all made it fail:
  - retry never emits;
  - the line uses the newest message instead of the oldest;
  - `unsaved.shift()` moved before the emit;
  - `keep` removed from `emit`;
  - the cause not updated, both in `hear` and in the retry;
  - `each.stuck(true)` in place of `retry === true`;
  - the short-outbox return giving `[]`.

  So message order, no double delivery, a failed retry keeping the messages, and no send without the flag are all pinned. The one that survived, across the whole discord suite, is finding 1.
- **The four survivors the worker named:**
  - `events.ts:60`: putting the old `delivering = false;` back after the `finally` changes nothing. Removing the `finally` reset itself fails `whatever stops a delivery, the next emit delivers again` in `packages/core/test/events.test.ts`, so this survivor changes no behaviour.
  - `watchdog.ts:69`: `busy` is only read as `if (busy)` and is set before each tick, so `undefined` and `false` behave the same.
  - `inbox.ts:33`: only a return-type annotation changes.
  - `restart-command.ts:55`: only the `about` wording changes.
- **Inodes (`df -i /`):** 38–39% used throughout, no fall.

FAIL