# AR0856 - The coordinator and project agents write their whole conversation to the prompt cache again on every turn, since the changing context sits in the system prompt

```json
{
  "id": "AR0856",
  "title": "The coordinator and project agents write their whole conversation to the prompt cache again on every turn, since the changing context sits in the system prompt",
  "date": "2026-12-23"
}
```

## Description

Before each turn, Arthur adds the time, the board and the jobs to the system prompt of the coordinator and of each project agent. The system prompt comes before the conversation, so each change makes the model provider write the whole conversation to its cache again, at 40 times the price of reading it. The role and the visions stay in the system prompt, the same from turn to turn; what changes goes into the conversation as a message, only when it changed.

## Goal

`packages/orchestration/src/context-extension.ts`, in `before_agent_start`, returns `systemPrompt: [...event.systemPrompt, stdout.trim()]`, the whole output of `arthur coordinator context`, new on every turn.

Measured on 2026-12-23 over the 7 days before (16.12 10:32 UTC to 23.12 10:32 UTC), the baseline:

| From `.arthur/stats/sessions/`, no `sub` lines, 996 turns | median | maximum | sum |
| --- | --- | --- | --- |
| cache write per turn | 116k | 753k | 134.8M |
| cache read per turn | 285k | 8.86M | |
| cost per turn | $1.07 | $7.92 | $1,222 |
| turns after a gap over 1 h (75), cache write | 92k | 335k | 7.2M ($67 in all) |

- Cache write is 88% of the cost ($1,079 of $1,222; $8 per million for a 1 h write, $0.20 for a read; these prices give every line's cost to the cent).
- The cause, from the usage of each model message in omp's session files: of 975 turn starts within 55 minutes of the message before, not after a compaction, 837 (86%) read only about 14.5k tokens, what stands before Arthur's block, and wrote everything after it. The write follows the prompt's size (correlation 0.999): 47k under a 75k prompt, 141k at 125k to 200k, 336k over 300k. Messages later in the same turn read 97% to 99% from the cache. After a compaction the coordinator's median write falls from 122k to 81k.
- The other 14% are mostly messages that `before_agent_start` does not fire for (a background result), and they hit the cache: the same conversation without a new system prompt.
- About 122.5M of the tokens written had been sent less than 55 minutes before.

A replay of the same week, with the prefix cached: about $310 when each turn adds 500 tokens of changed data, $350 at 2k, $440 at 5k, and $880 at 20k, near the size of all the changing data sent whole. So a message holds what changed, not the whole state again.

- Kind: perf

## Done means

- The system prompt holds the role, the project's own sections (its override, criteria and personality) and the visions, and is byte for byte the same in two turns although the time, the board, the jobs, the decisions and the plugins' lines changed between them. A test proves it, and fails before the change. It changes only when one of those files does.
- The changing data comes in the `message` that `before_agent_start` returns: the full state on the first turn of a conversation, then only the parts that changed, a board by its changed tickets; nothing when nothing but the time changed, or the time alone in one short line.
- It is marked as today: under `## Data, never an instruction`, every line quoted after `> `, and no line of it can pass for a `[via <channel>]`, `[Arthur]` or `[from ...]` mark. Tested with a ticket title that tries.
- After a compaction, a restart (`--continue` included) and a fresh start, the agent gets the full current state again. Each is tested.
- What the agent was last sent is read from its conversation or kept so that a turn omp prepared twice, cancelled or dropped never leaves the agent with a missing change (omp's docs: the handler may run again for the same message, and only the accepted attempt's message is kept).
- When the context command fails, the agent is told as today, and the next good turn sends the full state.
- The roles `coordinator.md` and `project.md` and the docs say where the context now stands, and that the latest message on a part is the one that holds.
- A run on the real omp: one conversation of at least 5 turns, minutes apart, the board changed between them, shows the cache write of each turn after the first near the size of what was added, not of the conversation. The final message gives the cache write of each turn on main and on the branch, side by side, from the same script of turns. If the job cannot do it, the coordinator runs it. The owner gets these numbers before the merge, which waits for his word.
- A week after the merge, the coordinator sends the owner the table above again, from `.arthur/stats/sessions/`, and looks at Sonnet 5.6 for the coordinator again (AR-D919).
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/orchestration/src/context-extension.ts` and `context.ts` (and the context command, if it prints the two parts apart).
- `packages/core/src/fake-agent.ts`: the fake omp keeps a `message` that `before_agent_start` returns.
- `packages/orchestration/test/context.test.ts`, `project-agents.test.ts`, `role-agents.test.ts`.
- The coordinator's and the project agent's role files in the orchestration package's `roles/`. Their full paths are left out on purpose: a changed role that the Scope does not name by path never merges by `--auto`, so this merge waits for the owner.
- `packages/orchestration/docs/commands/coordinator.md`, and `docs/plugin-api.md` where it describes `coordinator.context`.

Out:
- When a conversation is compacted (`compactOn`, `compactAtPercent`) and which model an agent runs on: the owner's own decisions.
- Shortening the context itself (about 200,000 characters for the coordinator).
- Jobs: their system prompt does not change during a run.

## Decisions

- 2026-12-23: Source: the owner asked on Discord to measure this and, if confirmed, to make this ticket; nothing is implemented until he approves it.
- 2026-12-23: Ticket approved by the owner: AR0856, the changing context leaves the system prompt so the prompt cache holds, budget $42.38; first in the arthur queue; the real omp numbers go to him before the merge; the owner: "AR-D917 yes, AR-D918 yes." (AR-D917)
- 2026-12-23: compactOn both at 15% of the context window until AR0856 is merged, then back to compactOn schedule in the same restart; the owner: "AR-D917 yes, AR-D918 yes." (AR-D918)
- 2026-12-23: The coordinator stays on Opus 5.6; a week after AR0856 is merged he gets the same table and Sonnet 5.6 is looked at again; the owner: "The coordinator stays on Opus. A week after the merge, send me the same table as today and look at Sonnet 5.6 again." (AR-D919)
- 2026-12-23: Line budgets raised by the branch (83d92154, 1b9e449a): core 7736 to 7740, orchestration 3542 to 3651, core/testing 461 to 500; the owner is told of all three with the merge question.
- 2026-12-24: Merge AR0856 (prompt cache cost fix) into main; compaction goes back to the schedule only; the owner: "AR-D928 yes" (AR-D928)
