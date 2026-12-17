# AR0780 - Review 1

- Job: 2026-12-14-review-c56e93a9
- Branch: arthur/2026-12-14-worker-d4860338
- Commit reviewed: 27f77eec361f8798935690d2180801b883d4222a
- Verdict: PASS

## Final message

The branch does what AR0780 asks. I found no blocking findings.

The refusal is in `packages/marketing-meta/src/meta-command.ts:63-64`. It runs after the existing check that refuses another project's agent and before the `piece`/instance lookup, so it comes before every verb's dispatch: reads, drafts and writes, and any verb a later entry adds to `SPEC`.

**How a session is told apart.** `actor` comes from orchestration's `actor.ts`, matching `ARTHUR_ORCHESTRATION_FOLDER` against `sessionList`. That gives `coordinator`, `agent:<p>`, or undefined outside every session. `orchestration.sessions` is built in `setup` of every process from the project files (`sessions.ts:31-43`), so the coordinator's CLI process sees the agent entries too.

**Whether a missing or empty `orchestration.sessions` answer fails open.**
- The answer can only be missing when the `actor` answer is missing too, since the same plugin provides both. With no actor, the caller counts as "the owner's shell" and passes. That is the rule as specified, and the base behaved the same.
- The list is never empty: the coordinator's entry is always first.
- Any non-agent actor that is not empty (`coordinator`, or a future session name) is refused, so the check fails closed.

**Tests.** The test `a project with its own agent is that agent's alone...` in `packages/marketing-meta/test/meta-command.test.ts` covers:
- the coordinator refused with the exact line for `scheduled`, for `drafts` with no `--project`, and for `publish`, with `graph.seen` empty;
- `agent:shop` and `agent:shop/marketing` passing;
- `agent:blog` refused with its own line;
- `site`, which has no agent, still the coordinator's;
- the owner's shell passing;
- `meta` registered without `inJob`.

**Hand mutations.** Removing `actor !== ""` would refuse the owner's shell, removing `agent === null` would refuse `agent:shop`, and removing `.flat()` would mean nothing is ever refused. Reading the test, each of these breaks one of its assertions. I did not run them; `npm run mutate`'s 13 mutants were all caught, but I did not check which mutations it made.

**The coordinator role change** (`packages/orchestration/roles/coordinator.md:49`, on the always-review list through `**/roles/**`). It is accurate: it limits the coordinator's `arthur meta` reads to projects without their own agent and says the command refuses it otherwise. It loosens nothing and contradicts nothing in `project.md:36`, the command's page, `docs/plugin-api.md:256`, or roadmap entry 122. The search for the old wording ("the coordinator for any project") finds it only in the AR0770 plan and this ticket's own description, both historical. The branch has no `findings.md` for this ticket.

## Notes
- (security) `packages/marketing-meta/src/meta-command.ts:61`: the coordinator can get past the refusal by changing one environment variable. `actor` comes only from `ARTHUR_ORCHESTRATION_FOLDER` (`sessions.ts:46`), which the coordinator's own bash inherits and can change. `ARTHUR_ORCHESTRATION_FOLDER=<home>/orchestration/agents/shop arthur meta scheduled --project shop` passes as `agent:shop`, and `env -u ARTHUR_ORCHESTRATION_FOLDER arthur meta ...` passes as "the owner's shell". The same holds for the older check on another project's agent. So this refusal guards against a slip, as orchestration's docs already say of `actor.chat`, while `meta.md:14` reads as if the Meta accounts were "that agent's alone".
- (minor) `packages/marketing-meta/test/meta-command.test.ts:170-172`: `graph.seen` being empty only proves something for `scheduled`. `drafts` never calls Graph, and I did not check whether `publish` without `--decision` does. Asserting the exact refusal line already pins the order.

## Checks (on 27f77eec)
- `npm run check`: tsc, exit 0.
- `npm test`: 2052 tests, 1987 pass, 0 fail, 65 skipped, exit 0.
- `npm run mutate`: `mutate: 13 mutants, 13 caught, 0 survived`, with no `not run (time)`.

PASS