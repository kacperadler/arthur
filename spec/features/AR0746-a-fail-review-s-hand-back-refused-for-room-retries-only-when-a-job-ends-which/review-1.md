# AR0746 - Review 1

- Job: 2026-12-28-review-4dfa2d31
- Branch: arthur/2026-12-28-worker-2bc224b7
- Commit reviewed: 211e20e13bc3f8ccec14e2dcc8bf0ae3ce90698c
- Verdict: PASS

## Final message

No finding that fails the branch. Every Done means point holds:

1. **Retry on `room-back`:** the new test in `packages/delivery/test/hand-back.test.ts:89` refuses a continue and then a review for room, and each starts on `room-back`. No run ends between refusal and retry. Without the subscription in `packages/delivery/src/delivery.ts:101` it fails with `waited 20 s for the worker continued`.
2. **One event per message:** `packages/resources/src/room.ts:95` emits `room-back` right after the coordinator message, past the same `jobs === 0` and record-removal checks. `room.test.ts` covers no refusal, still short, no second message, a refusal another process recorded, and `local`.
3. **No second run:** `retry()` goes through the same serial queue as `ended()`, and a step that ran is saved past itself. The test emits `job-ended` then `room-back` and counts one continue.
4. **Checks:** `npm run check` and `npm test` pass, as listed below.

The docs the ticket names are updated. The `spec/roadmap.md` entry 34 edit is outside the ticket's Scope; the final message says so, and the review criteria require it, since the change made that line incomplete. No changed source file is over 200 lines.

## Notes

- (minor) packages/resources/src/room.ts:94: the coordinator message does not mention the hand-back. It still says "start what waits for it" while delivery retries its kept steps at the same moment, so the coordinator may try to continue the same worker. The ticket's Goal mentions this gap, but no Done means point asks for a wording change.
- (minor) packages/delivery/src/hand-back.ts:138: the worker's wake says the next review starts "when a slot is free". It may now also start when a machine has room again.

## Checks

All on `211e20e13bc3f8ccec14e2dcc8bf0ae3ce90698c`.

- **`npm run check && npm test`:** `tsc` gave no errors. 2567 tests, 2501 pass, 0 fail, 66 skipped (the skips shown give no systemd user manager or refused Unix sockets as the reason). This matches the worker's claim.
- **`npm run mutate`:** 8 mutants, 6 caught, 2 survived. Both survivors are the worker's, on the type-only line `retry(): void;` at `packages/delivery/src/hand-back.ts:24`. With that line deleted, `tsc` fails with TS2339 and TS2353, so it is not a missing test.
- **Mutations by hand**, each restored with `git checkout`; the unmutated files pass 15 of 15 and 13 of 13:

| Mutation | Result |
| --- | --- |
| `room-back` subscription removed | caught, 1 test fails |
| `retry()` run outside the queue | caught, 1 test fails |
| step not saved past itself after it ran | caught, 14 tests fail |
| `room-back` emitted without a refusal record | caught, 1 test fails |
| `room-back` emit removed | caught, 2 tests fail |

- **Searches:** `room-back` 21, `room again` 32, `room-refused` 30, `next end of` 5, `when a slot` 9, all as the worker reported. I also searched `hand-back` and `job-ended` (not in ticket, quality or retro files, nor `job-ended` in tests) and the slot wording, reading long lines cut short, and found no line the branch made false.
- **Not run:** the worker's end-to-end script, which it removed. I read `packages/core/src/events.ts` instead: an emitted event reaches every plugin subscribed to its name in the same process.
- **Checkout:** `git status --short` is empty after the mutations.

PASS