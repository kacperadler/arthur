# AR0214 - Plan

- Job: 2026-12-13-plan-c341946a
- Planned at: 955bee8f1e44c4f47689a14219bef70efb641fef

## Approach

Most of what the owner wants already exists. Discord turns every channel of the server except the main one into a place (entry 89). A place can hold an agent (85). Each agent session has its own inbox, its own outbox and its own record of the owner's answers (86, `inbox.ts`, `decision-proof.ts`). The board, the decision log and the merge all take a lock, so two writers in one project are already safe (`arthur ticket`, `decision-lock.ts`, delivery's `merge.lock`). The first step therefore adds a few specialised agents beside a project's agent, using the same parts. It adds no new chat model and changes neither the core nor Discord.

This ticket's worker changes only `spec/roadmap.md`, plus a small change to `spec/vision.md`. Each new entry is built later as its own ticket.

**First step: three new entries, 116 to 118, placed right after 88.**

- **116. Role agents in one project: processes, chats, prompts.**
  - A project's file gains `orchestration.project({ chat, agents: { landing: { chat }, app: { chat }, marketing: { chat } } })`. Each agent has its own Discord channel id as its `place`.
  - `chat` stays required. It is the project agent, called the **lead** below.
  - Agent names use lowercase letters, digits and dashes.
  - Refused at load:
    - `agents` without a `chat`;
    - two agents, in any project, in one place;
    - a name of the wrong form.
  - Each role agent is one more supervised `omp`, in the same way as 85:
    - session name `agent:<project>/<agent>`;
    - folder `agents/<project>+<agent>`;
    - tmux session `<coordinator>-<project>+<agent>`.
    - `+` and `/` cannot appear in a project or agent name, so a name never collides with another project's lead. A project `shop-app` and a project `shop` with an agent `app` stay apart.
  - Its role is `agent-<name>`, which orchestration registers with `roles/project.md` as the role file. The agent's brief is then the core's existing project override, `<rolesDir>/agent-<name>.md`, and its tone is `agent-<name>.personality.md` or else `personality.md`. No new file reader is needed: `host.jobs.prompt` already reads both (`roles.ts` 130-137).
  - All agents run on `roles.project`'s model.
  - These commands take `<project>/<agent>`: `arthur attach`, `arthur coordinator stop`, `arthur coordinator context`.
  - `ARTHUR_ORCHESTRATION_SESSION` names the role agent, so stats names its turns.
  - The session plugin stops building folders from the project name (`session/src/sessions.ts:16`). It takes each folder from orchestration's `orchestration.sessions` answer.
  - `coordinator.restart` takes a session name instead of `project`. Each role agent then gets its own handoff, compaction, restart and start notice (88). `/restart` sent in a role agent's channel restarts that agent (`sessionFrom` already matches by chat).
  - `roles/project.md` gains one section, "Several agents in one project", with the rules below.

- **117. Role agents: who owns a job, who is woken, who answers where.**
  - A job is owned by the session that started it. That is the `by.actor` stamp of its `job-started` event (entry 99, `core/src/actor.ts:19`). Orchestration keeps it in its own folder as `owners/<job id>`, written to a temporary name and renamed.
  - A job started by no session (delivery's next review, the terminal) takes the owner of the newest earlier job of one of its tickets, else the lead. A continue keeps its owner.
  - Each job routes to its owner's inbox or channel: the job's end, its blocked-on-owner notice and decision, and the `Jobs not ended` lines.
  - `coordinator-message` may name `job`, and it then goes to that job's owner. Delivery's messages about one job add it (hand-back, CI wait, merge recovery). AR0770's polling can use the same field to reach the marketing agent. Every other message about a project goes to the lead: uptime, GitHub, schedule.
  - Each agent's context gains `## Agents of <project>`, with each agent up or down and which one it is. The project's jobs show their owner.
  - A continue of another role agent's job is refused by `beforeSpawn`, the same kind of slip check as `spawn-rules.ts`. The lead may continue any job of its project.
  - A removed role agent's queued messages and unsent replies go to its lead, else to the coordinator. Its jobs then wake the lead.

- **118. Role agents talk to each other.**
  - `arthur agent tell` accepts `<project>/<agent>`.
  - Each tell carries a hop count, which stops loops:
    - a tell from a turn that holds an owner or Arthur message starts at 1;
    - a tell from a turn of only `[from …]` messages counts one more than the highest of them;
    - a fifth hop is refused, naming the chain, and the agent asks the owner instead.
  - The owner can read along: each tell is also a one-line notice in the receiving agent's channel, `<from> to <to>: <first 300 chars>`. Silent mode holds these notices as it holds others.
  - The talk is kept in `events.jsonl` and in the activity log.

**What each agent may do alone, and who answers where (the role text for 116 to 118):**

- **Every agent, alone, within its project:**
  - read the whole board, the jobs and the decision log;
  - create `planning` tickets;
  - spawn plans, and spawn workers on tickets the owner approved;
  - run `review-needed` and `review`;
  - continue, steer and stop its own jobs;
  - autopilot pre-approval under the existing criteria;
  - tell the other agents.
  - Stop and steer are core commands with no hook, so for another agent's job they are a role rule only.
- **The lead, in addition:** every job of the project; the project-wide messages; the jobs of a removed agent.
- **Only on the owner's recorded word, in the channel of the agent that asks:** approving a ticket, a merge, `--budget 0`, `take-main`, and every outside action. AR0770's marketing-meta writes are already planned to need a decision id.
- **Who answers where:** each agent answers only in its own channel. The coordinator keeps the main channel, `maxAgents`, the morning report and the work across projects.
- **Never:** another project's work, `stopall`, or the morning report.
- The marketing agent works with drafts and tickets until marketing-meta lands. AR0770 then routes to it through 117's `job` and `agent` routing.

**Later entries, the rest of AR0214:**

- **119. Questions with answers.**
  - `arthur agent ask <to> '<q>' [--within <min>]` creates a question with an id. `arthur agent answer <id>` is accepted only from the session that was asked.
  - A question still unanswered at its deadline comes back to the asker once, and a late answer is refused.
  - A question may cross projects; work across projects still goes through the coordinator.
  - Questions and tells share one hop count.
- **120. Group places.**
  - A new orchestration option, `groups: { <name>: { chat, members } }`.
  - The owner's message reaches the members he names, else the group's first member.
  - Each member replies in the group place, and the other members get that reply as `[from …, group <name>]`.
  - Refused at load: a member that does not exist, or a group with fewer than 2 members.
- **121. A daily cap on agent-to-agent turns.**
  - A count of turns per session per day, kept by orchestration, with no dependency on stats.
  - Over the cap, that session's tells and asks are refused, with one notice in its chat.
- **79 rewritten.**
  - Business roles (marketing, sales, research) become standing agents above projects. They talk directly through 118 to 121, not only through the coordinator.
  - Every action that leaves the company waits for the owner's recorded decision.
  - One Discord server per agent is one named Discord bot instance per server, with the agent's chat on that bot's main channel. A group server is a bot whose channels are group places.
  - 79 depends on 77, 78, 119 to 121 and AR0131, and is split when it is planned.

**What happens to entries 85 to 87:** they are built (they list their tickets), so their delivered text stays. Each gains one line, `- Extended (AR0214): …`, naming what 116 to 118 change. For 86, that is "a job's end wakes the agent that owns the job".

**Vision:** decision 22 (the owner, 2026-12-13) is added, the orchestration row is updated, and so is "Where the less obvious parts live".

**Left alone:**
- the core, discord and telegram;
- the board and the decision log formats;
- `maxAgents`, still one count across every agent;
- silent mode, still one switch;
- the coordinator's role.

## Not available directly

- none

## Files

- `spec/roadmap.md`:
  - new entries 116, 117 and 118 after entry 88, each with Package, Delivers, Done means and edge cases, Depends on, Size and Covers;
  - new entries 119, 120 and 121 placed before 79;
  - entry 79 rewritten as above;
  - one `- Extended (AR0214):` line each in 85, 86 and 87.
  - Each entry that grows orchestration or session states the line-budget raise its ticket will need.
  - Examples use made-up names only (`shop`, `landing`, `app`, `marketing`).
- `spec/vision.md`:
  - decision 22 (role agents inside a project, each in its own channel; agents talk directly; the coordinator stays);
  - the orchestration row of the plugins table;
  - "Where the less obvious parts live", the line on a project's agent: role agents and who owns a job.

## Risks

- **Line budgets.** Orchestration is at 3322 of 3322 weighted lines and session at 1049 of 1049. I counted this with the structure test's formula, `max(1, ceil(length/160))`. Entries 116 to 118 cannot be built without raises. Each entry states its raise, which needs the owner's word.
  - [INFERENCE] estimate: orchestration about +120 for 116, +90 for 117, +60 for 118; session about +15 for 116.
- **Memory.** Entry 85's doc puts each agent at about 0.7 GB outside the jobs' slice. A lead with 3 role agents is about 2.8 GB for one project. Entry 116 repeats the doc line that `jobs.memory` goes down for each agent added.
- **Job ownership comes from the actor stamp.**
  - [INFERENCE] that `arthur spawn`, run in an agent's shell, emits `job-started` stamped `agent:<…>`. Evidence: `core/src/jobs.ts:163` emits inside spawn, in the calling process, and `orchestration/src/actor.ts` answers by `ARTHUR_ORCHESTRATION_FOLDER`.
  - Entry 117's Done means requires a test that a spawn from a role agent's session wakes that agent.
  - A spawn from a plugin or the terminal falls back to the ticket's earlier owner, then to the lead.
- **A wrong-channel answer.** The owner may answer a decision in another agent's channel. The proof reads the inbox of the session that records the answer (`decision-proof.ts`), and the log is per project. The agent that got the answer records it, and the asker sees it answered in its context. This is listed as an edge case in 117, so nothing is lost.
- **Two merges, or two board commits, at once.** These are already serialised: `merge.lock` and `commit-board`'s lock in delivery refuse the second, naming the first. 116 lists this as an edge case.
- **Resources' "has room again" message names no project** (`resources/src/room.ts:94`), so today it reaches the coordinator, even for a project agent's spawn. 117 does not change this, and the entry says so.
- **Tmux session names.** [INFERENCE] that tmux accepts `+` inside a session name; it treats `:` and `.` specially, and orchestration already writes `.` as `_`. Entry 116's Done means tests it on the test's own socket.
- **The public repository.** The owner's real project must not appear in a committed file. Every example uses `shop`.

## How to test

- **Done means 1: `spec/roadmap.md` has the rewritten entries, each with Done means and edge cases.** Proved by reading entries 79, 85 to 87 and 116 to 121 in the worker's diff, and by a grep of `spec/roadmap.md` for each required edge case:
  - an agent asking itself: 118 and 119 (refused, as `agent-command.ts` already refuses a tell to oneself);
  - two agents asking each other in a loop: 118, the fifth hop refused;
  - an agent down when asked: 118 and 119, the message waits in its inbox and the deadline still runs;
  - a group place with an agent removed: 120, refused at load, with queued group messages going to the group's first member;
  - a question whose answer never comes: 119, back to the asker once, a late answer refused.
- **`npm run check` and `npm test`,** run once by the worker with a 1800 s timeout. The change is spec-only, and no test reads the roadmap or vision text (grep of `test/` and `packages/*/test`).
- **Done means 2: the owner approves the plan.** Proved by the decision the coordinator records with `arthur decision ask --kind plan --ticket AR0214` and his answer naming its id.

## Open questions

- May a role agent merge its own ticket on the owner's word in its channel, or should only the lead merge? Recommended: the agent that owns the ticket merges; `merge.lock` keeps two merges apart.
- Should each agent-to-agent tell show as a one-line notice in the receiving agent's channel, which means more lines on the phone but lets you read along? Recommended: yes, with silent mode holding them.
- Is 4 hops between agents, with no message from you in between, the right limit before they must ask you? Recommended: 4.