# AR0896 - Review 1

- Job: 2026-12-31-review-235b32da
- Branch: arthur/2026-12-30-worker-4266e2e2
- Commit reviewed: ea467c02f0d0e7ca00ec6617e9ab5679ebaa8518
- Verdict: PASS

## Final message

No finding blocks the merge. The branch does what AR0896 and row T2 of the AR0894 plan ask, and the worker's claims that I re-ran hold.

- **Tools:** the server lists exactly the five read tools, and its `instructions` equal the plan's text.
- **Refusal and actor:** both hold through the real CLI, and the off test passes with the plugin disabled and absent.
- **Files:** every source file is in the green zone, and the package is within its 800-line budget.
- **Open for T3:** a real T3 Code thread was not tried by the worker or by me. The plan leaves that to AR0897.

## Notes

- (risk) packages/t3code/src/t3code.ts:39: `remote-job` is not refused in a T3 thread where no config loads. The refusal lives in the plugin. In a folder without `arthur.config.ts`, with `T3CODE_THREAD_ID` set, `arthur remote-job stop <home> <id>` got past every refusal to its job lookup (`no such job in ...`). `spawn` and `stop` do refuse there, because the config did not load. The base behaves the same, and `docs/plugin-api.md` says `command.refuse` is not asked without the load. `packages/t3code/docs/t3code.md:27` states the limit without that exception.
- (risk) packages/t3code/src/t3-thread.ts:14: a clock step can hide T3 Code's server from the parent check. [INFERENCE, not reproduced] `ps` derives `lstart` from the boot time, so a forward clock correction after T3 Code wrote `startedAt` could make its server look younger than its own file. T3 Code's terminal would then no longer be refused; processes with `T3CODE_THREAD_ID` still are.
- (minor) packages/t3code/src/read-tools.ts:105: some hand-written quotes under Decisions stay visible. A quote whose second line starts with `- ` leaves that line's words, and single quotes and `«»` are not recognised. `arthur decision answer` writes the words on one line in double quotes, so its own lines are covered.
- (minor) packages/t3code/src/read-tools.ts:37: surviving mutant in the description of `all`, `true:` => `false:`. No test pins the wording the agent reads; the behaviour of `all` is tested.
- (minor) packages/t3code/src/read-tools.ts:71: surviving mutant in the description of `job_log`, `>` => `>=`. It changes wording only.

## Checks

All ran on `ea467c02f0d0e7ca00ec6617e9ab5679ebaa8518`; the tree is clean after them.

| Check | Result |
| --- | --- |
| `npm run check && npm test` | type check passed; 2665 tests, 2599 passed, 0 failed, 66 skipped (the printed reasons are no systemd user manager and no Unix sockets in this sandbox) |
| `npm run mutate`, three calls | mutants 101 to 200 of 412: 100 run, 98 caught, 2 survived (both noted above), 312 not run (`--max 100`) |
| 27 mutations by hand | all caught by the package's tests; they cover the actor, the refusal, `ARTHUR_JOB`, SIGTERM, thread detection, the owner's words, decisions, secrets, the cut and argument checks |
| Unmutated baseline: t3code's tests, `test/t3-thread.test.ts`, `test/structure.test.ts`, `test/option-tables.test.ts` | 61 tests, 61 passed |

- **The plan's `/bin/sh -c '... mcp --from "$from"'` line:** I ran it in a temporary folder against a clone of this repository.
  - It exited 0 with nothing on stderr, and every stdout line parsed as JSON.
  - `board`, `ticket`, `jobs` and `decisions` answered. An unknown job and an unknown project were tool errors.
  - `board` with `all: true` was cut at 8,000 characters with `cut: 94651 more characters`.
  - `ticket AR0896` left out the owner's quoted words.
- **Real CLI with `T3CODE_THREAD_ID` set:** `spawn`, `decision answer`, `update`, `config` and `ticket status` were refused; `board`, `decisions --open` and `mcp --help` ran. `merge` was not in that config; `test/t3-thread.test.ts` covers its refusal with the real delivery plugin.
- **Stale lines:** I searched `T3 Code`, `t3code`, `arthur mcp`, `server-runtime` and `command.refuse` outside `spec/features`, and found no line the branch made false.

PASS