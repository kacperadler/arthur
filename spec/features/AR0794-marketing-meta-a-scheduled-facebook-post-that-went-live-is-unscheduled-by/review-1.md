# AR0794 - Review 1

- Job: 2026-12-16-review-ff54d125
- Branch: arthur/2026-12-16-worker-15976474
- Commit reviewed: 116f317e8e34c40fd1a23a5eb98906ea9edb7db0
- Verdict: PASS

## Final message

No finding blocks the merge. The branch does what AR0794 asks, and the checks, mutate included, pass on `116f317e`.

The four risks you named:

- **Unschedule after the slot** (`meta-writes.ts:90-94,104-105`): `live()` refuses when `at <= host.clock.now()`. It runs before `gate()`, so before the decision and before any `DELETE`. The refusal says the post went live and names `arthur meta delete facebook <id>`. An `at` that does not parse is refused too, so a broken hand edit cannot get past. Publish and schedule (`:29`) give the same words once the slot has passed, and still say "unschedule it first" before it. The tests set the fake clock one second before the slot and at it, and the refused case checks that the fake Graph API saw no request.
- **Page id check** (`:102-103`): it is not literally `remove()`'s two lines. It takes the id only if it starts with `${piece.page}_` and the rest matches `^\d{1,30}$`. The worker's message says why. For a valid Page id it accepts the same inputs: `startsWith` is a literal match, and JS `\d` matches only ASCII digits. I found no bypass: other Page, longer-prefix Page, empty tail, non-digits and 31 digits are all refused, before the decision.
- **Delete resets a scheduled draft** (`:126`): it now resets drafts in state `published` or `scheduled`, and only when `id === post`. Other states and other posts' drafts are left alone, and the tests cover both.
- **Budget raise 1190 → 1209** (`test/structure.test.ts:42`): the new total is within budget (the structure test passes), and `meta-writes.ts` is at 151 lines, still green. The Done means point "recorded in this ticket's Decisions" is not met on main yet. The CLI refuses a worker writing `ticket.md`, and the worker gave the exact line for the coordinator to add. The styleguide also asks for the raise in the merge's `outcome.md`. Another worker run could not fix this, so I count it as a coordinator action before or at the merge, not a FAIL.

The remaining gap, a hand edit moving `at` into the future after the owner's yes, is already filed as F2 in `findings.md`, so it is not repeated as a note.

## Notes
- (risk) `spec/features/AR0794-.../ticket.md`: the budget raise Decision is still missing. Before or at the merge, the coordinator adds `2026-12-16: marketing-meta's line budget in test/structure.test.ts raised from 1190 to 1209: the slot, Page and at checks AR0794 adds to meta-writes.ts.` and `outcome.md` names the raise.
- (minor) `packages/marketing-meta/src/meta-writes.ts:91`: `Date.parse` reads a hand-edited `at` without `Z` as server-local time. `schedule` always writes `…Z`, so only a hand edit hits this.

## Checks (all on `116f317e`)
- `npm run mutate`: 35 mutants, 35 caught, 0 survived.
- `npm run check`: `tsc` clean.
- `npm test`: 2080 tests, 2015 pass, 0 fail, 65 skipped, exit 0. The structure test passes and lists no marketing-meta file as yellow or red.

PASS