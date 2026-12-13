# AR0775 - Plan

- Job: 2026-12-13-plan-1c5c4225
- Planned at: 1af277b345aba11278d296cc37c50e56c601e353

## Approach
The owner wants one agent and one chat for several small projects of one client. Today a project file can say `orchestration.project({ chat })`, which gives that project its own agent. If a second project names the same chat, the load refuses it (`sessions.ts`, `sessionList`). This plan adds a **shared agent**: one more supervised `omp`, like a project agent (entry 85), that directs several projects from one place. It reuses the project-agent code instead of adding a parallel system. The worker of this ticket writes only `spec/roadmap.md`: two new entries, 126 and 127, and short `Extended (AR0775)` lines on the entries they touch. The code comes in those entries' own tickets.

**1. The config: declared once, picked by each project.** This follows the existing pattern where a project names an instance declared once, as in `youtrack.project({ instance })`.
- A new orchestration option in `arthur.config.ts`: `sharedAgents: { <name>: { chat: { plugin, instance?, place } } }`.
- Each project it directs says `orchestration.project({ sharedAgent: "<name>" })` in its project file, in place of `chat`.
- Rejected: letting several project files repeat one `chat`. A typo in a place id would then quietly merge two agents, and today's refusal exists to stop exactly that (AR0715).
- Refused at load, each message naming the agent and the project:
  - a piece with both `chat` and `sharedAgent`, with neither, or with another key;
  - a `sharedAgent` that names no entry of `sharedAgents` (the message lists the entries that exist);
  - an entry of `sharedAgents` that no project names;
  - a name that is not lowercase letters, digits and dashes;
  - a name equal to a project's name, because it would share that project agent's folder, tmux session and `tell` name;
  - a shared agent's chat that another project or shared agent also has. Today's `arthur doctor` line about the main bot covers every session's chat, not only each project's.

**2. What the agent gets.** The session record changes from `project?` to `projects: string[]` (none for the coordinator, one for a project agent, several for a shared agent). Each place that reads `project` asks "is it one of mine" instead.
- **Its process:**
  - session name `agent:<name>`;
  - folder `<home>/orchestration/agents/<name>/`;
  - tmux session `<coordinator session>-<name>`;
  - `arthur attach <name>`, where any of its projects' names also works;
  - model, thinking and MCP servers from `roles.project`, as a project agent has them.
- **Routing:**
  - messages in its place go to it; the same place through another bot stays the coordinator's, as today;
  - the `job-ended` of a job of any of its projects goes to it;
  - so does a `coordinator-message` whose `project` is one of its projects;
  - so does the blocked-on-owner notice of such a job;
  - `arthur agent tell <name>`, or `tell` with one of its projects' names, reaches it.
- **Where it may act:** `beforeSpawn` (`spawn-rules.ts`), the checks on decisions (`projectOf`, `decision-commands.ts`) and autopilot (`autopilot.ts`) let it act on any of its projects and refuse every other project, naming its own.
- **Its context:**
  - each of its projects' vision and board, under the headings `context.ts` already writes for several projects;
  - its jobs not ended, each naming its project;
  - the open decisions of each of its projects;
  - the slots of `maxAgents` in use;
  - the time, and the plugins' lines (the projects plugin's block already lists every project with its prefix).
  - The coordinator's context lists it as `- <name> (a, b, c): up since …`.
- **Working folder:** unchanged. It runs where `arthur run` runs, as every agent does.
- **Role overrides and personality:** those of its first project, read the way the coordinator reads the main project's. The other projects' `project.md` overrides are not read, and the docs say so.
- `roles/project.md` gains a section, "Several projects in one agent".
- **Session plugin:**
  - one handoff for the shared agent;
  - its fresh start and `/restart` wait for the jobs and merges of all its projects;
  - `/restart` in its place restarts it alone;
  - its folder is `session/agents/<name>`.

**3. `--project` and naming projects.**
- `ARTHUR_PROJECT` in its session is its first project, in the project list's order. The core's CLI already uses that variable as the default (`packages/core/src/cli.ts:25`), so the core does not change.
- Tickets and decisions already name their project: their ids start with the project's prefix, and the projects plugin refuses two projects with one prefix.
- Jobs get their project named, but only when the session directs several projects:
  - the wake always says `Project: <name>.`; today it says so only when the project is not the main one (`wake.ts`);
  - the `Jobs now:` line under each reply names each job's project;
  - the context's job lines name it;
  - the blocked notice names it;
  - a `coordinator-message` about one project gets a first line, `Project: <name>.`.
- Commands that take a ticket or decision id already work out the project from the prefix. A slip is refused in several places, for example `decision ask --ticket` on another board (`decision-writes.ts:19`).
- The role tells the agent to name `--project` on every command about a project other than its default one, `arthur commit-board` included.

**4. Phone commands (entry 127).** AR0776, planned and not built, makes `/board` and `/jobs` answer for a project's own place. Entry 127 extends that to a shared place:
- a command that lists things answers for all of its projects;
- a command that needs one project and gets none is refused, naming its projects' prefixes. It never falls back to the first project.

**5. How this fits the roadmap.**
- 126 and 127 sit right after 88 and before 116, because they need none of the role-agent entries.
- Built entries 85 to 88 each get one `- Extended (AR0775):` line.
- Planned entries 116, 117, 118 and 120 get one clause each:
  - 116: a project with a shared agent takes no `agents`, which 116's "`agents` without a `chat`" refusal already covers. 126 makes two changes 116 also lists: `coordinator.restart` asked by session name, and the session plugin's folders taken from `orchestration.sessions`. Whichever entry is built first adds them.
  - 117: for a project of a shared agent, the fallback owner of a job is that agent.
  - 118 and 119: `tell` and `ask` accept a shared agent's name.
  - 120: a group member may be a shared agent; a group's place may not be a shared agent's place.
- 121 and 79 are left alone.
- Also left alone: the board and decision-log formats, `maxAgents` (one count across everything), the silent mode (one switch for every chat), `ARTHUR_PROJECT`'s meaning in the core, and stats, which count a shared agent's turns under `agent:<name>` and do not split them by project.
- 126 also updates `spec/vision.md`. Decision 20 says an agent "works only on that project" and that no agent above projects is built yet. 126 adds a decision 23 that changes this for shared agents, and updates the orchestration paragraph, the plugins table row and "Where the less obvious parts live".

**Line budget it adds.** Orchestration is at 3322 of 3322 and session at 1049 of 1049; I counted both with the structure test's formula. These estimates are [INFERENCE], counted per file from the changes above:
- **126:** orchestration about +80 and session about +12.
- **127:** orchestration about +20. Add core about +10 if AR0776 puts the place lookup in the core.
- **Total for orchestration:** about +100.
- Each raise is recorded in its ticket as the owner's decision.

## Not available directly
- none

## Files
- `spec/roadmap.md`:
  - **New entry "126. Shared agents: one agent for several projects in one place"**, right after 88.
    - Package: orchestration (`sessions.ts`, `orchestration-options.ts`, `orchestration.ts`, `inbox.ts`, `wake.ts`, `context.ts`, `decision-context.ts`, `blocked-notice.ts`, `spawn-rules.ts`, `decision-commands.ts`, `autopilot.ts`, `coordinator-commands.ts`, `agent-command.ts`, `coordinator.ts`, `roles/project.md`, `roles/coordinator.md`, `docs/commands/coordinator.md`, `attach.md`, `agent.md`); session (`sessions.ts`, `restart.ts`, `restart-command.ts`, `start-notice.ts`, its docs); `docs/plugin-api.md` (the rows for `orchestration.sessions`, `orchestration.chats` and `coordinator.restart`: a change to the frozen API, recorded as a decision); `arthur.config.example.ts`; `spec/vision.md` (decision 23).
    - Delivers: points 1 to 3 of the Approach.
    - Done means: the refusals and edge cases listed under How to test.
    - Line budget: orchestration about +80, session about +12.
    - Depends on: 85 to 88.
    - Size: a day.
    - Covers: none (new: AR0775).
  - **New entry "127. Shared agents: phone commands in their place"**, after 126.
    - Delivers: point 4 of the Approach.
    - Line budget: orchestration about +20.
    - Depends on: 126 and AR0776.
    - Size: half a day.
  - **One `- Extended (AR0775):` line each in 85, 86, 87 and 88.**
  - **One clause each in 116, 117, 118 and 120**, as in point 5.
  - **One paragraph in the introduction**, after the role agents' paragraph: why 126 and 127 sit after 88, on the owner's approval of this plan.
  - Every example uses made-up names (`acme`, `acme-site`, `acme-shop`), never the client's.

## Risks
- **A command can land on the wrong project by default.** `--project` defaults to the agent's first project, so `arthur ticket new` or `arthur commit-board` without `--project` acts on that project.
  - The id `ticket new` prints shows the project's prefix.
  - `decision ask --ticket` on another project's board is refused (`decision-writes.ts:19`).
  - `spawn` refuses a ticket path that is not at HEAD of the project's repository. This catches the slip only when the projects are separate repositories [INFERENCE; seen in `packages/core/test/spawn.test.ts:160`].
  - The role tells the agent to name `--project`.
  - A strict refusal without `--project` was considered: it would need every core and plugin command to declare whether it is project-scoped, which is a large core change.
- **The plugin API changes.** `orchestration.sessions` (`project?` becomes `projects`) and `coordinator.restart` (asked by session name) change shape. Their only consumer is the session plugin (`packages/session/src/sessions.ts:15`, `restart.ts:42`), and 126 changes both sides together. `orchestration.chats` keeps its shape, with one row per project, so telegram's doctor line does not change.
- **Moving a project from its own agent into a shared one.** The old folder `agents/<project>` counts as a removed agent: its queued messages and unsent replies move to the session that now directs the project, the shared agent, instead of the coordinator (a small change to `inbox.ts` `start`). A removed shared agent's queue goes to the coordinator, as a removed project agent's does today.
- **Line budgets.** Both packages are at their limit today, so no entry can be built without a raise; each entry states its estimate. `inbox.ts` (188 lines) and `orchestration.ts` (177) stay green at about +6 and +8.
- **Memory.** One shared agent in place of four project agents saves about 2.1 GB, at the doc's 0.7 GB per agent.

## How to test
- **Done means 1, the plan covers each point of the ticket:**
  - the config and the load refusals: Approach 1;
  - what the agent gets: Approach 2;
  - the `--project` default and how projects are named: Approach 3;
  - the relation to 85 to 88 and 116 to 121, and the entries added or extended: Approach 5;
  - the line budget: Approach, "Line budget it adds".
- **Done means 2, the worker writes only `spec/roadmap.md`:** `git diff --stat main` lists only that file.
- **The roadmap still parses.** I ran this command on the current file and it printed `24 125`:
  `node --input-type=module -e "import { readFileSync } from 'node:fs'; import { parseRoadmap, roadmapPage } from './site/scripts/roadmap.ts'; const s = parseRoadmap(readFileSync('spec/roadmap.md','utf8')); roadmapPage(s, JSON.parse(readFileSync('spec/build.json','utf8'))); console.log(s.length, s.flatMap(x=>x.entries).length)"`
  After the worker's change it must print `24 127` and not throw; the parser refuses a number used twice.
- **The root checks:** `npm run check` and `npm test`, run once with a 1800 s timeout. No test reads `spec/roadmap.md`: I grepped `test/`, `packages/*/test` and `site/test`.
- **Entry 126's Done means must name these cases**, tested with the fake agent, the fake host and a tmux socket in the test's own folder:
  - each refusal of Approach 1;
  - a message in the shared place reaches the agent, and the same place through another bot does not;
  - the end of a job of each of its projects wakes it, naming the project;
  - a `coordinator-message` naming one of its projects reaches it;
  - a blocked notice goes to its place;
  - `tell` by its name and by one of its projects' names reaches it, and `tell` to itself is refused;
  - spawn, continue, decisions and autopilot pass for its projects and are refused for others;
  - `ARTHUR_PROJECT` is its first project;
  - its context holds each project's vision and board, a missing vision is a warning, and another project's job never shows;
  - its fresh start is not held by another project's job;
  - `/restart` in its place restarts it alone;
  - a project moved into it brings its old agent's queue to it;
  - with no `sharedAgents`, the tests of 85 to 88 pass unchanged.
- **Entry 127's Done means:**
  - `/board` and `/jobs` in a shared place answer for each of its projects;
  - `/task 14` there is refused, naming its prefixes;
  - `/task EDB14` answers;
  - the coordinator's place answers as before.

## Open questions
- none