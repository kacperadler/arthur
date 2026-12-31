# AR0908 - Review 1

- Job: 2026-12-31-review-aece0131
- Branch: arthur/2026-12-31-worker-84c8f400
- Commit reviewed: 3300f8db928e69323a8fd9e22f1e8af3454e1743
- Verdict: PASS

## Final message

## Findings

None that block the merge.

**Done means, checked against the diff**
- **Cost per scenario and total:** each scenario's line and the `passed` line print it. A run whose stream has no cost prints `no cost in its stream.jsonl`, and the sums count such runs. Tests cover failed, stopped, unscorable, silent and mixed runs.
- **`--thinking <level>`:** it replaces the coordinator's level and the first line names it. The eight accepted levels are the ones `omp --help` lists here (18.18.7). Any other value, an empty one included, exits 2 before any run.
- **Printed cost equals the stream's sum:** I ran the command on three generated streams of 40 assistant messages each, with decoy costs in `message_start`, `message_update`, `turn_end` and tool results. It printed `$8.2804`, and the doc's `jq` line over the saved `stream.jsonl` files gave 8.2804. The streams were not from a real omp run (see the first note).
- **Docs:** `eval.md` describes both features. My search of the repository outside `spec/features` found no other line the change made false.
- **Scope:** the only file outside the ticket's In list is `packages/develop/test/scenarios.test.ts`. The new line format needs it, and the worker's message says so. Saving transcripts before scoring is also explained there, and a test covers it.

## Notes

- (risk) packages/develop/docs/commands/eval.md:22: The paid check on a real scenario is still open. The worker compared the cost on two real omp streams through a fake `omp`, not in a live `arthur eval`, and says so. I could not repeat that: the saved transcripts under the main checkout's `.arthur/develop/evals` are unreadable from this job (EACCES). The coordinator should run the worker's two listed commands once this is live.
- (minor) packages/develop/docs/commands/eval.md:22: "A run that never started its agent ... costs nothing" does not fit an agent command that cannot be spawned. With no `omp` on the PATH, the run prints `$0.0000 (1 run without a cost)` and `no cost in its stream.jsonl`. The amount is right, but the run is counted as one without a cost. The worker's "A run whose agent never started costs $0" has the same gap, and no test covers this case's cost lines.
- (minor) packages/develop/src/eval-command.ts:107: `--save-baseline` with `--thinking` overwrites rates measured at another level without a warning. `eval.md` says the baseline does not hold the level.

## Checks, on 3300f8db

- **`npm run check && npm test`:** `tsc` gave no errors. 2704 tests: 2638 passed, 0 failed, 66 skipped. The skips shown name a missing systemd user manager, tmux or Unix sockets in the sandbox. No file of `develop` is yellow or red.
- **`npm run mutate`, two calls (the first was cut by time):** mutants 16 to 115 of 115; 100 caught, 0 survived, 15 not run (`--max 100`). Those 15 are the first in the order, which the worker's own run covered with 0 survivors.
- **Replay through the `eval` command on the fake host:** the results are above, for the cost sum and for an agent that cannot start. The throwaway test file is removed and `git status --short` is empty.
- **Not run:** `npx arthur eval --help` and `npx arthur eval --thinking hi` answered `unknown command eval`, as this checkout has no `arthur.config.ts`. The tests cover the refusal, and I read the doc page as a file.

PASS