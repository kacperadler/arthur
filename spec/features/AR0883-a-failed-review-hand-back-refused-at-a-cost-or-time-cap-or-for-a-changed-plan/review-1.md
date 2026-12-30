# AR0883 - Review 1

- Job: 2026-12-29-review-8a56ada4
- Branch: arthur/2026-12-29-worker-439bf9c2
- Commit reviewed: 69d11ab5ba9a9fd7c13155de3367a2fe6da4c99d
- Verdict: PASS

## Final message

No blocking findings: the branch does what AR0883 asks, and each Done means point has a test that fails when the behaviour is removed.

- **The three refusals end the hand-back:** `packages/delivery/src/hand-back.ts:74` asks `refusal.lasting` with the refusing plugin's own reason. On `true` it drops the record and sends one `coordinator-message` that quotes the refusal. The money and time caps (`packages/resources/src/feature-guard.ts:22`) and the plan check (`packages/orchestration/src/plans.ts:42`) answer `true` only for reasons they gave in that process.
- **Each step that starts a job:** the cap tests and the reworded-refusal test cover both continues and the next review. The plan test covers the two continues only, which is right: `plans.ts:38` doesn't apply the plan check to reviews.
- **The step is kept, silently:** `maxAgents`, lack of room and a due restart each have a test for the continue and the review, with a retry and no message.
- **Wording plays no part:** a lasting refusal worded `maxAgents: no room; restart due: later` still ends the hand-back.
- **A check that throws:** `pluginStep` rewords the error as `plugin <name>: beforeSpawn failed: ...`, so a ticket with a broken JSON block still ends the hand-back and tells the owner, as before.
- **Boundaries:** `test/hand-back-refusals.test.ts` loads three real plugins, but sits in the root `test/` like `room-placement.test.ts` and `ci-wait-wake.test.ts`. The plugins' own tests use the fake host.
- **Docs:** the four places the ticket names say what now happens. The final message gives a reason for the three edits outside the Scope.

## Notes

- (minor) packages/delivery/docs/commands/review.md:69: The pre-approved budget is missing from the list. Orchestration also answers `refusal.lasting` for its pre-approved-budget refusal, as `docs/plugin-api.md:273` says, but this line names only the caps and the plan as refusals no wait lifts.

## Checks

All ran on `69d11ab5`.

| Check | Result |
| --- | --- |
| `npm run check && npm test` | type check passed; 2579 tests, 2513 passed, 0 failed, 66 skipped (no systemd user manager or Unix sockets in this sandbox) |
| `npm run mutate` | 33 mutants, 33 caught, 0 survived; the worker's run named no survivors either |
| 7 mutations by hand | all caught, each restored with `git checkout` |
| `git status --short` at the end | clean |

- **Mutations by hand:**
  - in delivery: ignore `lasting`, treat every answered refusal as lasting, and pass the reason with its prefix;
  - in orchestration and in resources, each: never remember a refusal, and answer `true` to everything.
- **Worker's claim reproduced:** ignoring `lasting` in `hand-back.ts` fails 6 tests, the number the worker reports with main's old file put back.
- **Git outage:** one `npm run mutate` and several git reads failed while `~/.gitconfig` was unreadable, and I don't count them against the branch. I completed one mutate run with `GIT_CONFIG_GLOBAL=/dev/null` set. Once git was repaired I ran it again without that; it took two calls because of its time limit, and that is the result in the table.
- **Not checked:** the worker's search hit counts and its `git merge-tree` result against main.

PASS