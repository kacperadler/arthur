# AR0912 - Review 1

- Job: 2026-12-31-review-495630d6
- Branch: arthur/2026-12-31-worker-e86834f4
- Commit reviewed: ebe818faf954c2eaaceaafc85c4c84de8bf58ff9
- Verdict: PASS

## Final message

No findings that block the merge. The branch does what AR0912 and the Budget section of the AR0903 plan ask, except the 20-worker comparison, which the ticket sets for after the merge.

- **Start message:** `budget.ts` sends it once per run, on a first and a continued run. It has the total, spent, left and the plan's wording.
- **75%:** one message, never a second, and no countdown.
- **90%:** one non-`git` call is refused while tracked files are uncommitted. Nothing is refused when the tree is clean or only untracked files exist.
- **Another machine and no limit:** tests cover the fake machine `gpu`, a budget of `0`, and a read-only kind.
- **Line budget:** the raise to 7900 is needed. With 7850 the structure test fails at 7895 lines. The ticket expected 7850, which AR0895 had already taken; the worker's message says so.
- **File sizes:** `wrapper.ts` and `fake-agent.ts` count 220 lines at the base and at the tip, so neither changes zone.
- **Outside the Scope's In list:** `fake-agent.ts`, `docs/plugin-api.md` and `spec/roadmap.md`. The worker's message accounts for each, and they follow from testing the start message and documenting the feature.

## Notes

- (minor) packages/core/src/budget.ts:57: some commit commands count as not `git`. At 90%, `git commit -am x | tail -3`, `git commit -am x || true`, `printf x | git commit -F -` and `/usr/bin/git commit -am x` would each use up the one refusal. The same call passes when repeated, and `spawn.md` states the rule.
- (minor) packages/core/src/budget.ts:43: the signals read the `cost` the wrapper last wrote, so one can come a call late, as the worker says. On a very small budget, one costly message can jump past the 90% refusal to the stop.
- (minor) test/structure.test.ts:17: the ticket's Decisions do not record the raise to 7900; it should show in the merge's `outcome.md`.

## Checks

All ran on `ebe818faf954c2eaaceaafc85c4c84de8bf58ff9`.

- **`npm run check && npm test`:** `tsc` clean; 2717 tests, 2651 pass, 0 fail, 66 skipped. The skip lines name no systemd user manager, or no Unix sockets in a job's sandbox. This matches the worker's counts.
- **`npm run mutate`, two calls:** the first ended with 13 caught and 68 not run (time). The second finished with 81 mutants, 81 caught, 0 survived.
- **11 mutations by hand in `budget.ts`:** all caught by `budget.test.ts`, each restored. They covered:
  - the once-per-run start, the 75% state at load, the 90% limit and the single refusal
  - the kind check, the bash-only check, and the `git` and `cat` rules
  - the three `git status` flags
- **Real omp job:** `jobRunner`, omp 18.18.7, `claude-haiku-4-5`, budget $0.15, cost $0.1626.
  - The session file shows the start message, then the 75% message at $0.12 with a `git commit` right after it. The job then ended `limit: budget` with its work committed.
  - The 90% refusal did not come up, since the agent had already committed. For real omp it rests on the worker's run; here only the fake agent and unit tests exercised it.
  - Three earlier attempts gave no result: the worktree guard refused one command, and the test kit put its fake `omp` in place in the other two.
- **Stale lines:** I searched docs, roles, criteria and `arthur.mmd` for the steer extension, `before_agent_start`, `7850`, `limit: budget` and `budget`, and found no line the change made false.
- **Leftovers:** the checkout is clean, and no process or temporary folder of the omp run remains.

PASS