# AR0914 - Review 1

- Job: 2027-01-02-review-64909631
- Branch: arthur/2027-01-01-worker-6cdd2d9c
- Commit reviewed: 53752c74d02dc6a037fae3927a9a507404bfb380
- Verdict: PASS

## Final message

No findings that fail the branch.

The code meets every Done means point:
- **Recording:** `--budget` is stored with the plan question, and only an answer that picks option 1 makes it the ticket's.
- **Refusal:** from an agent's session, a worker spawn or continue above the approved budget is refused before any record exists. The message names the amount and the `budget` decision that raises it.
- **Allowed:** a worker at or below the budget starts, and so does one on a ticket with no recorded budget.
- **Hand-back:** it still raises the budget. It runs only in `arthur run`, so the limit does not see its continue.
- **Extra scope:** the refusal also covers workers `arthur run` starts for schedule entries, which the ticket does not name. The worker gives the reason: an agent may have added the entry.

AR0922's commits in the range are already in main (`a6940be7` is an ancestor of `e504e0aa`). The dokploy, uptime, marketing-meta, `docs/`, README and example config files are identical to that tip. I did not review that code again.

## Notes

- (risk) packages/orchestration/src/decision-use.ts:40: two refusals name a plan question without `--budget`. Adds to F1: this line and `plans.ts:113` print `arthur decision ask --kind plan ...` with no `--budget`, as does `packages/core/docs/commands/ticket.md:9`. An agent that copies them gets an approval that records no limit.
- (risk) packages/orchestration/src/plans.ts:155: a `Ticket:` path with `..` is read as the first ticket it names. `spec/features/SH0002-logo/../SH0001-cart/ticket.md` matches SH0002, so SH0001's approved budget is not applied. The pattern is older than this branch, and the docs call these checks a guard against a slip, not a boundary.
- (minor) packages/orchestration/src/plans.ts:140: removing `kind !== "plan"` from `approvedBudget` survives the tests. The CLI refuses `--budget` on any other kind, so only a hand-edited log could reach it.
- (minor) packages/orchestration/roles/coordinator.md:37: the general `arthur decision ask` form does not list `--budget`. Line 32 of `project.md` has the same gap. The plan-specific lines of both roles do name it.
- (minor) packages/orchestration/src/plans.ts:154: the limit is per worker, as the ticket words it. Several workers in turn on one ticket may each have the full approved budget.

## Checks

All on `53752c74`:

| Check | Result |
|---|---|
| `npm run check && npm test` | Check passed. 2877 tests: 2811 passed, 0 failed, 66 skipped (no systemd user manager or no Unix sockets here) |
| `npm run mutate`, first call | Mutants 101 to 200 of 405: 91 caught, 0 survived, 9 not run (time) |
| `npm run mutate`, second call | 100 mutants: 100 caught, 0 survived, 305 not run (`--max 100`) |
| 27 mutations by hand in `plans.ts`, `spawn-rules.ts`, `decision-log.ts`, `decision-writes.ts` and `decision-commands.ts` | 26 caught, 1 survived (the third note) |
| `git merge-tree --write-tree e504e0aa 53752c74` | Exit 0, no conflict with main |
| `git status --short` after the mutations | Empty, checkout restored |

- **Hand mutations:** I ran them against `approved-budget.test.ts`, `plans.test.ts`, `decision-use.test.ts` and `test/hand-back-refusals.test.ts`. They covered:
  - the limit moved by one, and the no-limit case
  - the session, `arthur run` and free-model conditions
  - raises and approvals taken back
  - the input checks
- **Worker's survivors:** all four are in AR0922's dokploy code, which main already holds. I did not check them again.
- **Stale lines:** I searched `kind plan`, `decision ask`, `--budget 0`, `pre-approved by policy`, `above the budget` and `arthur continue`. Some long lines were cut in the output. The only leftovers are those in the notes.
- **Not run:** the real `arthur decision` and `arthur spawn` commands. This sandbox's guard refused my trial in a temporary folder, because it unset `ARTHUR_JOB`, and I did not work around it. The commands were exercised only through the fake host's tests. I did not run `arthur eval` either.

PASS