# AR0803 - Review 1

- Job: 2026-12-17-review-722bead2
- Branch: arthur/2026-12-17-worker-97a84c30
- Commit reviewed: ef123d794c5799b3c796dc9818a92e9be1194b13
- Verdict: PASS

## Final message

Nothing blocks the merge, and none of your four risks holds. The branch meets AR0803's three Done-means points. The budget raise from 830 to 840 is now in the ticket's Decisions, and `disk-watch.ts` is 172 lines, still green.

**Your four risks:**
1. **The reclaim that keeps running after 60 s** (`disk-watch.ts:107-111`):
   - **Cleared on every outcome:** `reclaiming` is cleared by `.finally`, which runs whether the reclaim answers or rejects. It can't reject anyway: `reclaim()` at `:76-79` turns each provider's failure into a line of text. So a failed reclaim never blocks the later ones.
   - **A late answer does nothing else:** it only clears `reclaiming`. It records no level and sends no alert, because the level is set and the alert sent by the watch that already finished.
   - **No timing gap:** `??=` assigns before the `.finally` callback can run, since that callback is always asynchronous.
2. **The guard against a second reclaim** doesn't swallow anything. A later watch waits on the running reclaim (again for at most 60 s), then measures with df again and sends its own alert. The test checks that second alert (`alerts[1]`) and that a third rise, once the reclaim has answered, starts a new one (`state.reclaims === 2`).
3. **The test's held timers:**
   - **Always put back:** `heldTimers` replaces `setTimeout` with `t.mock.method`, which node:test undoes when the test ends, whether it passes or fails.
   - **No real timer left behind:** a held timer is a stored function, not a running timer. The second watch's held timer is never fired.
   - **Waits on state:** both waits use `until(...)` on `held.length`, the state they assert, not a fixed time.
4. **The 60 s timer is cleared** in `.finally(() => clearTimeout(timer))` on the race, so a reclaim that answers in time leaves no timer to keep the process alive.

## Notes
- (minor) `packages/resources/src/disk-watch.ts:107`: what a reclaim that answers late removed is only reported if a later watch happens to wait on it; otherwise the owner never hears it. The ticket asks for nothing more, and `resources.md` says the reclaim "finishes on its own".
- (minor) `packages/resources/docs/resources.md:75`: the sentence is long. The wording matches the code.

## Checks (on ef123d79, the tree clean afterwards)
- `npm run check`: tsc passed with no output.
- `npm test`: 2136 tests, 2071 pass, 0 fail, 65 skipped. This matches the worker's numbers.
- `npm run mutate`: the first run gave 22 mutants, 22 caught, 0 survived, 9 not run (time). Run again on the same commit: 31 mutants, 31 caught, 0 survived. That covers the clearing in `.finally`, the `??=` guard, and the 60 s limit.
- `git status --short` was empty after the mutation runs.
- None of the commands hung; the checks were simply long. The two test runs took 690 s and 672 s, and the two mutate runs 1500 s and 1358 s.

PASS