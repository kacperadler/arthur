# AR0792 - Review 2

- Job: 2026-12-17-review-ea1509d4
- Branch: arthur/2026-12-14-worker-f9be5b60
- Commit reviewed: 80f0517cd78053da8dda5b93d9f15ce652bc5a6d
- Verdict: FAIL

## Final message

## Findings

1. **`packages/orchestration/roles/project.md:55` (also `:11` and `:83`) gives role agents the lead's commands.** Line 55 says "`arthur coordinator stop <project>` ends this session … The owner reaches this session from a terminal with `arthur attach <project>`." Line 11 says `arthur coordinator context <project>` prints this session's context. Line 83 forbids only `arthur coordinator stop` without your project. The branch registers this same file as the role of every role agent (`agent-<name>`, `orchestration.ts:113-115`). It also moved a role agent's stop, attach and context to `<project>/<agent>` (`coordinator-commands.ts`, `docs/commands/coordinator.md` "Role agents"). It added the "Several agents in one project" section to this file but left these lines as they were.
   - **Effect:** if the owner asks a role agent to stop itself, the role tells it to run `arthur coordinator stop shop`. That ends the lead's session, not its own, and nothing refuses it.
   - **The agent cannot tell itself from the lead.** Its prompt never gives its own name, so it can't work out the right form. I checked by temporarily adding one line to the "a role agent's context …" test in `role-agents.test.ts`, which prints every context line containing `shop/marketing`, `agent-marketing` or `shop+marketing`. Only the missing-criteria warnings ("the agent-marketing goes without it") contain any of them. In a project that has its criteria files, a role agent without a brief file gets nothing that names it.
   - **Rule broken:** the review criteria fail a branch when a role line still says what the branch changed.
   - **Fix:** add a line to the new section giving a role agent its own `<project>/<agent>` form for stop, attach and context. Or have the role agent's context name the agent.

## Notes

- (risk) `packages/orchestration/src/coordinator-commands.ts:57`: `arthur coordinator stop <project>` run from a role agent's session stops its lead and is not refused. The new rule covers only another agent's jobs, not another agent's session.
- (minor) `packages/orchestration/src/coordinator-commands.ts:21`: `shop/a/b` is split on `/` and refused as `has no agent a`, which misnames what was asked. It is still refused.
- (minor) `packages/orchestration/src/sessions.ts:79`: a chat whose plugin name is misspelt (`discrod`) loads. Only the `arthur doctor` line catches it (`provides no channel.send`), and that line blocks `arthur run`. Same behaviour as the lead's chat before this branch.

The parts you asked me to check first:

- **Round-1 finding is fixed.** I put `AGENT_NAME` back to the round-1 form `/^[a-z0-9-]+$/`. The "refused at load" test then fails: `role "agent-x-": expected a name of lowercase letters, digits and dashes` instead of the load refusal naming the project and agent. Restored with `git checkout`.
- **(1) `roles/coordinator.md`:** one line changed. It only adds the `[from agent:<project>/<agent>]` mark, with the same "never the owner, never his answer to a decision" clause. No rule is weakened.
- **(2) Approve, merge and other projects:** a role agent's session carries `project`. So the existing guards keyed on `sessionOf(sessions)?.project` apply to it: `spawn-rules.ts:32` (another project's spawn or continue), `decision-commands.ts:59` (another project's decisions) and `autopilot`. Merge and `planned` still need the owner's decision through `decision-use.ts`. I mutated `sessions.ts:61` to set `project: undefined` for role agents; 6 tests in `role-agents.test.ts` fail. Restored.
- **(3) Chats:** a role agent's chat that is missing, not an object, has no `place`, has an extra key, or sits under a misspelt `agents` or `chat` key is refused at load (`chatProblem`). The tests cover each shape. Two agents in one place are refused at load. An unmatched place still falls back to the coordinator, as before this branch.

## Checks (on 80f0517c)

- `npm run check`: pass, no output.
- `npm test`: 2063 tests, 1997 pass, 0 fail, 66 skipped.
- `npm run mutate`: one call, `39 mutants, 37 caught, 2 survived; 61 not run (time); 141 not run (--max 100)`. I did not resume it, so it has not reached 100 mutants. The two survivors, `context.ts:55` and `coordinator.ts:71`, are hunks that only change an erased parameter type, so no test can catch them.
- Hand mutations, each restored with `git checkout -- <file>`:
  - `AGENT_NAME` back to the old form: the "refused at load" test fails.
  - Role agent session without `project`: 6 tests fail.
- `git status` is clean after all of the above.

FAIL