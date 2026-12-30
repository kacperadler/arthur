# AR0883 - Review 2

- Job: 2026-12-30-review-a04db2b4
- Branch: arthur/2026-12-29-worker-439bf9c2
- Commit reviewed: d8a26c22e84cebfe03813f5f3e83ed6eb3ee558f
- Verdict: PASS

## Final message

No blocking findings. The branch meets every Done means point in the ticket.

- **Three refusals end the hand-back:** the money cap, the time cap and a changed plan each end it, with one `coordinator-message` quoting the refusal. Delivery's tests go through both continues and the next review. The plan case covers the continues only, because `unapproved` checks workers and not reviews.
- **Three refusals keep the step:** `maxAgents`, lack of room and a due restart retry it and send no message. Each has a test for the continue and for the review.
- **Not decided by wording:** delivery asks `collect("refusal.lasting", <reason>)`. A refusal worded like `maxAgents`, room and restart together still ends the hand-back when the plugin answers true.
- **Docs:** `docs/plugin-api.md`, `review.md`, `review-failed.md` and the `hand-back.ts` header say what now happens. So do the three files updated outside the Scope, for which the worker gives a reason. My search for the old behaviour found no stale line.
- **Structure:** boundaries hold, and no file the branch touches is in the yellow or red zone.

## Notes

- (minor) packages/resources/src/feature-guard.ts:14: the set of refusals is never emptied. `refused`, like `lasting` in `packages/orchestration/src/plans.ts:34`, keeps one short string per distinct refusal until `arthur run` restarts; the growth is negligible.
- (minor) packages/delivery/docs/commands/review.md:69: the pre-approved budget refusal is not in the list. The refusals no wait lifts are given as the caps and the plan, while `docs/plugin-api.md:274` also names orchestration's pre-approved budget refusal, which now ends a hand-back too.

## Checks

All ran on `d8a26c22`.

- **`npm run check && npm test`**: `tsc` passed. 2592 tests, 2526 passed, 0 failed, 66 skipped (those listed need a systemd user manager, Unix sockets or tmux). This matches the worker's counts.
- **`npm run mutate`**: the first call gave 30 caught, 0 survived, 3 not run (time). The second call finished with 33 mutants, 33 caught, 0 survived.
- **Mutations by hand**: 8, each caught by at least one test and each restored; the checkout is clean.
  - Delivery never treats a refusal as lasting, which is the old behaviour: 6 tests fail (4 in `hand-back.test.ts`, 2 in `test/hand-back-refusals.test.ts`). This reproduces the worker's claim that the tests fail before the change.
  - Delivery always treats it as lasting: 9 fail.
  - Delivery reads only the first plugin's answer: 1 fails.
  - Delivery asks with the whole message instead of the reason: 6 fail.
  - Orchestration answers true for everything: 2 fail. It records nothing: 2 fail.
  - Resources answers true for everything: 3 fail. It records nothing: 2 fail.
- **`git merge-tree --write-tree --name-only main HEAD`**: no conflict with main as it is now. I did not run the tests on that merged tree.

PASS