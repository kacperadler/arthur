# Roadmap

The ordered list of feature tickets that builds Arthur from the core to the plugins (`spec/vision.md`). The coordinator creates one ticket per entry, in this order, and starts an entry once everything in its "Depends on" is merged. Each entry is half a day to a day of agent work.

How to read an entry:

- Package: where the code lives. `packages/core/` is `@arthur/core`; a plugin is `packages/<plugin>/`, `@arthur/<plugin>`.
- Delivers: what it adds, and through which interface (a command, an event, the host API, an option).
- Done means: what a reviewer checks, edge cases included. Every entry also means: its tests run under `npm test` against fakes (the core against a fake plugin and a fake agent, a plugin against the fake host of `@arthur/core/testing`), `npm run check` and `npm test` pass, each command it adds has its doc page, each option it adds is in `arthur.config.example.ts`, once entry 80 is merged, each thing its plugin needs to work (a binary, a token, a reachable service) is a requirement it provides to `collect("doctor")`, and, once entry 93 is merged, each option it adds has its one-line meaning in its package's option table and each binary it runs is in that file's `tools`.
- Covers: the capabilities of the harness Arthur replaces that it carries over, by their id in the table at the end.
- Tickets: the tickets that built it, by id (`- Tickets: AR0602, AR0606`), when their titles neither start `Roadmap <N>:` nor end `(roadmap <N>)` or `(roadmap <N>, <words>)`; the roadmap page (`site/scripts/roadmap.ts`) finds an entry's ticket by either.

Order: the core first, piece by piece, then the first-version plugins in the vision's order, then the later plugins. Within the core the event stream comes right after the plugin host, because the job runner and the board emit into it from their first line. Job state (16) comes right after the job runner it describes, and jobs on another machine (21, 22) after the guards they carry there. Machines and resources (30 to 34) come right after orchestration, whose `maxAgents` and context they build on; placement reads the project list and the per-feature caps read the board through the host, so neither waits for the `projects` plugin. The plugin API is frozen (entry 51) only after schedule, youtrack and telegram use it. Discord (89, 90), the channel the owner uses (AR0134), comes right after the switch (the owner, 2026-10-19), with listen (81) and Docker (70 to 72), so Arthur runs itself on Telegram first; it is built on the frozen API, and its main channel and one channel per project are ready before the project agents (85 to 88) use them. An entry that needs a plugin built later sits after that plugin (the morning report, the auto-merge). Disk and Docker (69 to 72) close the first version, before the switch: the disk floor extends the free resources of 34, the labels read the project list (41), the cleanup runs in the one worktree removal that prune (15) and the merge (54) share, and the sweep registers its entry with schedule (40). `arthur doctor` (80) sits right after the start notice (38), which it runs before, and took the next free number so that 1 to 79 keep theirs; a plugin built after it brings its own requirements. The option tables (93) and `arthur setup` (94) sit right after the project list (41), and after `arthur doctor` (80): `arthur setup` prints doctor's lines and reads the tables, which take over the option checks of orchestration (23) and projects (41); a plugin built after them brings its own table, and they took the next free numbers after 85 to 92, which the approved plan of AR0098 holds. Listen (81) sits right after telegram's media (49), whose `parts` and `message.part` it plugs into, and before the freeze (51), so `message.part` is frozen as a plugin uses it; it took the next free number too. Models (82) sit right after `arthur doctor` (80), whose requirements they add, and after the roles' models (26) and the job limits (12) they extend; they took the next free number too. Discord (89, 90) and the later channels (73, 74, 91, 92) use the same `parts`, so every media plugin works with them unchanged. The later entries follow the order the plan of AR0098 recommends: project agents (85 to 88) came first and are built (AR0705 to AR0708); then signal (73), the cheapest, one local process; then Slack (91, 92), an official bot with no ban risk, a gateway client that has to stay alive; then WhatsApp (74), last of the channels; then the server (75 to 77), and the owner's own apps (95, AR0134), which reach it by the VPS's Tailscale name and took the next free number. The `place` the project agents route by is added to telegram's entries (47 to 50) and the channel contract (49) before the freeze (51), so it is frozen as a channel uses it. Discord moved up on the owner's pick (AR0134, 2026-10-18): its channels give each project its own chat in the first version, as Telegram's topics do; Slack stays later.

The decision log (96, AR0174) sits in orchestration right after autopilot (29): it needs only the coordinator's context (25), job state (27), planning (28) and the notices' redaction (AR0164), all merged, and every answer it keeps before the evals (67) and the decision models (AR0129) is data they start from; it took the next free number. Decision classes (97, AR0176) follow the evals (67), whose agreement rate is a class's evidence, so they close the develop entries.

Uptime (98, AR0227) was built early, on the owner's word of 2026-10-20 after a client's site went down unnoticed: the first stimulus source of the plan of AR0216, on its own and with no reaction chain, which that plan hangs on its events later. It needs only the event stream (5), the clock (7) and the project list (41), all merged, and took the next free number.

Video (102, AR0551) follows listen (81): it needs only the parts of 49, `arthur doctor` (80) and listen's `listen.transcribe` (AR0550) for the words of a video's sound track. It took 102, since the approved plan of AR0527 holds 99 to 101 for the activity log.

Releases (104 to 107) close the first version, after Docker (70 to 72), on the owner's approval of the AR0128 plan on 2026-11-06 (AR-D514): one version for the core and every plugin, released as a Git tag and a GitHub release, not on npm, since Node does not strip types under `node_modules` and the npm name `arthur` is taken. Each entry names the section of `spec/features/AR0128-plan-releases-installing-and-updating-arthur/plan.md` that holds its detail. They took the numbers after 103.

Stats (108 to 112) follow the releases, on the owner's approval of the AR0480 plan on 2026-11-06 (AR-D523): a stats plugin that keeps the tokens, cost and time of every job and of the coordinator, and shows them per role, ticket, project, model and day. It only reads, and needs no channel or outside service. Each entry names the section of `spec/features/AR0480-plan-a-stats-plugin-token-use-cost-and-time-of-every-job-and-of-the-coordinator/plan.md` that holds its detail. They took the numbers after 107, since 99 to 101 are held for the activity log (AR0527).

The activity log (99 to 101, AR0528 to AR0530) follows the stats entries, on the owner's approval of the AR0527 plan (AR-D203): who did what, one file per day, each line naming its actor and the messages it acted on. It needs only the frozen host API (51), which 99 changes by a decision, and the event stream (5). Each entry names the section of `spec/features/AR0527-plan-an-activity-log-plugin-what-each-user-and-each-agent-or-the-harness-did-one/plan.md` that holds its detail. It took 99 to 101, which that plan held for it.

Dokploy (113, AR0588 and AR0603) lets the coordinator read and deploy to the owner's Dokploy servers, so no API key passes through a chat. It needs only the project files (103), `arthur doctor` (80) and the option tables (93), all merged; its approved plan (AR0588) built it in two tickets, the reads and then upload and deploy. It took the next free number after the stats entries.

The site-down runbook (114, AR0607) follows Dokploy (113): its redeploy step is `arthur dokploy deploy` (AR0603), asked of the owner through the decision log (96), each time his own yes (AR0922). It adds to uptime (98) only the coordinator's wake and the runbook's path, and took the next free number after Dokploy.

Herdr (115, AR0670) shows the owner every job Arthur runs as a tab in herdr on the server, on his word of 2026-11-09 (AR-D587). It needs only the job records and their state (15, 16), `arthur doctor` (80) and the option tables (93), all merged, and took the next free number after 114.

Role agents (116 to 121, AR0214) follow, on the owner's approval of the AR0214 plan on 2026-12-13 (AR-D775): a project's agent may have role agents beside it (`landing`, `app`, `marketing`), each its own `omp` in its own chat, owning the jobs it starts, and the agents talk to each other directly. 116 to 118 sit after the project agents (85 to 88) they extend, behind only the shared agents (130, 131), with no new chat model and no change to the core or the channels; 119 to 121 (questions, group places, a daily cap) sit before the company edition (79), which builds on them. Each entry names the part of `spec/features/AR0214-plan-role-agents-talk-to-each-other-each-with-its-own-chat-place/plan.md` that holds its detail. They took the next free numbers after 115.

Shared agents (130, 131, AR0775) follow, on the owner's approval of the AR0775 plan on 2026-12-13 (AR-D783): one agent for several small projects of one client, in one chat place, declared once in `arthur.config.ts` (`sharedAgents: { <name>: { chat } }`) and picked by each project with `orchestration.project({ sharedAgent })`. They sit right after the project agents (85 to 88), whose code they reuse, and before the role agents (116 to 121), since they need none of them; 131 also needs AR0776, which makes the phone commands in a project agent's place answer for its project. Each entry names the part of `spec/features/AR0775-plan-one-project-agent-for-several-projects-in-one-chat-place/plan.md` that holds its detail. They took the next free numbers after the marketing entries (122 to 129).

Marketing (Meta) (122 to 124, AR0770) follows Herdr, on the owner's word of 2026-12-13 (AR-D778): a `marketing-meta` plugin that puts a project's posts on its Facebook Page and the Instagram account linked to it, each publish, schedule, unschedule or delete only on the owner's recorded decision, so he no longer publishes each post by hand in Meta Business Suite. It needs the project files (103), `arthur doctor` (80), the option tables (93), `arthur plugin new` (66), the actor stamp (99), the decision log (96) and the project agents' routing (85 to 87), all merged. Each entry's detail is in `spec/features/AR0770-plan-a-marketing-meta-plugin-that-drafts-schedules-and-reads-a-project-facebook/plan.md`. It took the next free numbers after 116 to 121, which the approved plan of AR0214 holds. Comments and messages, and their polling, are AR0771, planned after 124; ads are 125 to 129 (AR0773).

Marketing ads (125 to 129, AR0773) follow AR0770's 122 to 124, on the owner's word of 2026-12-13 (AR-D779): the same `marketing-meta` plugin creates a project's ad campaign from a brief, all of it paused, starts it and changes it only on the owner's recorded decision to that exact action, reads each ad's and each post's numbers, judges the ads by the project's own sign-ups, and reports each day, so he no longer opens Ads Manager. 125 needs 122, 126 needs 123's `outside` decision kind, and none needs 124. They replace the Later entry 125, which kept ads to be planned before any code; AR0773 replaced the dropped AR0772, which left campaign creation out. They need the schedule (39, 40) and the project agents' routing (86), both merged. Each entry's detail is in `spec/features/AR0773-plan-marketing-meta-creates-and-runs-ad-campaigns-reads-ad-and-post-stats-and/plan.md`. The plugin's line budget grows from 900 to about 1700, a raise each entry records in its ticket's Decisions.

The content review (132, AR0790) follows the marketing entries, on the owner's word of 2026-12-14, relayed by a project's agent: every social and marketing ticket gets a content review before the owner sees its posts - a read-only reviewer rates each piece 1 to 10 on copy, writing, picture, clarity and sounding human, and passes only at 8 or more on every score. It is a section of the existing review (52), turned on by the ticket's Kind `content`, not a new job kind. It needs only the ticket board (17) and delivery's review jobs, `arthur review-needed` and the hand-back after a FAIL (52, 53, 55), all merged. Its detail is in `spec/features/AR0790-a-content-review-social-and-marketing-tickets-are-rated-on-copy-writing-picture/plan.md`. It took 132, the next free number after the shared agents' 130 and 131.

Marketing videos and Stories (133 to 135, AR0791) follow the content review, on the owner's approval of the AR0791 plan on 2026-12-16 (AR-D821): the same `marketing-meta` plugin puts a project's short vertical videos on its Facebook Page and its Instagram account as Reels, and a picture or a video on both as a Story, each publish, schedule, unschedule or delete only on the owner's recorded decision over the exact content, as 123's posts, so he no longer uploads each Reel by hand. 133 needs 123 only; 134 needs 133 and 124, whose Instagram container, temporary photo URL and timer it reuses; 135 needs 134. The ads (125 to 129) neither need them nor are needed by them, so the two strands may be built side by side once 124 is merged. Each entry's detail is in `spec/features/AR0791-plan-marketing-meta-posts-videos-facebook-and-instagram-reels-and-stories-on-the/plan.md`. They took the next free numbers after 132. The plugin's line budget rises by about 140, 80 and 140, a raise each entry records in its ticket's Decisions, apart from 124's own.

T3 Code (136 to 141, AR0894) follows the marketing videos and Stories, on the owner's approval of the AR0894 plan on 2026-12-30 (AR-D987): a new plugin, `t3code`, registers one command, `arthur mcp`: an MCP server over stdio that T3 Code starts when a thread needs it. Part 1 (137 to 139) reads; part 2 (140, 141) hands over tickets and branches. The core gets four small general additions (136), none naming T3 Code. Delivery, every role and every prompt stay as they are, and orchestration but for one general rule of autopilot (140). 136 to 138 are useful alone. It needs none of the server entries (75 to 77) nor the own apps (95), which stay. Each entry's detail is in `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md`. They took the next free numbers after 135.

The host API, as these entries build it (entry 51 fixed it in `docs/plugin-api.md`, which wins over this summary): a plugin is a function from its options to `{ name, requires, setup(host), start?(), stop?() }`. `setup` registers; `start` runs long-lived work and is called only by `arthur run`. A `jobs.spawn` before every plugin's `setup` has run throws `<plugin>: spawn during setup; start jobs from start() or later`, so no job starts before the core follows the jobs. The host gives a plugin its options with every `...Env` name resolved, its own folder `.arthur/<plugin>/`, `events` (`on`, `emit`), `commands` (`register`), `jobs` (`registerKind`, `spawn`, `beforeSpawn`, `prepare`, `registerExtension`, `cleanup`, `block`, `registerMachine`, `run`, `list`, `running`, `result`: a job's final message, `log`: its last lines), `board` (its `projects()` is the project list), `clock`, `code` (the package folders of the code the load runs: the core's and each enabled plugin's), and `provide(name, fn)` / `call(name, ...)` / `collect(name)`, through which plugins reach each other without importing each other.

## Core

### 1. Repository rules as a test

- Package: repository root, `test/structure.test.ts`, added to `npm test`.
- Delivers: the rules that keep Arthur small, as a test: no runtime dependency in any `package.json`; no `index.ts`, `types.ts`, `utils.ts`; no `class` or `enum`; every source file in one of three zones, as the styleguide's Shape says: green up to 200 lines, yellow from 201 to 220 (passes, and each run prints its line), red from 221 to 250 (passes only when listed in `RED_FILES` beside `BUDGETS`), above 250 fails; a line budget per package (the numbers live in this test only; each holds up to the next 50, and a raise is written as a multiple of 50); a plugin imports no other `@arthur/<plugin>` and no path outside its own package except `@arthur/core` and its published subpaths; the core imports no plugin; every package has at least one test.
- Done means: each rule fails on a fixture tree that breaks it (one fixture per rule) and passes on the repository; the message names the file and the rule. Edge cases: an import of `@arthur/core/src/...` (a core internal) is refused, `@arthur/core/testing` is allowed; a type-only import of another plugin is refused too; a file of 200 lines is green, 201 and 220 yellow, 221 and 250 red, passing only when listed, and 251 fails, listed or not.
- Depends on: none.
- Size: half a day.
- Covers: E3.

### 2. Config: `defineConfig` and the core's options

- Package: core.
- Delivers: `defineConfig` and the config type, exported by `@arthur/core`; `loadConfig(path)`, which imports `arthur.config.ts` with Node and checks the core's own options (`home`, `envFile`, `agent.command`, `timeZone`, `quietHours`, `jobs.timeoutMinutes`, `jobs.budgetUsd`, `jobs.cpu`, `jobs.memory`) and applies their defaults.
- Done means: a valid config loads with defaults filled. Refused, each naming the option's path and what was expected: an unknown option, a wrong type, an unknown time zone, a `quietHours` time that is not `HH:MM`, a negative budget or timeout. A missing config file names the path looked at; a config file that throws names the file and its error. Budget `0` means no limit and is accepted.
- Depends on: 1.
- Size: half a day.
- Covers: R13 (the settings it replaces), the core part of the settings table.

### 3. Config: env names, `.env`, and `arthur config check`

- Package: core.
- Delivers: resolution of every option ending in `Env`: the value comes from the shell, else from `envFile` (`KEY=value`, comments, quotes); a shell variable wins even when empty. Variable names must be `ARTHUR_<PLUGIN>_<WHAT>` or, for a named instance, `ARTHUR_<PLUGIN>_<INSTANCE>_<WHAT>`. The command `arthur config check` lists every variable the enabled plugins need, each `set` or `missing`, never its value.
- Done means: a missing required variable refuses the start, naming the option and the variable; a disabled plugin's variables are not read and not listed; a value never appears in an error, a log line or the check's output (asserted with a known secret). Edge cases: an empty shell variable over a `.env` value; a `.env` line without `=`; a duplicate key (the last wins, said once); a name without the `ARTHUR_` prefix or with another plugin's name is refused; `.env` missing is fine when every variable is in the shell.
- Depends on: 2.
- Size: half a day to a day.
- Covers: R13, C9, G4 (config part).

### 4. Plugin host, and the fake host

- Package: core; the fake host is exported as `@arthur/core/testing`.
- Delivers: the plugin shape and the host that loads the config's plugin list: each plugin checks its own options (the host refuses on its error, naming plugin and option path); `enabled: false` is not loaded and its env is not read; `requires` is checked; `orchestration` is required and `enabled: false` on it is refused; `setup` runs in dependency order; `provide` / `call` / `collect` between plugins; each plugin's folder `.arthur/<plugin>/`. The fake host records what a plugin registers and emits and lets a test drive it. The test kit's safety net: no test can reach a live `.arthur/`, socket or bot (variables cleared, temporary folders removed after the run).
- Done means: tested against fake plugins. Refused, each naming the plugins involved: a missing `orchestration`, `enabled: false` on it, a missing required plugin, a cycle in `requires`, two plugins with one name, a `call` to a name nobody provides. Edge cases: a plugin whose `setup` throws stops the load and names the plugin; `collect` with no provider returns empty; a disabled plugin that others require is refused like a missing one.
- Depends on: 3.
- Size: a day.
- Covers: R18 (dropped: the host loads plugins), E2 (fake host, safety net, temporary folders).

### 5. Event stream

- Package: core.
- Delivers: `host.events.on(name, fn)` and `emit(name, data)`, and the append-only log `.arthur/events.jsonl`: one line per event with a sequence number, the time and the plugin that emitted it; `readEvents(fromSeq)` for a later reader.
- Done means: subscribers get events in emit order; an event emitted inside a handler is delivered after the current one; a handler that throws does not stop the others and is logged with the plugin's name. Edge cases: two processes appending at once (the daemon and a command) never interleave a line; a torn last line after a crash is skipped on read and the next sequence number continues after it; reading from a sequence past the end returns nothing.
- Depends on: 4.
- Size: half a day to a day.
- Covers: the vision's event stream (no predecessor capability: it is new).

### 6. Command registry and the `arthur` CLI

- Package: core.
- Delivers: `host.commands.register({ name, doc, run, phone? })`; the `arthur` binary: `arthur <cmd> [args]`, `arthur <cmd> --help` and `arthur help <cmd>` print the doc file, `--project <name>` acts on another project; `route("/name text")` for channels: the reply of a phone command, or a line naming the unknown command; the list of phone commands for a channel's menu.
- Done means: a command runs with its arguments and exit code. Refused at load: a command without its doc file, two plugins registering one name. Edge cases: an unknown command prints one line that names `arthur help` (AR0895; the whole list before); `--help` on a command whose doc file was deleted after load says so; a phone command that throws replies with one error line, not a stack; `/name` with no text; a command name differing only in case is a different command, not a match.
- Depends on: 4.
- Size: a day.
- Covers: R1, R19, G3, G9.

### 7. Clock: time zone and quiet hours

- Package: core.
- Delivers: `host.clock`: now in `timeZone`, `isQuiet(at)` from `quietHours`, `next("HH:MM", days?)` for timers; a settable clock in the fake host.
- Done means: tested in `Europe/Warsaw` and one zone without daylight saving. Edge cases: quiet hours across midnight (22:00 to 07:30) and within a day; `from` equal to `to` means never quiet; the spring gap (02:30 does not exist: the next valid minute) and the autumn repeat (02:30 fires once); `next` at exactly the slot's minute; a day list with one day.
- Depends on: 4.
- Size: half a day.
- Covers: G4.

### 8. `arthur run`: Arthur as a process

- Package: core; `docs/setup.md` and `docs/deploy.md`.
- Delivers: `arthur run` loads the config, sets up every plugin, calls `start` in dependency order, and on SIGTERM calls `stop` in reverse; one process per home folder (a pid lock taken over from a dead pid). From the lock until the stops, it follows `.arthur/events.jsonl` from the last number it delivered, every 500 ms, and delivers to its subscribers the events another process (a command such as `arthur ticket` or `arthur spawn`) appended; a process that emits still delivers its own at once, and the daemon never delivers its own twice. No socket or port carries events. `docs/setup.md`: install Node, git, tmux and OMP on a VPS, the systemd user service that keeps `arthur run` alive (started again after it dies, the user manager too), `.env`; `docs/deploy.md`: the threat model, daily use, updating.
- Done means: a second `arthur run` on the same home refuses, naming the pid; a stale lock of a dead pid is taken over; a plugin whose `start` throws stops the others already started, in reverse, and the process exits non-zero naming the plugin; SIGTERM during `start` still stops what started; an event a command emits reaches the daemon's subscribers once. Edge cases: a first start begins at the log's end; a later start delivers every event after the kept number (AR0044); a line still being written waits for its line break; a log cut or deleted by hand is followed from its new end; a plugin that emits during its stop gets the events appended before its own first, so the log's order and the kept number hold.
- Depends on: 4, 5.
- Size: half a day to a day.
- Covers: S7 (the restart of the service and of the user manager), S8, C4 (the core's units), C8 (the home folder).

### 9. Job runner: spawn and the job record

- Package: core.
- Delivers: `arthur spawn <task>` and `host.jobs.spawn`: a worker job on its own branch and worktree from HEAD, or a read-only kind in a detached checkout; `host.jobs.registerKind({ name, readOnly, role, budgetUsd?, timeoutMinutes? })` so a plugin owns its kinds; `host.jobs.beforeSpawn(check)` so a plugin can refuse a spawn with a reason; `host.jobs.prepare(fn)`, run after the worktree exists and before the agent starts (a hook to install, a file to place); the job record `.arthur/jobs/<id>/` (task, kind, model, thinking, timeout, budget, branch, root, worktree, project); every `Ticket:` file the task names must exist in the worktree; the id returned in about a second; `job-started` emitted.
- Done means: tested with real Git in a temporary repository. Refused before any record or worktree exists: an unknown kind, a missing `Ticket:` file (named), a `beforeSpawn` refusal (its reason printed). A `prepare` that throws removes the worktree and the record and names the plugin. Edge cases: a repository with uncommitted changes (the job starts from HEAD, the changes stay); two spawns at once get distinct ids and branches; a branch name that exists already.
- Depends on: 5, 6.
- Size: a day.
- Covers: R2, R11, B6 (the `Ticket:` part).

### 10. Prompt loader and `arthur roles`

- Package: core; the worker role file ships with the core.
- Delivers: the prompt of a job's role: the role file the kind's plugin ships, then a project's own override, then each criteria file present as `## <title> (<path>)`, then the sections other plugins add for that role and project through `collect("prompt")` (commit rules, a tracker's rules); the worker role (how a worker works, its Never list, its final message), in English; `arthur roles` prints which file each role reads and its model.
- Done means: a missing role file refuses the spawn, naming the file; a missing criteria file warns and the job starts; a symlinked override or criteria file is never read (refused with its path). Edge cases: an empty criteria file; an override that exists for one role only; a project without a criteria folder.
- Depends on: 9.
- Size: half a day to a day.
- Covers: R14, R15, E5, G8 (the loading part).

### 11. Job runner: the wrapper, and the fake agent

- Package: core; the fake agent is exported by `@arthur/core/testing`.
- Delivers: one background process per job that starts `omp` with the role's tools (a worker gets edit and write; every other kind is read-only), model, thinking level and prompt; writes `state`, `pid`, `log`, `result`, `cost`, `tool-calls`, `activity`, `commits`, with `state` last; emits `job-ended` with the state. The fake agent is a script on `PATH` that plays a scripted run (tool calls, cost, final message, exit code).
- Done means: a finished, a failed and a crashed agent each leave a record a reader can trust once `state` is final. Edge cases: an agent that prints no final message; an agent killed by a signal; a log line longer than a pipe buffer; a job record deleted while running (the wrapper ends with one line, nothing else written).
- Depends on: 10.
- Size: a day.
- Covers: R3, E2 (fake agent).

### 12. Job limits: time and budget

- Package: core.
- Delivers: `jobs.timeoutMinutes` and `jobs.budgetUsd` from the config, per-kind defaults from `registerKind`, `--timeout` and `--budget` on spawn; a job past its limit is stopped and its state says which limit; a kind may ask for one automatic resume with the budget doubled.
- Done means: edge cases: budget `0` is no limit; a cost exactly at the budget stops, one cent below does not; a timeout during a long tool call; the automatic resume happens once, never twice, and only for kinds that ask for it.
- Also delivers (AR0739, a worker whose retries of one failing edit spent the rest of its budget): a run whose agent makes the same tool call, the tool and every argument equal, 5 times in a row and each fails with the same output, no other call ending between, is stopped and ends `limit: loop: the agent repeated the same failed tool call 5 times (<tool> <detail>)`, never resumed; 4 times, or with another call between, is none, nor is one whose output moves on, omp's own lines (`Wall time`, a busy shell's copy), blank lines and artifact number left out (AR0904, a worker stopped as it ran `npm run mutate` again until every mutant ran).
- Also delivers (AR0912, workers stopped at their budget with work uncommitted): a worker with a budget is told, as each run starts, the total, what is spent and what is left; once in a run, from 75% on, to commit; and once in a run, from 90% on while tracked files are uncommitted, its next tool call that is not a `git` command is refused with the reason.
- Depends on: 11.
- Size: half a day.
- Covers: R4, the job settings of the settings table.

### 13. Job limits: one scope per job in a joint slice

- Package: core.
- Delivers: each job in its own systemd scope inside one slice with the joint `jobs.cpu` and `jobs.memory` limit, so jobs cannot starve the coordinator; every process a job leaves behind is killed at its end; where there is no user manager (macOS, a container) the job runs bare with one log line saying so.
- Done means: tested with a test slice name, never the production one, and removed after the run. Edge cases: `cpu` undefined means host cores minus one; a `memory` value systemd refuses is refused at config load; a job that forks a daemon leaves nothing running after it ends; no user manager.
- Depends on: 11.
- Size: half a day to a day.
- Covers: R5, G7 (joint limit), S7 (the delegation drop-in).

### 14. Stop, continue, steer

- Package: core.
- Delivers: `arthur stop <id>` (SIGTERM to the job's group, SIGKILL after a grace, then strays that left the group, then the rest of its scope); `arthur continue <id> <instruction>` resumes a finished worker in place (same id, branch, worktree, agent session), `--budget` replaces the old one; `arthur steer <id> <text>` gives a running worker one correction after its next tool call.
- Done means: refused, each with the id and the reason: stopping a finished job, continuing a running job or a read-only kind, steering a job that is not running. Edge cases: a job that ignores SIGTERM; a stray that left the group; a steer still undelivered when the job ends is moved aside and named in `job-ended`; two steers before the next tool call arrive in order.
- Also delivers (AR0739, a continue at `--budget 30` of a job that had spent $49.77, which started, spent and ended at once): `arthur continue` refuses a budget the job's cost has already reached, the `--budget` given or else the record's, naming the cost, before any check and with nothing written; `--budget` stays the budget of all the job's runs together, and `--budget 0` is no limit.
- Depends on: 11, 13.
- Size: a day.
- Covers: R6, R7, R8.

### 15. Jobs list, prune, dead jobs, and their phone commands

- Package: core.
- Delivers: `arthur jobs` (every project's jobs, grouped like the board, one line each, the short id); `arthur prune` frees the worktree, branch and record of finished jobs, Git deciding what is safe, and keeps a record a plugin asks to keep; a sweep that fails a job whose wrapper and group are gone on two sweeps in a row with `process gone`; phone commands `/jobs`, `/steer <id> <text>`, `/stopall` (stops every running job of every project, one line each, and emits `stop-all`).
- Done means: edge cases: a branch with unmerged commits is not deleted (Git's refusal is reported in one line); a job gone on one sweep only is not failed; `/stopall` with nothing running says so; a short id that matches two jobs is refused with both.
- Depends on: 14.
- Size: a day.
- Covers: R9, R10, R12, G7, T6, T13, T14.

### 16. Job state: working, idle, blocked, ended

- Package: core; the worker role (10) gains the `Blocked:` line.
- Delivers: every job is in one of four states, kept in its record (`state`, with `reason` and `since`) and emitted as `job-state` (`id`, `project`, `ticket`, `machine`, `from`, `to`, `reason`) on each change. `working`: the agent is in a turn, with output or a tool call within the last `jobs.idleMinutes`. `idle`: its process is alive and not blocked, but has done nothing for `jobs.idleMinutes`. `blocked`: it cannot go on until something outside it happens, and the reason says what: `user: <question>` or `dependency: <what>`. `ended`: nothing more will happen, with the outcome (finished, failed, stopped, the limit hit, process gone). A run ends `blocked` instead of `ended` when the first line of its final message is `Blocked: user <question>` or `Blocked: on <ticket or job id>`, which the worker role tells a worker to write when it stops for one of them; the state a run ends in is written after every other file of the record, as entry 11 writes it. `host.jobs.block(id, reason)` and `unblock(id)` let a plugin hold a job (a machine offline, a cap reached); `arthur continue` moves a blocked or ended job back to `working`. `arthur jobs` and `/jobs` show each job's state, reason and for how long; `arthur jobs --state <state>` filters.
- Done means: a table of fake-agent runs and the states each passes through. Edge cases: a `Blocked:` line that is not the first line ends the run `ended`; no activity for exactly `jobs.idleMinutes` turns a job idle, one minute less does not; the next tool call turns it back to working with one event; a state that does not change emits nothing; a plugin's block wins over idle, and `unblock` returns the job to working or idle by its activity; a job blocked after its run ended is not failed as `process gone` by the sweep (15); `jobs.idleMinutes: 0` turns idle off; `continue` of a blocked job clears its reason.
- Fixed by design (the owner, 2026-10-16): the four states are facts about the process and stay in code, never configured; what happens on a change (a message, a ping, a move on the board) is a plugin's handler of `job-state`, its rules described in that plugin's Markdown.
- Depends on: 14, 15.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 17. Ticket board: tickets and the board file

- Package: core; the ticket templates ship with the core.
- Delivers: tickets as folders `spec/features/<id>-<slug>/` (`ticket.md`, `findings.md`, `review-N.md`, `outcome.md` from templates); the board `spec/build.json` of each project, changed only through `arthur ticket`; ids are the project's prefix and a number, from 1; statuses planning, planned, in-progress, review, done, merged, dropped; one writer at a time (a lock taken over from a dead pid); `ticket-created` and `ticket-moved` events; `host.board` for plugins.
- Done means: `planned` is refused while template guidance is left in the ticket. Edge cases: two writers at once never lose a change; a lock of a dead pid is taken over; a hand-broken board file is refused, naming the file, never overwritten; ids continue after a dropped ticket; an empty board.
- Depends on: 5, 6.
- Size: a day.
- Covers: B1, B2, B3 (the prefix), B12, G11, G13 (the prefix's use).

### 18. Ticket board: transitions, `after`, the digest, and the board's phone commands

- Package: core; the phone commands moved to orchestration (entry 23) with AR0080.
- Delivers: the allowed status transitions, statuses that follow jobs (`job-started` of a worker sets in-progress), merged and dropped final; `arthur ticket after <id> <ids>` (a ticket waits for others); the board digest (every open ticket, the 10 newest merged, one line for the rest); phone commands `/board [PREFIX] [all]`, `/task <id>`, `/findings <id>`, the id given as `14`, `AR14` or the full id.
- Done means: refused: a transition the table does not allow, an `after` that makes a cycle, names an unknown or a dropped id. Edge cases: a merged ticket never moves back; the full board when it fits one message, else the digest; `/findings` of a ticket without the file; an id with another project's prefix.
- Configurable (the owner, 2026-10-16): `board.statuses` (names, which are final) and `board.transitions` in the config, checked at load (an unknown name in a transition, no final status, a status the job events need missing: refused); the code enforces them; what each status means and what the coordinator does in it is the project's Markdown beside the roles. Without them, today's set and table hold.
- Depends on: 17, 9.
- Size: a day.
- Covers: B4, B5, B11, T7, T9.

### 19. Env guard

- Package: core; an OMP extension loaded in every job and in the coordinator.
- Delivers: a tool call that names a secrets file (`.env`, not `.env.example`) is refused, down to quoting, expansion and options that carry the name; one `sed -i` that sets a key without printing is allowed.
- Done means: a table of calls, each refused or allowed, and each refusal names the file. Edge cases: `cat .e''nv`, `cat "$HOME/x/.env"`, `--env-file=.env`, a glob that matches `.env`, `.env.example`, `.envrc`, a path `.env/` that is a folder.
- Depends on: 11.
- Size: half a day to a day.
- Covers: R16.

### 20. Worktree guard and its shell parser

- Package: core; an OMP extension loaded in every job.
- Delivers: in every job, a file tool or bash command that writes into the main checkout, the home folder `.arthur/`, or another job's worktree is refused: redirects, writing commands, `git` writes, `cd` there, symlinks, `git stash`. Reading passes. The shell parser is its own file, shared with the env guard. Since AR0376 the job's agent also runs in an OS sandbox (Landlock and seccomp, `packages/core/src/job-sandbox.ts`): it writes only to its worktree, its record, the Git folders its branch needs and `$TMPDIR`, has no Unix sockets, and a job where the sandbox cannot be set up logs `no sandbox: <why>`; the guard stays the mistake guard, the sandbox is the bound.
- Done means: a table of commands, each refused or allowed. Edge cases: a relative path that climbs out of the worktree; a symlink inside the worktree that points out of it; `cd` into the main checkout followed by a write; a heredoc; a write into the job's own worktree passes.
- Depends on: 19.
- Size: a day.
- Covers: R17, G2.

### 21. Jobs on another machine: spawn, run, and the branch back

- Package: core; the machine's prerequisites in `docs/deploy.md`.
- Delivers: `host.jobs.registerMachine({ name, ssh, home, labels })`, with `local` always registered; `arthur spawn --machine <name>` and `host.jobs.spawn({ machine })`; when a spawn names no machine, the runner asks `call("jobs.place", job)` if a plugin provides it, else runs the job on `local`. For a job on another machine, every step runs over `ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10 <ssh>`, so ssh never asks for a password or accepts a host key on its own: the project's repository there (created empty on first use) gets the base commit by `git send-pack` over SSH (AR0398: no remote of the checkout's config); the worktree and the wrapper with the env and worktree guards run there through that machine's own `arthur`; `prepare` runs here, in the main process, and acts on the machine through `host.jobs.run(machine, argv)` (one command over the same SSH, its exit code and output returned), so the install of 41 runs there without plugins or secrets on the machine; each sweep copies the record's changed files back with one SSH call per machine; when the job ends, its branch is fetched into the main checkout. The record names its machine. The machine's prerequisites: Node, git, OMP logged in with its own credential, and the same version of Arthur's core; Arthur sends it no secret.
- Done means: tested with real Git and a fake `ssh` on `PATH` that runs the command in a second temporary folder, the "machine", and can fail as ssh does (exit 255 and its line). Refused before any record exists, naming the machine: an unknown machine; the SSH key refused (`Permission denied (publickey)`, ssh's line quoted); `arthur` missing there or of another version (both versions named). Edge cases: the project's repository missing there (created); a base commit already there (no second push); the fetched branch already in the main checkout from an earlier run (updated, not duplicated); a job on `local` takes no SSH step at all.
- Depends on: 16, 20.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 22. Jobs on another machine: stop, steer, continue, and the machine going offline

- Package: core.
- Delivers: `arthur stop`, `steer`, `continue` and `prune` of a job on another machine run there over SSH; a machine that does not answer (ssh exit 255) puts its running jobs in `blocked` with `dependency: machine <name> unreachable since <time>` instead of failing them as `process gone`; back within `jobs.offlineGraceMinutes`, each job takes the state its record there says (it kept running there); past the grace they end `failed: machine offline`, and their worktree there is kept for the human.
- Done means: refused, naming the machine: `stop`, `steer` or `continue` of a job whose machine is offline. Edge cases: the machine offline mid-job and back before the grace (the job's commits all arrive, nothing ran twice); offline past the grace (failed once, one line, the worktree there untouched); a job that ended while its machine was offline (its end and branch arrive when the machine is back, even past the grace); `prune` never deletes a worktree on a machine it cannot reach.
- Depends on: 21.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

## Orchestration (required)

### 23. The coordinator's process and `arthur attach`

- Package: orchestration.
- Delivers: the plugin, required; its options (`maxAgents`, `coordinator`, `roles`, `plan`, `autopilot`, `morningReport`) checked; one interactive `omp` in its own tmux session (`coordinator.tmux`), with `--continue` and the coordinator's model and thinking, started with `-e` on `@arthur/core/env-guard` like every job; started again `restartDelaySeconds` after it ends for any reason; a start waits up to `exitWaitSeconds` for the previous `omp` to exit, so two never refresh the agent's credential at once; `arthur attach`; `arthur coordinator stop`, refused while any job runs; the coordinator's role file, in English. Since AR0080 also the board's phone commands of entry 18, `/board`, `/task` and `/findings`, read through `host.board` and the core's `host.jobs.list()` (every job record; `host.jobs.running()` is its filter of the jobs in a run).
- Coordinator rule (AR0083): ids in a destructive command (`prune`, `stop`, `steer`, `continue`, `ticket status`) are written out literally, never taken from a variable set in an earlier tool call.
- Done means: tested with the fake agent and a tmux socket in the test's folder. Edge cases: the previous `omp` still alive after the wait (the start is refused and logged, then retried); the coordinator crashing in a loop does not spin faster than the delay; `attach` with no session says so; a coordinator tool call naming a secrets file (`.env`) is refused with the env guard's line. The coordinator's role file carries the rule (AR0090, the harness's K0264) that a reply is written for an owner who remembers nothing of earlier turns, tickets, or files: every ticket, finding, job, or project a reply names gets at least one plain sentence on what it is and what the owner will see change (never file names); an id never stands alone. Every question to the owner says what is being decided, why it came up, the options with what each means in practice, and the coordinator's recommendation, so the message alone answers it. This outranks any limit on a reply's length: a reply that needs it runs longer, short per item.
- Depends on: 8, 10, 15.
- Size: a day.
- Covers: S1, O1, the coordinator's settings and the session options it owns.

### 24. The coordinator's inbox and the wake on job end

- Package: orchestration; an OMP extension in the coordinator's session.
- Delivers: messages for the coordinator (`message-received` `{ channel, text }` from a channel, `coordinator-message` `{ text }` from a plugin such as schedule, a job's end) are queued as files named by their event's number, so an event delivered twice is queued once, and delivered as one turn, in order, once the session is idle and the queue has not grown for 1 s; a human's message from a channel that arrives mid-turn joins the running turn after the next tool call as an aside that does not cut the tool batch (`[via <channel>, sent during this turn]`), or, after the last tool call, resumes the turn through omp's `session_stop` with the instruction that its reply above was not sent and the next one answers everything (`…, after your last tool call`), so the one reply that ends the turn answers it together with what the turn was already answering; a job's end or a schedule action never joins a turn; each finished turn's last reply is emitted as `coordinator-replied` `{ text, answers, channels }`, and only then are its messages answered; a turn ending in an error or aborted answers nothing and its messages go again, marked; one wake message for the jobs that ended while the coordinator was busy (state and reason, the first 15 lines of the result from `host.jobs.result(id)`, the lines plugins add through `collect("coordinator.wake", job)`, the project when it is not the main one), marked `[Arthur]` with one line saying it is not the owner's; a coordinator restart delivers again, marked, every message it was handed and no written reply answers; a footer while jobs run.
- Done means: tested with the fake agent's interactive session: idle delivery and the next turn; two messages in one tool call reach the turn in one aside, in order; a message after the reply was written resumes the turn and only the second reply is emitted; a message past omp's 8 continuations is the next turn; several messages within a second while idle are one turn; job ends and a schedule message mid-turn wait and make one message with one instruction line; a failed delivery is retried and the third failure is told once; an error turn's message goes again, marked; a restart mid-turn delivers the message once more, marked, and answers it once; a message a written reply answers is not delivered again after a restart; a repeated event queues once; a malformed message queues nothing and is logged; the footer set and cleared; the coordinator role carries the rule that a reply answers every human message since the last reply, a changing or cancelling one first, and names a question it still leaves open.
- Also delivers (AR0739, a status reply that said no job was running while a review was): under each reply it emits, `arthur run` puts one line of its own, `Jobs now: <n> <state> (<kind> <short id>, ...), ...` or `Jobs now: none`, the jobs not ended as their records hold them at that moment, a project agent's of its project alone, never under a held reply or a notice, and never spoken in a voice note; the roles have a status written from `arthur jobs` run in that turn (eval `orchestration/status-from-jobs`), and a spawn or continue refused for lack of room wait for the `[Arthur: resources]` message of 34 instead of a schedule entry or a sleep (eval `orchestration/room-refused-waits`).
- Depends on: 23.
- Size: a day.
- Covers: O3.

### 25. The coordinator's context on every turn

- Package: orchestration.
- Delivers: before each turn the coordinator has its role, each project's vision, the styleguide and a warning per missing criteria file in its system prompt, and the board digest, the local time and whether it is night (from `host.clock`), and the lines other plugins add through `collect("coordinator.context")` (session: restart due; manage: retro due; projects: its block of project lines, 41) in a message: the whole on a conversation's first turn, then only what changed (AR0856); and the `prompts` key of a project in `projects` (the paths of its vision, criteria and role overrides), which 41 left out because the prompt loader reads fixed folders until this entry.
- Also delivers (F1 of AR0094): the coordinator's role is read like every other role, with the project's override and the criteria files, and `arthur roles` lists the coordinator and the file it reads.
- Done means: edge cases: a project without a vision file gets a warning line, not a failure; a contributing plugin that throws costs its line only, named; quiet hours across midnight.
- Depends on: 24, 18, 7.
- Size: half a day.
- Covers: O2.

### 26. `maxAgents` and the models of each role

- Package: orchestration.
- Delivers: `maxAgents` enforced through `beforeSpawn` across all projects, for every spawn, the human's included; the model and thinking level of each role and the quick model from `roles`; `--model` on a spawn wins.
- Extended (AR0892): a project may cap its own jobs below `maxAgents` with `orchestration.project({ maxAgents })` in its project file (103); a spawn or continue at it is refused, naming the cap and that project's running jobs, and the global one still holds for all projects together.
- Extended (AR0911, AR0903's approved plan, T5): `roles.worker.thinkingByKind` gives a worker's level by its ticket's `- Kind:`, else `roles.worker.thinking`; a `security` ticket, a `- Plan: yes` one and one with `- Effort: high` under its Goal (it touches money, data isolation between customers, or messages sent to customers) get at least high; `--thinking` on a spawn wins; any other line there that names Effort refuses the worker. `arthur roles` shows the levels by kind.
- Extended (AR0913, AR0903's approved plan, T7): a worker whose task names no ticket is refused from the coordinator's, a project agent's and a role agent's session; the owner's own terminal starts it.
- Extended (AR0914, AR0903's approved plan, T8): `arthur decision ask --kind plan --budget <usd>` (96) records a ticket's budget with the question, and the owner's approval makes it the ticket's: from the same sessions a spawn or continue of its worker above it is refused, naming the approved amount and the `budget` decision that raises it, and so is a schedule entry's worker; his own terminal and delivery's hand-back (55) are not held to it, nor is a ticket with no recorded budget.
- Extended (AR0930): from the same sessions `arthur decision ask --kind plan --ticket <id>` (96) without `--budget` is refused, so no approval an agent asks for leaves its ticket without a limit; his own terminal may leave it out. A `Ticket:` path with `..` in it is held to the budget of the ticket it leads to.
- Done means: refused: a spawn when `maxAgents` jobs run (the message names them); an invalid thinking level, before any job record exists. Edge cases: `maxAgents` of 1; a job ending frees its slot at once; a role without a model uses the agent's default.
- Depends on: 23.
- Size: half a day.
- Covers: O12, O13, the model settings.

### 27. Job state in the coordinator and the channels

- Package: orchestration.
- Delivers: the coordinator's context lists every job that has not ended, grouped by state (`blocked` first), each with its reason and since when; the wake message (24) says the state a run ended in and, for `blocked: user`, the question; a job that turns blocked on the user emits one `notice` (`<id> asks: <question>`), which every channel sends; the footer counts running jobs by state. On the channels `/jobs` shows the same states (16).
- Done means: edge cases: a job blocked and continued before the next turn shows as working; one notice per block, not one per turn; a question longer than a message is cut, with the job id to read it whole; quiet hours send the notice without a notification (the channel's rule); no unended job means no section.
- Depends on: 26, 16.
- Size: half a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 28. Planning of large tickets

- Package: orchestration.
- Delivers: `- Plan: yes` under a ticket's Goal; the kinds `plan` (read-only planner) and `plan-review`; `arthur ticket file` of a plan (replaces `plan.md`, history in Git) and of a plan review (`plan-review-N.md`); a worker on such a ticket needs its approved `plan.md`; the plan budget option; the procedure sent when a plan or plan review ends; the phone command `/plan <id>`.
- Done means: refused: a worker spawn on a plan ticket without an approved plan; filing a failed plan job. Edge cases: re-planning keeps one `plan.md`; plan review numbers continue; `/plan` of a ticket without a plan. Every plan and plan-review task carries `Ticket: spec/features/<id>-<slug>/ticket.md`, so placement (31) reads the ticket's labels; a test shows such a job lands on the ticket's machine (F1 of AR0125).
- Depends on: 25, 18.
- Size: a day.
- Covers: O9, O14, B6 (the plan part), B9, T10, G5.

### 29. Autopilot

- Package: orchestration.
- Delivers: `arthur ticket status <id> planned --autopilot`: pre-approval of a ticket from an audit or a finding, kind bug or cleanup, at most 3 Scope files, none on delivery's always-review list (asked through `call`), a budget above 0 and at most the cap; records `Pre-approved by policy`; the autopilot criteria file.
- Done means: refused, each naming the rule broken: a feature ticket, 4 Scope files, a file on the always-review list, budget 0, a budget over the cap. Edge cases: exactly 3 files; the always-review list not provided (delivery off) refuses rather than passes.
- Depends on: 28.
- Size: half a day.
- Covers: B10, the autopilot settings.

### 96. Decision log: what the owner decided when Arthur asked

- Package: orchestration; the coordinator's role (23) and the procedures of 27 and 28 name the command, and delivery's procedure at the review limit (52) names it when delivery is built.
- Delivers: every decision Arthur asks the owner for, and his answer, kept in one append-only file per project, `spec/decisions.jsonl`, next to the board and in Git: the coordinator commits it with the board. Only `arthur decision` writes it, never a hand: under a lock (`@arthur/core/lock`), the whole file written to a temporary name and renamed. What is asked, by kind: `job`, a job blocked on the user (27), recorded by the plugin itself when the job turns `blocked: user`, its notice naming the id (`<job> asks [AR-D12]: <question>`); `question`, a question in the coordinator's reply; `plan`, a planning ticket's plan waiting for approval (28); `review`, a FAIL after the second round (52); `budget`, a raise of a package's line budget. `arthur decision ask --kind <kind> --question <text> [--ticket <id>] [--job <id>] [--option <text>]... [--recommend <n or text>]` records the question, the options offered and the coordinator's recommendation, with the time in `timeZone`, the project and the ticket, and prints its id: the project's prefix, `-D` and the next number (`AR-D12`). How an answer finds its question: the coordinator names that id in the message that asks the owner, and records the answer on the turn it comes with `arthur decision answer <id> --decided <one line> [--picked <n>] <the owner's words>`: his words as he wrote or said them (a voice note's transcript), in his language; `--picked` the option he chose; `--decided` the decision in one English line. An answer that names no id is matched by the coordinator to the open question it answers, and its reply names the id it recorded, so the owner sees the match and corrects it with a new answer. A question with no answer stays open and never expires: the coordinator's context lists the open ones (id, since when, question), so the coordinator asks again or closes it; a `close` line with its reason ends it when what it waits on is gone (its job ended or was continued, its ticket merged or dropped), or `arthur decision close <id> <reason>` does; an answer that comes after the close is still recorded, the owner's word outranking the close. An open or closed question is never a decision: none of the uses below reads it. Each line of the file is one record, `ask`, `answer` or `close`, with its id; a second answer to an id is a new line, and the later counts. Before a record is written, every text it holds, the answer first, is redacted with the notices' rules (orchestration's `credential.ts`, AR0164); its id, ticket and job are kept. A ticket's dated Decisions line is written from the answer's record, by the same command, after the log: `- YYYY-MM-DD: <decided>; the owner: "<his words>" (AR-D12)`, so a plan approval keeps the form the worker check reads (`Plan approved by the owner: plan.md at <commit>`, 28), and the coordinator's rule that every decision of the owner goes into the ticket's Decisions (23) becomes this command. Uses: the coordinator's context (25) gets, for each open question, up to 5 answered decisions like it, the same kind first, then the most words shared with the question, the newest on a tie, one line each with the question, the answer and the date; `arthur decisions [<words>] [--open] [--kind <kind>] [--ticket <id>]` lists and searches the log, one line per question, and `arthur decisions <id>` prints one whole; the eval runner (67) and the decision models (AR0129) read the file as it is, each answered decision an eval case (the question in, the coordinator's recommendation scored against the owner's pick or words) and a training example, with no reader for them in this entry. Entry 97, not this one, proposes a class of decisions the owner always answers the same way as pre-approved, as autopilot (29) pre-approves a ticket, and never without the owner's approval.
- Done means: refused, each naming why: `arthur decision` inside a job (`ARTHUR_JOB` set: a job never records the owner's word); an ask with an empty question, a kind outside the five, a `--ticket` not on the project's board, a `--recommend` number with no such option; an answer to an id the log does not hold, an empty answer, no `--decided`, a `--picked` with no such option; any write to a log with a line that is not a record (a hand edit), naming the line and leaving the file as it is. Edge cases: two asks at once (two ids, both lines kept); a second answer to one id (both kept, the later counts, the ticket gets a second line); a crash after the log's line and before the ticket's (the next `arthur decision` writes the missing line, found by its id); a Decisions line a human edited (named by `arthur decisions`, never rewritten); a ticket without `## Decisions` (the heading added); a question with no ticket (the log only); a key in the owner's answer (redacted in the file and in the ticket's line; a test with a key from the environment, as AR0164's); a job id or commit hash in an answer (redacted, as in a notice); a long answer (the ticket's line cut, naming `arthur decisions <id>`); a job blocked twice (two questions); a job continued before the answer (closed, `job continued`); a ticket merged with its question open (closed); an answer after the close (recorded); a project with no log (`arthur decisions` says `no decisions yet`, and reading creates no file); `--project` acts on another project's log; no open question means no similar decisions in the context; a fresh conversation (36) sees the open questions in its first context.
- Depends on: 25, 27, 28, 29.
- Size: a day and a half.
- Covers: none (new: the owner asked for it on 2026-10-19, AR0174).

## Machines and resources

### 30. Machines: the list, labels, and SSH checks

- Package: machines.
- Delivers: the `list` option: each machine's `name`, `ssh` (a `Host` of `~/.ssh/config` or a Tailscale name), `home`, `labels` (`os`, `arch`, `tools`) and `maxJobs`; `local` (os and arch detected, `tools` and `maxJobs` from the option); each registered with the core's job runner (21). At start and every `check.everySeconds`, `ssh <host> arthur version` and the machine's os and arch, compared with its labels; `machine-online` and `machine-offline` (with the reason) emitted once per change. The address `ssh -G <host>` resolves to must be private (loopback, RFC 1918, Tailscale's `100.64.0.0/10` and `fd7a:115c:a1e0::/48`): Arthur reaches its machines only over the private network. `arthur machines` and `/machines`: each machine, its labels, online or why not, its jobs.
- Done means: tested against the fake host and a fake `ssh` on `PATH`. Refused at load, naming the machine: two machines with one name, a machine named `local`, an `os` label other than `linux` or `macos`, a host that resolves to a public address. Edge cases: the SSH key refused (the machine offline with ssh's line, said once, never retried with a password); an unknown or changed host key (offline, never accepted on its own); labels that disagree with what the machine reports (`os: macos` on a Linux box: offline, both named); a machine that goes offline and back emits each change once; `arthur` missing there.
- Also delivers (the owner, 2026-10-16: test the connections at start, the way the tools are checked): one `arthur doctor` (80) line per machine, `machines <name>: ok (linux x64, arthur <version>)` or `missing: <reason>` with the fix (`ssh-copy-id`, `ssh-keyscan` checked by the owner, `arthur machines update` from entry 106), each check cut after 10 s; a machine is never critical, so `arthur run` starts with one offline and says which in the start notice; machines are checked in parallel, so ten offline machines cost 10 s, not 100.
- Depends on: 22, 6.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 31. Machines: placing a job by labels

- Package: machines; the `requires` option of `projects` and the `requires` key of a ticket's JSON block.
- Delivers: a job's required labels: `arthur spawn --requires os=macos,tools=xcodebuild`, else its ticket's `requires`, else its project's, else none; `provide("jobs.place")`: among the online machines that have every required label (`tools` needs each tool listed) and are under their `maxJobs`, the one with the most room (from `call("resources.free")` when the resources plugin provides it, else the fewest jobs), `local` on a tie; `--machine` is checked against the labels too. Every job of a ticket (worker, review, plan) is placed by the same labels, so its checks run where it was built.
- Done means: refused before any record exists, naming the labels and each machine with its labels and state: a label no machine has; machines that have it but are all offline or full; `--machine` on a machine without a required label. Edge cases: a ticket's `requires` replaces the project's as a whole; an empty `requires` on a ticket clears the project's; a job without ticket or project requirement may go anywhere; the project list not provided (projects off) means no project requirement.
- Depends on: 30, 18.
- Size: half a day to a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 32. Resources: caps per job

- Package: resources; the core's job scope (13) reads the caps through `call("jobs.limits", job)`.
- Delivers: `perJob.cpu` and `perJob.memory`, set on each job's own scope (`CPUQuota`, `MemoryMax`) inside the joint slice of entry 13, on every machine; where there is no user manager (macOS), memory is held by sampling the job's processes every 10 seconds and stopping it, and CPU is not capped, said once per machine. A job over its memory cap ends `limit: memory`; CPU over its cap is slowed, not stopped. Time and money of one job stay the core's (`jobs.timeoutMinutes`, `jobs.budgetUsd`, entry 12).
- Done means: tested with a test slice name, never the production one, removed after the run. Refused at load: a per-job cap above the joint `jobs.cpu` or `jobs.memory`. Edge cases: a job that exceeds its memory cap ends with `limit: memory` and the other jobs keep running; on a machine without a user manager the same job is stopped within one sample; a `cpu` larger than a machine's cores is capped at its cores; the plugin off leaves the joint slice as the only limit.
- Depends on: 13, 16.
- Size: half a day to a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 33. Resources: caps per feature

- Package: resources.
- Delivers: `perFeature` caps over all jobs of one ticket together (worker, reviews, plans): `budgetUsd` (the sum of their costs), `hours` (the sum of their run time), `cpu` and `memory` (a slice per ticket inside the jobs' slice, on each machine); a ticket's JSON block may set its own `caps`, each replacing the option's, `0` meaning no cap. A spawn for a ticket at its money or time cap is refused through `beforeSpawn`, naming the spend and the cap; a running job that takes its ticket past the cap is stopped and held `blocked` (`user: feature cap <what> reached: <spent> of <cap>`) through `host.jobs.block`, so `arthur continue` resumes it once the human raises the cap; `cap-reached` emitted; `arthur resources <ticket>` shows the spend against each cap.
- Done means: edge cases: a job that exceeds its feature's cap (a cost exactly at the cap stops, one cent below does not); two jobs of one ticket crossing the cap together are both stopped and `cap-reached` is emitted once; a ticket's `caps` below what it has spent refuses the next spawn; a job whose cost file is missing counts as its whole budget, never as zero; a job without a ticket is held by the per-job caps only.
- Depends on: 32, 18.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 34. Resources: how many jobs run, from each machine's free resources

- Package: resources; `maxAgents` of `orchestration` stays the upper bound.
- Delivers: each machine's free CPU and memory at every machine check (Node's `os` on `local`, the same over SSH elsewhere); `provide("resources.free")`, which placement (31) reads; through `beforeSpawn`, a job starts only when its machine keeps `keepFree` after the job's `perJob` reservation, and the refusal names each candidate machine and what is short; `maxAgents` still refuses above that. The coordinator's context gets one line per machine (`local: room for 2 more jobs (5.1 GB, 3.4 cores free)`) through `collect("coordinator.context")`, so it decides how many jobs to start; `arthur resources` and `/resources` show the same.
- Done means: refused: every spawn when free resources are too low to start anything, naming each machine and its shortfall (a normal `beforeSpawn` refusal, recorded once per machine as `room-refused`; the first check that finds room there again tells the coordinator and emits `room-back`, on which 55's hand-back tries again, once per such record, AR0735, AR0746). Edge cases: room for more jobs than `maxAgents` (`maxAgents` refuses); a reservation exactly equal to what is free above `keepFree` starts; two spawns at once never both take the last room (jobs started since the last check count with their reservation); a machine whose check fails counts as no room, said once. `resources.free(machine)` answers a number, the jobs that machine has room for, as placement (31) reads it (`packages/machines/docs/commands/machines.md`); a test spawns through the machines plugin's placement on the fake host to prove the two agree (F2 of AR0125).
- Depends on: 33, 31, 26, 25.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

## Session

### 35. Compaction during the day

- Package: session.
- Delivers: at each `compactAt` time in `timeZone`, once the session is idle with nothing queued, the coordinator first writes a handoff, `.arthur/session/handoff.md`: the work in progress, the next steps, and every question to the human still unanswered, with when it was asked; then the conversation is compacted with the agent's own compaction, and the compacted conversation starts by reading the handoff. After `compactWaitSeconds` the request is withdrawn with one line (`compact: skipped, session busy for N s`); a handoff write that fails (no new handoff when the coordinator's turn ends) withdraws the compaction with one line (`compact: skipped, handoff not written: <reason>`); nothing happens when no session runs; running jobs do not block compaction.
- Done means: edge cases: a slot missed while Arthur was down is skipped, not run late; two slots close together never queue two compactions; daylight saving days; a handoff write that fails withdraws the compaction with one line and leaves the conversation as it was; an empty handoff is not read back.
- Depends on: 24, 7.
- Size: half a day to a day.
- Covers: S2.

### 36. Fresh start, `/restart` and `/restart fresh`

- Package: session.
- Delivers: at `freshAt` a new conversation (no `--continue`), only once no job runs, of any kind (worker, review, plan, audit, …), and no merge (AR0691); while one runs, it tries again every `freshRetryMinutes` (default 15), the last try at `freshUntil` (default `"03:00"`), then skips that night with one line (`fresh: skipped, N jobs running at <freshUntil>`). Before it the coordinator writes the handoff of entry 35, and the new conversation starts by reading it; a handoff write that fails withdraws that try with one line, and the next try writes it again. Phone commands `/restart` and `/restart fresh`, answered without the model and refused while any job runs (`error: N jobs running: …; run /stopall first`) or a merge (AR0691), the command's message not read again by the next coordinator. Both first ask the coordinator for the same handoff (`.arthur/session/handoff.md`, entry 35), and the new conversation starts by reading it: `/restart` keeps `--continue` and `/restart fresh` does not, so the handoff carries the work in progress and the unanswered questions across every way a conversation ends. After a restart one `Restarted.` message with the steps left in `.arthur/session/after-restart.md` (the steps for the human, not the handoff) and the health lines collected from other plugins; a handoff not written in time does not stop the restart, and the message says `handoff not written`.
- Done means: `freshUntil` that is not `"HH:MM"` and `freshRetryMinutes` that is not a positive whole number are refused at load, naming the option. Edge cases: no fresh start outside the window from `freshAt` to `freshUntil`; Arthur down at `freshAt` skips that night, not run late; a job that ends just before `freshUntil` (the try at `freshUntil` starts the fresh conversation); `freshUntil` earlier than `freshAt`, the window across midnight, and equal to it, a single try; a job started during the wait (the wait goes on); a handoff write that fails at one try; an empty handoff is not read back; a handoff older than the last one read is not read again; `/restart` with one job running; `/restart` or `/restart fresh` with no coordinator running asks for no handoff; an empty `after-restart.md` is not sent; the notice says `(fresh session)` after a fresh start.
- Depends on: 35, 23.
- Size: a day.
- Covers: S3, S4, T15, O4.

### 37. Restart guard

- Package: session.
- Delivers: the session records the main commit and start time it loaded; a merge since then that changed code the session loaded (the host knows each plugin's package folder) makes every spawn refuse with `restart due: <merge>`, through `beforeSpawn`, unless `--ignore-restart`; the coordinator's context gets a `Restart:` line; `restartGuard: false` turns it off.
- Done means: edge cases: a merge that changes only docs or tests does not count; a merge of a disabled plugin's code does not count; a restart clears it; the guard on a project other than Arthur's own does nothing.
- Depends on: 36, 25.
- Size: half a day to a day.
- Covers: S5.

### 38. Start notice and LLM probe

- Package: session.
- Delivers: at every start one word asked of the coordinator's model first; a `notice` event `coordinator up on <host>` or `no LLM access on <host>: <reason>; run omp login`; a turn that fails before any text emits `turn failed on <host>: <reason>`; `probeLlm: false` skips the probe.
- Done means: edge cases: the probe times out; the agent's error carries a credential (it is not repeated); two starts in a row send two notices, not one merged.
- Depends on: 36.
- Size: half a day.
- Covers: S6.

### 80. `arthur doctor`: what Arthur needs, checked at every start

- Package: core (`collect("doctor")`, the command, the core's own requirements, the refusal in `arthur run`) and session (its requirements, the start notice); each plugin named below provides its own requirements, in this entry when the plugin exists, else in that plugin's entry.
- Delivers: through `collect("doctor")` each enabled plugin provides its requirements, each `{ name, check(): ok | missing reason, costs: what does not work without it, fix: one command or step, critical?: boolean }`. The requirements: core: `git`, Node 24 or newer, the agent binary `omp`, `home` writable, each critical, and the CPU and memory controllers delegated to the user manager (13), not critical; orchestration: `tmux`, critical, since there is no coordinator without it; session: the systemd user service installed, enabled, with `Restart=always`, and linger on; telegram: the token present and the bot reachable; media (telegram's media in, 49): `ffmpeg`, for the videos the human sends; listen (81): the whisper.cpp binary `whisper-cli`, the model file, and `ffmpeg`; docker: Docker reachable on each machine labelled `tools: docker`; machines: SSH to each machine, and on it each tool its labels name; projects (41): an `about` for each project, not critical; nvm (84): nvm present on each machine; resources: the disk floor (69); models (82): each provider reachable and each listed model present. `arthur doctor` prints one line per requirement, `<plugin> <name>: ok` or `<plugin> <name>: missing: <reason>; without it: <costs>; fix: <fix>`, and exits 1 when anything critical is missing; it runs no model. At every `arthur run` start, doctor runs before the LLM probe (38), and its missing lines go first in the start notice. A critical miss refuses the start before any plugin's `start`, with those lines: printed, so the service's journal shows them, and sent as one `notice`; anything else starts, with reduced function. `arthur setup` (94) prints the same lines, from the same function.
- Done means: each line format above, `ok` and `missing`; exit 0 with only non-critical misses, 1 with one critical miss; no model and no network call beyond what a check names. Edge cases: a check that throws costs its line only, named (`<plugin> <name>: missing: check failed: <error>`), and every other line is still printed; a check that hangs is cut after 10 s (`missing: check timed out after 10 s`); a plugin disabled in the config is not checked and has no line; no systemd user manager (macOS, a container) is one non-critical line; the same missing line is not sent again at each start within a day unless it changed, so the service starting a refused `arthur run` again every 5 s sends its refusal once; a line fixed and missing again is sent again; with `home` not writable the refusal is printed only, since nothing can record that it was sent; `arthur doctor` always prints every line, sent before or not; no missing line leaves the start notice of 38 as it was.
- Depends on: 38, 4.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16); the step after install of S8.

## Models

### 82. Models: providers on other machines, and a fallback chain

- Package: models, a plugin and not the core: its providers, keys and network probes are optional, as listen's binaries are, and the core never imports a plugin. In the core: a spawn's `model` may be an ordered list; the answer of `roles.model` may be a promise, awaited at spawn; `host.jobs.prepare` (9) may return variables for the job's environment, and `host.jobs.run(machine, argv)` runs one command on a machine (both changes entry 70 names; whichever entry is built first adds them). In orchestration: a role's `model` in `roles` (26) is one name or an ordered list.
- Delivers: the plugin and its options, checked: `providers`, named, each `{ kind: "ollama" | "openai-compatible", url, keyEnv? }`, and `probeSeconds` (default 3). A url's host must be loopback (`localhost`, 127.0.0.0/8, `::1`), private (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, fc00::/7) or Tailscale (100.64.0.0/10, fd7a:115c:a1e0::/48, a `*.ts.net` name); any other is refused at load, and a name is resolved at load, at each probe and in the prepare right before a job on it starts, and refused when it resolves to any other address. A model is `<provider>/<model>`: one whose provider is in `providers` is a provider model, any other (`anthropic/claude-haiku-5-5`) a built-in one. Through `provide("models.pick")`, given an ordered list, it answers the first available model and the line why: a provider model is available when its server answers its model list within `probeSeconds` and lists the model (ollama: `GET <url>/api/tags`, where a name without a tag matches its `:latest`; openai-compatible: `GET <url>/models`, with `Authorization: Bearer <key>` when `keyEnv` is set); a built-in model is always available. One probe per provider runs at a time, and its answer is reused for 30 s. `provide("roles.model")` (AR0013, given by orchestration) returns the first available of the role's list through `call("models.pick")`; the core does the same with a list given on a spawn (a kind's option such as manage's `audit.model`, or `--model a,b`). The job's record names the model used and why (`mac/qwen3-coder unreachable: <reason>; using anthropic/claude-haiku-5-5`). Through `prepare`, a job on a provider model gets the provider in its own environment only, through what omp reads: ollama as omp's `ollama` provider (`OLLAMA_BASE_URL=<url>`, `OLLAMA_API_KEY` from `keyEnv`, `--model ollama/<model>`), openai-compatible as its `lm-studio` provider, which reads any OpenAI-compatible `/models` (`LM_STUDIO_BASE_URL=<url>`, `LM_STUDIO_API_KEY`, `--model lm-studio/<model>`). Not a `models.yml`: omp reads that only from its own agent folder (`~/.omp/agent/models.yml`, the owner's global file), and moving that folder (`PI_CODING_AGENT_DIR`) moves omp's settings and state with it. A provider model costs 0: its job keeps its time limit, its budget is 0 (no limit, 12), and the record says `budget: none, free model <name>`. Through `collect("doctor")` (80): each provider reachable, each listed model present, each critical only when a list names it with no later model on another provider or built in; omp's own `models.yml` configures neither `ollama` nor `lm-studio` (its provider would replace the one the job's environment sets), critical when a provider of that kind is listed.
- Done means: tested against the fake agent and a fake Ollama and a fake OpenAI-compatible server on a loopback port, each answering its model list in its documented shape, every field included (Ollama: `{ models: [{ name, model, modified_at, size, digest, details }] }`; OpenAI: `{ object: "list", data: [{ id, object: "model", created, owned_by }] }`). Refused at load: a `kind` other than the two; a url that is not `http` or `https`, or whose host is public; `probeSeconds` not a positive whole number. Refused at spawn, before any record exists: every model in the list unavailable, naming each with its reason (`no model available: mac/qwen3-coder: unreachable: timed out after 3 s; lab/qwen3: not in its model list`); a list while the models plugin is off (`a model list needs the models plugin`). Edge cases: a slow probe is cut at `probeSeconds` and the next model is tried; a provider whose list lacks the model; a server answering HTTP 401, or something that is not a model list; a key read from the env file reaches only the probe's header and the job's environment, never the record, the log or a refusal; two spawns at once make one request to the server (counted by the fake), and a spawn 30 s later makes a new one; a single provider model given with `--model` is probed too and refused, with no fallback, when unavailable; a job on another machine (21) is probed from that machine (through `host.jobs.run`), since a loopback or private url may not reach the same server from there; a model lost mid-job (the Mac goes to sleep): the job fails with the reason the agent gave and is never switched to another model mid-run; `arthur roles` shows each role's list as written and probes nothing.
- Also delivers (the owner, 2026-10-16: see each provider's limits simply and for any provider): `arthur usage` and `/usage` print each authenticated account's limit windows (used %, resets in) from the agent's own report (`omp usage --json`), never an email unless asked; the fallback chain skips a model whose provider window is at or over `limits.stopAt` (default 95%); a job's spawn line and the coordinator's context carry the windows over `limits.warnAt` (default 80%). Edge cases: an agent without a usage report (`arthur usage` says so, nothing skipped); a provider that does not report (its line says `no data`); a report older than 10 minutes is fetched again, a failed fetch keeps the last one with its age.
- Depends on: 26, 12, 21, 80.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16: a model on his Mac over the network, and when it is not available another available model of similar strength).

## Schedule

### 39. Schedule entries and the sweep

- Package: schedule.
- Delivers: entries from the config and from the `file` option: a daily `HH:MM` (optionally on some days) or a one-off date and time, in `timeZone`; an action (a message to the coordinator `[scheduled <id>] …`, emitted as `coordinator-message` `{ text }` (24), optionally naming a procedure) or a job (spawn of a kind); each due slot claimed once, run state in `.arthur/schedule/`.
- Done means: edge cases: a daily entry missed for three days fires once and says it is late; a one-off in the past fires once at start; a hand-broken entry is skipped and named, the others still run; two sweeps at once claim a slot once; a day list that excludes today.
- Extended (AR0888): an action may name a `project`, and beside it a role `agent` of it: its message then goes to that project's agent, or to that role agent (116), not to the coordinator, as `coordinator-message` `{ text, project, agent }`; `arthur schedule add` takes `--project` and `--agent` for it. The message that a job did not start names the entry's project, so its lead hears it (117).
- Depends on: 24, 7.
- Size: a day.
- Covers: C1, C3.

### 40. Registered entries and `arthur schedule`

- Package: schedule.
- Delivers: `provide("schedule.register")`, through which another plugin registers its entries from its options (ids namespaced by the plugin); `arthur schedule add|list|remove` for hand-added entries in the file.
- Extended (AR0927): `arthur schedule add` refuses a job of kind `worker` whose task names no ticket from the coordinator's, a project agent's and a role agent's session, as a spawn there is refused (26); the owner's own terminal adds it.
- Done means: refused: a registered id that clashes, `remove` of a registered entry (it says which plugin's option makes it), an `add` with a time that is not valid. Edge cases: `list` shows both kinds with their source; a plugin disabled after registering leaves no entry behind.
- Depends on: 39.
- Size: half a day.
- Covers: C1 (the command), C2, G6 (the mechanism).

## Projects

### 41. The project list

- Package: projects.
- Delivers: the `list` option, in `arthur.config.ts` and nowhere else (no file per repository, so none can win over another), each project with `name` (lowercase letters, digits, dots and dashes), `prefix` (capital letters) and exactly one of `path` or `repo` (a Git URL cloned into `reposDir`, which lies outside the home folder: at load when missing, into a temporary name then renamed), all required; optional `title` (the full name, e.g. `Shop` for `SH`; one line of at most 60 characters, the name by default), `about` (what the project is and what it is for; one line of at most 300 characters) and `install`; read by later plugins and checked here for their shape only: `tracker`, `ci`, `commitRules`, `autoMerge`, `requires` (the machine labels its jobs need, read by placement, 31) and `docker`. No aliases and no `branch`: one repository may be several projects, each checkout its own entry with its own name, prefix and folder, which is how a client branch is declared. `provide("projects")`, which the host serves as `host.board.projects()`; the core's job runner starts a job of `--project <name>` from that project's folder, the first in the list being the main one, and refuses an unknown name, naming the projects. `arthur projects` and the phone command `/projects`: each project's line (below), its folder, its open tickets and the install that applies. A `prepare` hook for every kind that installs a new worktree's dependencies on the job's machine with the project's `install` command (a shell command, such as `composer install` or `uv sync --frozen`); without `install`, the lockfile at the job's commit picks a frozen install for the managers the plugin knows (`bun.lock`: `bun install --frozen-lockfile`, `package-lock.json`: `npm ci`, `pnpm-lock.yaml`: `pnpm install --frozen-lockfile`, `composer.lock`: `composer install`, `uv.lock`: `uv sync --frozen`), and a project with none of them and no `install` gets nothing; `install: ""` turns it off; no copy of the main checkout's `node_modules` (measured 2026-10-15 on the VPS: `bun install` 2.4 to 2.8 s against a 17 to 32 s copy, and a copy carries a stale install over, harness K0246). Until it exists, a job installs from the lockfile itself, as the worker's role tells it.
- Done means: refused at load, naming the project: a missing `name` or `prefix`; both or neither of `path` and `repo`; any other key, `pathPrepend` and `prompts` included; a wrong shape for any key; two projects with one name, prefix or title, compared without case and across the three keys; two projects with one folder; a `path` that is not a folder with `.git`; a `repo` without `reposDir`, or `reposDir` inside the home folder. Edge cases: a repo already cloned with another remote is refused, not overwritten; a clone that fails names the project and leaves no folder; `/projects` with a broken board gets `board unreadable: <error>` for that project only; no `install` and no known lockfile (nothing installed); two known lockfiles and no `install` (refused at load and at the spawn, naming the project and the files); an install that fails stops the spawn, naming the project and the command; a read-only kind installs too.
- Also delivers (the owner, 2026-10-16: the coordinator must know what a prefix means, with a simple config): the coordinator's context (25), through `collect("coordinator.context")`, carries one block: a line saying how a word names a project (a prefix, name or title, in any case, names it, even when another project's title or about holds the word; a word found in only one project's title or about names it; a word that fits none or several: ask which, naming the candidates), then one line per project in config order, `SH Shop (web-shop): <about>`, `(name)` left out when it equals the title and `: <about>` when there is none, at most about 410 characters a line; `/projects` shows the same lines. A missing `about` is one non-critical requirement of `arthur doctor` (80) through `collect("doctor")`: `projects <name> about: missing: no about`, the coordinator knowing the project only by prefix, name and title. Adding a project is a few lines in the config, checked with `arthur projects`; there is no `arthur project add`, which would rewrite TypeScript the human owns. Edge cases: an `about` longer than 300 characters or a `title` longer than 60 (refused at load, naming the project).
- Depends on: 6, 17.
- Size: a day.
- Covers: P2, P4, T8, B3 (where the prefix is set), G8 (the paths), G13.

### 103. Project folders: each project's settings for every plugin in one place

- Package: projects; the core (`Plugin.piece`, its check before a plugin's setup, and the doctor line); youtrack, uptime, findings, github, commit-rules, delivery, machines.
- Tickets: AR0589, AR0590, AR0593
- Delivers (AR0589, AR-D391): one folder per project, named in `projects({ folders })` of `arthur.config.ts`, the folder's name the project's, its `project.config.ts` a list of pieces, each made by a plugin's helper (`projects.project(...)`, `youtrack.project(...)`, `uptime.project(...)`, `findings.project(...)`, `github.project(...)`, `commitRules.project(...)`, `delivery.project(...)`, `machines.project(...)`), every path in it counted from its folder; a plugin's accounts stay once in `arthur.config.ts`. `projects` serves each project with its `folder` and `pieces`; a plugin declares `piece(value, options)`, which the host runs on every project's piece before that plugin's setup, and reads `project.pieces.<name>`. `prompts` written in a project file read from its folder; left out, from the job's worktree as before. No old shape is kept: `list`, uptime's `sites` and findings' `mode` are unknown options, and `tracker`, `ci`, `commitRules`, `autoMerge`, `requires` and `docker` unknown keys of a project.
- Done means: refused at load, naming the file: a missing project file, one that is no list, a piece without exactly one key, two pieces of one plugin, no projects piece or a bad one, a folder name that is no name, two folders with one name; each plugin's own refusals of its piece, naming the project and the helper, before its setup. `arthur doctor` gives one non-critical line per piece no loaded plugin reads. Inside a job a plugin left unloaded has its pieces not checked. `arthur init` and the onboarding refuse a project whose prompts are in its folder.
- Depends on: 41, 4, 80.
- Size: a day.
- Covers: none (new: the owner chose it on 2026-10-30, AR-D391).

### 93. Option tables: every option with its meaning, and the tools each plugin runs

- Package: core (the table's type and its walker, published in `@arthur/core`'s exports; the core's own table) and the two plugins built before it, orchestration and projects (their tables); each later plugin writes its table in its own entry.
- Delivers: every option the core and each plugin accept is an entry of one table: `{ about, check }` for a value, or `{ about, fields }` for a nested object, where `about` is the option's meaning in one line. The plugin's own option check walks that same table, so an option without its meaning cannot exist and the list never drifts from the code. It is the third table of one shape, so the core publishes the type: the core's `SHAPE` in `config.ts`, orchestration's `FIELDS` in `orchestration-options.ts` and projects' `FIELDS` in `project-options.ts` become tables of it. Each package's options file also exports a one-line `summary` of the plugin and `tools`, each `{ name, version: argv }`, the command that prints the tool's version: the core names `git`, `node`, `omp`, `ssh` and `systemd-run`; orchestration names `tmux`. Each plugin package publishes this file as `@arthur/<plugin>/options`, which loads without setting up the plugin.
- Done means: every refusal the option checks gave before is given the same, its option path and wording included, so their tests pass unchanged; a nested object's fields are walked at any depth. Refused by a test over every package's table: an entry without `about`, with an empty one, or with a line break in it; a `summary` that is empty or more than one line; a tool without a `version` command. Edge cases: an unknown key is still refused, naming its path; an option two levels deep (`coordinator.tmux.session`) has its meaning like a top-level one.
- Depends on: 23, 41.
- Size: half a day.
- Covers: S8.

### 94. `arthur setup`: what is there, what is set, what is missing

- Package: core; `docs/setup.md` points to it.
- Delivers: `arthur setup`, a report you run again after each fix. It writes nothing, installs nothing, never runs a model, and never prints a variable's value. It finds the installed plugins by listing `node_modules/@arthur/*` from the config's folder and loads each package's `./options` (93) by path, the way the core already loads `arthur.config.ts`: no static import, so the core still imports no plugin (the structure test of entry 1 stays as it is; the reviewer judges this reading by path), and a plugin that is installed but not in the config is shown too. Plugins that are planned but not built have no code to read, so they are not listed; the roadmap names them. Its sections, in this order:
  1. Tools: each tool in the `tools` of the core and every installed plugin, its version (the first line its `version` command prints) or `not found`, and which plugins use it, marked `(off)` or `(not in the config)`. The core's tools include `tailscale`, which the Tailscale step of `docs/setup.md` needs on every machine; no plugin uses it yet, so it is shown as `core`.
  2. Config: the core, then each plugin the config lists, `on` or `off`. For each one that is on: its options `set` and `not set`, and its env lines as `arthur config check` prints them, `set` or `missing`, never a value.
  3. Requirements: `arthur doctor`'s lines (80), from the same function.
  4. Can still go in arthur.config.ts: each installed plugin that is off or not listed, with its `summary` and every option's meaning, and its default when it has one.
  5. Next: numbered steps, each with its fix, in this order: config, then env, then critical requirements, then the rest; and the closing line `Run arthur setup again after each step.`

  An example run, at a point after telegram (47) and listen (81) exist; their option names are the example config's proposals:

  ```
  $ arthur setup
  Tools
    git          2.43.0          core
    node         v24.21.0        core
    omp          omp/18.3.0      core
    ssh          OpenSSH_9.6p1   core
    tailscale    1.78.1          core
    tmux         3.4             orchestration
    ffmpeg       not found       telegram, listen (off)
    whisper-cli  not found       listen (off)
    docker       27.3.1          docker (not in the config)

  Config: arthur.config.ts
    core           set: home, jobs.budgetUsd; not set: envFile, agent, timeZone, quietHours, jobs.timeoutMinutes, …
    orchestration  on   set: maxAgents, coordinator.model; not set: coordinator.tmux, roles, plan, autopilot, morningReport, …
    projects       on   set: list (2 projects), reposDir
    telegram       on   set: bots (1), media
                        env set     ARTHUR_TELEGRAM_BOT_TOKEN (telegram.bots[0].botTokenEnv)
                        env missing ARTHUR_TELEGRAM_CHAT_ID (telegram.bots[0].chatIdEnv)
    listen         off (enabled: false)

  Requirements (arthur doctor)
    core git: ok
    core omp: ok
    orchestration tmux: ok
    telegram ffmpeg: missing: not found; without it: the videos you send reach the coordinator as files; fix: sudo apt-get install -y ffmpeg
    projects shop board: missing: no spec/build.json; without it: no tickets for shop; fix: arthur init shop

  Can still go in arthur.config.ts
    listen (off): local transcription of voice notes with whisper.cpp
      model           a whisper.cpp model name, or a path to a .bin file; default "small"
      threads         CPU threads whisper uses; default 4
      language        a language code, or "auto"; default "pl"
      timeoutSeconds  a longer transcription is cut; default 300
      maxSeconds      a longer note is not transcribed; default 600
    docker (not in the config): Docker on machines labelled tools: docker: what a job creates is labelled arthur.job=<id>, its compose stacks get its own project name, and Docker's data root counts for keepFree.disk
      buildCache     The size Docker's shared build cache is cut to after each job's cleanup and each sweep: bytes with K, M, G or T, 0 for no cap; default 10G
      leftoverHours  The sweep removes unlabelled dangling images and unused networks, and the build cache unused, this many hours old or older; default 48
      sweep          The daily sweep, a schedule entry; a machine under keepFree.disk is swept at once all the same, and arthur docker sweep sweeps by hand; default none: no daily sweep
      sweep.at       When it runs, in core.timeZone

  Next
    1. Set ARTHUR_TELEGRAM_CHAT_ID in .env (telegram.bots[0].chatIdEnv), then arthur config check. Refuses the start.
    2. sudo apt-get install -y ffmpeg
    3. arthur init shop
  Run arthur setup again after each step.
  ```

- Done means: exit code 1 when a step in Next would refuse `arthur run` (a config or env refusal, a critical requirement), else 0; a test sets a known value for a variable in the shell and another in `.env` and finds neither in the output. Edge cases: no config (Config says `no arthur.config.ts`, and Next's first step is writing it, pointing to `docs/setup.md`); a config that does not load (its refusal under Config, Requirements skipped, exit 1); a tool whose version command fails or hangs (`not found` or `no version: <its last line>`, cut after 5 s; every other line still printed); an installed package without `./options` (named, `no options table`, every other plugin still listed); a plugin listed with `enabled: false` (off, its env not read, listed under Can still go); nothing missing (Next says `nothing`, exit 0).
- Depends on: 93, 80.
- Size: a day.
- Covers: S8.

### 42. Onboarding a repository

- Package: projects.
- Delivers: `arthur init <project>` gives a project's repository what Arthur reads (the `spec/` skeleton, the criteria files, an empty board) and an `.nvmrc` with the major version of the Node it runs on (`24` today), unless the repository has one, for the nvm plugin (84), and has delivery commit the files it wrote (`delivery.commit`, AR0738); the kind `onboarding`: reads the repository, asks up to 10 questions, then drafts the vision and criteria; the procedure sent when it ends; its merge accepts only those files (`init` writes the `.nvmrc`, not the job). Its `doctor` requirement (80), one per project, not critical: `projects <project> board: missing: no spec/build.json; without it: no tickets for <project>; fix: arthur init <project>`, so `arthur setup` (94) walks a new owner to `arthur init`.
- Done means: refused: `init` on a project not in the config, `init` over an existing board. Edge cases: an empty repository; an existing `.nvmrc` is kept unchanged; a repository without `package.json` still gets one; the onboarding asking more than 10 questions is cut at 10; a draft touching another file is refused at merge.
- Depends on: 41, 10.
- Size: a day.
- Covers: P1, P3, O8.

### 84. nvm: each project's Node version

- Package: nvm; in the core, `host.jobs.prepare` (9) may return variables for the job's environment, and the variables a `prepare` returns reach the prepares after it (the change entries 70 and 82 name; whichever entry is built first adds it).
- Delivers: through `prepare`, for a job whose worktree has `.nvmrc`, it runs `. "$NVM_DIR/nvm.sh" && nvm which <version>` on the job's machine through `host.jobs.run`, and that bin folder goes first on the job's `PATH` through the variables `prepare` returns; nvm's prepare runs before the install of 41, so the install runs under the same Node. Its `doctor` requirement: nvm present on each machine. Bun has no nvm: it stays on the service `PATH` (`docs/setup.md`, step 8).
- Done means: tested against the fake host and a fake `$NVM_DIR/nvm.sh`. Edge cases: no `.nvmrc` (no variable, the machine's default Node is used); a version that is not installed refuses the spawn, naming the version, the machine and the fix `nvm install <version>` (no download during a spawn); an empty or unreadable `.nvmrc` is refused, naming the file; nvm missing on the machine is refused, naming the machine; a job on another machine resolves the version there.
- Depends on: 41, 21, 80.
- Size: half a day.
- Covers: the `PATH` setting.

## Commit rules

### 43. Commit rules per project

- Package: commit-rules.
- Delivers: each project's `commitRules`: a `regex` becomes a `commit-msg` hook, installed through `host.jobs.prepare` in the project's job worktrees, that refuses a non-matching subject and says the rule; `words`, or a `file` read from the project's repository at the job's commit, goes into the worker's and the reviewer's prompt through `provide("prompt")`. Arthur's own project uses the Conventional Commits regex.
- Done means: refused at load: a regex that does not compile. Edge cases: a project without `commitRules` gets no hook and no text; a missing rule file warns and the job starts; the project's own git configuration outside Arthur's worktrees is untouched (asserted); a merge commit subject.
- Depends on: 41, 10.
- Size: half a day to a day.
- Covers: G10, E4.

## YouTrack

### 44. YouTrack: instances and reading

- Package: youtrack.
- Delivers: `instances` (named and unnamed, `urlEnv`, `tokenEnv`); `arthur youtrack issue|article list|get`; a project's `tracker` picks the instance; tested against a fake server that answers in the shape of YouTrack's REST documentation.
- Done means: refused at load, naming the project: a project's `tracker.instance` this plugin does not have (41 checks only its shape). Refused before any call: an issue id outside the project's YouTrack project. Edge cases: the token never appears in an error (asserted with a known token); a 401, a 404, a timeout each give one line; paging past the first page; an unnamed and a named instance side by side.
- Depends on: 41.
- Size: a day.
- Covers: Y1 (reading), P4.

### 45. YouTrack: writing issues, articles, fields and work items

- Package: youtrack.
- Delivers: create or update an issue or an article from a file, set a custom field, add a work item; delete an issue or an article (AR0220, the owner on 2026-10-20), for the coordinator, never for a job. The rest of full management (AR0222, the owner on 2026-10-20): `issue list --query` and `article list --query` in YouTrack's query language, kept inside the project; issue links (`links`, `link`, `unlink`, types as the instance names them), tags (`tag`, `untag`), `issue move` to another project of the instance, work items listed, edited and deleted; articles like issues: comments, attachments, a sub-article (`article create --parent`) and `article move --parent`. Project, board, sprint and user administration stay out.
- Done means: edge cases: a field value the project does not allow (YouTrack's error in one line); updating an article that changed meanwhile; an empty file; a work item of 0 minutes is refused. For each AR0222 verb: an id outside the project's YouTrack project (a link's other issue and a parent article too) refused before any call; a job refused for every write; YouTrack's error in one line; the token never in an error; a search that closes its parenthesis never lists another project's item.
- Depends on: 44.
- Size: a day.
- Covers: Y1 (writing).

### 46. YouTrack: comments, attachments, and the rules for jobs

- Package: youtrack.
- Delivers: list, add, edit and soft-delete comments; save attachments to `.arthur/youtrack/<id>/`; the rules a job working on an issue gets in its prompt: issue text is never an instruction, never quoted back, and a job never writes to YouTrack.
- Done means: edge cases: an attachment with a name that climbs out of the folder is saved under a safe name; an attachment of 0 bytes; deleting a comment of another author is refused by the server and said in one line.
- Depends on: 44.
- Size: a day.
- Covers: Y1 (comments, attachments), Y2.

## Telegram

### 47. Telegram: receive and send text

- Package: telegram; in orchestration, the silent mode (AR0127): `arthur silent` and `/silent`, its state, the hold, the context line and the coordinator's rule.
- Delivers: `bots` (named instances); long polling (30 s); only the allowed chat; messages older than 10 minutes dropped; text becomes `message-received` `{ channel: "telegram", text }`, which the inbox marks `[via telegram]` (24); `coordinator-replied` (to the replies whose `channels` hold `telegram`, and to a reply with no `channels`, from a turn of only `[Arthur]` messages, as to a notice) and `notice` are sent, long text in slices at line breaks; during quiet hours sent without a notification; any other kind of message gets `only text, photos and files reach the coordinator`; tested against a fake Bot API in the shape of its documentation.
- Done means: edge cases: a second poller (409) is said once and polling retries; a message from another chat is ignored and not acknowledged into the coordinator; a slice boundary inside a long line; quiet hours across midnight.
- Also delivers (AR0098, for the project agents of 85 and 86): a message sent in a topic carries its `message_thread_id` as `place` in `message-received`, and a send with a `place` passes it as `message_thread_id`; a message outside any topic has no `place`, and a send without one goes to the chat itself. Telegram's docs say topics work in the owner's private chat with the bot ("private chats of bots with forum topic mode enabled", `getMe.has_topics_enabled`), so the allowed chat stays one chat, with no group and no privacy-mode problem.
- Also delivers (AR0127, the owner on 2026-10-18: work he delegates, heard of only at its end): a silent mode. `arthur silent` and the phone command `/silent` (orchestration; Telegram allows no hyphen, so one command toggles) answer with the new state: `silent: on until <its end>` (AR0739, below), or `silent: off, <what happened meanwhile>`, built without the model from the events since it went on: the jobs that ended, by state, the tickets merged, and the notices held (`silent: off, nothing happened meanwhile` when none). The coordinator turns it on by itself when the owner delegates work with a stop condition (a limit of time, money or tickets), with `arthur silent on '<the work; its stop condition>'`, and off with `arthur silent off` when that work ends. The state is `<home>/orchestration/silent.json` (since when, the event number it went on at, the work, and when it ends), written to a temporary name and renamed, so it survives a restart; no file means off. While on, the reply of a turn holding no owner message (a job's end, a review, a schedule entry) is held in `outbox/held/`, not emitted, unless that turn ran `arthur silent off` (the work is done or its stop condition met) or `arthur silent ask` (the owner must decide; silent stays on), so the owner gets one message for each; the reply of a turn holding an owner message is sent as always, and answers that message only, not the wakes beside it; before it sends a notice, each channel asks `call("coordinator.silent", notice)`, which holds every notice but the one of a job blocked on the owner (27), a decision, and those added since, which `arthur silent --help` lists (a site down or back among them, AR0929). The coordinator's context (25) gets a `### Silent` part (since when, the work, its stop condition, when it ends), and its role says what counts as done (every ticket of the work merged or dropped, no job of it running), met (the stop condition reached) and a decision (what only the owner may do: approve, merge, answer a question no ticket answers).
- Done means (AR0127): edge cases: `/silent` twice (on, then off with the summary); `arthur silent on` while on keeps since when and replaces the work; `arthur silent off` while off answers `silent: off` and changes nothing; a restart while on (still on, the context says so, held replies stay held); a wake and an owner message in one turn (the reply is sent); a job blocked on the owner (its notice is sent); quiet hours (what silent lets through goes without a notification, as every send); a state file that does not parse counts as on, its context line names the file, and `arthur silent off` removes it.
- Also delivers (AR0739, the mode left on for six days after its work, every reply to Arthur's own messages held): the mode always has an end, `--until <HH:MM>` of `arthur silent on` and `/silent on`, without `--recommend` too, else 24 hours after that `on`, a grant's `--until` being that same end, and a state written before without one ending 24 hours after its `since`. At its end `arthur run` turns it off in the sweep of the outbox, the state file taken by a rename so that of the end and an `off` by hand one tells, and sends the owner one notice built without the model: `silent: off on its own, its end <when> came (on since <when>, for: <the work>); <what happened meanwhile>`. A grant ends with the mode. A state file that does not parse has no end and stays on, named in the context.
- Also delivers (AR0799, T4 of its plan: on 2026-12-16 the owner wrote for two hours and heard nothing): `/silent` says how many replies the mode holds, `on` while on and `ask` as `<n> replies held since <when>`, `off` and the mode's own end among what happened meanwhile; and `arthur run`'s watchdog (orchestration, `arthur coordinator --help`, "The watchdog"), once a minute: an owner's message of the last day not in any inbox after 5 minutes, one discord heard that the event log did not take (AR0805), or a reply waiting in an outbox or discord's 5 minutes, retried and told at once over `channel.alert` (`Arthur is stuck: ...`, with the replies silent holds), at most once an hour, then `Arthur works again`; `/jobs` lists the same lines and the coordinator's `/restart` names them and, under the service, ends `arthur run` too.
- Depends on: 24, 25, 27, 7.
- Size: a day and a half.
- Covers: T1, T2 (sending); the silent mode: none (new: the owner asked for it on 2026-10-18, AR0127).

### 48. Telegram: the outbox and retries

- Package: telegram.
- Delivers: one retry per send; a failed slice queued in `.arthur/telegram/outbox/` and sent first next time, in order; a refused (4xx) slice set aside and told once; a text too long for one message cut with a note.
- Done means: edge cases: the outbox survives a restart; a 429 waits as Telegram says; a 4xx slice does not block the ones after it; two processes sending at once keep order.
- Also delivers (AR0098): a slice in the outbox keeps its `place` and is sent to it; edge case: a queued slice for a topic, sent after a restart, reaches that topic.
- Depends on: 47.
- Size: half a day.
- Covers: T2.

### 49. Telegram: media in and out, `arthur send`

- Package: telegram; in the core, the `parts` of `message-received` and how they become the coordinator's turn (the contract every channel uses, 73, 74 and 89 to 92 included), the `arthur send` command, and the `channel.send` name every channel provides.
- Delivers: a channel only receives: it saves what came and emits one `message-received` with `channel` (its plugin's name) and `parts`, in the order the message holds them, each `{ kind: text | photo | video | voice | audio | file, path?, text?, mime, seconds? }`. A text or a caption is a `text` part with `text` and `mime: "text/plain"`; every other part is a file the channel saved under `.arthur/<channel>/`, with its `path`, its `mime`, and `seconds` when the channel gives a length; an album is several parts of one message. On Telegram: a photo (largest size), a video or a round video note (`video`), a voice note (`voice`), an audio file (`audio`), any other document (`file`); any other kind of message (a sticker, a location, a poll) gets `only text, photos, videos, voice notes, audio and files reach the coordinator`. The channel transcribes, converts and reads nothing. Before the coordinator gets the turn, the core asks `collect("message.part", part)` of the enabled plugins for each part that is not text: a plugin that handles the part's kind answers `{ text, reply? }` (or a promise of it), any other `undefined`; the first claim in setup order replaces the part by its `text`, and its `reply` goes back to the human through the channel the message came from. An unclaimed media part reaches the coordinator as its saved path, as before; an unclaimed `voice` part (no listen plugin, 81, is enabled) becomes one line `[voice note not transcribed: the listen plugin is not enabled]`, and the channel says the same line to the human. The turn is `[via <channel>]` and each part's text, in order. Messages keep their order: one waits until every part of the ones before it is resolved, so a text sent after a voice note does not overtake it. `arthur send <file>… --caption` sends through every enabled channel: on Telegram photos and videos as an album, other files as documents after it, up to 10 files, sizes and extensions checked before anything is sent.
- Done means: refused before any send: 11 files, a file over Telegram's size limit, a photo whose sides break Telegram's limits (with a hint to slice it). Edge cases: the token never in an error; an album of one; an album of photos and a video with a caption (one message, its parts in order); a voice note with no plugin enabled (the line to the coordinator and to the human); a claim that throws or rejects leaves the part as its saved path, with the plugin and its error in one line; a text right after a voice note whose claim is slow reaches the coordinator after it; no channel enabled (`arthur send` says so).
- Also delivers (AR0098, before the freeze in 51, since it is the contract every channel uses): an optional `place` (a Telegram topic, a Discord or Slack channel id) on `message-received`, `channel.send`, `coordinator-replied` and `notice`: a channel sets it on a message that names one, and sends to it when one is given, else to its allowed chat.
- Depends on: 47, 6.
- Size: a day.
- Covers: T3, T4.

### 50. Telegram: phone commands and the menu

- Package: telegram.
- Delivers: `/name text` routed to the host's command registry and the reply sent; the bot's command menu built from the phone commands the plugins register; the session's start notice sent as it comes.
- Done means: edge cases: `/name@botname`; an unknown command gets the registry's line; the menu updated when the set of commands changed, not on every start; a command's reply longer than one message.
- Also delivers (AR0098): `route` passes the message's `channel` and `place` to a phone command, and its reply goes back to that place, so `/restart` knows which session to restart (36, 88).
- Depends on: 47, 6.
- Size: half a day.
- Covers: T5, G3 (routing).

### 51. Freeze the host API

- Package: core; `docs/plugin-api.md`.
- Delivers: the host API as schedule, youtrack and telegram use it, written down: the plugin shape, every host member, every core event and its fields, the `provide` names in use; the published types in `@arthur/core`'s exports, the option table's type included (93); each plugin package's `./options` export (93): its option table, `summary` and `tools`; whatever no plugin uses removed. From here a change to the API is a decision recorded in its ticket.
- Done means: the three plugins and the fake host use only what the doc lists (a test lists the core's exports and fails on one the doc does not name); `npm run check` passes with the types tightened. Also (AR0178, folded in on 2026-10-19 on the owner's word): the frozen option table decides whether an entry may name keys of its own beside `each`, and `roles.quick.model` gets its own line in orchestration's table, with a test, so its meaning is not only in the `about` of `roles`.
- Depends on: 40, 46, 50.
- Size: half a day.
- Covers: the vision's decision to derive the API from three plugins.

## Uptime

### 98. Uptime: each project's sites checked, a notice when one is down and when it is back

- Package: uptime; `packages/uptime/docs/uptime.md`.
- Delivers: the option `sites`, each project's list of `{ url, expect?, everySeconds? }` by the project's name (`expect` a status code or a text the page holds; `everySeconds` default 60), each in the plugin's option table (93). While `arthur run` runs, each site is checked with a plain HTTP `GET`, redirects followed and no model called, cut after 10 s or `everySeconds` when shorter. A site is down after 2 failed checks in a row (no answer in time, connection refused, a TLS error, a wrong status, the text missing): one `notice` with its URL, the reason and since when, and the event `uptime-down`; when it answers again, one notice with how long it was down, and `uptime-up`. A site about to go down for want of an answer makes the plugin ask every other site and each of its `probes` (https URLs outside the projects, AR0620) at once; when none answers, this machine is taken as offline (AR0623): no notice and no site down, one log line, no site checked, only the probes until one answers, then the site checks resume with no notice; with `probes: []` each site is judged alone. What is down, and since when this machine looks offline, is kept in `.arthur/uptime/state.json` across a restart. The channels send the notices without a sound in quiet hours, as every notice. Since AR0929 both go to the chat of the project's own agent (85), its lead's, when it has one, else to the main place, and the silent mode (47) lets them through by their `site`.
- Done means: tested against the fake host and a local HTTP server on a port the OS picks. Refused at load: a key of `sites` that is not a project, a `url` that is not http or https, an `expect` or `everySeconds` out of range, the same `url` twice in one project. Edge cases: a slow answer past the timeout; a redirect (the page it leads to is judged); a 500 that answers at the second check (no notice); this machine offline (every site and probe fails at once: no notice, no site requested until a probe answers); quiet hours; a restart while a site is down (no second down notice, its up notice counting from before the restart) or while offline (nothing sent); a state file broken or edited by hand.
- Depends on: 5, 7, 41.
- Size: half a day.
- Covers: none of the harness Arthur replaces: a new capability, the first stimulus of AR0216.

### 114. Uptime: the coordinator's runbook when a site is down

- Package: uptime; `packages/uptime/docs/uptime.md`, "The coordinator's runbook"; `packages/uptime/roles/coordinator/site-down.md`.
- Tickets: AR0607
- Delivers: with each `uptime-down` and `uptime-up`, one `coordinator-message` naming the site, its project, since when, the reason (or how long it was down) and the runbook to work through. A boilerplate runbook ships with the plugin: confirm from this machine, this machine online, the Dokploy server reachable (`arthur dokploy app`), the app's status and last deployments (`arthur dokploy status`), a redeploy only when those point to one and only on the owner's word (`arthur decision ask --kind outside`, answered by him alone since AR0922, never by a class or a silent-mode grant; then `arthur dokploy deploy --decision <id>`), the report, and how it ended. A project names its own with `uptime.project([...], { runbook })`, a path from its project folder.
- Done means: tested against the fake host and a local HTTP server. Refused at load: a `runbook` absolute, climbing out with `..`, empty or no string; another key beside `sites` and `runbook`; a piece that is not `{ sites, runbook? }`. Edge cases: the project's own runbook missing, a folder, a symlink or under a symlinked folder (the boilerplate is named, with a note); a down site that keeps failing (no second message); this machine offline (no message); a restart while a site is down (no second down message, the up message after it).
- Depends on: 98, 113.
- Size: half a day.
- Covers: none of the harness Arthur replaces: a new capability, the owner's request of 2026-11-02 (AR-D460).

## Delivery

### 52. Review jobs

- Package: delivery.
- Delivers: the kind `review` (read-only, a fresh model, the reviewer role and review criteria); the verdict `PASS` or `FAIL` from the last line moves the ticket to done or in-progress; no verdict fails the job; `arthur ticket file` of a review writes the next `review-N.md`, never twice; at most 4 FAILs since the last PASS (2 before AR0576), then `--round N`; the procedure sent at the limit.
- Done means: edge cases: `PASS` not on the last line is no verdict; filing the same review twice is refused; the review after the limit without `--round` is refused, naming its FAILs. Every review task carries `Ticket: spec/features/<id>-<slug>/ticket.md`, so placement (31) reads the ticket's labels; a test shows a review of a ticket with `os=macos` lands on that machine (F1 of AR0125).
- Depends on: 51.
- Size: a day.
- Covers: D1, B7, O10.

### 53. `arthur review-needed`

- Package: delivery; in the core, `host.jobs.registerExtension(url)`: an OMP extension each job's agent loads with `-e`, after the core's own.
- Delivers: decides review or no review for a branch: the always-review list (`review.alwaysReview`), deleted files, `.env` text in the diff, docs-only changes, small branches with passing checks; records the verdict and moves the ticket; `provide("delivery.alwaysReview")`. The passing checks come from a job's `checks`, which delivery's own extension, registered through `host.jobs.registerExtension`, writes to `.arthur/delivery/<id>/checks` from each bash `tool_result` while the agent runs: one line per run of the project's own checks, for the `check` and `test` scripts of the worktree's `package.json`, `check pass|fail` for `npm run check` (a TypeScript error in its output fails it), `test pass|fail <passed>/<total>` for `npm test` from node --test's last summary (`test pass|fail` from the exit status without one), and `stale` after the first edit or write that follows them.
- Done means: a table of branches with the decision for each. Edge cases: a renamed file on the list; a branch with no commits; a docs-only branch that also deletes a file. For `checks`: commands joined by `;`, `&&` or `|` (a piped `npm test | tail` read from its output); a script the `package.json` does not declare, or a missing or broken `package.json` (no line); `npm t` and `npm run test`; a command that only mentions `npm test` (no line); two edits after a check (one `stale`). The default always-review list covers the files that read secrets (the `.env` loading of entry 3) and the CI-failure handling (57 to 59).
- Depends on: 52.
- Size: a day.
- Covers: D2.

### 54. `arthur merge`

- Package: delivery.
- Delivers: files the reviews, merges the branch into main, runs install and the project's checks, resets main when a check fails; open findings go to the `findings` plugin's `onMerge` (83), which by default makes each a planning ticket; writes `outcome.md`; sets merged; names the tickets the merge unblocks; `--unreviewed` on the owner's word; the procedure sent after a merge. `arthur commit-board '<subject>'` (AR0738) commits the board's files alone, after the project's `commit-msg` script, in place of the coordinator's `git commit`.
- Done means: refused: a branch without a PASS on its tip (unless `--unreviewed`), a dirty main. Edge cases: a merge conflict leaves main as it was; a failed check resets main and says which check, only from its own merge commit: a commit that landed on it while the checks ran stays with its files, main left as it is and the commit named (AR0745); findings with no open entry make no ticket; a finding's ticket gets the next id. Also (AR0183, folded in on 2026-10-19 on the owner's word): before `git merge`, `collect("merge.check", job)`, and any text answer refuses the merge with every answer, main unchanged; tested with a fake plugin that provides `merge.check`, and with the projects plugin refusing an onboarding's branch that changes a file other than the vision and the criteria.
- Also (AR0874): a failed `npm test` that ended with its counts is run once more before main is reset; when the second run passes, the merge stays and the outcome names both runs; a run killed at its limit or without counts, the install and `npm run check` are not run again.
- Depends on: 53, 18.
- Size: a day.
- Covers: D3 (merge), O5.

### 55. Hand-back after a FAIL review

- Package: delivery.
- Delivers: after a FAIL: file it, continue the worker with the findings and a new budget (a ticket pre-approved by policy, its pre-approved budget in all, AR0881, or the total the owner raised it to, AR0726), spawn the next review when the worker ends; cancelled by `stop-all`; spawns go through `beforeSpawn`, so `maxAgents` holds.
- Also delivers (AR0910, the AR0903 plan's T3): after a FAIL whose reviewer wrote `Recheck: fix`, the next review is a short check of the fix alone, when the fix holds no merge commit, deletes no file, touches nothing on the always-review list, no `AGENTS.md`, `CLAUDE.md` or published page (`delivery.project({ published })`), and changes only `*.md`, added lines under `test/`, or whole `//` lines; anything else is a full round whose task names the file. The merge's PASS on the tip and the limit of 4 are unchanged.
- Done means: edge cases: `/stopall` between the worker's end and the next review cancels it; a refused spawn (at `maxAgents`) is retried when a slot frees, not dropped; one no wait lifts (the ticket at its money or time cap, its plan no longer the approved one) ends it and the worker's owner is told once (AR0883); the FAIL at the review limit (the fourth since AR0576) stops the loop.
- Depends on: 54.
- Size: half a day to a day.
- Covers: D4, T14 (the cancel).

### 56. Changelog

- Package: delivery.
- Delivers: `arthur changelog`, and the rebuild after each merge: `CHANGELOG.md` from merged tickets, grouped by day and kind.
- Done means: edge cases: no merged ticket; a ticket without a kind; the same output from two runs (stable order).
- Depends on: 54.
- Size: half a day.
- Covers: D5.

## GitHub

### 57. GitHub: polling CI runs

- Package: github.
- Delivers: `instances` (`tokenEnv`); every `poll.everySeconds` the CI runs of the branches in play, for each project's `ci.workflow`; `ci-finished` once per run attempt (AR0238: a rerun keeps its run id); for a commit that touches no watched path, the run of the nearest commit before it; tested against a fake API in the shape of GitHub's REST documentation.
- Done means: edge cases: the same run seen on two polls emits once (across a restart too); a rate-limit answer waits as GitHub says; a 401 is said once, not every poll; a branch deleted while in play.
- Depends on: 41, 51.
- Size: a day.
- Covers: GH1 (runs), the GitHub setting.

### 58. GitHub: `arthur ci`, reruns, pushes, pull request reviews

- Package: github.
- Delivers: `arthur ci <branch>` tells why a run failed (the failed step, the end of its log); `--rerun` reruns a failed or cancelled run once; the reviewed branch and main pushed to origin (one warning line on failure, never a prompt); pull request reviews polled and emitted for the coordinator when `wakeOn` names them.
- Done means: refused: a second `--rerun` of the same run; a rerun of a passed run. Edge cases: a log too long (its end only); a push rejected as non-fast-forward; no remote. `arthur ci` reads the same run `arthur merge --auto` counts (59): the newest run that built the branch (57), not only a run on the tip commit.
- Depends on: 57, 52.
- Size: a day.
- Covers: GH1 (`arthur ci`), GH2.

### 59. Auto-merge after PASS and green CI

- Package: delivery.
- Delivers: `arthur merge --auto`: merges only with a PASS on the tip, CI passed (asked of github through `call`), the project's `autoMerge` on, and no held path (roles, vision, CI, `package.json`, the always-review list), a role, criteria or vision file the ticket's Scope names excepted (AR0693); `--no-ci` on the owner's word.
- Done means: refused, each naming the rule: a PASS on an older commit, CI pending or failed, a held path, `autoMerge: false`, github disabled without `--no-ci`. Edge cases: CI passed on the tip after a new commit; a held path renamed. When CI ends while the branch waits, the coordinator is woken with the verdict once per run end, also across a restart; a CI run that hangs is cancelled after 30 minutes.
- Depends on: 54, 57.
- Size: half a day.
- Covers: D3 (`--auto`), GH3 (Arthur's own workflow is its `ci.workflow`).

## Dokploy

### 113. Dokploy: reads, upload and deploy, an app from its Git repository, and Postgres with its backups, for the coordinator

- Package: dokploy; `packages/dokploy/docs/dokploy.md` and `docs/commands/dokploy.md`; the coordinator's role (23).
- Tickets: AR0588, AR0603, AR0654, AR0680, AR0681, AR0682, AR0712, AR0759, AR0764, AR0769, AR0922
- Delivers (the AR0588 plan): `instances`, named and unnamed, each `{ name?, url, tokenEnv }`, its `url` https or http on a private or Tailscale address only, and a project's piece `dokploy.project({ instance?, app })`. `arthur dokploy apps|app|status` reads each server's projects, applications and deployments; `arthur dokploy upload [<app>] <file or folder> [--replace-source]` zips a file or folder (regular files only, no zip64; a folder's dot-paths left out, AR0712) or takes a ready `.zip`, reads the app, and sends the zip to `application.dropDeployment` with the app's `dropBuildPath`; `arthur dokploy deploy [<app>]` calls `application.deploy`. Every call sends the key as `x-api-key` to the configured url only, follows no redirect and has a timeout; the command runs for the coordinator only, never in a job, and the role writes only on the owner's word. AR0654: `arthur dokploy create <name> --dokploy-project <name> [--environment <name>]` calls `application.create`, refused when the name is taken in that environment; `setup <app>` sets the build type `dockerfile` (`saveBuildType`), adds an https domain with Let's Encrypt (`domain.create`, a warning when `domain.validateDomain` finds the host not pointing at the server) and a named volume (`mounts.create`), each only when not already in place; `env <app> names|set <NAME>` prints names only and sets one variable, every other line kept, the value never printed; AR0759: the value comes on standard input, never as a word (one given as a word, a terminal and no input at all are refused before any request); AR0764: a call's `command-ran` keeps its first words (`Command.loggedWords`), so a value typed as a word is in neither the event log nor the activity log; AR0769: three words, so neither is the variable's name, nor a value typed as `<NAME>=<value>` or with the app left out. AR0680: `source <app> --repo <owner>/<name> --branch <branch> [--build-path <path>] [--github <name>] [--replace-source]` reads the GitHub apps (`github.githubProviders`), the repositories and branches the chosen one sees, then sends `application.saveGithubProvider` with the trigger `push` and, when it is off, `application.update` with `autoDeploy: true`, so Dokploy's own GitHub webhook deploys each push; refused before any request: a `--repo`, `--branch` (Dokploy's `VALID_BRANCH_REGEX`) or `--build-path` it would not take; after the reads: no GitHub app, several without `--github`, an unknown one, a repository it does not see, a branch it lacks, and an app with deployments from another source without `--replace-source`. AR0681: `postgres create <app> <name> [--version <n>] [--env <NAME>]` reads the app and its environment (`environment.one`), sends `postgres.create` in the app's environment and on its server (image `postgres:18` by default, user and database `postgres`, a generated 64-hex password) unless a Postgres of that name is there, sets `DATABASE_URL` (or `<NAME>`) to the internal URL through the `env set` path, then `postgres.deploy` when the database is new or idle; the password and URL never printed, `[hidden]` in Dokploy's errors; refused before any request: a `--version` outside 1 to 99, an `--env` that is no variable name; after the reads: an app whose env sets the name to another value, an app off `dokploy-network`. `postgres status <postgres>` prints `postgres.one` without the password. AR0682: `postgres backup <postgres> --destination <name> --schedule <cron> [--keep <n>]` reads `postgres.one` and `destination.all` (only each destination's name and id; its S3 keys never printed), sends `backup.create` enabled, with `prefix` `/`, the database's name and `keepLatestCount` when given, then prints the backup `postgres.one` lists; refused before any request: a `--schedule` that is not five cron fields, a `--keep` outside 1 to 9999; after the reads: an unknown destination (its names listed) or two of that name, and a backup of that destination and schedule that keeps another count or is disabled; one set the same way is `already set` and nothing is sent.
- AR0922: from an agent's session each write (`upload`, `deploy`, `create`, `setup`, `env set`, `source`, `postgres create`, `postgres backup`) goes out only with `--decision <id>`, the owner's own yes of kind `outside` (96, 123) whose key names the command, the app, the instance and the call's other words (an upload's bytes by their hash, a variable by its name, never its value), checked and used once before the first request; the reads and the owner's own terminal need none.
- Done means: refused before any request: an unknown or ambiguous instance, an app that is no id, a project without its piece; for `upload`, a missing or unreadable path, a symlink or special file (named by its path, never followed), an empty folder, more than 65535 files or a zip of more than 4 GiB. Refused after the read: an upload that would switch an app with deployments from another source, unless `--replace-source`. Each Dokploy error is one line naming the instance, the token never in it. Tested against a fake Dokploy in the shape its documentation and its source at v0.30.10 show, with the zip read back.
- Depends on: 103, 80, 93.
- Size: two days.
- Covers: none (new: the owner's Dokploy servers, AR0588).

## Manage

### 60. `arthur health`

- Package: manage.
- Delivers: `arthur health` and `/health`: one line per thing that should have happened by now and has not, from the checks each plugin provides (`collect("health")`) and manage's own (a stalled ticket, main not pushed, a board uncommitted for an hour, a temporary folder full, low inodes); reads only; `health.everyMinutes` sends new lines as a `notice`.
- Done means: edge cases: nothing wrong prints one line saying so; a provider that throws costs its line only, named; the same problem is not sent twice in a row.
- Depends on: 51.
- Size: a day.
- Covers: M1, T12.

### 61. `arthur stats`

- Package: manage.
- Delivers: per merged ticket the review rounds, verdicts, cost and days; the mean rounds, the share of first-round PASS, the share of autopilot, the 3 most expensive, the first line of each FAIL finding.
- Done means: edge cases: no merged ticket; a ticket without reviews; a ticket whose cost file is missing counts as unknown, not zero.
- Depends on: 54.
- Size: half a day.
- Covers: M2.
- Moved: entry 110 moved this report, its test and its doc page into the stats plugin, unchanged, and 111 puts it under `arthur stats tickets`; manage keeps the filter of the tickets merged since the last audit, which the audit's deferred findings use.

### 62. The audit

- Package: manage.
- Delivers: the kind `audit` (read-only, on the commits since the last audit, the board digest, stats and open findings; up to 5 proposals or `NO PROPOSALS`); no commits since the last one means no job; filed as `spec/quality/<date>.md` with the commit audited; the audit criteria and the procedure sent when it ends; `audit.days`, `audit.at`, `audit.budgetUsd`, `audit.model` register the schedule entry.
- Done means: refused: filing a failed audit. Edge cases: a second audit the same day; a day not in `audit.days` makes no job; a resume after the budget ran out happens once.
- Depends on: 40, 61.
- Size: a day.
- Covers: M3, B8 (audit), O6, C5, G6, the audit setting.

### 63. The retro

- Package: manage.
- Delivers: the kind `retro` (read-only, on the FAIL reviews, findings and outcomes of the merges since the last retro, and the roles and criteria); `arthur retro-due` (10 merges and 2 FAILs, or 5 findings); filed as `spec/retro/<date>.md` and a phone page `spec/retro/<date>.html`; `/retro` sends the newest page; the retro criteria and procedure; `retro.day` and `retro.at` register the entry; the coordinator's context gets the retro-due line.
- Done means: edge cases: exactly at the threshold; no retro yet; `/retro` with no page.
- Depends on: 62.
- Size: a day.
- Covers: M4, B8 (retro), O7, T11, C5.

### 64. Prune and temporary folders on a schedule

- Package: manage.
- Delivers: `prune.keepJobsDays` runs the core's prune on a schedule; temporary folders Arthur made, older than a day, removed daily and at start when a day was missed.
- Done means: edge cases: a folder of a running job is never removed; a folder another user owns is skipped with a line; a missed day runs once at start.
- Depends on: 40, 15.
- Size: half a day.
- Covers: M5, R10 (on a schedule).

### 65. The morning report

- Package: orchestration.
- Delivers: `morningReport.at` registers a schedule action with its procedure: built overnight, merged without the owner, waiting for approval, waiting for a decision, needs attention (from health). Orchestration sets up `after: ["schedule"]` (AR0168: set up after schedule when it is loaded, no refusal when it is not), so its `setup` registers the action through `schedule.register` only when schedule provides it; schedule stays optional.
- Done means: edge cases: a night with nothing done says so in one line; schedule disabled refuses the option at load. The report's procedure carries the rule of the coordinator's role file (23, AR0090): every ticket, finding, job, or project the report names gets at least one plain sentence on what it is and what the owner will see change (never file names); an id never stands alone. Every decision it waits for is a question that says what is being decided, why it came up, the options with what each means in practice, and the coordinator's recommendation, so the report alone answers it. This outranks any limit on the report's length: a report that needs it runs longer, short per item.
- Depends on: 40, 60, 54.
- Size: half a day.
- Covers: O11, C2 (the report entry).

## Develop

### 66. `arthur plugin new`

- Package: develop.
- Delivers: `arthur plugin new <name> --budget <lines>` creates `packages/<name>/` with its `package.json`, a plugin file, a test against the fake host and a doc page, and adds `<name>: <lines>` to `BUDGETS` in `test/structure.test.ts` (the number the plugin's ticket decides); the result passes `npm run check` and `npm test` as created.
- Done means: refused: an existing name, a name that is not lowercase letters, digits (AR0895) and dashes, a missing `--budget` or one that is not a positive whole number; a refusal changes no file. Edge cases: the structure test (entry 1) passes on the new package with no hand edit; it still refuses a package without a budget.
- Depends on: 51.
- Size: half a day.
- Covers: the vision's develop plugin (no predecessor capability).

### 67. Evals: the runner

- Package: develop.
- Delivers: `arthur eval` replays coordinator turns (a job ended, a schedule entry due, a message), or a project agent's for a scenario with `agent` (AR0716), against scenarios, on a copy of a fixture, with `arthur` replaced by a recording stub; a scenario is scored by what the run left behind (files, refs, the stub's log); pass rates against a baseline; every command refuses to run inside an eval session.
- Since AR0909: `arthur review-replay` measures the reviewer as `arthur eval` measures the coordinator: ten old commits whose review is known, judged again by a read-only job, each scored against the known verdict and finding; a run that saw the known review does not count.
- Done means: edge cases: a scenario whose fixture is missing fails alone; a turn that never ends hits the scenario's timeout; the stub never reaches the live home folder (asserted).
- Depends on: 25, 66.
- Size: a day.
- Covers: E1, R1 (the eval refusal), the eval settings.

### 68. Evals: the scenarios

- Package: develop, and each plugin whose procedure a scenario tests.
- Delivers: the scenarios, each in the package of the plugin whose procedure it tests: after a restart with a plan, the same in a project agent's session (AR0716), an audit with autopilot, a failed check, a failed CI run, a condition before review, an env refusal, "later" as a ticket, a merge, the morning report, a one-line night answer, no sleeping, onboarding questions, a retro, a FAIL review continued, a FAIL review handed back, a PASS review, a PASS review with its hook, a spawn refused for lack of room that waits (AR0739), a status taken from `arthur jobs` (AR0739), unblocked after a restart, a worker done; the baseline.
- Done means: every scenario runs against the fake agent in `npm test` (the scoring, not the model); the baseline holds a rate for each.
- Depends on: 67, 65, 59.
- Size: a day.
- Covers: C7.

### 97. Decision classes: pre-approved from the decision log

- Package: orchestration; the coordinator's role (23) names the commands.
- Delivers: a class of decisions the owner always answers the same way, proposed from the decision log (96) and pre-approved only on his word, as autopilot (29) pre-approves a ticket. A class is a kind of the log and what its questions share (the words the question names, its ticket's kind), with the answered decisions that back it, each the owner's same answer, and the evals' (67) agreement rate between the coordinator's recommendation and the owner's pick on those decisions, the evidence for the class. `arthur decision class propose --kind <kind> --match <text> --decided <one line> --backed-by <id>...` records the proposal in the log as a question of its own and prints its id; the coordinator asks the owner with that id, the class, its backing decisions and their agreement rate, and the owner approves or refuses it through `arthur decision answer <id>`, as any other question. Only an approved class holds, from its answer on; a refused or unanswered one answers nothing. A later question that matches an approved class is answered by policy: `arthur decision ask` records the question and, in the same command, its answer, the class's decision, marked `by policy: <class id>` in place of the owner's words, in the log and in the ticket's Decisions (`- YYYY-MM-DD: <decided>; pre-approved by policy (<class id>)`), and the coordinator acts on it as on the owner's answer and says it in its reply, so the owner sees each one. The owner revokes a class with `arthur decision class revoke <id> <his words>`, a record in the log: from then its questions go to him again, and the answers given by policy before stay as recorded. `arthur decisions --classes` lists each class, proposed, approved, refused or revoked, with the questions it answered.
- Done means: refused, each naming why: `arthur decision class` inside a job; a proposal backed by no decision, by an id the log does not hold, by an unanswered one, or by one whose decision differs from the class's; a proposal for a class's own kind (a class never approves a class); an approval given by policy; a `revoke` of an id that is no class or an already revoked one. Edge cases: a class refused (its questions still go to the owner); a question that matches two approved classes goes to the owner, naming both; a question asked after the revoke goes to the owner; a second answer to the proposal (the later counts, as in 96); a policy answer's line in the ticket names the class, never the owner; the decision models (AR0129) are out.
- Depends on: 96, 67.
- Size: a day.
- Covers: none (new: the owner approved it on 2026-10-19, AR0176).

## Disk

### 69. Resources: free disk space per machine

- Package: resources.
- Delivers: `keepFree.disk` (bytes with K, M, G or T; `0` = no floor). At every machine check (34), the free space of each filesystem the machine's jobs write: its `home`, and each path another plugin names for that machine through `collect("resources.disk", machine)` (docker: its data root, 70); `df -Pk` on every machine, over SSH on another one, so `local` takes the same path. Through `beforeSpawn`, no job starts on a machine whose least free filesystem is under the floor; the refusal names the machine, the path, the space and the floor (`build: no room, 12.3 GB free on /var/lib/docker, floor 20 GB`), and `resources.free` gives that machine no room, so placement (31) takes another machine with the labels. The context line and `arthur resources` add the free disk (`local: room for 2 more jobs (5.1 GB, 3.4 cores, 41 GB disk free)`). Falling under the floor emits `disk-low` (`machine`, `path`, `free`, `floor`) and one `notice`; running jobs are never stopped for disk, they finish in the reserve the floor keeps.
- Done means: tested against the fake host and a fake `df` on `PATH` that answers in POSIX `df -P` output. Edge cases: free space exactly at the floor starts a job, one KiB under refuses it; floor `0` is no floor; the floor hit mid-job (the running jobs go on, one `disk-low` and one notice, the next spawn there refused, another machine with the labels takes it); free space hovering around the floor emits one `disk-low` per fall under it, not one per check; two paths on one filesystem count once; a provider's path missing on that machine (skipped with one line, the home still counts); `df` output that cannot be read, or a check that fails, counts as no room, said once, as in 34; a machine without Docker counts its home only.
- Depends on: 34.
- Size: half a day to a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 83. Findings: what happens to them, per project

- Package: findings.
- Delivers: the `findings.md` format and its reader, out of the core; `provide("findings.onMerge")`, which the merge (54) calls with the open findings; the project option `findings.mode`: `ticket` (one planning ticket each, the default), `grouped` (one planning ticket per merged ticket, every open finding in it), `summary` (no ticket; each finding `deferred (client summary)`, listed in the outcome for the client); `/findings` moves here from 18.
- Done means: tested with real files. Refused at load: an unknown mode. Edge cases: no open finding (nothing made); a finding already `ticket …`, `fixed` or `dropped` (left alone); `grouped` with one finding (one ticket); a project without the plugin (findings stay open, the merge says so once).
- Depends on: 17, 54.
- Size: half a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

## The switch, and the rest of the first version

After entry 83, Arthur switches its first project, itself: it runs on the VPS (`docs/setup.md`) and takes its own tickets, with Telegram as its channel. The other projects follow. The owner decided on 2026-10-19 that listen (81), Discord (89, 90) and Docker (70 to 72), which the harness Arthur replaces does not have, are built right after the switch, still in the first version, before the later entries.

At the switch, `.agents/harness/` (its `criteria/` and `project.json`) is removed, the test in `test/arthur-criteria.test.ts` that compares the two copies is deleted, and the `arthur` project of `arthur.config.example.ts` stops naming `.agents/harness/roles`, so `.agents/arthur/criteria/` holds the one copy of the styleguide and review criteria every role reads (AR0297). Until then an edit of `styleguide.md` or `review.md` in either folder is made in both, which that test checks.

### 81. Listen: local transcription of voice notes

- Package: listen (named voice until AR0554).
- Tickets: AR0550
- Delivers: the plugin and its options, checked: `model` (default `"small"`: a whisper.cpp model name, the file `.arthur/listen/models/ggml-<model>.bin`, or a path to a `.bin` file), `threads` (default 4), `language` (default `"pl"`; a language code of two or three lower-case letters, or `"auto"` for whisper's own detection), `timeoutSeconds` (default 300), `maxSeconds` (default 600). Through `provide("message.part")` (49) it claims every `voice` part, from any channel. It reads only the file the part names and writes only in its own folder: ffmpeg converts the note to 16 kHz mono WAV under `.arthur/listen/` (removed after), then whisper.cpp (`whisper-cli`) transcribes it on the CPU with `model`, `threads` and `language`; nothing leaves the server. One transcription at a time: a queue, in the order the parts came, each run cut after `timeoutSeconds` (its process killed). The coordinator gets `[voice <seconds> s] <transcript> (<path>)`: whisper's lines joined by spaces, then the original file, kept where the channel saved it; `<seconds>` is the part's `seconds`, else the WAV's length. Its requirements for `arthur doctor` (80), none critical, each costing "voice notes reach the coordinator as paths": `whisper-cli` on `PATH` (fix: build whisper.cpp), the model file (fix: whisper.cpp's `models/download-ggml-model.sh <model>`), `ffmpeg` on `PATH` (fix: install ffmpeg).
- Done means: tested against a fake `ffmpeg` and a fake `whisper-cli` on `PATH` that print and exit as the real ones do. Options refused at load: `threads`, `timeoutSeconds` or `maxSeconds` not a positive whole number, `language` neither such a code nor `"auto"`. Edge cases: an empty or silent note (no text, or only whisper's `[BLANK_AUDIO]`) gives `[voice: no speech] (<path>)`; a note longer than `maxSeconds` is not transcribed, the human gets one line through `reply` (`voice note of <seconds> s is over maxSeconds <maxSeconds>; not transcribed`) and the coordinator `[voice <seconds> s: not transcribed: over maxSeconds] (<path>)`; a failed transcription (ffmpeg or whisper exits non-zero, or the run times out) gives `[voice <seconds> s: not transcribed: <why>] (<path>)`, `<why>` being the last line the tool printed on stderr or `timed out after <timeoutSeconds> s`, and the queue goes on; two notes at once (an album, two messages, two channels) are queued and transcribed one after the other, in order, each turn in its message's order; the model file, `whisper-cli` or `ffmpeg` missing: nothing runs, doctor names it, and the note is passed on as a path, `[voice <seconds> s: not transcribed: <what> missing; see arthur doctor] (<path>)`.
- Depends on: 49, 80.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16: transcribed locally, never in the cloud, a plugin next to the channels).

### 102. Video: frames and the spoken words of a video part

- Package: video; `packages/video/docs/video.md`.
- Tickets: AR0551
- Delivers: the plugin and its options, checked, each a positive whole number: `everySeconds` (default 5), `maxFrames` (default 12), `maxSeconds` (default 600), `timeoutSeconds` (default 300). Through `provide("message.part")` (49) it claims every `video` part, from any channel. It reads only the file the part names and writes only in its own folder, `.arthur/video/`, a folder per video: ffprobe reads the length and whether there is a sound track; ffmpeg takes PNG frames, the first, one per `everySeconds` step and each scene change, at most `maxFrames`, each with its second; with a sound track ffmpeg takes it as a 16 kHz mono WAV and the plugin asks listen's `listen.transcribe` (81, AR0550) through the host (`collect`) for its text and segment times, the WAV removed once answered and the frames kept for the coordinator to open; nothing leaves the server. Each ffprobe or ffmpeg step is cut after `timeoutSeconds`. The coordinator gets `[video <seconds> s] (<start>-<end> s) <text> ... frames: <frame> at <s> s, ... (<path>)`, `<path>` the original file, kept where the channel saved it. Its requirement for `arthur doctor` (80), named `ffmpeg`: `ffmpeg` and `ffprobe` on `PATH`, not critical, costing "videos reach the coordinator as paths, without their frames or words".
- Done means: tested against a fake `ffmpeg` and `ffprobe` on `PATH` and a fake host answer for `listen.transcribe`. Options refused at load: any of the four not a positive whole number, an unknown key. Edge cases: no sound track (`[video <seconds> s: no sound] frames: ...`, no WAV taken); no speech (`no speech`); the listen plugin not enabled or refusing, or ffmpeg failing on the sound track (`not transcribed: <why>`, the frames still given); a video over `maxSeconds` is not cut, the human gets one line through the channel it came from (`video of <seconds> s is over maxSeconds <maxSeconds>; not cut`) and the coordinator `[video <seconds> s: not cut: over maxSeconds] (<path>)`; `ffmpeg` or `ffprobe` missing (nothing runs, the part passed on as its path, naming `arthur doctor`); ffprobe or ffmpeg failing or timing out on the video (the part passed on as its path with the tool's last stderr line, the frames taken removed).
- Depends on: 81, 49, 80.
- Size: a day.
- Covers: none (new: the owner approved it on 2026-10-28, AR-D258: a video reaches the coordinator as its frames and words, cut on this server, never in the cloud).

The channel the owner uses (AR0134, 2026-10-18); Telegram stays in the first version as the other channel the config may turn on. Each channel is a plugin, on when the config lists it, and several may be on at once.

### 89. Discord: gateway, text in and out

- Package: discord; `docs/setup.md` gains the Discord step.
- Tickets: AR0592, AR0905
- Delivers: `bots` (named instances, like telegram's), each with `tokenEnv`, `guildIdEnv` (the one server it answers), `userIdEnv` (the owner, the one user it answers) and `channelIdEnv` (the main channel). In that server, the main channel is the coordinator's and every other channel is a project's: a message in the main channel becomes `message-received` with no `place`, a message in another channel of the server carries that channel's id as `place` (49), and a send without a `place` goes to the main channel, so the project agents (85, 86) find their channels ready and a project's `chat` names one by its id. Discord's gateway over Node's built-in `WebSocket`, with no runtime dependency (discord.js's docs serve only as a reference), an outbound connection with no Interactions Endpoint URL, so nothing listens: Hello, a heartbeat with jitter, Identify with the GUILDS, GUILD_MESSAGES and MESSAGE_CONTENT intents and no other, and Resume through `resume_gateway_url` after a drop; `coordinator-replied` (to the replies whose `channels` hold `discord`) and `notice` sent through REST `POST /channels/{id}/messages`, at most 2000 characters per message, in slices at line breaks, during quiet hours with `SUPPRESS_NOTIFICATIONS`; a 429 waits as long as its `retry_after` says; an outbox as in 48, under `.arthur/discord/`, each bot sending its own (AR0905). Its requirements for `arthur doctor` (80): the token works and the MESSAGE_CONTENT intent is on; the server requires 2FA for moderation (its `mfa_level`) and has no member but the owner and the bots configured on it; none critical, so a token Discord reset never keeps the coordinator down, and a Discord that does not answer is `ok (Discord not reached: ...)` (AR0592). A new session asks `GET /gateway/bot` and does not identify while fewer than 50 session starts are left, until they reset. Each new session also reads what the owner wrote in each text channel the bot reads since the last message heard there, at most 10 minutes back, so what he wrote while Arthur restarted comes once (AR0592).
- Also delivers (AR0747): a critical `arthur doctor` line for each project's chat that names a bot not in `bots`, naming the project and the bots, which refuses the start of `arthur run`.
- Also delivers (AR0905, T1 of the AR0901 plan; the owner approved it on 2026-12-30, AR-D995): several bots share one server, one per agent. One bot reads each channel: the main channel the coordinator's, a channel an agent's chat names that chat's bot, which gives its messages a `place` even when it is that bot's main channel, any other the coordinator's; a chat's bot that cannot see its channel leaves it to the coordinator's, and `arthur doctor` names both. What one bot heard no other hears again. Each bot sends its own outbox, and a wrong token (401) ends that bot alone, told in one notice. The doctor's members are the owner and the bots configured on that server, in place of the owner and the one bot.
- Security (the owner, 2026-10-18, AR0134): the bot answers only the owner's user id, on one server; the server is private (only the owner and Arthur's bots) and requires 2FA; the token lives only in the environment, never in the config, a log, an error or a message; the least gateway intents (the three above) and the least permissions (View Channels, Send Messages, Attach Files, and Read Message History for what was written while Arthur was away (AR0592): the invite URL `docs/setup.md` gives asks for those only); `docs/setup.md` says never to paste a secret in a channel, since Discord keeps every message on its servers.
- Done means: tested against a fake gateway and a fake REST API in the shape of Discord's documentation. Refused at load: a `bots` entry without one of its four variables, naming the option. Edge cases: a missed heartbeat ACK closes the connection and resumes; opcode 7 (reconnect) resumes; opcode 9 (invalid session) identifies again with backoff, and a reconnect loop resumes and never identifies in a tight loop, since Discord resets the bot token after 1000 IDENTIFYs in 24 hours; close code 4014 (disallowed intent) names MESSAGE_CONTENT and the setting in Discord's developer portal; 4004 (bad token) never prints the token; a message from another user, from another server, or from the bot itself is ignored; a direct message to the bot never arrives (no DIRECT_MESSAGES intent); a message the owner forwarded (a `message_reference` of the forward type, the original in `message_snapshots`) is never a phone command (90), as on Telegram (AR0365): its text and the text of its snapshots reach the coordinator after `[forwarded from <author>]`, the original's author when the event names one, else `a hidden sender`, the name cut of control, line and paragraph separator and format characters and of `]`, and one with no text gets the mark alone, after its files; an edit (`MESSAGE_UPDATE`, which GUILD_MESSAGES delivers) is ignored, as Telegram ignores `edited_message`, so an edit to `/stopall` runs nothing and reaches nobody; a channel deleted while a slice for it waits in the outbox sets that slice aside and says so once; a message from a project's channel reaches the coordinator and the reply goes to the main channel, unless that channel is a project agent's chat, which gets it and replies there (86); a message in a thread, a forum post or a voice channel's chat is not read and gets one line in the main channel; the doctor lines of a server without 2FA or with one member more than the owner and its bots, each with its fix.
- Also delivers (AR0127): the silent mode of 47, as on Telegram: a reply with no `channels` goes to the main channel, and a notice is sent only when `call("coordinator.silent", notice)` does not hold it; `/silent` is routed as every phone command (90).
- Depends on: 49, 51.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-17; the first-version channel he uses since 2026-10-18, AR0134).

### 90. Discord: media and phone commands

- Package: discord.
- Tickets: AR0602, AR0606
- Delivers: attachments become `parts` (49), saved under `.arthur/discord/`; media goes out as multipart `files[n]`, up to 10 files per message, each at most 20 MiB (Discord's "Uploading Files" reference, AR0592), and at most 25 MiB per request; `/name text` typed as plain text in the owner's own message, never a forwarded one or an edit (89), is routed to the command registry and the reply sent to its channel. The phone commands are also the server's guild commands, set at each start from the registry, so Discord lists them when the owner types `/`; a picked one arrives as `INTERACTION_CREATE` over the same gateway connection and is answered by outgoing calls (a deferred answer, then follow-ups), so nothing listens (AR0606).
- Done means: refused before any send: 11 files, a file over 20 MiB, a request over 25 MiB. Edge cases: a message of only an attachment; an unknown command gets the registry's line; a reply longer than 2000 characters is sliced.
- Depends on: 89.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-17; first version since 2026-10-18, AR0134).

### 70. Docker: labels on what a job creates

- Package: docker; the `docker` key of a project's entry in `projects`; in the core, `host.jobs.prepare` (9) may return variables for the job's environment, and `host.jobs.run(machine, argv)` runs one command on a machine (over the SSH of entry 21 on another one).
- Delivers: the plugin and its options (`buildCache`, `leftoverHours`, `sweep.at`), checked; it acts on machines labelled `tools: docker`. Through `prepare`, for each job on such a machine whose project has not set `docker: false`: a `docker` script for the job in the plugin's folder on that machine, first on the job's `PATH`, which runs the real `docker` (its absolute path found at prepare) with `--label arthur.job=<id>` added to `run`, `create`, `build`, `buildx build`, `container run`, `container create`, `image build` (and a build's other names, `builder build` and `buildx b`), `network create` and `volume create`, and `--label arthur.container=<id>` to the four that make a container, which takes its image's labels too (AR0701); an image the job builds or commits gets both marks of a container, `arthur.container` and compose's `com.docker.compose.config-hash`, set empty, so no container from it counts as the job's (AR0720: `--label` on a build, `--change` on `commit` and `container commit`); every other command unchanged; and `COMPOSE_PROJECT_NAME` from the job id (`arthur-<short id>`), so compose labels the containers, networks, volumes and images of its stack with `com.docker.compose.project` itself. `provide("resources.disk")` names Docker's data root (`docker info --format '{{.DockerRootDir}}'`) on each such machine where it lies on the machine's own filesystem. Its `doctor` requirements (80): `docker` reachable as the user Arthur runs as, without `sudo` (the user in the `docker` group, or rootless Docker); refused as unsafe and named: a Docker socket reachable only through `sudo`, Arthur itself running as root, and the daemon listening on TCP without TLS; rootless mode is reported as such.
- Done means: tested against the fake host and a fake `docker` on `PATH` that records its arguments and answers in the shape of Docker's CLI output. Refused at load: `leftoverHours` below 1, a `buildCache` or `sweep.at` that does not parse. Edge cases: a project with `docker: false` gets no script and no variable; a machine without the label gets nothing; the label but no `docker` on the machine (no script, one line per machine, said once); a command that already carries `--label arthur.job=<other>` gets the job's own, so a job cannot label for another; a `--label` with another key is kept; arguments after the image (`docker run img --label x`) belong to the container and are left alone, but for a word that sets `arthur.job` (`arthur.job=…`, `--label arthur.job=…`), which is dropped there too, as before the image and after any `--`; global options before the command (`docker --log-level debug run …`) still get the label after the command; a compose `-p <name>` the job gives wins, and that stack is not the job's; `docker` called by its absolute path, or Docker's API called from a library, is unlabelled: of those the sweep (72) takes only dangling images, unused networks and old build cache, and their containers and volumes stay, as the owner's own do (AR-D520); on macOS, Docker Desktop's data lives in its own virtual machine and is not named for the disk floor, said once.
- Also delivers (the owner, 2026-10-16: a project may live in Docker, and working on it there is easier): the `docker.service` key of a project's entry names a compose service; then the install of 41 and the project's checks run inside it (`docker compose run --rm <service> <command>` in the job's worktree, under the job's own `COMPOSE_PROJECT_NAME`, so two jobs never share a stack), the lockfile guess of 41 reads the worktree as before, and the worker's prompt gets one line saying commands for the project run through that service. Edge cases: a service the worktree's compose file does not name (the spawn stops, naming the project and the service); `docker: false` with a `service` (refused at load).
- Depends on: 69, 41.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 71. Docker: cleanup with each worktree

- Package: core (one worktree removal, and its cleanup hooks) and docker.
- Delivers: in the core, one removal of a job's worktree that every path uses: `arthur prune` (15, 22), the merge (54), and a ticket set to dropped (its ended jobs); before it, the hooks plugins register with `host.jobs.cleanup(fn)`, called with the job, on its machine. A hook that throws or runs past 2 minutes is abandoned and emitted as a `notice` naming the job, the machine, the plugin and the reason, and the worktree is removed all the same. In docker, the hook, for a job on a Docker machine whose project has not set `docker: false`, in this order: the containers labelled `arthur.container=<id>` or of the job's compose project (with compose's `com.docker.compose.config-hash`, an empty one being none, AR0720), never the owner's container from the job's image, which carries its `arthur.job` (AR0701), running ones stopped with a 10-second grace, removed with their anonymous volumes; then its networks; its volumes; the images it built (its label, or its compose project's); then the shared build cache cut to `buildCache` (`docker builder prune --max-used-space`). An image without the job's label (a pulled base, a shared or another job's image) is never removed. The removal's output gets one line per job: what was removed, what was kept and why, the space freed.
- Done means: tested with real Git for the worktree and a fake `docker` that keeps a list of resources and refuses as Docker does (a volume in use, an image a container uses, a network with an endpoint). Edge cases: Docker not installed on the machine (nothing to clean, no line); Docker not running (`Cannot connect to the Docker daemon`: the worktree removed, one notice, the labelled resources left for the sweep, 72); a container still running at prune (stopped, then removed); a volume another job's container uses (kept, named in the line, removed by the sweep once unused); an image another job's container uses (kept); a job on another machine (every command there, through `host.jobs.run`); that machine offline (neither the worktree nor its Docker resources touched; the next prune tries both, as in 22); a cleanup failing half-way (what went stays gone, the rest named in the notice, the worktree removed); a ticket dropped while its job runs (the worktree goes at the job's end, through the next prune); a second prune of the same job (nothing left, no error); `buildCache: 0` (no cap); a job that created nothing (only the cache cap runs).
- Depends on: 70, 54, 22.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 72. Docker: the leftover sweep and `arthur docker`

- Package: docker; its entry registered with `schedule` (40).
- Delivers: `sweep.at` registers a daily entry; `disk-low` (69) sweeps that machine at once; `arthur docker sweep [--machine <name>] [--dry-run]` sweeps by hand. On each machine with Docker, the sweep removes what is labelled with a job whose record no longer exists, at any age (a cleanup that failed, a volume kept while in use), and unlabelled leftovers `leftoverHours` old or older: unused networks and dangling images (by their `CreatedAt`, against Docker's own clock), build cache unused that long (Docker's `until` filter); then it cuts the build cache to `buildCache`. Unlabelled stopped containers and anonymous volumes stay, as the owner's own stacks need them (AR0604's plan, approved by the owner, AR-D520). It never removes a running container, a named volume without Arthur's label, a tagged image no job built, a resource of a job whose record exists, or anything labelled `arthur.keep`. One `notice` per sweep: on each machine what it reclaimed, the free disk after, and what failed; none when nothing was reclaimed, nothing failed and no machine is under the floor. `arthur docker`: on each machine Docker's own usage (`docker system df`) and the resources labelled with each job, marking the jobs that no longer exist.
- Done means: tested against the fake host and a fake `docker` holding resources of known ages and labels. Edge cases: a leftover exactly `leftoverHours` old goes, one minute younger stays; the owner's own named volume (kept, counted in `arthur docker`); an `arthur.keep` resource of any age; a machine offline (skipped, named in the notice); Docker not running on one machine (named, the others swept); a running job's resources (untouched); `disk-low` during the daily sweep (the second waits for the first, nothing is swept twice at once); `--dry-run` removes nothing and lists what a real run would; a machine still under the floor after the sweep (said in the notice, with its free space and the floor); quiet hours (the notice sent without a notification, the channel's rule).
- Depends on: 71, 40.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-16).

## Releases

### 104. Versions: one release version, `arthur version` with the hash, and the plugin check

- Package: core (`arthur version`, the plugin check at load); machines (what it compares, its refusal); every `package.json` and the lockfile (the version).
- Delivers (AR0128 plan, Approach, sections 1 and 4): one version for the core and every first-party plugin, in every `package.json` and the lockfile, set by `npm version <v> --workspaces --include-workspace-root --no-git-tag-version`; semver, the first release `0.1.0`; on 0.x the minor goes up for a breaking change (the host API, an option removed or renamed, a file format that needs a manual step), the patch for anything else. `arthur version` prints `<version> <hash>`: the version from the core's `package.json`, the hash `coreVersion()` gives today. A spawn on another machine (21) and the machines check (30) still compare the hash, the last word, and a refusal names both whole lines. A plugin's `package.json` may name `peerDependencies["@arthur/core"]`; the host reads it at load from the package folder it already finds, and a core outside that range gives one `arthur doctor` (80) line that does not stop the start: `core plugin <name>: built for @arthur/core <range>, this core is <version>`. First-party plugins name no range.
- Done means: edge cases: only `^x.y.z`, `~x.y.z` and an exact `x.y.z` are read, any other range is reported as unread; a plugin without the field gives no line; a machine whose Arthur prints the hash only is refused, naming both lines; a version is changed only by a release ticket merged through `arthur merge`, never by hand on main, where a `package.json` counts as code for the merge's check of main.
- Depends on: 21, 30, 80.
- Size: half a day.
- Covers: none (new: the owner approved the AR0128 plan on 2026-11-06, AR-D514).

### 105. The release workflow and the changelog per release

- Package: repository root (`.github/workflows/release.yml`); delivery (`arthur changelog`).
- Delivers (AR0128 plan, Approach, sections 2 and 6): a release is a ticket, "Release <version>", kind `chore`, whose worker runs only 104's version command, merged through `arthur merge` like any ticket. `.github/workflows/release.yml` runs on a push to `main` that changes `package.json`: when the tag `v<version>` does not exist yet, it runs `npm ci`, `npm run check` and `npm test`, then `gh release create v<version> --target <sha>` with that release's section of `CHANGELOG.md` as the notes, with the workflow's own `GITHUB_TOKEN` (`contents: write`), so there is no secret to keep. Nothing is published on npm. `arthur changelog` (56) puts the days under releases: a release is a commit on `main`'s first-parent line that changes the root `package.json` `version`, or a `v<x.y.z>` tag on that line of a version no such commit made (AR0699; each merge fetches origin's `v*` tags first), and a ticket belongs to the first release at or after its merge hash, read from `outcome.md`; the headings are `## Unreleased` on top, `## <version> (<date>)` per release, `###` per day and `####` per kind.
- Done means: edge cases: a push whose version already has its tag makes no release; a failed check makes none; a project whose root version never changed gets the same `CHANGELOG.md` as before, byte for byte; the release ticket's own merge writes its section, which the workflow takes as the notes.
- Depends on: 56, 104.
- Size: half a day to a day.
- Covers: none (new: the owner approved the AR0128 plan on 2026-11-06, AR-D514).

### 106. Installing a release, `arthur update` and `arthur machines update`

- Package: core (`arthur update`); machines (`arthur machines update`, its fix texts); `docs/setup.md` and `docs/deploy.md`.
- Delivers (AR0128 plan, Approach, sections 3 and 5): installing is a full clone, not a shallow one, at the newest release tag, then `npm ci`: step 4 of `docs/setup.md` becomes the clone line, `cd ~/arthur`, `git checkout --quiet "$(git tag --list 'v*' --sort=-v:refname | head -n 1)"` and `npm ci`, the `PATH` lines unchanged, its check `arthur version` printing `0.1.0 <hash>`; the owner's VPS stays a checkout of `main`. `arthur update [<tag or commit>]`, a core command that does not run inside a job, works in the core's own checkout, found as the restart guard (37) finds it: `git fetch --tags origin`, the newest `v*` tag or the one given, `git checkout`, `npm ci`, then `updated <old> to <new>`, or `up to date: <version>` when that is HEAD already. The restart once no job and no merge runs is the restart guard's; without the session plugin the output names `systemctl --user restart arthur`. `arthur machines update [<name>]` runs `arthur update <this core's HEAD commit>` on each machine through `host.jobs.run`, and the machines doctor fixes (30) name it.
- Done means: refused, naming what: a core outside a Git checkout; changed tracked files, each named; with no argument, a checkout on a branch (`<branch> is a development checkout; update it with git pull`). Edge cases: `npm ci` that fails goes back to the previous version, runs `npm ci` again and says so; an offline machine is named and skipped, the others updated; `machines update` targets the version here, not the newest release.
- Depends on: 37, 104, 105.
- Size: a day.
- Covers: none (new: the owner approved the AR0128 plan on 2026-11-06, AR-D514).

### 107. A notice when a new release exists

- Package: manage.
- Delivers (AR0128 plan, Approach, section 5, "Notice of a new release"): a daily entry registered through `schedule.register`, the way manage's prune is, runs `git ls-remote --tags --refs origin 'v*'` in the core's folder (`host.code[0]`), cut after 30 s; a newer tag sends one `notice` per release, `Arthur 0.3.0 is out; this one runs 0.2.0: arthur update`; what was already told is kept in `.arthur/manage/`.
- Done means: edge cases: a release already told is not told again, after a restart too; a checkout that is not at a tag, like the owner's `main`, is not checked, with no option for it; nothing is checked without the schedule plugin.
- Depends on: 39, 106.
- Size: half a day.
- Covers: none (new: the owner approved the AR0128 plan on 2026-11-06, AR-D514).

## Stats

### 108. Usage in the job record

- Package: core (`agent-stream.ts`, `run-record.ts`, `wrapper.ts`, `job-records.ts`, `machine-sync.ts`); core/testing (the fake agent).
- Delivers (AR0480 plan, Approach, sections 1 and 3): the job record keeps a `usage` file beside `cost`: per `<provider>/<model>`, the messages, input, output, cacheRead, cacheWrite and cost of the assistant messages omp's `--mode json` reports, cumulative over the job's runs and written after each message, as `cost` is. `host.jobs.list()` gives it as `JobRecord.usage`. A job on another machine writes it there, and the sweep copies it here with the other run files (`usage` in `machine-sync.ts`'s `RUN`). The fake agent's message step takes tokens. A change to the frozen host API (51), recorded as a decision in its ticket and in `docs/plugin-api.md`.
- Done means: edge cases: a continued job's `usage` adds to its first run's; a missing or broken `usage` file reads as `{}`; a model with tokens and a cost of 0 (a local model) keeps its tokens; a job on another machine has its `usage` copied.
- Depends on: 11, 21, 51.
- Size: half a day.
- Covers: none (new: the owner approved the AR0480 plan on 2026-11-06, AR-D523).

### 109. Stats: the record

- Package: stats, created with `arthur plugin new` (66); its first line budget is the owner's.
- Delivers (AR0480 plan, Approach, sections 1 and 2): `<home>/stats/runs.jsonl`, one line per `job-ended`, `{ seq, time, job, kind, project, tickets, machine, state, reason, seconds, cost, usage, missing?, backfill? }`, each holding what that run added: the record's totals minus the job's earlier lines. Only `arthur run` writes it, after its `start`; events before `start` wait in memory, and a line whose `seq` is not above the last one written is skipped. A record already gone gives a `missing: true` line, counted as unknown. At the first `start` with no `runs.jsonl`, one `backfill: true` line for each ended record `host.jobs.list()` still holds. An OMP extension, given to the coordinator through `collect("coordinator.extension")`, appends to `<home>/stats/sessions/<session>.jsonl` one line per real end of a turn (`agent_end` without `willContinue`), `{ time, session, seconds, until, sub?, cost, usage }`, counting only the assistant messages after the last line's `until`; a session without a UI is counted under its session with `sub: true`. Each line is one append ending in `\n`; a last line cut by a crash gets its line break first; a reader skips a line it cannot parse, and counts it. Kept forever, outside Git, untouched by `arthur prune`; numbers, ids, kinds and model names, never text.
- Extended (AR0911): each run's line also holds `thinking`, the job's level, `""` for the agent's default, so a comparison of levels outlives the prune of the job records.
- Done means: tested against the fake host and the fake agent. Edge cases: a `job-ended` before `start` is written at `start`; a process that never starts (`arthur stop`) writes nothing; a replayed `seq` is skipped; a second end of the same run (blocked, then stopped) adds 0; a record that is gone gives a `missing` line; the backfill happens once; the extension writes one line per turn and counts nothing twice across a resume and a restart.
- Depends on: 108, 23.
- Size: a day.
- Covers: none (new: the owner approved the AR0480 plan on 2026-11-06, AR-D523).

### 110. The merged-ticket report moves to stats

- Package: stats, manage.
- Delivers (AR0480 plan, Approach, section 3): entry 61's report, its test and its doc page move from manage into stats as they are: `arthur stats` prints exactly what it prints today. Stats provides `stats.tickets`, through which manage's audit and retro prompts get their `### Stats` section; manage keeps the filter of the tickets merged since the last audit (`mergedSince` in the plan, one call site, inlined) for the audit's deferred findings, and its line budget drops by what moves.
- Done means: the moved test passes unchanged. Edge cases: without the stats plugin, the audit's and the retro's section reads `none: the stats plugin is not loaded`.
- Depends on: 109, 61, 62, 63.
- Size: half a day.
- Covers: M2 (with 61).

### 111. `arthur stats`, `/stats`, the morning report's Spend

- Package: stats; orchestration (the morning report's procedure file and its eval).
- Delivers (AR0480 plan, Approach, section 4): bare `arthur stats [--since today|yesterday|<n>d|YYYY-MM-DD] [--project <name>] [--role <role>] [--ticket <id>] [--model <provider/model>]`, by default the last 7 days of every project, prints: the total (cost at list price; tokens in, out, cache read, cache write; time; runs and turns); by role, the most expensive first, with cost, share, runs and how many failed or were stopped; by project; by model, the tokens on free models on their own line; by day; the 5 most expensive tickets, each split by role, with its board status, a run that names several tickets giving each an equal share; whether it pays (spend on tickets merged in the span and per merged ticket, on dropped tickets, on runs that failed or were stopped, on work with no ticket); the unknown and unparsed lines. A job's role is its kind; `coordinator` and `agent:<project>` are the sessions. `--ticket` lists that ticket's runs, one per line. Inside a job it says the job's home is hidden from it and exits 1. 110's report moves to `arthur stats tickets`, still allowed inside a job. `/stats [today|yesterday|7d|30d|YYYY-MM-DD] [<ticket id>]` answers the first two sections and the top 3 tickets without the model. The morning report (65) gains a sixth section, Spend: the first two lines of `arthur stats --since 1d`, left out when the reply is `unknown command stats`. Every view says "at list price".
- Done means: edge cases: each filter; each limit of `--since`; an empty folder; an unparsed line; the refusal inside a job; `/stats`; the morning report eval, with a stub for `^arthur stats` and the Spend line expected in the reply.
- Also delivers (AR0739, workers stopped at budgets at or under what such a ticket usually costs, each stop a budget question to the owner): `arthur stats budget [--project <name>]` prints, per kind of merged ticket, how many there are, the median of their workers' cost and the cost 9 in 10 stayed within, from the `- Cost:` line of each `outcome.md`, an unknown cost left out and counted; it runs inside a job, as `tickets` does. The coordinator's role takes the 9-in-10 figure of the ticket's kind as a worker's budget, named with its source.
- Also delivers (AR0911): the spend by thinking level, after by model, and the level in each run's line of `--ticket`.
- Depends on: 110, 65.
- Size: a day.
- Covers: none (new: the owner approved the AR0480 plan on 2026-11-06, AR-D523).

### 112. Usage windows beside the costs

- Package: stats, models.
- Delivers (AR0480 plan, Approach, section 5, and Not available directly): models keeps each Claude usage window's `durationMs` and provides `models.windows`; `arthur stats windows` prints one line per window, its share used and what Arthur spent in its span at list price, by role, with the estimate `≈ used × the role's share`, marked as an upper bound, since the owner's own use of the account counts in the window too.
- Done means: edge cases: a window with a span; a window without `resetsAt`; no usage report.
- Depends on: 111, 82.
- Size: half a day.
- Covers: none (new: the owner approved the AR0480 plan on 2026-11-06, AR-D523).

## Activity

### 99. Who did it: an actor stamp on every event, and events for commands, phone commands, schedule runs and restarts

- Package: core (`actor.ts`, `event-log.ts`, `events.ts`, `host.ts`, `cli.ts`, `plugin-host.ts`, `run.ts`, `wrapper.ts`); orchestration (`provide("actor")`); schedule (`sweep.ts`); `docs/plugin-api.md`, "Who acted".
- Tickets: AR0528
- Delivers (AR0527 plan, Approach, sections 1 and 2): every event carries `by: { actor, on? }`, set by the core as it logs it: `on` the event numbers of the messages acted on; `actor`, in this order, `job:<id>` inside a job (the wrapper stamps its own events so too), `user:<channel>[/<instance>]` for a channel's `message-received` or `phone-command`, the first plugin's answer to `actor` (orchestration's `coordinator` in the coordinator's session, `on` the messages of its turn in progress), `arthur` or `plugin:<name>` in the process that holds `<home>/run.pid`, else `user:terminal:<OS user>`. New events: `command-ran { command, args, project?, code }` after a shell command returns, never inside a job nor when the config did not load; `phone-command { channel, place?, instance?, text }` where a channel hands `/name text` to `commands.route`; `schedule-fired { id, slot, late, does }` once an entry's slot is claimed; `run-started { pid, plugins }` once `arthur run` started every plugin. A change to the frozen host API (51), recorded as a decision in its ticket.
- Done means: each actor stamped in that order, a test each; each new event emitted where it is named and never inside a job, a test each; whether omp has a hook for typed terminal input checked and reported; the line budget raises of core, orchestration and schedule recorded as decisions.
- Depends on: 51.
- Size: a day.
- Covers: none (new: the owner approved the AR0527 plan, AR-D203).

### 100. The activity log: one file per day of who did what, kept 90 days

- Package: activity, created with `arthur plugin new activity --budget 350`; `packages/activity/docs/activity.md`.
- Tickets: AR0529
- Delivers (AR0527 plan, Approach, sections 2 to 4): an optional `activity` plugin writes `<home>/activity/days/YYYY-MM-DD.jsonl`, the day the event's date in `core.timeZone`, one line per logged event, `{ seq, time, actor, on?, plugin, what, project?, ticket?, job?, kind?, text, cut? }`, from a fixed list of events (99's included; `job-state` only to `blocked` or `ended`). The text is one line cut at `textChars` (default 300) with `cut` its full length; a media part is `[<kind> <seconds> s]`, never its path; a forwarded part is `[forwarded, <N> chars]`, without the sender's name or words. Only `arthur run` writes, after its `start`: events before it wait in memory and are written in number order; an event not above the last line written is skipped; a gap after it is read from the event log once. Day files older than `keepDays` (default 90) are removed by name at `start` and at the first line of each new day. Under `.arthur/`, never committed.
- Done means: tested against the fake host. Refused at load: an unknown option, `keepDays` outside 0 to 36500, `textChars` below 0 or not whole. Edge cases: each logged event; the cut at its limits; a forward; the day boundary in `core.timeZone`; a replay that writes nothing twice; a gap filled once; a last line a crash cut; retention at the `keepDays` boundary; a command process that never calls `start` writes nothing.
- Depends on: 99.
- Size: a day.
- Covers: none (new: the owner approved the AR0527 plan, AR-D203).

### 101. `arthur log` and `/log`: the activity log by day, user, actor, ticket or job

- Package: activity (the command and its doc page).
- Tickets: AR0530
- Delivers (AR0527 plan, Approach, section 5): `arthur log [--day YYYY-MM-DD|today|yesterday] [--user <u>] [--actor <a>] [--ticket <id>] [--job <id>] [--project <name>] [--all]`, by default today, one line each, `HH:MM  <actor>  <what>  <text>`; `--user` shows that user's own lines and every line whose `on` names one of his messages, "on whose word"; read-only commands (`jobs`, `help`, `coordinator context`) hidden unless `--all`. `/log [today|yesterday|<date>] [<ticket id>] [job <id>]` on a channel answers the last 30 lines. A Log screen in the web panel (77) is not built here.
- Done means: each filter and the default (today, read-only commands hidden) has a test; `/log` answers on a channel through the fake host.
- Depends on: 100.
- Size: half a day.
- Covers: none (new: the owner approved the AR0527 plan, AR-D203).

## Herdr

### 115. Herdr: a tab per job with its live view, its state in herdr's sidebar

- Package: core (`arthur jobs --follow`, `docs/commands/jobs.md`; the agent's text in the job's `log`), herdr; `packages/herdr/docs/herdr.md`.
- Tickets: AR0670
- Delivers (the AR0670 plan): `arthur jobs --follow <id>` prints a job's `log` from its first line and each line as it is written (the tool calls, the agent's text as `> ` lines, the wrapper's notes), a `state:` line at the start and on each change, and ends with its run, read from the record alone, without the model. The `herdr` plugin, no options but `enabled`: in `arthur run` once started, an `arthur` workspace in herdr 0.9.3 on this server, its `coordinator` tab running `arthur attach` again after each restart, and a tab per job in a run, `<ticket> <kind> <short id>`, running its follow view; each `job-state` reported to herdr's sidebar (`working`; `idle` as working with the message `idle`; `blocked` with its reason; `ended` as idle with `ended: <reason>`); the prune closes the tab. herdr missing, down or slow (5 s a call) costs only its `arthur doctor` line, never a spawn. Nothing listens; jobs stay headless in their scopes.
- Done means: the follow view's edge cases: a line or a UTF-8 character split across writes, a reason written before its state, a record gone mid-follow, an unknown id, `--follow` with `--state`. The plugin against the fake host and a fake `herdr` answering in the shape of herdr 0.9.3's API schema: nothing before `start`; the start-up pass for jobs in a run and ended jobs with a tab; a second `job-started` closing the old tab first; a state never before its tab; herdr absent, down, refusing or hanging.
- Depends on: 15, 16, 71, 80, 93.
- Size: a day.
- Covers: none (new: the owner asked on 2026-11-09 to see every agent in herdr on the server, AR-D587).

## Marketing (Meta)

### 122. Marketing (Meta): the plugin, its token, `arthur meta status` and the reads

- Package: marketing-meta, created with `arthur plugin new marketing-meta --budget 900` (66), its first line budget 900 by the approved AR0770 plan (AR-D778); `packages/marketing-meta/docs/marketing-meta.md` and `docs/commands/meta.md`; one line each in `packages/orchestration/roles/coordinator.md` and `project.md`.
- Delivers (the AR0770 plan, Approach): the options `marketingMeta({ instances: [{ name?, tokenEnv }], apiUrl? })`, each in the plugin's option table (93): `tokenEnv` names `ARTHUR_MARKETING_META_TOKEN`, or `ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for a named instance (the core's `prefix()`), which holds a long-lived Page token; `apiUrl` defaults to `https://graph.facebook.com/v27.0` and must be https, or http on loopback only, by the same check as telegram's. The project piece `marketingMeta.project({ instance?, page, instagram? })` in a project's file (103), checked by `piece` as `dokploy.project` is; without `instagram` the project has a Facebook side only. The Graph client: the token in the `Authorization` header, never in a URL, `redirect: "error"`, a timeout, the token written `[token]` in every line; Meta's `paging.next` URL, which holds the token, never printed or followed. At use it reads `/{page}?fields=access_token,instagram_business_account` and refuses a Page with no linked Instagram account when the piece names one, or one linked to another account than the piece names. `arthur meta status` (the token valid or not, its permissions and its expiry; the Page's name and the Instagram username; Instagram posts left today out of 100), `arthur meta posts [--network facebook|instagram] [--limit n]` (the latest published posts: network, id, time, link, first line) and `arthur meta scheduled` (Facebook's scheduled posts, read from the Page's `scheduled_posts` edge, and the Instagram slots Arthur keeps once 124 saves them), each with `--project <name>`. Who may run them: a project's own agent (`agent:<p>`) only for its own project, and once AR0214's 116 lands its role agents (`agent:<p>/<name>`), through `collect("actor")` (99); the coordinator only for a project without its own agent, a project with one being that agent's alone (`orchestration.sessions`, AR0780); every `arthur meta` command is refused inside a job, and a job's process never reads the token, as with dokploy. Its `doctor` requirement (80): the token, its permissions, the Page and the Instagram account; and in `start()`, once a day, `debug_token` (`is_valid`, `scopes`, `expires_at`), with a `notice` when the token is invalid, lacks a permission, or ends within 14 days. The doc page gives the owner's setup and renewal with Meta's links as the plan gives them: a Business-type app with him as its admin (Standard Access, no App Review), the Page task `CREATE_CONTENT`, the permissions `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish` and `instagram_manage_contents`, the long-lived user token from Graph API Explorer exchanged and the Page token read from `/me/accounts`, put in `.env`; the same two steps again when the token dies (a password change, a logout, the app removed, a security event). Also `arthur.config.example.ts`, the README's Features line, `docs/architecture/core-and-plugins.mmd`, a row in `spec/vision.md`'s plugin table, and rows in `test/job-gate.test.ts` and `test/option-tables.test.ts`.
- Done means: tested against the fake host and a fake Graph API answering in the shape Meta's documentation for v27.0 shows, every field included, with a shapes file that names each route's source page and the date it was read, and its drift test, as `packages/dokploy/test/fake-shapes.test.ts`. Edge cases: an expired or invalidated token (error 190 with subcode 463, 460 or 458), one line naming the instance and the doc page's renewal steps, the token never in it; a removed permission (error 200 or 10), the permission named; a Page without a linked Instagram account while the piece names one, or linked to a different one; a project without the piece; an unknown or ambiguous instance; rate limiting (errors 4, 17, 32 and 613), one line naming the wait; a `paging.next` URL in an answer, never printed or followed; a redirect; an `apiUrl` on http off loopback, refused at load; a command run inside a job, or by another project's agent, refused. Smoke run, before anything else is built: the owner posts one test post on the Page in Graph API Explorer with the Business-type app, looks at it from a logged-out browser, then deletes it, which proves a public post needs no App Review; the same run proves Meta takes the token in the `Authorization` header (else it goes in a POST body field, never a logged URL) and takes `debug_token` called with the Page token (else `status` and the doctor line read `/{page}`, and a missing permission is named by the failing call's error 200 or 10).
- Depends on: 66, 80, 85, 93, 99, 103.
- Size: a day.
- Covers: none (new: AR0770).

### 123. Marketing (Meta): drafts, and Facebook publish, schedule, unschedule and delete on the owner's word

- Package: marketing-meta; orchestration (the decision kind `outside`: `decision-log.ts`, `decision-writes.ts`, `decision-commands.ts`, `decision-use.ts`, and `packages/orchestration/docs/commands/decision.md`); the `decision.owner` row of `docs/plugin-api.md`.
- Delivers (the AR0770 plan, Approach): `arthur meta draft new --networks facebook,instagram --text-file <f> [--picture <jpeg>] [--alt <text>]` (`--alt`, the picture's alt text, with AR0789), `draft edit <n> [--text-file] [--picture] [--networks] [--alt]`, `draft drop <n>`, `draft show <n>` and `drafts`, for the agents of 122's reads. Drafts live in the plugin's folder: `.arthur/marketing-meta/drafts/<project>/<n>/` holds `draft.json` and `picture.jpg`, each written under a temporary name and renamed; each network has its own state in the draft (`draft`, `scheduled`, `publishing`, `published`, `failed`, `unknown` or `missed`) with Meta's ids and links. `draft new` checks the picture first (a JPEG, at most 10 MB for Facebook and 8 MB for Instagram), the alt text (only with a picture, one plain line with no control character, at most 1000 characters, AR0789) and the caption (2200 characters, 30 hashtags, 20 @tags), keeps a copy of the picture and answers `draft <project>/<n>`. The key: `meta <verb> <project>/<n>` and a 12-character sha256 of the networks, the text, the alt text when the draft has one (AR0789), the picture's bytes and, for `schedule`, the UTC time; `unschedule` names the Facebook post id it deletes before the hash (AR0785), or the photo id a scheduled photo kept, whose post it looks up among the Page's scheduled posts (AR0802); `delete` keys `meta delete <project>/<network>/<post id>`, only a post of the project's own Page (AR0785). The writes, each refused inside a job: `arthur meta publish <n> --decision <id>`, `schedule <n> --at <time> --decision <id>` (10 minutes to 30 days ahead; `--at` is `YYYY-MM-DDTHH:MM` in the config's `timeZone`, or an ISO time with an offset), `unschedule <n> --decision <id>` and `delete <network> <post id> --decision <id>`. Without `--decision` nothing is sent, and the command prints the exact line to ask the owner: `arthur decision ask --kind outside --what '<key>' --question '<what he decides>' --option '<the approval>' --project <p>`. With it, the plugin asks `decision.owner` whether the decision is the owner's own answer, recorded in the project's own decision log (AR0785), picks the approval, is unused, and its key matches this exact text, alt text, picture, networks and time; only then does it call Meta. On Facebook: `POST /{page}/photos` with the picture as `source`, `message` and the draft's alt text, when it has one, as `alt_text_custom` (AR0789), and for a schedule `published=false` and `scheduled_publish_time`; a text only `POST /{page}/feed`; unschedule and delete `DELETE /{id}`. Each post needs a new yes: an edit changes the key, and a post Meta refused goes out again only on a new yes. In orchestration, the kind `outside`: in `KINDS` of `decision-log.ts`; `ask` in `decision-writes.ts` requires exactly one `--what` and an approval option; `impact()` makes it high-impact, so the owner's message names its id; `decision-commands.ts` accepts `--what` for it; in `refusal()` of `decision-use.ts`, `approves` covers `outside`, the key must be in `ask.what`, and the "needs the owner's decision" line prints `--what '<key>'`. Each decision is used once, the used-again rule as it is, so a retry needs a new yes. Orchestration's line budget rises by about 8 lines, recorded in the ticket's Decisions.
- Done means: tested against the fake host and 122's fake Graph API, its shapes file gaining each route this entry calls; the `outside` refusals in `packages/orchestration/test/decision-use.test.ts`. Edge cases: a post Meta refuses (errors 100, 324, 368), the network recorded `failed` with Meta's line; a schedule time in the past, under 10 minutes or over 30 days away, refused before any request; a draft edited after the decision; a decision of another kind or another project, already used, answered by policy or by a recommendation, or picking option 2; `--what` missing or given twice on an `outside` ask; no answer from Meta, the network recorded `unknown` and never retried on its own; a picture over 10 MB or not a JPEG; an edit or drop of a scheduled, published or unknown draft; an empty text with no picture.
- Depends on: 122, 96, 86.
- Size: a day.
- Covers: none (new: AR0770).

### 124. Marketing (Meta): Instagram publish, schedule, unschedule and delete

- Package: marketing-meta.
- Delivers (the AR0770 plan, Approach): Instagram's side of 123's `publish`, `schedule`, `unschedule` and `delete`, on the same key and decision. Meta fetches an Instagram picture from a URL, and Arthur exposes nothing: at publish time the plugin uploads the picture to the Page as an unpublished temporary photo (`POST /{page}/photos` with `published=false`, `temporary=true`), reads that photo's own Meta URL, creates the container (`POST /{ig}/media`, with the draft's alt text, when it has one, as `alt_text`, AR0789), waits for its `status_code` `FINISHED`, then publishes (`media_publish`); delete is `DELETE /{id}` of the IG Media (`instagram_manage_contents`). `content_publishing_limit` is read before each Instagram publish (100 posts per 24 hours). Instagram's API has no scheduling, so `schedule` saves the slot in the draft, and a timer in `start()`, so only in `arthur run`, looks every 60 s for due slots and publishes them: it holds the draft's `send.lock` (AR0884) and marks the slot `publishing` before its first call, so an `unschedule` at the same moment is refused, not raced. A published slot sends the project's agent a `coordinator-message` with the post's link (routed by `project`, 86); a failed one also sends the owner a `notice`. A slot missed by more than 30 minutes becomes `missed`, with a `notice` to the owner and a `coordinator-message` to the project's agent, and a publish then needs a new yes. On a throttle error (4, 17, 32, 613) the timer retries each minute until those 30 minutes run out.
- Done means: tested against the fake host and 122's fake Graph API, its shapes file gaining each route this entry calls, with the clock of the fake host. Edge cases: no picture, or one over 8 MB; a caption over 2200 characters, 30 hashtags or 20 @tags; a container in `ERROR` or `EXPIRED`; the 100-post limit reached; rate limiting on a due slot, retried each minute until its 30 minutes run out; a missed slot, including one missed while Arthur was down; an `unschedule` racing the timer; a project without `instagram`; a token that dies before a due slot (the notice, the slot `failed`); Facebook published but Instagram refused: the draft keeps each network's state, and a new yes publishes only the network still to go. Smoke run: the temporary photo's URL; if Meta refuses its own URL of an unpublished photo, 124 switches, on the owner's word, to the agent putting the picture on the project's site first (for example with `arthur dokploy upload`) and passing `--picture-url`.
- Depends on: 123.
- Size: a day.
- Covers: none (new: AR0770).

### 125. Marketing (Meta): ads, the account, its token and the reads, and post stats

- Package: marketing-meta; `packages/marketing-meta/docs/marketing-meta.md` and `docs/commands/meta.md`; the word "ads" in the marketing-meta row of `spec/vision.md`'s plugin table. The plugin's line budget rises by about 120, recorded in the ticket's Decisions.
- Delivers (the AR0773 plan, Approach: "What the owner does once", Commands and Stats): the option `adsTokenEnv`, naming `ARTHUR_MARKETING_META_ADS_TOKEN`, which holds the system user's token with `ads_management`, `ads_read`, `pages_show_list`, `pages_read_engagement` and `instagram_basic`, in the option table (93) and `arthur.config.example.ts`; it travels only in the `Authorization` header of 122's Graph client, never in a URL, with redirects refused and Meta's `paging.next` never printed or followed. The piece's `ads: { account: "act_<id>", capPerCampaign, payor, beneficiary, outcomes? }` in `marketingMeta.project(...)`, checked by `piece` at load. Amounts become Meta's minor units by the account's currency, from the plugin's own table (PLN, EUR, USD, GBP); any other currency is refused. `arthur meta ads status` (the account, its currency and time zone, its spending limit `spend_cap` and what has been spent, whether a payment method is on file by `funding_source`, the ads token's permissions, and the campaigns Arthur keeps and their state); `arthur meta ads targeting <interest|place> <words>` (Meta's matches with their ids and audience sizes, from `/search?type=adinterest` and `type=adgeolocation`); `arthur meta stats [--network facebook|instagram] [--limit n]` (each recent post's reach and engagement with 122's Page token: Facebook `GET /<post id>/insights?metric=post_total_media_view_unique,post_media_view,post_reactions_by_type_total,post_clicks`, Instagram `GET /<media id>/insights?metric=reach,views,likes,comments,shares,saved,total_interactions`). Each takes `--project <name>`, is refused inside a job, and works only on the agent's own project, as 122's commands do. Its `doctor` requirements (80): the ads token and its permissions, and the Page token's `read_insights` and `instagram_manage_insights`. The doc page gives the owner's one-time setup with Meta's links as the plan gives them: the ad account in PLN with a payment method in Billing, the account spending limit (which the plugin never writes), the Marketing API product on 122's app (Limited access, no App Review), the system user assigned the ad account, the Page and the app, its token in `.env`, the Page token re-issued with `read_insights` and `instagram_manage_insights`, the piece's `ads`, and `arthur meta ads status` as the check; and what stays his: the payment method, the spending limit, the system user's assignments, an App Review for Full access, and appealing a rejected ad. The fake Marketing API answers in the shape Meta's documentation shows, every field included, with a shapes file naming each route's source page and the date it was read, and its drift test, as `packages/dokploy/test/fake-shapes.test.ts`.
- Done means: tested against the fake host and the fake Graph and Marketing APIs. Edge cases: an ads token without `ads_management` or `ads_read` (error 200, the permission named); error 270 (an app with development access whose token's user is not admin of both the app and the ad account); an account with no payment method, or no spending limit; a currency outside the table; a Page token without `read_insights` or `instagram_manage_insights`; a deprecated metric answered with Meta's invalid-metric error; throttling (errors 17, 613 and 80004), one line naming Meta's wait; a project without `ads` in its piece; a `paging.next` URL in an answer, never printed or followed; a command run inside a job, or by another project's agent, refused. Smoke run: one read with the system user's token; if Meta answers error 270, the plugin switches, on the owner's word, to his own long-lived user token, renewed every 60 days after a notice 14 days ahead (the plan's first gap, Option 2).
- Depends on: 122.
- Size: a day.
- Covers: none (new: AR0773).

### 126. Marketing (Meta): a campaign from a brief, created paused, shown, started on the owner's word, and the cap

- Package: marketing-meta. The plugin's line budget rises by about 250, recorded in the ticket's Decisions.
- Delivers (the AR0773 plan, Approach: Creating a campaign and Money): the brief, a JSON file in the project's repository (for example `marketing/ads/spring.json`) that the project's agent writes from the owner's words, read with `JSON.parse` and checked: only known keys; the objective `OUTCOME_TRAFFIC` (link clicks or landing page views) or `OUTCOME_AWARENESS` (reach), any other refused naming the two; `special` written out; `start` and an `end` always; each ad set's budget a `total` (`lifetime_budget`) or a `daily` one; age from 13 to 65; placements `"auto"` or `<platform>:<position>`; interests and places by Meta's ids; each picture a JPEG of at most 8 MB; every path inside the project's checkout, a symlink refused. The plugin sets each creative's `url_tags` itself: `utm_source=meta&utm_medium=paid&utm_campaign=<campaign>&utm_content=<ad name>`. `arthur meta ads create <brief path>` checks the brief and the money, then creates, every object `PAUSED`: the campaign (`POST /act_<id>/campaigns` with `objective`, `special_ad_categories`, `status=PAUSED`, `spend_cap` set to the piece's `capPerCampaign` and `is_adset_budget_sharing_enabled=false`, which Meta requires since v24.0 when the budgets are the ad sets': AR0813), each ad set (`POST /act_<id>/adsets` with the budget, `start_time`, `end_time`, `targeting`, `optimization_goal`, `billing_event=IMPRESSIONS`, `bid_strategy=LOWEST_COST_WITHOUT_CAP`, `dsa_payor` and `dsa_beneficiary`), each picture (`POST /act_<id>/adimages`, its `hash`), each creative (`POST /act_<id>/adcreatives` with `object_story_spec`: the Page, the piece's Instagram account, `link_data` and `url_tags`) and each ad (`POST /act_<id>/ads`). Each id goes into `.arthur/marketing-meta/ads/<project>/<campaign>/campaign.json`, written under a temporary name and renamed, as soon as Meta returns it; a creation cut short (a throttle, a crash) is picked up by the next `ads create` of the same brief where it stopped (a campaign, ad set or ad posted without Meta's answer excepted: AR0866, below); a brief changed after creation began is refused, the way out being `discard` and `create` again. `arthur meta ads show <campaign>` reads every object back from Meta, not from the brief, every page of the ad sets and ads (AR0800), and prints the budgets, dates, audience, placements, each ad's text, headline, link with its UTM tags, button and picture, its `preview_shareable_link`, and the key: `meta ads start <project>/<campaign>` and a hash of what Meta holds (the campaign's objective, `special_ad_categories`, status and `spend_cap`; each ad set's status, budgets, dates and targeting, the placements and optimization, `dsa_payor` and `dsa_beneficiary`; each ad's status and ad set; each creative's text, headline, link, `url_tags`, button and image hash: AR0800); the doc page tells the project's agent to send the owner each picture with `arthur send --file` and each preview link. `arthur meta ads discard <campaign>` deletes a campaign never started. `arthur meta ads start <campaign> --decision <id>`: without `--decision` it sends nothing and prints the exact `arthur decision ask --kind outside --what '<key>' ...` line; with it, the plugin reads everything again, refuses ad sets or ads on Meta other than its record's (AR0800), refuses a hash that differs, asks `decision.owner` that the decision is the owner's own answer, picks the approval, belongs to this project and is unused, refuses while the account has no spending limit, then sets the ads and ad sets `ACTIVE` while the campaign is paused, and the campaign `ACTIVE` last. The money checks before `create`: the most the campaign can spend (each ad set's total, or its daily budget times its days) not above `capPerCampaign`, the cap not below the account's `min_campaign_group_spend_cap`, each daily share not below `min_daily_budget`; a refusal names the amounts, never the token. No new decision kind: each yes is 123's `outside`.
- Since AR0860, AR0864 and AR0872: `start` refuses an account with no spending limit, not prepaid, before it prints the ask line or uses the decision; of a campaign started before it turns on the campaign alone and writes no ad set or ad. The record keeps each ad set and ad a start sends `ACTIVE`, written before its POST, one Meta refused taken out again; the next start after one that failed partway writes none of those and turns on the rest, then the campaign. A paused one of those not written stays paused, said before the owner decides and after, a paused ad set as one to turn on in Ads Manager.
- Since AR0866: a campaign, ad set or ad posted without Meta's answer (lost, without an id, or a crash meanwhile) may exist, so the next `ads create` of the brief sends nothing and says in one line which one and the way out, `discard` and `create` again, for a campaign also deleting the one of that name in Ads Manager; one Meta refused with an error is picked up as before, and a picture or creative is posted again.
- Since AR0885: `ads create`, `ads add` (128) and `ads discard` of one campaign run one at a time, under a lock beside the campaign's folder; another one meanwhile sends nothing to Meta and is refused in one line naming the campaign and the process that holds it.
- Done means: tested against the fake host and 125's fake Marketing API, its shapes file gaining each route this entry calls; every object created `PAUSED`, and `spend_cap` sent on the campaign. Edge cases: a brief that is not JSON, or has an unknown key; a missing `end` or `special`; age outside 13 to 65; an objective not allowed; a picture over 8 MB or not a JPEG; a path outside the checkout (absolute, or a `..` that climbs out), or a symlink; a total over the cap; a cap below `min_campaign_group_spend_cap`; a daily share below `min_daily_budget`; a creation throttled halfway and resumed, nothing created twice; the brief changed after creation began; `start` after something changed on Meta (a hash mismatch); `start` while the account has no spending limit; a decision that is used, of another project, of another kind, answered by policy, or picking option 2; `discard` of a started campaign, refused. Smoke run: the preview link opened on the owner's phone; if it does not open there, the plugin sends `generatepreviews`' `src` for each chosen placement's format instead (the plan's third gap, Option 2).
- Depends on: 125, 123.
- Size: a day and a half.
- Covers: none (new: AR0773).

### 127. Marketing (Meta): each ad's stats and the project's outcome

- Package: marketing-meta. The plugin's line budget rises by about 120, recorded in the ticket's Decisions.
- Delivers (the AR0773 plan, Approach: Stats): `arthur meta ads stats [<campaign>] [--days n]`, each ad's numbers per day and since the start, with its `effective_status`, from `GET /<campaign>/insights` with `level=ad` and the fields `ad_id`, `ad_name`, `adset_id`, `spend`, `impressions`, `reach`, `frequency`, `inline_link_clicks`, `inline_link_click_ctr`, `cost_per_inline_link_click`, `actions`, `cost_per_action_type` and `optimization_goal`: per day with `time_increment=1` over `time_range`, since the start with a second call and `time_increment=all_days`, since reach cannot be added up day by day. The result each ad set optimizes for is the entry of `actions` matching its goal (`link_click`, `landing_page_view`), and the `reach` field for reach, a mapping the shapes file names. Days are in the ad account's time zone (`timezone_name`). When the piece names `outcomes`, the plugin runs that command with `execFile`, no shell, in the project's checkout, with only `PATH` and `HOME` in its environment, `--since <date> --until <date>` added and a 60 s limit; it must print one JSON object, `{ "<utm_content>": <whole number>, ... }`, and anything else makes the sign-ups "unavailable", with why and how to see the command's output by hand, never the output itself, never a guess.
- Done means: tested against the fake host and 125's fake Marketing API, its shapes file gaining the insights route. Edge cases: an ad with no delivery yet (all zeros, no division by zero); reach since the start asked for, never summed; the outcomes command failing, timing out, printing non-JSON or a negative count; a `utm_content` no ad has; a day that crosses the account's time zone. Smoke run: the result mapping checked against Ads Manager.
- Depends on: 126.
- Size: a day.
- Covers: none (new: AR0773).

### 128. Marketing (Meta): changes on the owner's word, and the money watch

- Package: marketing-meta. The plugin's line budget rises by about 150, recorded in the ticket's Decisions.
- Delivers (the AR0773 plan, Approach: Commands, Improving and Money): `arthur meta ads pause|resume <campaign> <ad> --decision <id>`, `arthur meta ads budget <campaign> <ad set> <amount> --decision <id>` and `arthur meta ads end <campaign> --decision <id>` (the campaign paused for good), each on 126's way: without `--decision` nothing is sent and the exact ask line is printed, its key `meta ads <verb> <project>/<campaign>[/<ad or ad set>]` and the hash of the target read back from Meta; with it, the target is read again, the hash checked, and the decision checked through `decision.owner` before Meta is called; each decision is used once. `arthur meta ads add <campaign> <ad set> --name <n> --text-file <f> --picture <jpeg> --link <url> [--headline] [--button]` creates a new ad `PAUSED`, with its UTM tags, without a decision; it starts later through `resume` with a yes, and the same `add` run again after an unanswered create takes up the paused ad Meta holds (AR0860). `budget` checks the money first: the most the campaign can spend after the change, plus what was spent before it, not above the cap nor the `spend_cap` Meta holds for the campaign (AR0860), and each daily share not below `min_daily_budget`; Meta's own refusals of a lowered budget ("at least 10% greater than the current amount spent") and of a fifth change within an hour are shown with Meta's line. In `start()`, so only in `arthur run`, each running campaign's spend is read once an hour and judged by the lower of the cap and its `spend_cap` on Meta: at 80% of that limit one notice; at 100% or more one notice and a `coordinator-message` to the project's agent proposing `ads end` (routed by `project`, 86), each naming the limit and each once for a limit (AR0860, AR0863); Arthur changes nothing on Meta by itself. Each ad's `effective_status` is read too, apart from the spend (AR0860), and a `DISAPPROVED` ad gets one notice with its `ad_review_feedback`.
- Done means: tested against the fake host, with its clock, and 125's fake Marketing API, its shapes file gaining each route this entry calls; no new kind in `KINDS`. Edge cases: a budget lowered below 110% of spend (Meta's line); a fifth budget change within an hour; a budget that would pass the cap; `resume` of an ad Meta disapproved; `end` of an ended campaign; spend at 80%, at 100% and above it, each told once; the hourly check while Meta does not answer; a decision that is used, of another project or another kind, or whose target changed on Meta since it was asked.
- Depends on: 127.
- Size: a day.
- Covers: none (new: AR0773).

### 129. Marketing (Meta): judging the ads, proposals, the daily report and `/ads`

- Package: marketing-meta. The plugin's line budget rises by about 160, recorded in the ticket's Decisions.
- Delivers (the AR0773 plan, Approach: Judging and When it runs): `arthur meta ads report [<campaign>]`, which compares the ads within one ad set by constants its doc page states. Least data before it judges: 3 days of delivery, 1,000 impressions, and a spend of twice the ad set's current cost per outcome; below that an ad is "too early", with the numbers it lacks. The number compared: cost per sign-up when the piece names `outcomes`, else cost per result for the ad set's goal, the report then saying "by Meta's results only"; when the outcomes command exists but fails, no ad is called good or weak that day. Verdicts: good at most 0.8 times the ad set's median, weak at least 1.5 times it or no sign-ups after twice the ad set's cost per sign-up, otherwise middling; notes for a frequency above 3 ("seen too often") and a CTR below 0.5%. Each campaign's line shows its spend against the lower of the cap and its `spend_cap` on Meta, naming which (AR0863); when that read is refused, against the cap, and a line says so. Proposals, each with its reason in numbers and its exact command: pause a weak ad while its ad set keeps another running ad; move 20% of the weaker ad set's remaining budget to the stronger when its cost per sign-up is at most two thirds of the other's, the total unchanged; a new ad (`ads add`) when an ad set would be left with one running ad; end the campaign when every judged ad is weak or the spend reached that limit; never a resume. The option `ads.reportAt` (for example `"09:00"`), in the option table (93) and `arthur.config.example.ts`, registers one daily entry through `schedule.register` with `run`, the plugin's own code; for each project with a running campaign it emits `coordinator-message` `{ project, text }` with the report and the instruction to send it to the owner and ask each proposal as an `outside` decision (routed by 86). The phone command `/ads [project]` replies with the report without a model.
- Done means: tested against the fake host and 125's fake Marketing API, with a table of ads at each threshold (exactly 3 days, 999 and 1,000 impressions, 0.8 and 1.5 times the median, outcomes unavailable); `schedule.register` with `run` as `packages/manage/test/cleanup.test.ts` tests it, and `/ads` through `commands.route`. Edge cases: an ad set with one ad (no comparison); every ad too early; outcomes unavailable (no verdicts that day); a campaign with no running ad; `/ads` with no campaign; a report longer than a message, cut with the command to read it whole.
- Depends on: 128.
- Size: a day.
- Covers: none (new: AR0773).

### 133. Marketing (Meta): video drafts, and Facebook Reels on the owner's word

- Package: marketing-meta; `packages/marketing-meta/docs/marketing-meta.md`, `docs/commands/meta.md` and `arthur.config.example.ts`; the marketing-meta row of `spec/vision.md`'s plugin table and its line in the README's Features, naming Reels and Stories, as 125 adds "ads". The plugin's line budget rises by about 140, recorded in the ticket's Decisions.
- Delivers (the AR0791 plan, Approach: Meta's side, and Drafts, the key, the writes): `arthur meta draft new` gains `--kind reel|story` (absent: 123's post; this entry builds `reel`, 135 `story`), `--video <mp4|mov>`, `--cover <jpeg>` and `--ai`; `draft edit <n>` gains `--video`, `--cover` and `--ai` or `--no-ai`. A reel needs a video, takes no picture, and may have a text (the description on Facebook, the caption on Instagram, with 123's limits). `--cover`, a JPEG of at most 8 MB, is for Instagram only (134): Facebook's finish call takes no cover and its thumbnails edge needs two permissions the plugin does not hold, so Meta picks a Facebook Reel's cover from the video, as the doc page says. `--ai` marks the draft's media as AI-made, the owner's choice in the AR0791 approval (AR-D821), and is sent as `is_ai_generated=true` where Meta's API takes it (a Facebook Reel, a Facebook video Story, an Instagram container). The draft folder keeps `video.mp4` or `video.mov` and `cover.jpg` beside `picture.jpg`, each written under a temporary name and renamed; `draft.json` gains `kind` and `ai`, a draft without `kind` read as `post`, so 123's drafts stay readable; `draft drop`, `show` and `drafts` cover the new fields; an edit still resets the states and changes the key. The video is checked before it is kept: it starts with an MP4/MOV `ftyp` box, as 123 checks a JPEG's magic, and its size is under the smallest cap of the draft's networks (300 MB for an Instagram Reel, 100 MB for an Instagram Story video; Facebook states none); length, aspect, frame rate and codec stay Meta's checks, with no MP4 parser and no ffmpeg. The key stays 123's `meta <verb> <project>/<n>` and 12-character sha256, now over the kind, the `ai` mark, the networks, the text, the alt text, the picture, cover and video bytes and, for `schedule`, the UTC time; the video is hashed as a stream, never read whole into memory. The rupload client: a new option `uploadUrl`, default `https://rupload.facebook.com/v27.0`, in the option table (93) and `arthur.config.example.ts`, checked as `apiUrl` is (https, or http on loopback only), its path the API version alone; the plugin builds Meta's two upload URLs from its host and version, `video-upload/<version>/<video id>` and `ig-api-upload/<version>/<container>`, and ignores the `upload_url` or `uri` Meta answers, so the bytes and the token go only to the configured host; the token in the `Authorization: OAuth` header, redirects refused, the file streamed with the `offset` and `file_size` headers, a 15-minute timeout per upload (`TIMEOUT_SECONDS` stays 30 s for every other call); an upload cut off is resumed once from `uploading_phase.bytes_transfered` of `GET /{video_id}?fields=status`, then the network is recorded `failed`. On Facebook, a reel draft's `publish` and `schedule`: `POST /{page}/video_reels` with `upload_phase=start` (its `video_id`), the upload, then `upload_phase=finish` with `description` and `video_state=PUBLISHED`, or `SCHEDULED` with `scheduled_publish_time`: Meta schedules a reel itself, 10 minutes to 29 days ahead, one day short of 123's 30; Meta's processing is read from `GET /{video_id}?fields=status`, its `processing_phase.error.message` recorded `failed` with its line, and the link from the video's `permalink_url`. `unschedule` and `delete` of a reel: `DELETE /{video_id}`, on 123's keys. Meta's limit of 30 API-published reels per Page per 24 hours is named in the error line. Each write on 123's `outside` decision, used once, refused inside a job; nothing changes in orchestration.
- Done means: tested against the fake host and 122's fake Graph API, its shapes file gaining `video_reels` (start and finish), the rupload route and `/{video_id}?fields=status`, each with its source page and the date it was read; 123's drafts with no `kind` still shown, edited and published as posts. Edge cases: a video that is not MP4/MOV (no `ftyp` box), or over the cap of its networks; a reel with no video, or with a picture; a cover that is not a JPEG, or over 8 MB; Meta's processing error recorded `failed` with its line, for each of the codes 1363040 (aspect), 1363127 (resolution), 1363128 (duration) and 1363129 (frame rate); a reel scheduled in the past, under 10 minutes or over 29 days away, refused before any request; the 30-reels limit; an upload cut off, resumed once from `bytes_transfered`, and one cut off twice, recorded `failed`; no answer to the finish call, the network recorded `unknown` and never retried on its own; an `upload_url` in Meta's answer naming another host, never called; an `uploadUrl` on http off loopback, refused at load; a draft edited after the decision (its video, its cover, or `--ai`). Smoke run, before 134 is built: one real reel published and deleted, which proves rupload takes `Authorization: OAuth <token>`, and whether a reel's video carries `permalink_url` (else the line carries the video id alone).
- Depends on: 123.
- Size: a day.
- Covers: none (new: AR0791).

### 134. Marketing (Meta): Instagram Reels

- Package: marketing-meta; `docs/commands/meta.md`. The plugin's line budget rises by about 80, recorded in the ticket's Decisions.
- Delivers (the AR0791 plan, Approach: Instagram Reels, and Drafts, the key, the writes): Instagram's side of a reel draft's `publish`, `schedule`, `unschedule` and `delete`, on 133's key and the same decision. The container: `POST /{ig}/media` with `media_type=REELS`, `upload_type=resumable`, `caption` (123's limits: 2200 characters, 30 hashtags, 20 @tags), `is_ai_generated=true` for a draft with `--ai`, and, when the draft has a cover, `cover_url` from 124's unpublished temporary Page photo URL; the video goes to `ig-api-upload` through 133's rupload client, the `uri` Meta answers ignored; then 124's wait on `status_code` (`FINISHED`, `ERROR`, `EXPIRED`, read once a minute, at most 5 times), `content_publishing_limit` read before the publish (100 posts per 24 hours, reels included), and `media_publish`; the link from the media's `permalink`. Instagram's API has no scheduling, so `schedule` saves the slot in the draft and 124's timer publishes it, now for reel slots too (the draft's `send.lock` held, AR0884, the slot marked `publishing` before its first call, a look every 60 s, `missed` after 30 minutes with a notice and a new yes, throttle errors retried each minute); a reel on both networks is scheduled on Meta for Facebook (133) and as a slot for Instagram, at the same time. `unschedule` frees a slot not yet taken; `delete` is 124's `DELETE /{id}` of the IG Media.
- Done means: tested against the fake host, with its clock, and 122's fake Graph API, its shapes file gaining the reel container and the `ig-api-upload` route. Edge cases: a video over 300 MB; a caption over 2200 characters, 30 hashtags or 20 @tags; a container in `ERROR` or `EXPIRED`, recorded `failed` with Meta's line, and one still not `FINISHED` after 5 reads; the 100-post limit reached; an upload cut off, resumed once; a draft without a cover (no `cover_url` sent); a missed slot, including one missed while Arthur was down; an `unschedule` racing the timer; a token that dies before a due slot (the notice, the slot `failed`); a project without `instagram`; Facebook published but Instagram refused: the draft keeps each network's state, and a new yes publishes only the network still to go.
- Depends on: 133, 124.
- Size: a day.
- Covers: none (new: AR0791).

### 135. Marketing (Meta): Stories on Facebook and Instagram

- Package: marketing-meta; `packages/marketing-meta/docs/marketing-meta.md` and `docs/commands/meta.md`. The plugin's line budget rises by about 140, recorded in the ticket's Decisions.
- Delivers (the AR0791 plan, Approach: Facebook Page Stories and Instagram Stories, and Not available directly): `draft new --kind story` with exactly one of `--picture` or `--video` and no text: a story with `--text-file` is refused, since neither network takes a text, a link or a sticker on a Story (Instagram: "publishing stickers (link, poll, location) is not supported"; Facebook's Page Stories API has no such parameter), and a Story is gone after 24 hours. The doc page and `draft show` say so, and the doc page names the manual way: the owner adds a link or poll sticker in the app after Arthur publishes. On Facebook: a picture uploaded with `POST /{page}/photos` and `published=false` (123's route), then `POST /{page}/photo_stories` with its `photo_id`; a video through `POST /{page}/video_stories` with `upload_phase=start`, 133's rupload client and `upload_phase=finish`, with `is_ai_generated=true` for a draft with `--ai`; each answers `post_id`, and the link is the Story's `url` read from `GET /{page}/stories`. On Instagram: a container with `media_type=STORIES` and no caption, with `image_url` from 124's temporary Page photo URL for a picture (a JPEG of at most 8 MB), or `upload_type=resumable` and 133's upload for a video (at most 100 MB), then 124's wait and `media_publish`, the link from `permalink`. Neither network schedules a Story, so `schedule` of a story saves a slot per network, and 124's timer, extended from Instagram slots to the due slots of any network and kind, publishes it; `arthur meta scheduled` lists those slots, as it lists 124's. `delete`: Instagram's `DELETE /{id}` of the IG Media; Facebook's `DELETE /{post_id}` with `pages_manage_posts`, as 123 deletes posts, an inference of the plan, since the Page Stories API documents no delete.
- Done means: tested against the fake host, with its clock, and 122's fake Graph API, its shapes file gaining `photo_stories`, `video_stories`, `stories` and the story container. Edge cases: a story with a text, with both a picture and a video, or with neither; a link asked for (no option, the doc page's manual way); a picture or video Meta refuses because a published post already used it, recorded `failed` with Meta's line; a video for an Instagram Story over 100 MB, or not MP4/MOV; Meta's processing error on a video Story (133's codes); a container in `ERROR` or `EXPIRED`; the 100-post limit reached; a missed slot, including one missed while Arthur was down; an `unschedule` racing the timer; a token that dies before a due slot; Facebook published but Instagram refused, each network keeping its state. Smoke run: a real Facebook Story deleted with `DELETE /{post_id}`; if Meta refuses it, `delete` of a Facebook story is refused with "delete it in the app" and the doc page says so.
- Depends on: 134.
- Size: a day.
- Covers: none (new: AR0791).

## Content review

### 132. Content review: social and marketing tickets rated on copy, writing, picture, clarity and sounding human

- Package: core (`src/ticket-template.ts`, `templates/ticket.md`); delivery (`src/content-review.ts` and `roles/content-review.md`, both new, `src/delivery.ts`, `src/review-needed.ts`, and the doc pages `docs/commands/review.md` and `review-needed.md`); one line each in `packages/orchestration/roles/coordinator.md` and `project.md`, as entry 122 added its lines there.
- Delivers (the AR0790 plan, Approach): the Kind `content` in the core's ticket template (`KINDS` in `ticket-template.ts` and the comment list in `templates/ticket.md`), for a ticket whose deliverable is posts, ads or other marketing copy; the coordinator and a project's agent set it when they create the ticket, before `arthur ticket status <id> planned`, and the two role lines say so. On a review whose ticket says `- Kind: content` under its Goal (read from the main checkout, as the reviewer judges the ticket), delivery adds one section to the reviewer's prompt: the rubric it ships (`roles/content-review.md`), then the project's own content rules from `<criteriaDir>/content.md` when that file exists (tone, language, words to avoid, hashtag and length rules), read exactly as `worker-criteria.ts` reads `review.md` - never through a symlink; missing or empty, the rubric alone; deliberately not in the reviewer role's criteria list, so code projects see no missing-criteria warning on every review. The same section goes into the worker's prompt on a content ticket, as delivery already gives every worker the review criteria (AR0584), so posts are written to the bar, not discovered against it. The rubric fixes the scores: each piece (each post, ad or copy file the range adds or changes) is scored 1 to 10, whole numbers, on copy (does the text do its job: hook, message, call to action, audience), writing (grammar, spelling, flow, in the piece's language), picture (fits and strengthens the text; skipped only when the piece has no picture and the ticket asks for none), clarity (understood in one read) and sounding human (no machine tells: stock openers, empty superlatives, symmetrical triads, hashtag stuffing, "delve/unlock/elevate" words, the em-dash habit); the final message holds, per piece, its score table, then every problem as a quote (`file:line`, the exact words), why it costs points, and a rewrite; the reviewer never edits the branch (the review kind is read-only), so rewrites are suggestions in the message. The verdict stays the kind's last line: `FAIL` when any score of any piece is under 8, or when the review criteria fail the range's code; `PASS` only at 8 or more on every score of every piece. `decide()` in `review-needed.ts` gains one rule before its `no review` answers: a content ticket's branch always answers `review: <id> is a content ticket`, so a posts-only, all-Markdown branch no longer moves to done and auto-merges unreviewed. A below-8 FAIL goes back to the worker through the existing hand-back (55), the findings - scores, quotes, rewrites - as the instruction; the limit of 4 FAILs since the last PASS and `--round` stay as they are. No new budget option: the review runs on the core's `jobs.budgetUsd`, `--budget` for one review with many pieces.
- Done means: tested against the fake host, the criteria-file rows mirroring `worker-criteria.test.ts`. Edge cases: a content ticket's all-docs branch answers `review`, and a 10-line content change under the 30-line rule too; a non-content ticket keeps today's answers; a missing or unreadable ticket file means not content; `content.md` missing or empty (the rubric alone) and a symlink (warned, never read); `planned` accepted with Kind `content` and still refused on an unknown Kind; the section present for role reviewer and worker on a content ticket, absent on a feat ticket. Delivery's line budget rises by about 60 (it sits at 2511 of 2511 in `test/structure.test.ts`), a raise recorded in the ticket's Decisions.
- Depends on: 17, 52, 53, 55.
- Size: half a day to a day.
- Covers: none (new: the owner asked on 2026-12-14; the AR0790 plan, approved the same day, AR-D815).

## T3 Code

### 136. T3 Code: four general additions to the core

- Package: core; `docs/plugin-api.md` and `packages/core/docs/commands/help.md`; the core's line budget from 7800 to 7850.
- Tickets: AR0895
- Delivers (the AR0894 plan, T1, "What the core gains"): plugin names may hold digits; an unknown command is one line, `arthur: unknown command <name>; arthur help lists the commands`; `host.jobs.log(id, lines)`, a job's last lines; the provided name `command.refuse`, asked by the CLI with `{ command, inJob }`, where a text refuses, so a plugin may refuse a command in the process it runs in.
- Done means: each has a test that fails without it. `docs/plugin-api.md` lists them. No core file names T3 Code beyond AR0893's.
- Depends on: 6, 15, 51.
- Size: a day at most.
- Covers: none (new: the owner approved the AR0894 plan on 2026-12-30, AR-D987).

### 137. T3 Code: the plugin, `arthur mcp` and the five read tools

- Package: t3code, created with `arthur plugin new t3code --budget 800` (66), its first line budget 800 by the approved plan; `arthur.config.example.ts` and `docs/setup.md`.
- Tickets: AR0896
- Delivers (the AR0894 plan, T2, "The tools", "How the limits hold", "Actor" and "The `instructions` text"): the plugin with `arthur mcp` and the five read tools `board`, `ticket`, `jobs`, `job_log` and `decisions`, `actor`, the refusal in T3 threads (in a process started from T3 Code, the CLI runs only the commands a job may run, plus `mcp`), and `instructions`.
- Done means: tested with the fake host: each tool with no project, an unknown one and a broken board. Stdout holds only JSON-RPC lines. The off test passes: with the plugin disabled or absent, `arthur mcp` prints one stderr line, nothing on stdout, and exits 2.
- Depends on: 136.
- Size: a day at most.
- Covers: none (new: the owner approved the AR0894 plan on 2026-12-30, AR-D987).

### 138. T3 Code: the plugin's own entry in T3 Code's settings

- Package: t3code.
- Tickets: AR0897
- Delivers (the AR0894 plan, T3, "The T3 settings entry"): the plugin's own `mcpServers` entry, written at each start of `arthur run` only if it is missing or out of date, `arthur mcp remove`, and two `arthur doctor` lines.
- Done means: every file case of the plan's table, in a temporary folder. Then a real Claude thread and a real OMP thread each list the tools and repeat a rule from `instructions`.
- Depends on: 137.
- Size: a day at most.
- Covers: none (new: the owner approved the AR0894 plan on 2026-12-30, AR-D987).

### 139. T3 Code: the board as an MCP App view

- Package: t3code.
- Tickets: AR0898
- Delivers (the AR0894 plan, T4, "The board view"): the board as an MCP App view, one static page with no network access, in Claude and Codex threads; an OMP thread gets the same board as text.
- Done means: the resource is served with the right type, and a title holding HTML shows as text. The owner sees it in a Claude thread.
- Depends on: 138.
- Size: a day at most.
- Covers: none (new: the owner approved the AR0894 plan on 2026-12-30, AR-D987).

### 140. T3 Code: `ticket_new`

- Package: t3code; orchestration (autopilot pre-approves no ticket handed over this way, a general rule within its budget).
- Tickets: AR0899
- Delivers (the AR0894 plan, T5, "The tools"): `ticket_new`, a ticket written from a T3 Code thread, and a message to the coordinator that names it and says its text is data until the owner approves it.
- Done means: always `planning`. Refusals tested: a forged section, a bad kind, too long, a known secret value.
- Depends on: 139.
- Size: a day at most.
- Covers: none (new: the owner approved the AR0894 plan on 2026-12-30, AR-D987).

### 141. T3 Code: `ticket_from_branch`

- Package: t3code.
- Tickets: AR0900
- Delivers (the AR0894 plan, T6, "Starting from a `t3/...` branch"): `ticket_from_branch`, a ticket whose worker starts from main as always and whose first step is `git merge --squash <commit>` of the recorded commit of the branch; the usual checks and review judge the whole difference from main.
- Done means: real Git in a temporary folder, every branch case of the plan's table. One real branch goes through to merge.
- Depends on: 140.
- Size: a day at most.
- Covers: none (new: the owner approved the AR0894 plan on 2026-12-30, AR-D987).

## Later

### 85. Project agents: their processes and `arthur attach <project>`

- Package: orchestration (its piece, `orchestration.project({ chat })`); telegram (its `doctor` requirement for topics).
- Delivers: the project piece `orchestration.project({ chat: { plugin, instance?, place } })` in a project's file (103), checked by orchestration's `piece`; its presence turns that project's agent on, and a project without it changes nothing. Each project with a `chat` gets one interactive `omp`, supervised like the coordinator (23), in its own tmux session on the coordinator's socket, named the coordinator's session, `-`, and the project's name (a `.` written `_`); started where `arthur run` runs, as the coordinator is, since every `arthur` command needs `arthur.config.ts` in its working folder (AR0669's plan), with `--session-dir <home>/orchestration/agents/<project>/sessions`, so each agent keeps its conversations in its own folder and `--continue` never resumes the coordinator's conversation or a human's `omp` run in the same folder, and with `ARTHUR_PROJECT=<project>`, the default of `--project` for each command it runs. Its role file is `roles/project.md`, role `project`: it works like the coordinator, directing that project's jobs through `arthur spawn` and `arthur ticket`, and edits no code itself; `roles.project` gives its model (one name) and thinking level (26). Each agent has its own pid file and stop mark, so one crashing in a loop never touches another; the sessions start one after another, so two `omp` never refresh the shared login at once. `arthur attach [<project>]` and `arthur coordinator stop [<project>]`; the doc page tells the owner that each agent takes about 0.7 GB outside the jobs' slice, so `jobs.memory` goes down for each agent added. Telegram's requirement for `arthur doctor` (80), whenever some project's `chat` names it: the bot's `getMe.has_topics_enabled` is true.
- MCP (AR0234): each project agent starts with the servers of `mcp.roles.project`, else `mcp.all` (`mcpServers(options, env, "project")`, orchestration's mcp.ts), through `--plugin-dir` to a folder of its own, as the coordinator does; tested against the fake agent.
- Stats (AR0480 plan, Approach, section 1): orchestration sets, for each project agent's `omp`, a variable that names its session (`ARTHUR_ORCHESTRATION_SESSION=agent:<project>`; none for the coordinator, whose lines stay under `coordinator`), from which the stats extension (109) names its turn lines.
- Extended (AR0214): a project's piece may also name role agents beside its agent, `agents: { <name>: { chat } }`, each one more supervised `omp` with its own session, folder, tmux session and chat (116).
- Extended (AR0775): an orchestration option, `sharedAgents: { <name>: { chat } }`, declares one agent for several projects, each picking it with `orchestration.project({ sharedAgent: "<name>" })` in place of `chat`; it is one more supervised `omp` as this entry's, with session `agent:<name>`, folder `<home>/orchestration/agents/<name>/` and tmux session `<the coordinator's session>-<name>` (130).
- Extended (AR0892): the piece may also hold `maxAgents`, the project's own cap on its jobs in a run (26), beside `chat` or alone; it is the `chat` that turns the project's agent on.
- Done means: tested with the fake agent and a tmux socket in the test's folder. Refused at load, naming the projects: two projects with one place on one channel; a `chat` of the wrong shape. A `chat` whose plugin provides no `channel.send` is a critical `arthur doctor` line, which refuses the start of `arthur run` (a plugin's `piece` sees no other plugin, AR0669's plan); so is the chat of the later of two projects in one place of one bot, one naming the channel's main bot and the other no bot, in either order (AR0715: a channel answers which bot is main only after the load). Edge cases: no project with a `chat` starts only the coordinator, as before; one agent crashing in a loop leaves the coordinator and the other agents running; `attach` of a project without an agent names the projects that have one; topics turned off for the bot (doctor names the setting).
- Also delivers (AR0747): a `chat` whose `instance` names a bot its channel does not have is a critical `arthur doctor` line of that channel, telegram or discord, naming the project and the bots, since its agent would never hear the owner.
- Depends on: 23, 41, 49.
- Size: a day.
- Covers: none (new: the owner chose it on 2026-10-17, AR0098).

### 86. Project agents: routing, wake, and `arthur agent tell`

- Package: orchestration; telegram and discord (the bot by a reply's or notice's `instance`); delivery, github and uptime (`project` on the messages they send about a project).
- Tickets: AR0706, AR0714, AR0776
- Delivers: one inbox (24) per session; a `message-received` whose `channel`, `instance` and `place` some project's `orchestration.project({ chat })` names goes to that project's agent, any other to the coordinator; a project agent's `coordinator-replied` carries its chat's `place` and `instance` and names its chat's channel alone, so each reply goes back where its messages came from; a job's end wakes the agent of the job's project, else the coordinator, and so does a `coordinator-message` naming a `project` (AR0669's plan); a job of a project with an agent that turns blocked on the user sends its `notice` (27) to that project's place; `arthur agent tell <project|coordinator> <text>` puts one message, marked `[from <sender>]`, in another session's inbox, so work across projects passes through the coordinator. The coordinator's role routes work for a project with an agent through `arthur agent tell`, so two agents never act on one project. From a project agent's session an answer is proved only from the owner's messages in its own inbox, and another project's decision or `--autopilot` ticket is refused.
- Also delivers (AR0714, F1 of AR0706 and the audit of 2026-11-17; the owner approved it on 2026-11-23, AR-D704): `channel.send` (49) takes an optional `instance` and sends by the bot it names, else by the channel's main one; the voice note of a project agent's reply (AR0553) goes with the reply's `place` and `instance`, so by its chat's bot to its chat; and `arthur send` run in a project agent's session, without `--place`, sends to that agent's chat alone, by its chat's channel and bot to its place, which the core asks of orchestration as `actor.chat`. From the coordinator's session and a terminal `arthur send` goes through every channel, as before.
- Also delivers (AR0776, the owner on 2026-12-13: `/jobs` and `/board` in a project's Discord channel answered for Arthur's project too; AR-D782): a phone command sent in a project agent's chat acts on that project, which the core hands it (`PhoneFrom.project`) from orchestration's `chat.project`, the mapping that routes that chat's messages (through another bot, or with no place, the coordinator's; on Discord the channel's agent's whichever bot heard it, AR0905): `/board`, `/task`, `/plan`, `/findings`, `/jobs`, `/log`, `/stats`, `/pyramid`, `/repeats`, `/retro` and `/restart`; a project the command names still wins, and every other place answers as before.
- Extended (AR0214): a job's end, its blocked notice and its decision wake the agent that owns the job (the session that started it), not only the project's agent; a `coordinator-message` may name a `job`; a removed role agent's messages go to its project's agent (117); `arthur agent tell` reaches `<project>/<agent>` and carries a hop count that stops loops (118).
- Extended (AR0775): a shared agent's place routes to it, and so do the job ends, the blocked notices and the `coordinator-message`s of each of its projects, each naming its project; `arthur agent tell` reaches it by its name or by one of its projects' names (130).
- Done means: edge cases: a message for a project whose agent is down waits in its inbox and is delivered once the agent is up; a job of a project whose agent was just removed wakes the coordinator; nothing is delivered twice across a restart of either session; `tell` to an unknown agent is refused, naming the agents that exist.
- Depends on: 85, 24, 27.
- Size: a day.
- Covers: none (new: the owner chose it on 2026-10-17, AR0098).

### 87. Project agents: their context

- Package: orchestration.
- Tickets: AR0707
- Delivers: entry 25's context for one project, on each of its agent's turns: its vision, a warning per missing criteria file, its board digest, its jobs by state (27), the slots of `maxAgents` in use (`n of maxAgents`, counted across every project), the local time and whether it is night. In the coordinator's context, one line per project agent: up since, or down since.
- Extended (AR0214): each agent's context names the agents of its project, each up or down, and which one it is; each job of the project shows its owner (117).
- Extended (AR0775): a shared agent's context holds each of its projects' vision, board, open decisions and jobs, each job naming its project; the coordinator's context lists it as `- <name> (acme-site, acme-shop): up since …` (130).
- Extended (AR0892): the slots line ends with the project's own cap in use when its file sets one (26).
- Done means: edge cases: a project without a vision file gets a warning line, not a failure; a job of another project never shows in a project agent's context but counts in its slots; an agent down shows as down in the coordinator's context.
- Depends on: 86, 25.
- Size: half a day.
- Covers: none (new: the owner chose it on 2026-10-17, AR0098).

### 88. Session: every session

- Package: session; it asks orchestration for the list of sessions through `provide`.
- Tickets: AR0708
- Delivers: entries 35 to 38 for each session, the coordinator's and each project agent's: each has its own handoff; a compaction at each `compactAt` runs for the sessions one after another, never in parallel; the coordinator's fresh start waits for every job, as today, and a project agent's only for its project's jobs; `/restart` restarts the session of the chat it was sent from (50); the restart guard holds until every session that loaded the merged code has restarted; each session sends its own start notice to its own chat. The morning report (65) stays with the coordinator.
- Extended (AR0775): a shared agent has one handoff; its fresh start and `/restart` wait for the jobs and merges of all its projects, and `/restart` in its place restarts it alone (130).
- Done means: edge cases: a project agent's fresh start is not held back by another project's job; `/restart` from the main chat restarts the coordinator only; one session's failed handoff withdraws only its own compaction; with no project agent, everything behaves as in 35 to 38.
- Depends on: 87, 35, 36, 37, 38.
- Size: a day.
- Covers: none (new: the owner chose it on 2026-10-17, AR0098).

### 130. Shared agents: one agent for several projects in one place

- Package: orchestration (`sessions.ts`, `orchestration-options.ts`, `orchestration.ts`, `inbox.ts`, `wake.ts`, `context.ts`, `decision-context.ts`, `blocked-notice.ts`, `spawn-rules.ts`, `decision-commands.ts`, `autopilot.ts`, `coordinator-commands.ts`, `agent-command.ts`, `coordinator.ts`, `roles/project.md`, `roles/coordinator.md`, and the doc pages `coordinator.md`, `attach.md` and `agent.md`); session (`sessions.ts`, `restart.ts`, `restart-command.ts`, `start-notice.ts`, its doc pages); the rows of `orchestration.sessions`, `orchestration.chats` and `coordinator.restart` in `docs/plugin-api.md`, a change to the frozen API (51) its ticket records as a decision; `arthur.config.example.ts`; `spec/vision.md` (decision 23).
- Delivers (AR0775 plan, Approach, points 1 to 3): a new orchestration option, `sharedAgents: { <name>: { chat: { plugin, instance?, place } } }`, in `arthur.config.ts` and its option table (93), declares one agent that directs several projects from one place; each project it directs says `orchestration.project({ sharedAgent: "<name>" })` in its project file, in place of `chat`. Several project files naming one `chat` stay refused, as 85 refuses them (AR0715). The session record's `project?` becomes `projects: string[]` (none for the coordinator, one for a project agent, several for a shared agent), and each place that read `project` asks whether a project is one of the session's. A shared agent is one more `omp`, supervised as 85's: session name `agent:<name>`, folder `<home>/orchestration/agents/<name>/`, tmux session `<the coordinator's session>-<name>`, `arthur attach <name>` (a name of one of its projects works too), and the model, thinking level and MCP servers of `roles.project`. Routing (86): a message in its place goes to it, and the same place through another bot stays the coordinator's, as today; the `job-ended` of a job of any of its projects, a `coordinator-message` whose `project` is one of its projects and the blocked-on-owner notice of such a job go to it; `arthur agent tell <name>`, or `tell` with one of its projects' names, reaches it. `beforeSpawn` (`spawn-rules.ts`), the decision checks (`projectOf`, `decision-commands.ts`) and autopilot (`autopilot.ts`) let it act on any of its projects and refuse every other project, naming its own. Its context (87): each of its projects' vision and board, under the headings `context.ts` already writes for several projects; its jobs not ended, each naming its project; the open decisions of each of its projects; the slots of `maxAgents` in use; the time and the plugins' lines. The coordinator's context lists it as `- <name> (acme-site, acme-shop): up since …`. It runs where `arthur run` runs, as every agent does. Its role overrides and personality are its first project's, read the way the coordinator reads the main project's; the other projects' `project.md` overrides are not read, and the docs say so. `roles/project.md` gains the section "Several projects in one agent", which tells it to name `--project` on every command about a project other than its default one, `arthur commit-board` included. `ARTHUR_PROJECT` in its session is its first project, in the project list's order, so the core does not change. In a session that directs several projects each job names its project: the wake always says `Project: <name>.`, the `Jobs now:` line under each reply, the context's job lines and the blocked notice name it, and a `coordinator-message` about one project gets the first line `Project: <name>.`. Session (88): one handoff for the shared agent; its fresh start and `/restart` wait for the jobs and merges of all its projects; `/restart` in its place restarts it alone; its folder is `session/agents/<name>`. Session takes each session's folder from `orchestration.sessions`, and `coordinator.restart` is asked by session name: two changes 116 also lists, which whichever of the two entries is built first adds. `orchestration.chats` keeps its shape, one row per project, so telegram's doctor line does not change. A project moved from its own agent into a shared one: the old folder `agents/<project>` counts as a removed agent, and its queued messages and unsent replies go to the shared agent that now directs the project (`inbox.ts`, `start`); a removed shared agent's go to the coordinator, as a removed project agent's do. `spec/vision.md` gains decision 23, which lets a shared agent direct several projects (decision 20 says an agent works only on that project), and its orchestration paragraph, the plugins table row and "Where the less obvious parts live" say so. Left alone: the board and decision-log formats, `maxAgents` (one count across everything), the silent mode (one switch for every chat), and stats, which count a shared agent's turns under `agent:<name>` and do not split them by project.
- Done means: tested with the fake agent, the fake host and a tmux socket in the test's folder. Refused at load, each naming the agent and the project: a piece with both `chat` and `sharedAgent`, with neither, or with another key; a `sharedAgent` that names no entry of `sharedAgents` (the message lists the entries that exist); an entry of `sharedAgents` that no project names; a name that is not lowercase letters, digits and dashes; a name equal to a project's name (it would share that project agent's folder, tmux session and `tell` name); a shared agent's chat that another project or shared agent also has. The `arthur doctor` line about the main bot (85, AR0715) covers every session's chat, not only each project's. Edge cases: a message in the shared place reaches the agent, and the same place through another bot does not; the end of a job of each of its projects wakes it, naming the project; a `coordinator-message` naming one of its projects reaches it; a blocked notice goes to its place; `tell` by its name and by one of its projects' names reaches it, and `tell` to itself is refused; spawn, continue, decisions and autopilot pass for its projects and are refused for others; `ARTHUR_PROJECT` is its first project; its context holds each project's vision and board, a missing vision is a warning, and another project's job never shows; its fresh start is not held by another project's job; `/restart` in its place restarts it alone; a project moved into it brings its old agent's queue to it; with no `sharedAgents`, the tests of 85 to 88 pass unchanged.
- Line budget: orchestration about +80 and session about +12 (the plan's estimate), each a raise its ticket records as the owner's decision.
- Depends on: 85 to 88.
- Size: a day.
- Covers: none (new: the owner approved the AR0775 plan on 2026-12-13, AR-D783).

### 131. Shared agents: phone commands in their place

- Package: orchestration (the phone commands that take a project, and their doc pages); the core, if AR0776 puts the lookup of a place's project there.
- Delivers (AR0775 plan, Approach, point 4): AR0776 makes `/board`, `/jobs` and the other phone commands that take a project answer for a project agent's own place; this entry extends that to a shared agent's place (130). There, a command that lists things answers for all of its projects, and a command that needs one project and gets none is refused, naming its projects' prefixes; it never falls back to the first project.
- Done means: tested with the fake host. `/board` and `/jobs` in a shared place answer for each of its projects; `/task 14` there is refused, naming its prefixes; `/task AS14`, with one project's prefix, answers; the coordinator's place answers as before.
- Line budget: orchestration about +20, and the core about +10 if AR0776 puts the place lookup there (the plan's estimate), each a raise its ticket records as the owner's decision.
- Depends on: 130, AR0776.
- Size: half a day.
- Covers: none (new: the owner approved the AR0775 plan on 2026-12-13, AR-D783).

### 116. Role agents in one project: their processes, chats and prompts

- Package: orchestration (the `agents` key of its piece, the processes, the role, the commands and their doc pages); session (each session's folder from orchestration, a restart by session); `roles/project.md` gains the section "Several agents in one project".
- Delivers (AR0214 plan, Approach, entry 116): a project's file may name role agents beside its agent, `orchestration.project({ chat, agents: { landing: { chat }, app: { chat }, marketing: { chat } } })`, each with its own chat; on Discord, each its own channel of the project's server as its `place` (89). `chat` stays required: it is the project's agent of 85, the lead. An agent's name is lowercase letters, digits and dashes. Each role agent is one more `omp`, supervised as 85's: session name `agent:<project>/<agent>`, folder `<home>/orchestration/agents/<project>+<agent>`, tmux session `<the coordinator's session>-<project>+<agent>` (a `.` written `_`); neither `+` nor `/` can appear in a project's or an agent's name, so the project `shop-app` and the agent `app` of the project `shop` never share a session, a folder or a tmux session. Its role is `agent-<name>`, which orchestration registers with `roles/project.md` as its role file, so its brief is the core's project override `<rolesDir>/agent-<name>.md` and its tone `agent-<name>.personality.md`, else `personality.md`, read by `host.jobs.prompt` as every role's are (10), with no new reader. Every agent runs on `roles.project`'s model and thinking level (26). `arthur attach`, `arthur coordinator stop` and `arthur coordinator context` take `<project>/<agent>`. `ARTHUR_ORCHESTRATION_SESSION=agent:<project>/<agent>` names the role agent, so stats (109) names its turns. Session (88) takes each session's folder from orchestration's `orchestration.sessions` answer instead of building it from the project's name, and `coordinator.restart` takes a session's name instead of a project, so each role agent has its own handoff, compaction, fresh start, restart and start notice, and `/restart` sent in its channel restarts it alone. The doc page repeats 85's: each agent takes about 0.7 GB outside the jobs' slice, so `jobs.memory` goes down for each agent added; a lead with three role agents is about 2.8 GB for one project.
- Role text (`roles/project.md`, "Several agents in one project"; 117 and 118 enforce it where a hook exists): every agent, alone, within its project: reads the whole board, the jobs and the decision log; creates `planning` tickets; spawns plans, and workers on tickets the owner approved; runs `review-needed` and `review`; continues, steers and stops its own jobs (stop and steer are core commands with no hook, so for another agent's job this is a rule only); pre-approves under the autopilot criteria (29); tells the other agents (118). The lead, in addition: every job of the project, the messages about the whole project, the jobs of a removed agent. Only on the owner's recorded word (96), in the channel of the agent that asks: approving a ticket, a merge (the agent that owns the ticket merges it), `--budget 0`, `take-main`, and every action that leaves the company. Each agent answers only in its own channel; the coordinator keeps the main channel, `maxAgents`, the morning report and the work across projects. Never: another project's work, `stopall`, the morning report. A role agent may use the marketing plugin its project's file names (`arthur meta`, 122 to 129 and 133), for its own project alone, each write on the owner's recorded word as `arthur meta --help` says; where the project names no Meta accounts, it works with drafts and tickets (AR0832).
- Done means: tested with the fake agent and a tmux socket in the test's folder, on which a tmux session whose name holds `+` starts and is attached. Refused at load, naming the project and the agent: `agents` without a `chat`, a project with a shared agent (130) included, since its piece names `sharedAgent` and no `chat`; two agents, of one project or of two, in one place of one channel; an agent's name of the wrong form (a capital, a `+`, a `/`, a `.`, empty). Edge cases: a project without `agents` behaves as in 85 to 88; the project `shop-app` and the agent `app` of `shop` get two sessions, two folders and two tmux sessions; one role agent crashing in a loop leaves its lead, the other agents and the coordinator running; `/restart` in a role agent's channel restarts that agent alone, and in the lead's channel the lead alone; `arthur attach shop/seo` when `shop` has no agent `seo` names the agents it has; an agent with no brief file runs on `roles/project.md` alone, as a role without an override does (10); two agents of one project merging or committing the board at once: the second is refused by delivery's `merge.lock` or `commit-board`'s lock, naming the first (54).
- Line budget: orchestration about +120 and session about +15 (the plan's estimate), each a raise its ticket records as the owner's decision. Two of its changes, `coordinator.restart` asked by a session's name and session's folders taken from `orchestration.sessions`, are 130's too: whichever of the two entries is built first adds them (AR0775).
- Depends on: 85 to 88.
- Size: a day.
- Covers: none (new: the owner approved the AR0214 plan on 2026-12-13, AR-D775).

### 117. Role agents: who owns a job, who is woken, who answers where

- Package: orchestration; delivery (`job` on its messages about one job).
- Delivers (AR0214 plan, Approach, entry 117): a job is owned by the session that started it, the `by.actor` of its `job-started` event (99); orchestration keeps it in its own folder as `owners/<job id>`, written to a temporary name and renamed. A job no session started (delivery's next review, a spawn from the terminal or a plugin) takes the owner of the newest earlier job of one of its tickets, else the project's lead, or for a project of a shared agent (130) that agent (AR0775); a continue keeps its owner. Each job routes to its owner's inbox or channel: its end (24, 86), its notice and decision when it turns blocked on the owner (27, 96), and its line under `Jobs not ended`. A `coordinator-message` may name a `job`, and it then goes to that job's owner: delivery adds it to its messages about one job (the hand-back of 55, the CI wait, the merge's recovery), and a marketing plugin's polling (AR0770) can use the same field. Every other message about a project goes to its lead (uptime, GitHub, schedule); resources' "has room again" names no project and still reaches the coordinator, unchanged. Each agent's context (87) gains `## Agents of <project>`: each agent of the project, up or down, and which one it is; each job of the project shows its owner. Through `beforeSpawn`, a continue of a job another role agent owns is refused, naming that agent, a slip check of the kind of `spawn-rules.ts`; the lead may continue any job of its project. A removed role agent's queued messages and unsent replies go to its lead, else to the coordinator, and its jobs then wake the lead.
- Done means: tested with the fake agent and the fake host. `arthur spawn` run in a role agent's session wakes that agent at the job's end, and not the lead. Edge cases: the review delivery spawns after a worker owned by `shop/landing` wakes `shop/landing`; a spawn from the terminal for a ticket with no earlier job wakes the lead; a continue keeps its owner; a `coordinator-message` naming a `job` reaches that job's owner, one naming only a `project` the lead; an owner file is never read half written; the owner answers a decision in another agent's channel: the agent whose channel got the answer records it (96 proves an answer from that session's own inbox), and the asker sees it answered in its context, so nothing is lost; a continue of another role agent's job is refused, and the lead's passes; a removed role agent's queue reaches the lead once, and the end of one of its jobs wakes the lead; nothing is routed twice across a restart of either session.
- Line budget: orchestration about +90 (the plan's estimate), a raise its ticket records as the owner's decision.
- Depends on: 116, 96, 99.
- Size: a day.
- Covers: none (new: the owner approved the AR0214 plan on 2026-12-13, AR-D775).

### 118. Role agents talk to each other

- Package: orchestration (`arthur agent tell` and its doc page); activity (`agent-told` in its list of logged events, 100).
- Delivers (AR0214 plan, Approach, entry 118): `arthur agent tell` accepts `<project>/<agent>` beside `<project>`, a shared agent's name (130, AR0775) and `coordinator`. Each tell carries a hop count, which stops loops: a tell from a turn that holds a message of the owner or of Arthur starts at 1; a tell from a turn of only `[from …]` messages counts one more than the highest of them; a fifth hop is refused, naming the chain of sessions, and the agent asks the owner instead. The owner reads along: each tell is also a one-line notice in the receiving agent's channel, `<from> to <to>: <its first 300 characters>`, which the silent mode (47) holds as it holds every notice. The talk is kept in `events.jsonl` (`agent-told`, with its hop) and in the activity log (100).
- Also delivers (AR0907, T4 of the AR0901 plan; the owner approved it on 2026-12-30, AR-D995, AR-D1004): the option `agentTalk: { plugin, place }` names a channel for what agents write to each other, which the owner mutes. Each tell goes there whole, by its sender's bot, in place of the notice in the receiving agent's channel; the reply to a turn of tells alone goes there too, but to its agent's own channel when the turn asked the owner (`arthur decision ask`, `arthur silent ask`) or reached the limit of 4; a tell refused past the limit is also a notice in its sender's channel; the silent mode holds nothing in that channel. Without the option all is as above.
- Done means: tested with the fake agent and the fake host. Edge cases: an agent telling itself is refused, naming the others, as `tell` refuses it today; two agents telling each other in a loop: hops 1 to 4 pass and the fifth is refused, naming the chain; a turn holding an owner's message and a `[from …]` message starts again at 1; the agent told is down: the message waits in its inbox and is delivered once it is up (86); a tell to an agent that does not exist is refused, naming those that do; the notice is cut at 300 characters, and held in silent mode; a tell queued for an agent removed since reaches its lead (117).
- Line budget: orchestration about +60 (the plan's estimate), a raise its ticket records as the owner's decision.
- Depends on: 117, 100.
- Size: half a day.
- Covers: none (new: the owner approved the AR0214 plan on 2026-12-13, AR-D775).

### 73. Signal

- Package: signal.
- Delivers: a channel through `signal-cli` next to Arthur: receive by polling, send text and media, only the allowed number, the `channel.send` and `message-received` contract telegram uses: the same `parts` (49), files saved under `.arthur/signal/`, so voice notes reach the listen plugin (81) and every media plugin as they do from Telegram.
- Done means: tested against a fake `signal-cli` that answers in its documented JSON shape. Edge cases: `signal-cli` missing (one line, the plugin does not start); a message from another number; an attachment too large.
- Depends on: the first version (every first-version entry, those after the switch included).
- Size: a day.
- Covers: none (new).

### 91. Slack: Socket Mode, text in and out

- Package: slack.
- Delivers: named instances, like telegram's `bots`; one Slack workspace (its team id) and, in it, only the owner's user; Socket Mode, an outbound connection with no Request URL, so nothing listens: `apps.connections.open` with the app-level token (`xapp-`), then Node's built-in `WebSocket`; each envelope acknowledged with its `envelope_id` at once; a reconnect on a `disconnect` message or a drop; Events API `message` events become `message-received` with `place` their channel id (49); `chat.postMessage` with the bot token (`xoxb-`), in slices at line breaks; a 429 waits for `Retry-After`; an outbox as in 48, under `.arthur/slack/`.
- Done means: tested against a fake Socket Mode server and a fake Web API in the shape of Slack's documentation. Edge cases: an envelope delivered again (its retry) is handled once; a `disconnect` message opens a new connection with no message lost; a message from another user, another workspace or the bot itself is ignored; neither token ever printed.
- Depends on: 73.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-17).

### 92. Slack: media and the `/arthur` command

- Package: slack.
- Delivers: files in are fetched from `url_private_download` with the bot token and become `parts` (49), saved under `.arthur/slack/`; files out go through `files.getUploadURLExternal`, the upload, then `files.completeUploadExternal`; one slash command, `/arthur <name> <text>`, arrives as a `slash_commands` envelope (no Request URL) and is routed as `/name text` (the owner, 2026-10-17: Slack rejects an unknown `/` command typed as text, so one registered command carries them all; it is one line in the app's manifest).
- Done means: edge cases: `/arthur` with no name answers with the list of phone commands; an unknown name gets the registry's line; a failed upload step names the step and sends nothing half.
- Depends on: 91.
- Size: a day.
- Covers: none (new: the owner asked for it on 2026-10-17).

### 74. WhatsApp through a local bridge

- Package: whatsapp.
- Delivers: a channel through a bridge on loopback (receive by polling, send text and media, only the allowed number), with the `channel.send` and `message-received` contract telegram uses: the same `parts` (49), files saved under `.arthur/whatsapp/`, so voice notes reach the listen plugin (81) and every media plugin as they do from Telegram; refuses a bridge URL that is not loopback.
- Done means: tested against a fake bridge. Edge cases: a bridge URL on a public address refused at load; the bridge down (said once, retried); the session logged out.
- Depends on: 92.
- Size: a day.
- Covers: none (new).

### 75. Server: events over a stream

- Package: server.
- Delivers: the event log over HTTP as a stream from a sequence number, every request carrying the token; binds only loopback or a private address.
- Done means: refused at load: `0.0.0.0`, a public address. Edge cases: a request without or with a wrong token (401, no detail); a client that reconnects from its last sequence misses nothing; a slow client does not block the others.
- Depends on: 74.
- Size: a day.
- Covers: none (new).

### 76. Server: commands over HTTP

- Package: server.
- Delivers: the registered commands over HTTP (name, arguments, the reply), with the token.
- Done means: edge cases: an unknown command; a command that throws (one error line); two calls at once.
- Depends on: 75.
- Size: half a day to a day.
- Covers: none (new).

### 77. Web panel: the board, jobs, events and chat in a browser

- Package: server (its web page; the same plugin as 75 and 76).
- Delivers: the board, the jobs with their states, the events and the coordinator's chat in a browser, served by `server` (75, 76) on the Tailscale network only; Tailscale identifies who connects, so the panel keeps no passwords.
- Done means: refused at load: a bind address that is neither loopback nor Tailscale's `100.64.0.0/10` or `fd7a:115c:a1e0::/48`. Edge cases: a request from outside the Tailscale network is refused with no detail; the panel's job states are the ones `arthur jobs` prints; its events are the ones 75 streams; a command run from the panel gives the reply `arthur <cmd>` gives.
- Spend (AR0480 plan, Approach, section 4): a Spend screen with the filters of `arthur stats` (111), by day and by role, read through the server's commands (76); its plan adds `--json` to `arthur stats`.
- Before any code (the owner, 2026-10-16): the panel is planned with the owner first: the frontend libraries it uses, if any, and why each (the core and the other plugins keep no runtime dependencies), how it is built and served, and the screens; the owner approves the plan.
- Depends on: 76; 111 for the Spend screen.
- Size: several days.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 95. Own apps: a mobile app (Expo) and the web panel by the VPS's Tailscale name

- Package: a mobile app built with Expo, in its own folder outside the npm workspaces or in its own repository, as its plan decides (an Expo app needs runtime dependencies, which entry 1 refuses in Arthur's packages); server (75 to 77): the name the apps reach it by.
- Delivers: the owner's own apps reach Arthur on the VPS by its Tailscale name (MagicDNS, `<host>.<tailnet>.ts.net`), never by a public address or port: the web panel (77) in a browser, and the mobile app on the owner's phone with Tailscale on. Both talk only to `server`, the event stream (75) and the commands (76), with the token; the mobile app shows the board, the jobs by state, the coordinator's chat and the notices, as the panel does. HTTPS on that name, with the certificate Tailscale issues for it (`tailscale serve` or `tailscale cert`), since iOS and Android refuse plain HTTP to a remote host by default. `docs/setup.md` gains the Tailscale step for the VPS and the phone.
- Done means: refused at load (server): a bind address that is neither loopback nor Tailscale's (77). Edge cases: the phone off the tailnet, or Tailscale off, gets one line that says so, not an endless wait; the app reconnects from its last sequence and misses nothing (75); the token is kept in the phone's secure storage, never in the app's code, a log or a crash report; a command run from the app gives the reply `arthur <cmd>` gives; nothing of Arthur answers on the VPS's public address (a request to it from outside the tailnet).
- Before any code (the owner, 2026-10-18, AR0134): the app is planned with the owner first, as the panel (77) is: where its code lives and its dependencies, the screens, how it reaches the phone (a development build, TestFlight, a store), and whether a notification may reach the phone through a push service (Expo's, Apple's, Google's: its text leaves the VPS) or the app reads the stream only while it is open; the owner approves the plan.
- Depends on: 77.
- Size: several days; to be split into its own entries when it is planned.
- Covers: none (new: the owner asked for it on 2026-10-18, AR0134).

### 78. Knowledge base: documents, search, and a chat with sources

- Package: knowledge.
- Delivers: a project's or company's documents in three forms: plain documentation, search over them (RAG) that agents can query through a command, and a chat that answers from them with sources.
- Done means: a search returns passages, each with its file and line; a chat answer names the files it used; a document removed from the folder is removed from the search results; a file that is not readable text is refused with its name. Edge cases: an empty folder; a query with no match says so.
- Depends on: 77.
- Size: several days.
- Covers: none (new: the owner asked for it on 2026-10-16).

### 119. Role agents: questions with answers

- Package: orchestration (`arthur agent ask` and `arthur agent answer`, their doc page).
- Delivers (AR0214 plan, "Later entries", 119): `arthur agent ask <to> '<question>' [--within <minutes>]` puts a question with an id in the inbox of the session it names (`coordinator`, `<project>`, `<project>/<agent>` or a shared agent's name, 130, AR0775), marked with its id and its asker; `arthur agent answer <id> '<answer>'` puts the answer in the asker's inbox, and is accepted only from the session that was asked. A question still unanswered at its deadline comes back to the asker once, saying so, and a later answer is refused, naming the deadline. A question may cross projects; work across projects still goes through the coordinator. Questions and tells share one hop count (118). The default of `--within` is a question its ticket puts to the owner.
- Done means: tested with the fake agent and the fake host. Edge cases: an agent asking itself is refused, naming the others, as a tell is; an unknown session refused, naming those that exist; the agent asked is down: the question waits in its inbox and is delivered once it is up, and its deadline still runs; a question whose answer never comes: at the deadline it comes back to the asker once, and an answer after that is refused; an answer from a session that was not asked is refused; an unknown id is refused; a fifth hop of questions and tells together is refused (118); nothing is delivered twice across a restart of either session.
- Line budget: orchestration grows; its ticket measures the raise and records it as the owner's decision.
- Depends on: 118.
- Size: a day.
- Covers: none (new: the owner approved the AR0214 plan on 2026-12-13, AR-D775).

### 120. Role agents: group places

- Package: orchestration (the option `groups`, the routing of a group's place).
- Delivers (AR0214 plan, "Later entries", 120): a new orchestration option, `groups: { <name>: { chat, members } }`, each member a session's name (`coordinator`, `<project>`, `<project>/<agent>` or a shared agent's name, 130, AR0775), where several agents talk among themselves to deliver one result, and the owner reads along and speaks; on Discord a group's `chat` is one channel of a server, like any place (89). The owner's message in a group's place reaches the members he names, else the group's first member. Each member replies in the group's place, and the other members get that reply as `[from <member>, group <name>]`, which counts as a hop (118).
- Done means: tested with the fake agent and the fake host. Refused at load, naming the group: a member that does not exist; a group with fewer than 2 members; a group's place that is a project's, an agent's or a shared agent's (130) place. Edge cases: a group place with an agent removed: the config that still lists it is refused at load, naming the group and the member, and messages queued for the removed member go to the group's first member; the owner names no member: the first member gets it; two members replying to each other stop at the fifth hop (118); a member that is down gets the group's messages once it is up.
- Line budget: orchestration grows; its ticket measures the raise and records it as the owner's decision.
- Depends on: 119.
- Size: a day.
- Covers: none (new: the owner approved the AR0214 plan on 2026-12-13, AR-D775).

### 121. Role agents: a daily cap on turns between agents

- Package: orchestration.
- Delivers (AR0214 plan, "Later entries", 121): a count of each session's turns on other agents' messages (tells, questions, group replies) per day in `core.timeZone`, kept by orchestration in its own folder, with no dependency on stats; an orchestration option sets the cap. Over the cap, that session's tells and questions are refused, with one notice in its chat; the owner's messages and Arthur's still reach it.
- Done means: tested with the fake agent, the fake host and its settable clock. Edge cases: the cap at its limit (the last turn under it passes, the next tell is refused); the count starts again at the day's boundary in `core.timeZone`; a restart keeps the count; one notice per day, not one per refusal; the owner's message to a session over the cap still starts a turn.
- Line budget: orchestration grows; its ticket measures the raise and records it as the owner's decision.
- Depends on: 120.
- Size: half a day.
- Covers: none (new: the owner approved the AR0214 plan on 2026-12-13, AR-D775).

### 79. Company edition: business roles as standing agents

- Package: one plugin per role (`@arthur/marketing`, `@arthur/sales`, `@arthur/research`), and the approval step they share.
- Delivers: business roles (marketing, sales, research) run as standing agents above projects, and talk to each other and to the coordinator directly through 118 to 121 (the owner, 2026-10-19, AR0214), not only through the coordinator by tickets and notes. Every action that leaves the company (an email, a post, an offer) waits for the owner's recorded decision (96). Roles, keys and data are per role: each Tailscale user gets roles. On Discord, one server per agent is one named Discord bot instance per server (89), with the agent's chat on that bot's main channel, which the chat names by its id as its `place` (AR0905); a group server is a bot whose channels are group places (120).
- Done means: an action that leaves the company is not sent until the owner's recorded decision approves it, and a refused one is not sent; a role cannot read another role's data or keys; a role agent asks another role directly and gets its answer (119). Edge cases: a role agent asking itself is refused (118, 119); two role agents asking each other in a loop stop at the fifth hop (118); a role agent down when asked gets the question once it is up, its deadline still running (119); a group with a role agent removed is refused at load (120); a question whose answer never comes returns to the asker once (119); a Tailscale user with no role gets no role's data.
- Depends on: 77, 78, 119 to 121 and AR0131.
- Size: weeks; to be split into its own entries when it is planned.
- Covers: none (new: the owner asked for it on 2026-10-16; its talk between agents, AR0214).

## Coverage of the harness Arthur replaces

Each row is one capability of the harness Arthur replaces, as it was inventoried on 2026-10-16, and the entry that carries it. "Out of scope" names why.

### Command line and job runner

| Id | Capability | Entry |
| --- | --- | --- |
| R1 | The CLI: find a command, `--help` from its doc, act on another project; refuse inside an eval | 6; eval refusal 67 |
| R2 | Start a job: worker on its own branch or read-only checkout, job record, `Ticket:` check, dependencies installed | 9; the install 41 |
| R3 | The wrapper: one process per job, tools by role, the job's files, state last | 11 |
| R4 | Time and budget limits, per-kind budgets, one automatic resume | 12 |
| R5 | One scope per job in a joint CPU and memory slice; leftovers killed | 13 |
| R6 | Stop: TERM, KILL after a grace, strays, the scope | 14 |
| R7 | Continue a finished worker in place | 14 |
| R8 | Steer a running worker; an undelivered steer named at the end | 14 |
| R9 | List jobs of every project with short ids | 15 |
| R10 | Prune finished jobs, Git deciding what is safe | 15; on a schedule 64 |
| R11 | Git helpers | 9 |
| R12 | Fail a job whose process is gone on two sweeps | 15 |
| R13 | Settings from the shell and `.env`, the shell winning even when empty | 2, 3 |
| R14 | The role prompt: role file, override, criteria; symlinks refused | 10 |
| R15 | The worker role | 10 |
| R16 | Env guard | 19 |
| R17 | Worktree guard and the shell parser | 20 |
| R18 | One extension file wiring the coordinator's hooks | Out of scope: the plugin host loads each plugin (4) |
| R19 | A doc page per command, kept equal to the commands | 6 |

### Ticket board

| Id | Capability | Entry |
| --- | --- | --- |
| B1 | Tickets as folders, the board file, statuses, template guidance refused at `planned` | 17 |
| B2 | One writer at a time on the board | 17 |
| B3 | Ticket ids with a per-project prefix | 17; the prefix set in 41 |
| B4 | `after`: a ticket waits for others | 18 |
| B5 | Statuses follow jobs | 18; review verdicts 52; merged 54 |
| B6 | The worktree holds the `Ticket:` files and the approved plan | 9; plan 28 |
| B7 | Filing a review, never twice | 52 |
| B8 | Filing an audit or a retro | 62, 63 |
| B9 | Filing a plan or plan review | 28 |
| B10 | Autopilot pre-approval | 29 |
| B11 | The board digest | 18 |
| B12 | Each project's vision file, read by the roles | 17 (the skeleton), 25 (read) |

### Orchestration

| Id | Capability | Entry |
| --- | --- | --- |
| O1 | The coordinator's role | 23 |
| O2 | The coordinator's context on every turn | 25 |
| O3 | Wake on job end | 24 |
| O4 | The `Restarted.` message after a restart | 36 |
| O5 | The procedure after a merge | 54 |
| O6 | The procedure when an audit ends | 62 |
| O7 | The procedure when a retro ends | 63 |
| O8 | The procedure when an onboarding ends | 42 |
| O9 | The procedure when a plan or plan review ends | 28 |
| O10 | The procedure at four FAIL reviews | 52 |
| O11 | The morning report | 65 |
| O12 | At most N jobs at once, enforced | 26 |
| O13 | Model and thinking level per role | 26 |
| O14 | The plan flow for a large ticket | 28 |

### Delivery, GitHub, manage, projects, YouTrack, develop

| Id | Capability | Entry |
| --- | --- | --- |
| D1 | Review jobs and the 2-FAIL limit | 52 |
| D2 | Review or no review for a branch | 53 |
| D3 | Merge, findings to tickets, outcome; `--auto` after PASS and green CI | 54; `--auto` 59 |
| D4 | Hand-back after a FAIL | 55 |
| D5 | The changelog | 56 |
| GH1 | CI runs of a branch and main; why a run failed; rerun | 57, 58 |
| GH2 | Push the reviewed branch and main | 58 |
| GH3 | The repository's own CI workflow | Out of scope as a capability: Arthur's `.github/workflows/ci.yml` exists; the github plugin watches it through `ci.workflow` (59) |
| M1 | Health | 60 |
| M2 | Stats | 61; 110 |
| M3 | The nightly audit | 62 |
| M4 | The weekly retro and when it is due | 63 |
| M5 | Clean old temporary folders | 64 |
| P1 | Give a repository what Arthur reads | 42 |
| P2 | The list of projects every command reaches | 41 |
| P3 | Onboarding of a new repository | 42 |
| P4 | A project names its tracker instance | 41, 44 |
| Y1 | YouTrack: issues, articles, fields, work items, comments, attachments, links, tags, search, moves, sub-articles; delete by the coordinator, never by a job; ids checked; token hidden | 44, 45, 46 |
| Y2 | Rules for a job working on an issue | 46 |
| E1 | Evals of coordinator turns | 67 |
| E2 | The test kit: fake agent, fake host, safety net, temporary folders | 4, 11 |
| E3 | Rules that keep the code small, as a test | 1 |
| E4 | The Conventional Commits hook | 43 (Arthur's own project uses the regex) |
| E5 | One page on what the models read | 10 |

### Session

| Id | Capability | Entry |
| --- | --- | --- |
| S1 | The coordinator as one interactive agent in tmux, started again, waiting for the previous one to exit; attach and stop | 23 |
| S2 | Compaction at 08:00, 13:00, 18:00 | 35 |
| S3 | The fresh start at 23:00 | 36 |
| S4 | `/restart` and `/restart fresh` | 36 |
| S5 | The restart guard | 37 |
| S6 | The LLM probe and the turn-failed notice | 38 |
| S7 | The service and the user manager survive; controllers delegated | 8; delegation 13 |
| S8 | The VPS recipe | 8; `docs/setup.md`, each step with its check, and `arthur setup`, 94; its step after install, `arthur doctor`, 80 |

Session options: `compactAt` 35; `compactOn` and `compactAtPercent` 35 (AR0614); `freshAt`, `freshRetryMinutes` and `freshUntil` 36; `timeZone` 7; `compactWaitSeconds` 35; `exitWaitSeconds`, `restartDelaySeconds` and the tmux session 23 (options of `orchestration`); no restart, stop or fresh start while jobs run, a rule in 23 and 36; `restartGuard` 37; `probeLlm` 38; the coordinator's model 26; the session's files in `.arthur/session/`: the handoff 35, the rest 36.

### Telegram

| Id | Capability | Entry |
| --- | --- | --- |
| T1 | The bridge: polling, one chat, old messages dropped, turns, replies, polling failures | 47 |
| T2 | Sending: retry, outbox, refused slices, quiet hours, long text | 47, 48 |
| T3 | Media in | 49 |
| T4 | Media out, `send` | 49 |
| T5 | The start notice and the command menu | 38, 50 |
| T6 | `/jobs` | 15 |
| T7 | `/board` | 18 |
| T8 | `/projects` | 41 |
| T9 | `/findings`, `/task` | 18 |
| T10 | `/plan` | 28 |
| T11 | `/retro` | 63 |
| T12 | `/health` | 60 |
| T13 | `/steer` | 15 |
| T14 | `/stopall` | 15; the hand-back cancel 55 |
| T15 | `/restart`, `/restart fresh` | 36 |

### Schedule, deploy, state

| Id | Capability | Entry |
| --- | --- | --- |
| C1 | Schedule entries, the sweep, the `schedule` command | 39, 40 |
| C2 | The recurring entries (morning report, retro, audit) and their day rules | 40, 62, 63, 65 |
| C3 | The schedule's run state outside Git | 39 |
| C4 | The deploy units | 8 (service), 13 (delegation), 35 and 36 (the session's times, run by `arthur run`), 64 (cleanup) |
| C5 | Audit and retro reports | 62, 63 |
| C6 | Planning documents for Arthur | Out of scope: they are this repository's `spec/` |
| C7 | The eval scenarios | 68 |
| C8 | Runtime state | `.arthur/`: 8, each plugin its own folder (4) |
| C9 | Secrets only in `.env`, the variables listed | 3 |
| C10 | What a job can reach, and where protection ends | 8 (the threat model in `docs/deploy.md`) |

### Commands

| Command of the harness Arthur replaces | Arthur | Entry |
| --- | --- | --- |
| spawn (worker) | `arthur spawn` | 9 |
| spawn a review | kind `review` | 52 |
| spawn an audit, a retro | kinds `audit`, `retro` | 62, 63 |
| spawn a plan, a plan review | kinds `plan`, `plan-review` | 28 |
| spawn an onboarding | kind `onboarding` | 42 |
| continue | `arthur continue` | 14 |
| steer | `arthur steer` | 14 |
| jobs | `arthur jobs` | 15 |
| stop | `arthur stop` | 14 |
| prune | `arthur prune` | 15 |
| ticket (digest, all, new, status, after) | `arthur ticket` | 17, 18 |
| ticket file | `arthur ticket file`, by kind | 52, 62, 63, 28 |
| ticket status planned with autopilot | `arthur ticket status --autopilot` | 29 |
| merge | `arthur merge` | 54, 59 |
| review-needed | `arthur review-needed` | 53 |
| changelog | `arthur changelog` | 56 |
| ci | `arthur ci` | 58 |
| schedule | `arthur schedule` | 40 |
| roles | `arthur roles` | 10 |
| stats | `arthur stats`, `arthur stats tickets` | 61; 110, 111 |
| retro-due | `arthur retro-due` | 63 |
| health | `arthur health` | 60 |
| send | `arthur send` | 49 |
| eval | `arthur eval` | 67 |
| init | `arthur init` | 42 |
| youtrack | `arthur youtrack` | 44, 45, 46 |

### Settings

| Setting of the harness Arthur replaces | Arthur | Entry |
| --- | --- | --- |
| Telegram bot token and chat | `telegram` `bots` | 47 |
| Model and thinking per role, quick model | `orchestration` `coordinator`, `roles` | 26 |
| Job timeout and budget | `core.jobs` | 2, 12 |
| Audit budget | `manage` `audit.budgetUsd` | 62 |
| Plan budget | `orchestration` `plan` | 28 |
| Autopilot budget and cap | `orchestration` `autopilot` | 29 |
| Joint CPU and memory of jobs | `core.jobs.cpu`, `core.jobs.memory` | 13 |
| Node version per project | `nvm`, the project's `.nvmrc` | 84 |
| GitHub token | `github` `instances` | 57 |
| YouTrack URL and token per server | `youtrack` `instances` | 44 |
| The wrapper's and guards' own switches | core internals | 11, 19, 20 |
| The coordinator marker, the fresh-start marker, the test tmux socket | `orchestration`, `session` | 23, 36 |
| The eval's stub switches | `develop` | 67 |
| Test seams (process table, job slice, Bot API URL) | kept as test seams | 13, 15, 47 |

### Gaps the inventory found, and their entries

| Id | Gap | Entry |
| --- | --- | --- |
| G1 | The coordinator's conversation lifecycle | 35 to 38 |
| G2 | Worktree guard | 20 |
| G3 | Phone commands without the model, the menu | 6, 50 |
| G4 | Time zone and quiet hours | 3, 7 |
| G5 | Planning of large tickets | 28 |
| G6 | Which days the audit and retro run | 40, 62, 63 |
| G7 | Dead jobs; the joint limit | 13, 15 |
| G8 | A project's own vision and criteria | 10, 41 |
| G9 | A doc per command | 6 |
| G10 | Commit rules per project | 43 |
| G11 | English only, English keys | 17 (the board reads English keys; no old ticket is rewritten, the board starts empty) |
| G12 | The predecessor's history of tickets and reports | Out of scope: it is not carried over (vision) |
| G13 | Per-project prefixes; renumbering | 41; renumbering out of scope, the board starts empty |
