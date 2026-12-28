# AR0882 - Review 2

- Job: 2026-12-28-review-185e3588
- Branch: arthur/2026-12-28-worker-5c7c4809
- Commit reviewed: 84c285801cb10fe0a5a564432012df7c7adc9165
- Verdict: PASS

## Final message

No finding fails the branch. Every Done-means point holds on the tip. Since review 1's commit (`90e63ea7`), the branch's own changes are the new job-home test, the `ps` sentence in the docs, one test comment and the budget raise.

I ran the real CLI with the real orchestration and session plugins from a Python subprocess with no `ARTHUR_` variable and `TZ=Asia/Tokyo`. Its parent was a stand-in agent of `shop/marketing`:

| Command | Under the agent | With no agent above |
|---|---|---|
| `who` (test command) | `agent:shop/marketing`, project `shop` | no actor, no project |
| `who --project blog` | same agent, project `blog` | project `blog` |
| `send x.png` | the agent's own chat only | every channel |
| `restart` | picks the role agent, not its lead | picks the coordinator |
| `restart --project blog` | picks blog's agent | picks blog's agent |

`events.jsonl` names `agent:shop/marketing` for all five commands under the agent, and the terminal's user for the other five.

- **Review 1's notes:** the home passed to `insideJob` is now tested, and `coordinator.md` says what happens when `ps` is missing or fails.
- **Budget raise:** it was needed. With the old number the structure test fails with `has 3860 source lines, over its line budget of 3850`. The new 3900 is a multiple of 50, as the styleguide asks.
- **File size:** `orchestration.ts` is yellow at 216 lines. The branch adds two lines, so it was already yellow on the base.

## Notes

- (minor) test/structure.test.ts:49: The budget raise is only in the commit subject and the worker's message. The merge's `outcome.md` has to show it (3802 to 3900).
- (minor) packages/orchestration/src/coordinator.ts:54: On a server not in UTC, the first start after the merge does not recognise the old local-time pid file. It then skips the `exitWaitSeconds` wait once. The worker's message covers this by advising `/restart`.

## Checks

All on `84c28580`:

- **`npm run check && npm test`:** the type check passed. Tests: 2566 run, 2500 passed, 0 failed, 66 skipped. The skips name no systemd user manager, a refused Unix socket or the job's sandbox, so the real tmux tests did not run here.
- **`npm run mutate`:** three calls, the first two cut by time. 81 mutants, 78 caught, 3 survived, none left unrun. The survivors are the worker's three, and I count none as a missing test:
  - `coordinator.ts:54`, `-p` dropped: `ps` takes a bare pid the same way. I relied on the worker's and review 1's comparison for this.
  - `cli.ts:61`: only a return type changes, which Node strips.
  - `sessions.ts:91`, `return ""` deleted: an `undefined` key matches no parent either.
- **Nine mutations by hand, all caught:**
  - `sessions.ts`: wrong job home, farthest agent instead of nearest, no `ps` cache, no job check, variable ignored.
  - `coordinator.ts`: `TZ` dropped.
  - `context.ts`: start time read as local.
  - `restart-command.ts`: project match dropped, own session never matched.
- **Start time:** `ps -p` and `ps -A` gave the same start time for one process in 12 readings each.
- **Worker's search table:** I recounted `sessionOf` (29), `startTime` (19), `ownProject` (15), `actor.project` (8) and `coordinator.pid` (14), and all match. I found no stale line in the docs, roadmap or source comments I searched.
- **Clean checkout:** `git status --short` is empty after every mutation was restored.
- **Not run:** omp's real eval kernel, and macOS.

PASS