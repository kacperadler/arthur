# AR0851 - Review 1

- Job: 2026-12-27-review-93998672
- Branch: arthur/2026-12-26-worker-4096139f
- Commit reviewed: 63eef286dccc769d6e78adf1f6069dcb9f3949a9
- Verdict: PASS

## Final message

No finding blocks the merge. The diff meets every point of roadmap entry 118 and the ticket's Done means, except the unbuilt shared-agent target (entry 130), which the worker declares. The budget raise from 3756 to 3802 is already in main's Decisions (2026-12-27). `inbox-extension.ts` going yellow (203 lines) is explained in the worker's message.

What I checked in the code and tests:
- **Hop limit:** hops 1 to 4 pass and the fifth is refused, naming the chain and queueing nothing. This is tested in-process and with two fake agents running the real inbox extension.
- **Reset:** the owner's channel messages and Arthur's messages start the count again, including ones that join mid-turn or as the turn ends.
- **Redelivery and removal:** a message handed over again recomputes its chain from its file. A message queued for a removed role agent moves to its lead with its chain.
- **Notice:** secrets are redacted before the 300-character cut, it goes to the receiver's chat, and silent mode holds it.
- **Docs:** README, plugin API, activity, the command pages and the roles match the behavior. The one stale line I found is in `spec/vision.md`, already F1.

## Notes

- (bug) packages/orchestration/src/inbox-extension.ts:195: words the owner types in an attached session do not restart the hop count. `arthur attach` is a documented way to talk to an agent, but only a `[via <channel>]` message or an `[Arthur]` prompt resets `inbox/chain`. After a turn holding hop 4, an owner who types "tell marketing X" in the pane gets the fifth-hop refusal, which wrongly says there was "no message of the owner". It errs towards refusing, and a channel message clears it. `agent-tell.test.ts` pins this ("Typed in the pane."), but neither `docs/commands/agent.md` nor the worker's message says so.
- (minor) packages/orchestration/src/inbox-extension.ts:87: `compose` saves the chain before the hand-over succeeds. If `sendUserMessage` throws or omp drops the continuation, a background tell from the earlier turn counts from the new messages until the next hand-over.
- (minor) packages/orchestration/docs/commands/agent.md:25: the refusal outside a session still says "the coordinator or a project agent", though a role agent may tell too. The message text is unchanged from the base.

## Checks

All ran on 63eef286dccc769d6e78adf1f6069dcb9f3949a9.

| Check | Result |
|---|---|
| `npm run check && npm test` | type check clean; 2530 tests, 2464 pass, 0 fail, 66 skipped |
| `npm run mutate` | first call cut by time with 3 not run; the second finished: 74 mutants, 70 caught, 4 survived |
| 12 mutations by hand | all caught by `agent-tell`, `project-agents` and `role-agents` tests |
| `npx arthur agent --help` | `unknown command agent`: this checkout has no `arthur.config.ts` |

- **Skipped tests:** the skip reasons printed were no systemd user manager and no Unix sockets here, so the tmux-based inbox tests did not run.
- **Survivors:** none is a missing test of a key behavior.
  - `inbox-extension.ts:24` (two mutants) is a type-only line that Node strips.
  - `agent-command.ts:23` only puts back an unused variable.
  - `inbox.ts:95` drops a check that is never false, since `target` falls back to the coordinator, always first in the list.
- **Hand mutations:** they covered:
  - the limit at 3 and at 5, the owner/Arthur reset, and the longest-chain sort
  - redaction, the 300 cut, the notice's chat, and the self-refusal
  - both conditions on the `[Arthur]` prompt, saving the chain, and carrying the chain in the queue
- **Real omp:** the installed omp 18.18.7 has a `before_agent_start` event with a `prompt` field, which the reset reads. I did not run a live turn, so that it holds the `[Arthur]` text as sent is still an inference.
- **Not run:** a real `arthur agent tell` between live sessions. The worker's suggestion to try one after the merge stands.
- **Tree:** clean after the mutations, still at the reviewed commit.

PASS