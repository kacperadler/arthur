# AR0792 - Review 1

- Job: 2026-12-16-review-7cff3284
- Branch: arthur/2026-12-14-worker-f9be5b60
- Commit reviewed: 347c90cb2c8263ca6be2ba3bfb639b29ece4f53f
- Verdict: FAIL

## Final message

The branch fails: agent names that the new load check accepts still break setup, with an error that names neither the project nor the agent.

## Findings

1. **packages/orchestration/src/sessions.ts:25 (`AGENT_NAME = /^[a-z0-9-]+$/`), with packages/orchestration/src/orchestration.ts:114-115 (`registerRole` of `agent-<name>`)**
   - **What's wrong:** The load check and the core's role-name rule disagree. The load check accepts any run of lowercase letters, digits and dashes. The core's role registry (`packages/core/src/roles.ts:80`, `NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/`) does not accept every such name once `agent-` is put in front.
   - **What happens:** An agent named `x-`, `-x` or `a--b` passes the load check. Setup then throws the core's error instead. I loaded each through the plugin on the fake host with a throwaway test (now removed):
     - `x-` → `role "agent-x-": expected a name of lowercase letters, digits and dashes`
     - `-x` → `role "agent--x": …`
     - `a--b` → `role "agent-a--b": …`
     - `9` loads.
   - **Why it matters:** Done means says a wrong-form name is "refused at load, naming the project and the agent". These names get neither. The message also contradicts itself, since each name is made only of lowercase letters, digits and dashes. Because the throw happens in setup, one such key in a project file stops Arthur from loading, with no pointer to the file or the agent.
   - **Why the tests miss it:** The refusal test (`role-agents.test.ts:74`) tries only `Seo`, `a+b`, `a/b`, `a.b` and `""`. The test that pins the form (`a0-z9`) does not cover leading, trailing or doubled dashes.
   - **Fix:** use the core's form for `AGENT_NAME` (`/^[a-z0-9]+(-[a-z0-9]+)*$/` keeps `agent-<name>` valid), and add those names as refusal rows.

## Notes
- (risk) packages/session/src/restart-command.ts:53: `arthur restart` typed in a role agent's own shell restarts the lead. It looks the session up by `project` only, though `ARTHUR_ORCHESTRATION_SESSION=agent:<project>/<agent>` is set there. The worker says the restart doc states this, and entry 116 names only `/restart` per channel, but a role agent that restarts itself this way ends its lead.
- (minor) packages/orchestration/roles/project.md:63: "tells the other agents" also covers role agents, but `arthur agent tell` refuses a role agent as a target until roadmap 118. The role text promises more than the command allows today.
- (minor) packages/stats/src/spend-read.ts:41: the recursive read stays under `sessions/`. A directory whose name ends in `.jsonl` would make the read throw EISDIR; the old top-level read had the same flaw. No double count: the lead writes `agent:shop.jsonl`, the role agent `agent:shop/<agent>.jsonl`.
- (risk) packages/orchestration/test/role-agents.test.ts: after my runs, nine test processes were still running: fake `omp` sessions (one with `--session-dir …/agents/shop+seo/sessions`) and fake job agents. I stopped them all. They most likely came from the mutate run that was cut by time, not from a normal test run [INFERENCE].

On your five risks:
1. **`/restart` by chat:** it matches channel, place, and bot (falling back to `channel.main`), by the same rule as orchestration's `sessionFor`. If nothing matches it falls back to the project's lead, then to the coordinator. `coordinator.restart` now kills exactly `=<session>` by session name. Only the CLI case in the first note can hit the lead by mistake.
2. **Name collisions and folders:** `shop-app` and `shop/app` get `agents/shop-app` vs `agents/shop+app`, and `coord-shop-app` vs `coord-shop+app` in tmux. The session plugin builds each folder from `basename()` of orchestration's folder. Project names exclude `+` and `/` (core `NAME`), so nothing can collide or leave its folder.
3. **Stats reader:** no double count and nothing read outside `sessions/` (see the note above).
4. **Role text:** `roles/project.md` and `roles/coordinator.md` follow entry 116's role text. The only gap is the tell wording in the note above.
5. **Line budgets and `orchestration.ts` at 202 lines:** the raises are recorded in the ticket's Decisions, and the worker's message explains the move into yellow. The structure test passes inside `npm test`.

## Checks (on 347c90cb)
- `npm run check`: passed (tsc, no output).
- `npm test`: 2063 tests, 1997 pass, 0 fail, 66 skipped, exit 0. Free inodes stayed steady, around 5.1M.
- `npm run mutate` (one call, about 25 minutes): 37 mutants, 35 caught, 2 survived, 63 not run (time). It was not resumed. Both survivors are hunks reverted to the base that only change a type: `context.ts:55` and `coordinator.ts:71`. They behave the same at runtime, as the worker said.
- Throwaway probe on the fake host, agent names `x-`, `-x`, `a--b`, `9`: results are in finding 1. The probe file is removed and `git status` is clean.
- Leftover processes: all nine are stopped, and `ps` shows none of them remaining.
- I did not run the real-tmux tests: they are skipped in this sandbox, so I judged them from the fake-tmux tests.

FAIL