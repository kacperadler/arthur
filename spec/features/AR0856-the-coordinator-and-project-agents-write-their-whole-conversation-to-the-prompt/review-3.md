# AR0856 - Review 3

- Job: 2026-12-24-review-b55f0e71
- Branch: arthur/2026-12-23-worker-2fbf5892
- Commit reviewed: 2a244cf99f16e46d6affb70a59b8f13a129e5053
- Verdict: FAIL

## Final message

## Findings

The code meets the ticket, and I found no functional defect in it. The branch fails on one stale documentation line and one missing test row. Both are small fixes.

1. **`packages/orchestration/docs/commands/coordinator.md:111`: the doc page still prints the old usage message.**
   - The line says wrong usage prints `usage: arthur coordinator stop|context [<project>[/<agent>]]`.
   - The branch changed that message in `packages/orchestration/src/coordinator-commands.ts:60` to `usage: arthur coordinator stop [<project>[/<agent>]] | context [<project>[/<agent>]] [--parts]`. It updated two tests and line 3 of this same page, but not line 111.
   - `arthur coordinator --help` prints the stale line; I ran it. "More than two" arguments is also no longer exact, since `context <project> --parts` is three and valid.
   - The review criteria count this as a FAIL: a line of the docs "still says what the branch changed (search for each name, number and message the diff changes)". Reviews 1 and 2 did not report it.
   - Fix: quote the new message there, and say that `--parts` is not counted.

2. **`packages/orchestration/src/coordinator-commands.ts:56`: no test covers `--parts` being refused on `stop`.**
   - Mutation: `args[0] === "context" && args.at(-1) === "--parts"` becomes `args.at(-1) === "--parts"`. `context.test.ts`, `coordinator.test.ts` and `project-agents.test.ts` all still pass (49 pass, 0 fail).
   - With that mutation, `arthur coordinator stop --parts` would go on to stop the coordinator instead of printing the usage. The shipped code is correct; only the test is missing.
   - Fix: add `["stop", "--parts"]` to the wrong-usage rows at `packages/orchestration/test/coordinator.test.ts:318`.

The findings of reviews 1 and 2 are fixed. The final message now explains `fake-agent.ts` moving into yellow, and gives the per-turn cache table for main and the branch.

## Notes

- (minor) packages/orchestration/src/context-message.ts:24: a line in a hand-edited ticket title that starts like another ticket's id shares that ticket's key. Known from reviews 1 and 2 and unchanged: the line is resent, stays quoted, and no change is lost.

## Checks

All ran on `2a244cf9`; the checkout is clean afterwards.

- **`npm run check && npm test`:** the type check passed. 2365 tests: 2299 passed, 0 failed, 66 skipped. The skip reasons printed are no systemd user manager and refused Unix sockets in this sandbox, so the real tmux tests did not run here.
- **`npm run mutate`:** four calls, resumed until no `not run (time)` was left. 100 mutants, 100 caught, 0 survived; 246 not run (`--max 100`).
- **Hand mutations:** 13, run against `context.test.ts`, `coordinator.test.ts` and `project-agents.test.ts`. 12 were caught and 1 survived (finding 2). The caught ones covered:
  - the compaction stop, the `/clear` stop and the run check
  - the reset after a failed turn and the guard for sessions without a UI
  - the `context` handler's whole-message check and where it inserts
  - quoting of changed tickets, of the time line and of the visions
  - `no longer listed` and `none now`
- **`arthur coordinator --help`:** exits 0 in a temporary folder with a config, and prints the stale line of finding 1.
- **Not verified:**
  - `arthur coordinator` and `arthur coordinator stop --parts` are refused inside a job, so I did not see their usage output by hand. The usage tests pass.
  - I did not repeat the real omp cache measurement. The table is the worker's claim, measured on `83d92154`, not on this tip.

FAIL