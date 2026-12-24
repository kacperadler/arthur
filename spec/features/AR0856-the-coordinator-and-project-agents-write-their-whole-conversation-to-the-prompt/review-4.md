# AR0856 - Review 4

- Job: 2026-12-24-review-f8e1a012
- Branch: arthur/2026-12-23-worker-2fbf5892
- Commit reviewed: e049862c85463180ed410442b29ceb5fe6adcbeb
- Verdict: PASS

## Final message

## Findings

None that block the merge. The branch does what the ticket asks, and both findings of review 3 are fixed:
- **Usage message:** `packages/orchestration/docs/commands/coordinator.md:111` now quotes the new one, and `arthur coordinator --help` prints it.
- **`--parts` on `stop`:** `packages/orchestration/test/coordinator.test.ts:318` now pins it. The mutation that survived review 3 now fails a test. The worker pinned exit 1 (`project --parts has no agent`) instead of the usage message review 3 expected. That is what the code does, and it never stops the coordinator.

For the owner's merge decision:
- **Cache numbers:** the table is the worker's own measurement on `83d92154`; I did not repeat it. Since that commit, `context-extension.ts` and `context-message.ts` are unchanged, and `context.ts` lost only a blank line.
- **Line budgets:** the three raises (`core`, `core/testing`, `orchestration`) are in the ticket's Decisions as main holds it.
- **Yellow zone:** the final message explains why `fake-agent.ts` is now at 220 lines.
- **After the merge:** the week-later table and the `compactOn` change remain to be done, as the ticket plans.

## Notes

- (minor) packages/orchestration/src/context-message.ts:27: a title line that looks like another ticket. In a hand-edited ticket title, a line starting like another ticket's id shares that ticket's key and is resent every turn. Known from reviews 1 to 3; they found that no change is lost and the line stays quoted.

## Checks

All ran on `e049862c`; the checkout is clean afterwards.

- **`npm run check && npm test`:** the type check passed. 2365 tests: 2299 passed, 0 failed, 66 skipped. The skip reasons printed are no systemd user manager and refused Unix sockets in this sandbox, so the real tmux tests did not run.
- **`npm run mutate`:** four calls, resumed until no `not run (time)` was left. 100 mutants, 100 caught, 0 survived; 246 not run (`--max 100`).
- **Hand mutations:** 14, run against `context.test.ts`, `coordinator.test.ts` and `secret-names.test.ts` (baseline 32 passed, 0 failed). Each made at least one test fail. They covered:
  - `--parts` accepted on any verb
  - the compaction stop, the `/clear` stop and the run check
  - the reset after a failed turn, and the guard for sessions without a UI
  - which sent state is the latest
  - the `context` handler's whole-message check and where it inserts
  - quoting of changed tickets and of the time line
  - `no longer listed` and `none now`
  - the JSON form of a secret
- **Stale text:** I searched the docs, roles, comments and roadmap for the old headings, the old usage message, and the "every turn" and "for how long" wording. I found no line that is now wrong.
- **`arthur coordinator --help`:** exits 0 in a temporary folder with a config.
- **Not verified by hand:** `arthur coordinator context --parts` is refused inside a job (exit 1). `context.test.ts` runs the real CLI for it and passes.

PASS