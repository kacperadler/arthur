# AR0882 - Review 1

- Job: 2026-12-28-review-8caf0ce4
- Branch: arthur/2026-12-28-worker-5c7c4809
- Commit reviewed: 90e63ea70597cd0812cec51f6954cf4967f18ea4
- Verdict: PASS

## Final message

No finding fails the branch. On top of the diff, I ran the real commands with real orchestration and session plugins under a stand-in role agent. Each ran from a Python subprocess with no `ARTHUR_` variable and `TZ=Asia/Tokyo`:

| Command | Result |
|---|---|
| `who` (test command) | `agent:shop/marketing`, project `shop` |
| `who --project blog` | same agent, project `blog` |
| `restart` | picks role agent `shop/marketing`, not its lead |
| `restart --project blog` | picks blog's agent |
| `send x.png` | goes to the agent's own chat only |
| `agent tell shop` | marked `[from agent:shop/marketing]` |
| `decision close BL-D1` | refused, as another project's |
| `who`, `restart` with no agent above | terminal and coordinator, as before |

`events.jsonl` named the agent as actor for each of the agent's commands.

- **Done means:** the reused, missing and broken pid file, nearest agent, job, variable-wins and `ps`-once cases each have a test in `process-session.test.ts`. The refused spawn for another project is tested there too.
- **`arthur restart` test:** it uses the fake host's `actor`, because the session plugin may not be tested against real orchestration. The run above covers the two together.
- **File sizes:** `orchestration.ts` counts 216 lines (yellow). The branch adds two lines, so it was already yellow on the base.

## Notes

- (minor) packages/orchestration/src/sessions.ts:81: The home passed to `insideJob` is untested. Replacing `dirname(folder)` with `folder` leaves `process-session`, `project-agents` and `sessions` tests green, because the job test sets `ARTHUR_JOB` and never uses the cgroup scope. The effect is small: the core's own `insideJob` still stamps the job and refuses commands, and removing the refusal itself is caught.
- (minor) packages/orchestration/src/coordinator.ts:54: On a server not in UTC, the first start after this merge does not recognise the old local-time pid file. It then skips the `exitWaitSeconds` wait for the previous agent, once. The worker's message names only the terminal and "down" effects. The machine I reviewed on runs in UTC, where nothing changes.
- (minor) packages/orchestration/src/sessions.ts:83: If `ps` is missing or fails, the command silently passes as a terminal's, as it did before the branch. The docs do not say so.

## Checks

All on `90e63ea7`:

- **`npm run check && npm test`:** the type check passed. Tests: 2554 run, 2488 passed, 0 failed, 66 skipped. The skips I read name no systemd user manager or a refused Unix socket, so the real tmux tests did not run here either.
- **`npm run mutate`:** three calls, the first two cut by time. 81 mutants, 78 caught, 3 survived, none left unrun. All three are equivalent, so none is a missing test:
  - `coordinator.ts:54`, `-p` dropped: `ps -o lstart= 1` and `ps -o lstart= -p 1` printed the same here.
  - `cli.ts:61`: only a return type changes, which Node strips.
  - `sessions.ts:91`, `return ""` deleted: an `undefined` key matches no parent, as `""` matches none.
- **Hand mutation of `dirname` at `sessions.ts:81`:** survived, 30 of 30 tests passed. I restored the file, and `git status --short` is clean.
- **Worker's search table:** I recounted 8 of its 14 names, and all match.
- **Not run:** omp's real eval kernel, and macOS.

PASS