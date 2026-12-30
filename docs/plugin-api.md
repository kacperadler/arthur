# The plugin API

What a plugin may use of the core, frozen by roadmap entry 51 (AR0228) as the plugins built by then use it, schedule, youtrack and telegram among them. From here a change to anything below, a host member, a type, what a module of `@arthur/core` exports, a core event's fields or a provided name's shape, is a decision recorded in the ticket that makes it.

`test/plugin-api.test.ts` holds this page to the code: each module in `packages/core/package.json`'s `exports` has a section below whose `Exports:` line names exactly what the module exports, and the host a plugin gets has exactly the members of "The host". A plugin imports `@arthur/core` through these modules only, never another plugin (`test/structure.test.ts`).

## A plugin

A plugin package exports a function from its options to a `Plugin`, which the config's `plugins` list holds:

```ts
import type { Plugin } from "@arthur/core/plugin";
import { checkOptions } from "./schedule-options.ts";

export function schedule(options: ScheduleOptions = {}): Plugin {
	return { name: "schedule", module: import.meta.url, options, check: checkOptions, setup(host) { /* register */ }, start() { /* timers */ }, stop() { /* end them */ } };
}
```

| Key | What it is |
| --- | --- |
| `name` | Lowercase letters, digits and dashes, a letter first, as a command's name; one plugin per name in a load. |
| `module` | Its own module's `import.meta.url`: `host.code` then holds the package folder around it, and `host.package` is that folder. |
| `options` | As written in the config. `enabled: false` means the host neither loads the plugin nor reads its env variables. |
| `requires` | The plugins it needs: each must be in the list and enabled, and its `setup` runs first. |
| `after` | The plugins whose `setup` runs first when they are loaded; one missing or disabled is no refusal. |
| `check(options, core)` | Its own options, `enabled` left out, and the core's as loaded; it returns `{ path, problem }` for each wrong one, and every problem refuses the start. |
| `doctor(options, core)` | Its requirements read from the same, without its setup or its env values, so `arthur doctor` and `arthur setup` check them while the load refuses. |
| `piece(value, options)` | Its check of one project's piece, the value its `<name>.project(...)` helper made in that project's file, with its own options (`enabled` left out): a problem, or undefined. Having it declares the piece. Below, "Project pieces". |
| `setup(host)` | Registers: commands, kinds, roles, checks, provided names, subscriptions. A `host.jobs.spawn` before every plugin's `setup` has run throws `<plugin>: spawn during setup; start jobs from start() or later`. |
| `start()` | Long-lived work (a poll, a timer); called only by `arthur run`, in setup order. |
| `stop()` | Ends it; called by `arthur run` on SIGTERM, in reverse order. |

## The host

What `setup` gets, one host per plugin. `@arthur/core/testing`'s `fakeHost` gives a plugin's tests the same members.

| Member | What it is |
| --- | --- |
| `name` | The plugin's name. |
| `options` | Its options as written, `enabled` left out. |
| `env` | Its own `...Env` variables that are set, by variable name. A value never goes into an error or a log line. |
| `secrets` | The values, never the names, of 8 characters or more, of every variable of the env file, a disabled plugin's and one no plugin reads included, of every enabled plugin's `...Env` variable set in the shell and of `CLAUDE_CODE_OAUTH_TOKEN` set there, for redacting a text that may carry one (above, "Changes since entry 51"). Inside a job, which reads no env file, the shell's alone. |
| `folder` | `<home>/<plugin>/`, created before `setup`; no other plugin reads or writes it. Inside a job's sandbox it cannot be read (AR0590): a file of it that a `setup` or an in-job command reads there must count as none when the read fails. |
| `agent` | `core.agent.command`, the agent a plugin starts outside a job (the coordinator). |
| `job` | Inside a job (`arthur help --help`), `{ id, project }`: the job's id and the project its record in the home names, `""` for a record this home does not hold; undefined outside a job (`arthur run`, the coordinator). The projects plugin then serves that project alone. |
| `sandbox(folder, cache, note)` | For branch code a plugin runs outside a job (delivery's checks on main): a function from a shell command to the command and arguments that run it by `sh -c` in a sandbox writing only in the checkout `folder` (each entry there is, but `.git`, Arthur's home, `arthur.config.ts` and the env file; of `.git` its `objects`, `refs`, `logs` and `index`, never its `config`, `hooks` or `info`; `arthur merge --help`, "Checks on main"), the folder `cache`, made if missing, where the package managers' caches go (`npm_config_cache`, `BUN_INSTALL_CACHE_DIR`, `XDG_CACHE_HOME`, `PNPM_HOME` and `COMPOSER_CACHE_DIR` point into it; the plugin's own, which it removes when done; on Linux `PLAYWRIGHT_BROWSERS_PATH`, unless Arthur's environment sets one, points at the browsers Playwright installed for Arthur's user, read-only), the temporary folder and `/dev`, reading every file but the env file, `~/.ssh` and Git's and `gh`'s stored credentials, and no other process's environment (`arthur spawn --help`, "The sandbox"). Where it cannot be set up, `note` gets one line, `no sandbox: <why>; each step writes wherever Arthur's user can`, and the command runs bare, its caches in `cache` still (above, "Changes since entry 51"). |
| `code` | The package folders this load runs: the core's, then each enabled plugin's around its `module`. |
| `package` | This plugin's own package folder, when it names its `module`. |
| `events.on(name, fn)` | Subscribes `fn` to the events named `name`, in this process and, under `arthur run`, those another process appended to the log. |
| `events.emit(name, data)` | Appends the event, named by this plugin, to `<home>/events.jsonl`, then delivers it; returns it as logged (`Event`). |
| `events.read(fromSeq)` | The logged events from sequence number `fromSeq` on, oldest first. |
| `provide(name, fn)` | Answers `name` for the other plugins ("Provided names"). Several plugins may provide one name. |
| `call(name, ...args)` | The one provider's answer; refused when none or several provide it. |
| `collect(name, ...args)` | Every provider's answer, in setup order; none is an empty list. |
| `collectEach(name, ...args)` | The same, each as an `Answer` with its plugin, a provider that throws costing its own answer only (`error`). |
| `commands.register(command)` | A `Command`, run as `arthur <name>`, and with `phone` also as `/name text` on a channel. Two plugins registering one name is refused. |
| `commands.route(text, from?)` | A channel's `/name text`: the phone command's reply, or one line naming the unknown command or the error. `from` is a `PhoneFrom`; its `project` is the host's own, a channel's dropped. |
| `commands.phone()` | The phone commands, `{ name, about }` each, for a channel's menu. |
| `commands.docs()` | Every registered command, the core's and each plugin's, `{ name, doc }` each by name, `doc` the URL of the page `arthur <name> --help` prints (above, "Changes since entry 51"). |
| `jobs.registerKind(kind)` | A `Kind` this plugin owns. |
| `jobs.registerRole(role)` | A `Role` whose prompt this plugin ships; its kinds name it. |
| `jobs.registerExtension(url)` | An OMP extension, its module's `file:` URL, that each job's agent loads with `-e` after the core's own, in the order registered (above, "Changes since entry 51"). |
| `jobs.beforeSpawn(check)` | A `SpawnCheck` asked before any record exists; a reason refuses the spawn; a returned function runs once nothing of the core may refuse it here: a spawn's prepares ran, a continue's did and nothing started yet (above, "Changes since entry 51"). |
| `jobs.prepare(fn)` | A `Prepare` run after the worktree and record exist, before the agent starts, here, acting on another machine through `jobs.run`; a throw removes both and refuses the spawn. The variables it returns go into the job's environment only and reach the prepares after it; `arthur continue` runs it again with `continued` true. |
| `jobs.cleanup(fn)` | `fn(job)` run inside `jobs.prune` and `arthur prune`, after every check that keeps everything, right before the job's worktree goes, here or before `arthur remote-job prune` there; `job` is `{ id, kind, project, task, state, reason, branch, worktree, machine }`, `machine` `local` when the record names none. One hook at a time, in setup order, 2 minutes each; a throw, a rejection or the limit is one core `notice` and never keeps the worktree; a returned text, or a promise of one, joins the job's prune line as `<plugin>: <text>`. It runs again on every later prune of the job (`arthur prune --help`; above, "Changes since entry 51"). |
| `jobs.registerMachine(machine)` | A `Machine` jobs run on over SSH; `local` is the core's. |
| `jobs.run(machine, argv, limitSeconds?, input?)` | One command on a registered machine, `input` on its stdin; resolves to a `Ran`. |
| `jobs.machines()` | The names of the registered machines. |
| `jobs.home(machine)` | Arthur's home folder on a registered machine, the core's own on `local`; refused for a name no plugin registers (above, "Changes since entry 51"). |
| `jobs.slice` | The name of the jobs' systemd slice without `.slice`: `arthur-jobs`, or the one `ARTHUR_JOB_SLICE` names (`arthur spawn --help`); the test kit's own (`jobSlice`) under `fakeHost`, which the kit also sets as `ARTHUR_JOB_SLICE` (above, "Changes since entry 51"). |
| `jobs.defaultBudgetUsd` | The core's `jobs.budgetUsd` after the config: the budget a spawn gets when neither it nor its kind names one (below, "Changes since entry 51"). |
| `jobs.spawn(request)` | A job from a `SpawnRequest`; resolves to `Started` once its wrapper started. |
| `jobs.continue(id, instruction, budgetUsd?)` | `arthur continue` of an ended job with a branch, `budgetUsd` replacing its budget, through every `beforeSpawn` and `prepare` as at the CLI; resolves to why its wrapper did not start, undefined once it started (above, "Changes since entry 51"). |
| `jobs.block(id, reason, stop?)` | Holds a job in a run `blocked` on `dependency: <reason>` until its run ends; with `stop`, on `user: <reason>`, and stops the run, resolving once it is over. Refused for an empty reason and a job not in a run. |
| `jobs.list()` | Every project's `JobRecord`, in any state, the newest spawn first. |
| `jobs.running()` | The ids of the jobs in a run: working, idle, or held. |
| `jobs.prune(ids)` | `arthur prune <id>...` of those jobs, one after another: each ended one's worktree, branch and record freed as far as Git and `jobs.keep` allow, after the `jobs.cleanup` hooks; a promise of one line `<id>: <what was done>` each; any id that names no job rejects them all before anything is removed (above, "Changes since entry 51"). |
| `jobs.result(id)` | Job `id`'s final message, empty while it runs or when it wrote none. |
| `jobs.log(id, lines)` | The last `lines` lines of job `id`'s log, a list, the oldest first: every line when it has fewer, none before it wrote one or for `lines` of 0 or less. `id` is the full or the short id; one that names no job is refused, `<id>: no such job in <home>/jobs`. A job on another machine gives its log as last copied from there (below, "Changes since entry 51"). |
| `jobs.file(id, job)` | `arthur ticket file [<id>] <job>`: the finished job filed by its kind's `file`, in ticket `id`'s folder, or, `id` undefined, where the kind keeps a job of no ticket; the path written (above, "Changes since entry 51"). |
| `jobs.prompt(role, project?)` | The prompt a role's job gets in a project, `{ prompt, warnings }`. |
| `jobs.vision(project?, checkout?)` | A project's vision, `{ project, path, text?, problem? }`; read in `checkout`, a folder holding a copy of the project's repository, when given (above, "Changes since entry 51"). |
| `jobs.criteria()` | The names of the criteria files the registered roles read, each once. |
| `board.projects()` | The checked project list, from the plugin that provides `projects`; the first is the main one. |
| `board.list(project?)` | A project's tickets (`Ticket`), in the order they were created; the main one when left out. |
| `board.get(id)` | A ticket by its full id, its prefix naming the project; undefined when none has it. |
| `board.create(title, project?)` | A new ticket in planning, its `ticket.md` from the template; emits `ticket-created`, named by this plugin. |
| `board.move(id, to)` | Moves a ticket as the board's transitions allow; emits `ticket-moved`, named by this plugin. |
| `board.digest(project?, checkout?)` | Every open ticket, the 10 newest merged, and one line counting the rest; the board in `checkout`, a folder holding a copy of the project's repository, when given (above, "Changes since entry 51"). |
| `board.full(project?, kind?)` | Every ticket; with `kind`, every ticket of that Kind (above, "Changes since entry 51"). |
| `board.kinds` | The kinds a ticket's `- Kind:` line may name, the ticket template's. |
| `clock.timeZone` | `core.timeZone`: one clock for every plugin, in that time zone with `core.quietHours`. |
| `clock.now()` | Now, a `Date`. |
| `clock.local(at?)` | A `LocalTime`: the wall clock's `date`, `time` and `day` in the time zone. |
| `clock.isQuiet(at?)` | Within `core.quietHours`, across midnight when `from` is the later time; never without them. |
| `clock.next(time, days?)` | The first `"HH:MM"` slot strictly after now, only on `days` (`Day`s) when given. |

Removed by entry 51, since no plugin used them: `jobs.unblock(id)` (a hold now ends with its run, or with `stop`), and `board.after(id, ids)`, which only `arthur ticket after` sets.

### Changes since entry 51

Each decided in the ticket that made it.

- AR0235 (roadmap 52, the owner on 2026-10-20): `Kind.verdicts`, the lines a finished run's final message may end on, exactly; a run whose last line is none of them ends `failed: no verdict: the last line of its final message is not <a> or <b> alone` in its record, `arthur jobs` and `job-ended`, instead of `finished`. A list of lines, not a function: the wrapper that writes the state runs apart from the plugins, on another machine too, so the kind's judgement goes into the record (`verdicts`) at the spawn. Delivery's `review` uses `["PASS", "FAIL"]`.
- AR0235 (roadmap 52, the owner on 2026-10-20): `SpawnRequest.fetch`, the hex id of a commit of the project's repository besides HEAD that the job needs on its machine (a review's branch tip); on another machine it is pushed to `refs/arthur/fetch` with the base when the repository there lacks it. One that is no commit here refuses the spawn: `fetch: "<value>" is no commit of <repository>; give its hex id`.
- AR0237 (roadmap 53, which names it; approved with the roadmap): `jobs.registerExtension(url)`, an OMP extension each job's agent loads with `-e`, after the core's env guard, worktree guard and steer extension, in the order the plugins registered theirs. The spawn keeps them in the record as `extensions`, each a path from the core's `src/`, which the wrapper resolves where it runs: the wrapper runs apart from the plugins, on another machine too, whose Arthur is a checkout of the same commit (docs/deploy.md). A URL that is not `file:`, or names no file, is refused at registration: `extension <url>: expected the file: URL of a module that exists, as new URL("./<file>.ts", import.meta.url) gives`. Delivery's job checks use it (`arthur review-needed --help`).
- AR0241 (F1 of AR0239, the owner on 2026-10-21): the provided name `projects.install`, by projects, asked by delivery's `arthur merge`: `{ project, commit }`, a project's name and a commit of its repository, to the command that installs it there, the one a new worktree of that commit gets (its `install`, else its one known lockfile's frozen install), `""` for none; two known lockfiles and no `install`, or a project not in the list, throw. The merge runs it on main in place of its own lockfile table, which went.
- AR0242 (F2 of AR0239, the owner on 2026-10-21): the provided name `nvm.path`, by nvm, asked by delivery's `arthur merge`: `{ root }`, a project's checkout on this machine, to the PATH a worktree of it here gets, the bin of the Node its `.nvmrc` names (`nvm which`) before the PATH as it is, `""` without `.nvmrc`; each refusal of nvm's prepare throws, `machine local` in it. The merge asks it before its steps on main and again before the reinstall after a reset, and runs them with that PATH; without a provider, on the PATH as it is.
- AR0246 (roadmap 58, which names the pushes; built with AR0238): the provided name `github.push`, `{ project, branch }` to a promise of one line, which delivery asks with `collect` after a review's `PASS` and after `arthur merge` went in, so a load without github pushes nothing and delivery never imports github. No host member changed. The github plugin's `ci-finished` gained `attempt` (GitHub's `run_attempt`), told once per `<run id>/<attempt>`, and its new event `pull-request-review`; both wake the coordinator through `coordinator-message` when its `wakeOn` names them.
- AR0247 (roadmap 55, which names the hand-back's continue; the ticket's Done means allow a new member recorded here): `jobs.continue(id, instruction, budgetUsd?)`, the runner's `arthur continue` given to plugins, without `--ignore-restart`, which stays the CLI's: the same refusals, a `beforeSpawn` reason as `refused by <plugin>: <reason>`, so `maxAgents` holds for it. Delivery continues a worker with a FAIL review's findings (`arthur review --help`, "Hand-back"). The test kit's `FakeHost.continue`, which did the same for a test, is gone: a test calls `host.jobs.continue`.
- AR0253 (roadmap 59, which names CI "asked of github through `call`"): the provided names `github.ci` and `github.cancel`, by github, asked by delivery's `arthur merge --auto` and its CI waits. `github.ci`: `{ project, branch }` to a promise of the run that built the branch as `arthur ci` finds it, `{ id, attempt, sha, branch, status, conclusion, url, startedAt, below }` (`startedAt` GitHub's `run_started_at`, else `created_at`; `below` the commits from the tip to the one it ran on), undefined for none; a project without `ci.workflow`, a branch not in its checkout, and GitHub's refusal reject. `github.cancel`: `{ project, run }` to a promise of one line once GitHub took the cancel; its refusal rejects. Asked with `call`, so a load without github refuses `--auto` unless `--no-ci`, and delivery never imports github. No host member changed; delivery now has a `stop`.
- AR0254 (roadmap 64, which runs the core's prune on a schedule; the ticket's Done means allow a new member recorded here): `jobs.prune(ids)`, the runner's `arthur prune <id>...` given to plugins, its lines and refusals the CLI's; `--all` stays the CLI's, so a plugin names each job it frees. Manage's daily prune of `prune.keepJobsDays` uses it (docs/manage.md in its package).
- AR0261 (roadmap 62, which files an audit with `arthur ticket file`, by kind, in `spec/quality/`; the ticket's Done means allow a host change recorded here): `arthur ticket file <job>` and `jobs.file(undefined, job)` file a finished job whose task names no ticket by its kind's `file`, which then gets `Filing.ticket` undefined; a job whose task names a ticket is refused without it (`<job>'s task names <ids>; file it in its ticket: arthur ticket file <id> <job>`). `Filing.root`, the project's folder, replaces `Filing.ticket.root`, so a filing of no ticket has it too. Manage's `audit` uses it (docs/manage.md in its package); orchestration's and delivery's filers read `root`.
- AR0251 (the ticket's Done means: a test that the hand-back ends on delivery's own refusal and still retries another plugin's): the test kit's `FakeHost.beforeSpawn(check)`, the test as the plugin `test` refusing a spawn (`refused by test: <reason>`), since a check through `host.jobs.beforeSpawn` refuses as the plugin itself. No host member changed.
- AR0262 (roadmap 69, which counts each machine's `home`; the ticket's Done means allow a new member recorded here): `jobs.home(machine)`, the `home` a `Machine` was registered with, `<home>` itself on `local`, which no member gave a plugin; a name no plugin registers is refused as a spawn's `machine` is, `unknown machine <name>; machines: <names>`. The resources plugin reads the free disk of that folder's filesystem there. The provided name `resources.disk`, asked by resources with `collect` at each check of a machine with a disk floor: `(machine)` to an absolute path, or a list of them, on that machine that its jobs write (docker: its data root, entry 70), or a promise of either.
- AR0257 (F1 of AR0253: one wake per CI run end): the provided name `delivery.ciEnded`, by delivery, asked by github's poll with `collect` for each branch of a run that ended, before its own wake: `{ project, branch, below, run }` (`run` as `github.ci` gives it, without `below`), to `true` when a CI wait that `arthur merge --auto` left counts that run and delivery woke the job's owner with its verdict (once per run attempt), else `false`; github leaves a `true` branch out of its wake. Delivery's poll no longer tells a run's end. No host member changed.
- AR0278 (F2 of AR0276; the ticket's Done means allow a new member recorded here): `commands.docs()`, every registered command with its doc page's URL, which no member gave a plugin (`commands.phone()` lists the phone commands only). Develop's `arthur eval` reads them so its stub answers `arthur <command> --help` and `arthur help <command>` with the page the live CLI prints (docs/commands/eval.md in its package).
- AR0279 (F3 of AR0276; its Done means name orchestration's context for a given checkout, which reads the checkout's board and vision): `board.digest(project?, checkout?)` and `jobs.vision(project?, checkout?)`, a project's board and vision read in `checkout`, a folder holding a copy of its repository, where no member read anywhere but the project's own checkout; and the provided name `coordinator.checkoutContext`, by orchestration, asked by develop's `arthur eval` for each run's copy of its fixture at the scenario's hour.
- AR0294 (F1 of AR0279; its Done means name orchestration taking a scenario's context in `coordinator.checkoutContext`): that provided name takes `{ root, at, context }`, `context` `{ <plugin>: <text> }`, the lines each plugin adds in place of its live answer, none for a plugin left out, a name that answers no `coordinator.context` refused; develop's `arthur eval` passes the scenario's `context`. No host member changed.
- AR0353 (F1 of AR0323; its Done means name the field): `Command.inJob`, `true` or absent, any other value refused at registration; inside a job (`ARTHUR_JOB` set) the CLI runs only a command registered with `inJob: true` and refuses the rest before it runs (`arthur help --help`). No host member changed.
- AR0378 (the ticket's Done means: the board shows each ticket's Kind and filters by it): `board.full(project?, kind?)`, every ticket of that Kind when `kind` is given, a kind not in `board.kinds` refused (`unknown kind <kind>; kinds: <kinds>`); `board.kinds`, the kinds of the ticket template (`feat`, `fix`, `security`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `ux`), which orchestration's `/board`, delivery's changelog and findings read. The lines of `board.digest` and `board.full` carry each ticket's Kind after its status.
- AR0380 (its Done means: the repository's own Git config checked against an allowed set before `arthur merge` and a push, which delivery and github make): the module `@arthur/core/git-config`, `configRefusal(root)`, the one check the core's own checkout and push share with those plugins, so the allowed set is kept once. No host member changed.
- AR0340 (F4 of AR0319; its Done means name `host.secrets`): `secrets`, every enabled plugin's set `...Env` values, so a plugin redacts a value of the env file, which Arthur's own environment never holds. The session plugin's notices and orchestration's inbox notice and decision log redact them, besides their own shape rules. The test kit's host gives its own `env` values as `secrets`. Since AR0638, `secrets` is every value of the env file (8 characters or more, a disabled plugin's and one no plugin reads included) and every enabled plugin's shell value, the set the core's own `hide` names, so the decision log, tracked in Git, carries none.
- AR0354 (F2 of AR0323; its Done means name one function in the core): the module `@arthur/core/inside-job`, `insideJob(home)`, the mark of a job that its shell cannot clear under systemd; the CLI's `inJob` gate and the refusals of `decision`, `youtrack`, `plugin new`, `schedule`, `ci --rerun` and `remote-job` ask it in place of `ARTHUR_JOB`. No host member changed.
- AR0373 (AR0311 F14; its Done means: the install of a new worktree and the merge's steps run inside a job scope): `jobs.slice`, the jobs' slice, which no member gave a plugin, so delivery runs each step of `arthur merge` in a transient scope under it (`systemd-run --user --scope --slice=<slice>.slice`) and a test's merge stays out of Arthur's own slice. A prepare's variable `ARTHUR_INSTALL` is a command the job's wrapper runs first, inside the job's scope; the projects plugin's install returns it instead of running through `jobs.run` (`arthur spawn --help`).
- AR0449 (AR0440's Risks and Open questions; its Done means: each check of a merge in a sandbox of its own, through what the core publishes): `sandbox(folder, note)`, the sandbox a job's install runs in, for branch code a plugin runs outside a job, with the core's env file hidden, which no member gave a plugin; delivery runs each step of `arthur merge` in it, inside the step's scope. A prepare's `ARTHUR_INSTALL` now runs in the job's sandbox too (`arthur spawn --help`, "The sandbox"). The test kit's host hides `<root>/env`, its jobs' env file.
- AR0454 (F1 of AR0449; its Done means: the install and each merge step get a cache of their own, in a folder of that job or of that merge, removed after it): `sandbox(folder, cache, note)`, `cache` the folder the package managers' caches of those commands go to, in place of the shared ones every process of Arthur's user reads (`~/.npm`, whose `_npx` a later `npx` runs, `~/.bun/install/cache`, pnpm's, uv's and composer's), which the sandbox no longer lets them write. Delivery's `arthur merge` gives each merge its own in its folder, `<delivery folder>/cache-<random>`, and removes it after the last step. A job's install keeps its caches in its record's `cache` folder.
- AR0518 (its Done means: no env file value in a job's record or log, an error or a channel's message): each value of an enabled plugin's `...Env` variable, from the shell or the env file, 8 characters or more, becomes its variable's name in what `events.emit` logs and delivers, in the task, instruction, reason and text of `jobs.spawn`, `jobs.continue`, `jobs.block` and the core's steer, in the record's prompt with the `prompt` sections, in the reply of `commands.route`, in the caption `channel.send` gets, in the error of a `setup` that throws, and in every text the CLI prints; a job's wrapper names the values of its env file in each file of the record it writes and its events. A plugin that needs a value keeps it from `env`. No host member changed.
- AR0589 (AR-D391, its approved plan): `Plugin.piece(value, options)`, and each project's `pieces` and `folder` in what the projects plugin provides as `projects` (below, "Project pieces").
- AR0593 (AR0589's approved plan, ticket 2): `host.job`, `{ id, project }` inside a job; the projects plugin serves the job's own project alone there, imports no other project's file, and outside a job keeps `<home>/projects/folders` beside `checkouts`, which a job's sandbox reads (`arthur spawn --help`, "The sandbox"). `loadPlugins` takes the job's id in place of a flag.
- AR0590 (AR0589's approved plan, ticket 3): inside a job's sandbox a plugin reads nothing of its `folder` nor of the rest of the home but the job's own record, the records of its project and the projects plugin's lists; `host.jobs.list()` there gives those records alone (`arthur spawn --help`, "The sandbox").
- AR0557 (AR0556's approved plan, Option 2; its Done means: `arthur github pr --help` prints `github-pr.md`): a command's group page, `<doc>-<word>.md` beside its `doc`, which `arthur <command> <word> … --help` prints when it exists and `<word>` is lowercase letters, digits and dashes, else the command's `doc` (`arthur help --help`). A plugin registers nothing more for it. No host member changed.
- AR0392 (F1 of AR0380; its Done means: the keys Git reads by a fixed name passed with `-c` as well): `@arthur/core/git-config`'s `configRefusal(root)` becomes `checkConfig(root)`, `{ refusal, pins }`, the check's line and the `-c` arguments of the git call after it, so the check and those values come from one read of the config. No host member changed.
- AR0528 (roadmap 99, from AR0527's approved plan, AR-D203): every event's `by: { actor, on? }` (below, "Who acted"), `Event.by`; the provided name `actor`; the core's events `command-ran`, `phone-command` and `run-started`, and schedule's `schedule-fired`; `@arthur/core/lock`'s `holds(path)`. No host member changed.
- AR0649 (AR0480's approved plan, ticket 2, roadmap 108; the owner approved it on 2026-11-06, AR-D523): `JobRecord.usage`, the record's new `usage` file, which the wrapper writes after each message beside `cost`: per `<provider>/<model>`, `{ messages, input, output, cacheRead, cacheWrite, cost }`, summed over every run of the job, `{}` when the file is missing or not a JSON object (`arthur spawn --help`, `arthur jobs --help`). A sweep copies it from another machine with the run's other files. The test kit's fake agent takes `usage` (its tokens) and `model` on a message step. No host member changed.
- AR0640 (roadmap 104, the owner's approved AR0128 plan, AR-D514): the export `arthurVersion()`, what `arthur version` prints, `<release> <hash>`, beside `coreVersion()`, the hash alone; the machines plugin names both whole lines in a refusal and compares the hash. A plugin's `package.json` may name the core releases it was built for, `peerDependencies["@arthur/core"]`, which the host reads at load from the package folder around its `module`: a core outside it is one `arthur doctor` line, `core plugin <name>`, that does not stop the start (`arthur doctor --help`). No host member changed.
- AR0644 (AR0604's approved plan, W1; the owner on 2026-11-06, AR-D520): `jobs.cleanup(fn)`, a plugin's hook the core runs inside the prune right before a job's worktree goes, so what the plugin made for the job (the docker plugin's resources, roadmap 71) goes with it; `jobs.keep` stays, asked after the worktree and branch go, which is too late for a job whose branch is kept and cannot be awaited. `jobs.prune(ids)` now returns a promise, since a hook may run commands over SSH that the prune awaits; its refusals reject. Delivery's merge and drop and manage's daily prune await it.
- AR0645 (AR0604's approved plan, W2, Not available directly 2, Option 1; the owner on 2026-11-06, AR-D520): the provided name `machines.labels`, by machines, `(machine)` to that machine's labels, which no member gave a plugin: `host.jobs.machines()` names machines only, and `local`'s `tools` live in the machines plugin's options. The docker plugin asks it for `tools: docker`, so without the machines plugin it acts on no machine. No host member changed.
- AR0691 (the owner on 2026-11-11, AR-D639): the provided name `delivery.merging`, by delivery, asked by session with `collect` before each restart it makes or is asked for: `()` to `{ project, job }` of each merge in a run, a project whose `merge.lock` names a live process (`job` the one its `merging` names, `""` before the merge wrote it), so no restart ends a merge between its first look at main and its `spec:` commit, its checks on main included; the lock goes before the merge's push and its prune, which a restart may still end; a lock its process left names none. No host member changed.
- AR0651 (AR0480's approved plan, ticket 4, roadmap 110; the owner approved it on 2026-11-06, AR-D523): the provided name `stats.tickets`, by stats, asked by manage with `collect` for the `### Stats` section of an audit's and a retro's prompt: `(project, since?)` to the merged tickets' report `arthur stats` prints, of the tickets merged at `since` or later; none answering is the stats plugin not loaded, which the section then says. `arthur stats` moved from manage to stats with it. No host member changed.
- AR0653 (AR0480's approved plan, ticket 6, roadmap 112; the owner approved it on 2026-11-06, AR-D523): the provided name `models.windows`, by models, asked by stats with `collect` for `arthur stats windows`: a promise of each usage window of the agent's report with its provider, `durationMs` included, or one line saying why there is none; none answering is the models plugin not loaded, which the command then says. No host member changed.
- AR0714 (F1 of AR0706 and the audit of 2026-11-17; its Done means name the field; the owner approved it on 2026-11-23, AR-D704): `channel.send` takes an optional `instance`, `{ files, caption?, place?, instance? }`, and sends by the bot it names, else by the channel's main bot, so the voice note of a project agent's reply, which orchestration sends with the reply's `place` and `instance`, goes by its chat's bot; and the provided name `actor.chat`, by orchestration, asked by the core's `arthur send` with `collect`: the chat `{ plugin, instance?, place }` of the project agent whose session the process runs in, undefined in any other, so `arthur send` there sends to that chat alone (`arthur send --help`). No host member changed.
- AR0716 (its Done means: an eval scenario for a project agent, which checks its after-restart steps land in its own folder): the provided name `coordinator.checkoutContext` also takes `agent`, a boolean: `true` answers a project agent's context of the copy, the role `project` of the main project, in place of the coordinator's; anything but a boolean is refused. Develop's `arthur eval` passes it for a scenario with `agent`. No host member changed.
- AR0738 (AR0667's approved plan, T2; the owner approved it on 2026-11-24, AR-D725): the provided name `delivery.commit`, by delivery, asked by projects' `arthur init` with `collectEach` for the files it wrote: `{ project, subject, paths }`, a project's name, a commit subject and paths from its checkout's top, each a file's own path or a `:(glob)` pathspec, to one line, `committed <subject>: <commit>, <n> files` or `nothing to commit: …`, once each changed file they name is committed as `arthur commit-board` commits the board (the merge lock held, the checkout's config asked, hooks off, the project's `commit-msg` script first, no symlink or folder, no file below a folder named as a path; `arthur commit-board --help`); a refusal throws, nothing committed or left staged. None answering is the delivery plugin not loaded, and `arthur init` then commits nothing and says so. No host member changed.
- AR0764 (F1 of AR0759; its Done means name one optional field on `Command`): `Command.loggedWords`, a whole number of 0 or more, or absent, anything else refused at registration: how many of the command's leading words its `command-ran` keeps, every word when absent; dokploy sets 3 (4 until AR0769), so a value typed after `env <app> set` is in no log. No host member changed.
- AR0776 (its Done means: a phone command in a project agent's chat answers for that project, the place read from the one mapping that routes the chat's messages): `PhoneFrom.project`, the project whose agent's chat the place is, which `commands.route` sets from the provided name `chat.project`, by orchestration, asked with `collect` with `{ channel, place, instance }`, dropping any `project` a channel gives; none in any other place. The phone commands that act on a project take it in place of the main one: `/board`, `/task`, `/plan`, `/findings`, `/jobs`, `/log`, `/stats`, `/pyramid`, `/repeats`, `/retro`, and `/restart`, which read the chat itself before.
- AR0786 (its Done means: a spawn another check refuses leaves the decision unused): a `SpawnCheck` may return a function in place of a reason, which lets the spawn go on and runs once every check passed, still under the spawn lock; a throw from it refuses the spawn as a check's does. Orchestration's budget check returns one that marks the decision used, so a spawn or continue a later check refuses (the restart guard, a cap) spends no budget decision. No host member changed.
- AR0811 (its Done means: a spawn or continue that fails after its checks leaves the decision unused; the review of its first branch and the owner's steer of 2026-12-18 placed the spend): a `SpawnCheck`'s returned function runs once every step of the core that may refuse the job here is behind: at a spawn after its worktree, record and prepares, outside the spawn lock, before `job-started`; at a continue after its prepares and the wait for its wrapper, before anything starts (here or on its machine) or its record is written. A spawn or continue that fails before (its worktree refused, its machine out of reach, a prepare that throws) runs none. A throw from it at a spawn removes the worktree and the record, as a prepare's does; at a continue it refuses it, the record as it was. No host member changed.
- AR0799 (its approved plan, T1; the owner approved it on 2026-12-16, AR-D848): the provided name `channel.alert`, by discord, for the disk watch and the watchdog of the same plan: a text sent at once to the owner's main channel, with no outbox file and no event, which silent mode never holds; a promise that rejects with why it was not sent. No host member changed.
- AR0799 (its approved plan, T2; the owner approved it on 2026-12-16, AR-D848): the provided name `disk.reclaim`, by manage, for any plugin that must free disk space now: `()` to one line, `removed <n> temporary folders of Arthur's from <folder>`, after manage's daily removal of Arthur's temporary folders ran at once, with `prune.keepJobsDays` or without it (docs/manage.md in its package, "The daily prune"). No host member changed.
- AR0799 (its approved plan, T4; the owner approved it on 2026-12-16, AR-D848): the provided name `messages.stuck`, by orchestration and discord, which the core (`/jobs`), session (`/restart`) and orchestration's watchdog ask with `collectEach`: lines of what of the owner's messages and Arthur's replies is stuck. No host member changed.
- AR0788 (its Done means: a review's budget is the core default for a small diff and grows with the branch's diff): `jobs.defaultBudgetUsd`, the core's `jobs.budgetUsd` after the config, which no member gave a plugin: a plugin that grows a budget from the default needs the floor it grows from. Delivery's `arthur review` and the hand-back's next review spawn with a budget grown from it by the branch's changed lines (`arthur review --help`, "The budget").
- AR0816 (AR0815's approved plan, T1; the owner approved it on 2026-12-18, AR-D873): the provided name `listen.transcribe` takes an optional second argument, `{ words?, language? }`: `words: true` gives a segment per word (whisper-cli's `-ml 1 -sow`), `language` the language spoken in place of listen's option, checked as that option is; anything else rejects naming it before the file joins the queue. A call without it runs whisper-cli as before, so video and `arthur transcribe` are unchanged. No host member changed.
- AR0826 (F1 of AR0818; the owner approved it on 2026-12-19, AR-D883): the provided name `speak.say` takes an optional second argument, `{ language? }`, `pl` or `en`: the voice of that language speaks the text, in place of the one speak guesses from its letters and words; anything else rejects naming it before the text joins the queue. A call without it guesses as before, so orchestration's reply to a voice note and `arthur say` are unchanged; `arthur reel voice` passes its spec's `language`. No host member changed.
- AR0855 (its Done means: the variable's name in place of the long-lived Claude token in every log, event and channel message Arthur writes): `secrets` also holds the value of `CLAUDE_CODE_OAUTH_TOKEN` set in the shell of Arthur's process, and `events.emit` names it in what it logs and delivers, as an env file value. No host member changed.
- AR0838 (AR0837's approved plan, T1; the owner approved it on 2026-12-21, AR-D896): the second argument of the provided name `speak.say` is now `{ language?, engine? }`: `engine` `piper` (the default) or `chatterbox`, speak's second engine, off without speak's `chatterbox` option; anything else rejects naming it before the text joins the queue, and `chatterbox` without the option, or with its python, clip or `systemd-run` missing, rejects before anything runs. A call without it is spoken by Piper as before, so orchestration's reply to a voice note, `arthur say` and `arthur reel voice` are unchanged. No host member changed.
- AR0856 (its Scope names the fake omp keeping a `message` `before_agent_start` returns): the test kit's fake agent keeps its conversation as omp's session entries, which `--continue` goes on from, gives extensions `ctx.sessionManager.getBranch()`, keeps each returned `message` and calls their `context` handlers before each `message` step; `AgentStep` gains `{ compaction: true }` and, on `prompt`, `cancelled` and `compacts`. No host member changed, and `coordinator.context` answers what it did.
- AR0850 (roadmap 117; its Done means: a spawn from a role agent's session wakes that agent, tested with the fake host): `coordinator-message` takes an optional `job`, a job id, and orchestration queues it for the session that owns that job; delivery names it in each of its messages. The test kit's host stamps each event's `by` as the real host does, from what the plugin under test or the test provides as `actor`, else the terminal's user; before, it asked no `actor`. No host member changed.
- AR0851 (roadmap 118; its Done means: `agent-told` in the activity plugin's logged events): `agent-told` takes `hop` and `chain`, its `to` may be a role agent, and each `arthur agent tell` also emits a `notice` to the chat of the session told. No host member changed.
- AR0881 (its Scope: the pre-approved budget that holds for a ticket, given to delivery through the host): the provided name `ticket.preApproved`, by orchestration, which delivery's hand-back asks with `collect`. No host member changed.
- AR0746 (its Done means 2: resources emits an event with its room message): the event `room-back`, `{ machine }`, on which delivery's hand-back tries its kept steps again. No host member changed.
- AR0882 (its Done means: a command without `--project` from an agent's eval tool acts on the agent's project): the provided name `actor.project`, by orchestration, asked by the core's CLI with `collect` when neither `--project` nor `ARTHUR_PROJECT` names a project: the project of the agent this command runs for, or undefined. No host member changed.
- AR0883 (its Scope: what resources and orchestration provide so delivery knows a refusal that no wait lifts): the provided name `refusal.lasting`, by resources and orchestration, which delivery's hand-back asks with `collect`. No host member changed.
- AR0888 (its Done means: a schedule entry's message wakes the project's agent or the role agent it names): `coordinator-message` takes an optional `agent`, a role agent's name beside its `project`, and orchestration queues it for that role agent, for the project's lead when the project has no such agent; a `job` it names still goes first, to the job's owner. Schedule names both from its entry, and the project of a job that did not start; its `arthur schedule add` asks `orchestration.sessions` with `collect` which agents there are. No host member changed.
- AR0890 (its Done means: one helper in the test kit gives a test its own copy of a template repository, made once per test process): the test kit's `gitRepository(files?, path?, setup?)`, which a test uses in place of its own `git init`, `add` and `commit`. No host member changed.
- AR0895 (its Done means: the four general additions of the approved AR0894 plan, T1; the owner approved it on 2026-12-30, AR-D987, AR-D988): a plugin's `name` may hold digits, as a command's does, and so may the name `arthur plugin new` takes and the one `schedule.register` is given; `jobs.log(id, lines)`, a job's last lines, which no member gave a plugin (`jobs.result` gives only the final message); the provided name `command.refuse`, asked by the core's CLI with `collect` before a command runs, so a plugin may refuse a command in the process it runs in; and an unknown command is one line on stderr, `arthur: unknown command <name>; arthur help lists the commands` (`arthur help --help`).

### Project pieces

Each project has a folder of its own with its `project.config.ts` (`arthur projects --help`, "A project's file"): a list of pieces, each made by a plugin's helper, `<plugin>.project(value)`, which only returns `{ <plugin name>: value }`; accounts and tokens stay in the plugin's own options in `arthur.config.ts`. A plugin with something per project:

- exports the helper beside its function: `dokploy.project = (piece: DokployPiece) => ({ dokploy: piece })`, the key its own `name`;
- declares `piece(value, options)`, its check of one project's piece. Before that plugin's `setup` the host runs it on every project's `pieces[<name>]` it gets from `collect("projects")`, and a problem refuses the load naming the project and the helper: `plugin dokploy: setup failed: project shop: dokploy.project(...): <problem>`. So a plugin with `piece` sets up after `projects` (`requires` or `after`), and its setup never sees a malformed piece. The test kit's fake host runs it the same way in `setup(plugin)`;
- reads its piece in its setup, or later, from the projects it collects: `project.pieces.dokploy`. No plugin imports another, and the projects plugin checks none but its own, `projects.project(...)`.

A piece that no loaded plugin with `piece` reads, a disabled plugin's or a key written by hand, is a line of `arthur doctor`, never critical (`arthur doctor --help`): inside a job a plugin whose variable is unset is not loaded, and its pieces must not break the job's commands, so its pieces are not checked there.

## Types

The types a plugin meets through the host, published by `@arthur/core/plugin`:

| Type | What it is |
| --- | --- |
| `Options` | A plugin's options, a read-only record. |
| `OptionProblem` | `{ path, problem }`: one wrong option, its path from the plugin's options (`instances[1].url`). |
| `Requirement` | `{ name, check(), costs, fix, critical? }`: one thing a plugin needs (`arthur doctor`); `check` answers `ok`, `ok (<detail>)` or `missing: <reason>`. |
| `Provider` | What `provide` takes: any function. |
| `Answer` | `{ plugin, value }` or `{ plugin, error }`: one answer of `collectEach`. |
| `Event` | `{ seq, time, plugin, by?, name, data }`: an event as logged; `by` is who acted (below, "Who acted"), absent on a line from before AR0528. |
| `Command` | `{ name, doc, run, phone?, inJob?, loggedWords? }`: `doc` the URL of the page `arthur <name> --help` prints, and beside it `<doc>-<word>.md`, a group's page, the one `arthur <name> <word> --help` prints; `run(input)` writes its output and returns the exit code, `phone: { about, reply(text, from) }`, `inJob: true` when it runs inside a job too, `loggedWords` how many leading words its `command-ran` keeps, all when absent (above, "Changes since entry 51"). |
| `CommandInput` | `{ args, project }`: what `run` gets; `project` is `--project`, undefined for the main one. |
| `PhoneFrom` | `{ channel?, place?, instance?, project? }`: where a phone command came from, its channel's plugin, the place in it, and the named bot; `project`, set by the host, the project whose agent's chat that place is (orchestration's `chat.project`), none in any other place. |
| `Kind` | `{ name, readOnly, role, budgetUsd?, timeoutMinutes?, resumeOnBudget?, verdicts?, file? }`: a kind of job; `verdicts` the lines its final message may end on (above, "Changes since entry 51"); `file(filing)` files a finished one. |
| `Filing` | `{ root, ticket?: { id, path }, job: { id, kind, base, result } }`: what a kind's `file` gets; `root` the project's folder, `ticket` undefined for a job of no ticket (above, "Changes since entry 51"). |
| `Role` | `{ name, file, criteria }`: a role, its file a URL the plugin ships, the criteria files it reads by name. |
| `SpawnRequest` | `{ task, kind?, project?, model?, thinking?, timeoutMinutes?, budgetUsd?, machine?, requires?, ignoreRestart?, fetch? }`; `fetch` a commit the job needs on its machine (above). |
| `Spawn` | A spawn as `beforeSpawn` checks it: `task`, `kind`, `project`, `model`, `modelWhy?`, `thinking`, `quick`, `timeoutMinutes`, `budgetUsd`, `free`, `tickets`, `machine`, `ignoreRestart`. |
| `SpawnCheck` | `(spawn) => reason | undefined | (() => void)`, or a promise of it; the function runs once nothing of the core may refuse the job here (above, "Changes since entry 51"). |
| `Job` | A `Spawn` with its caps, `id`, `root`, `base`, `branch` (undefined for a read-only kind) and `worktree`: what a `Prepare` gets. |
| `Started` | A `Job` with the prompt's `warnings` and `failed`, why its wrapper did not start. |
| `Prepare` | `(job, env, continued) => variables | void`, or a promise of it. |
| `Machine` | `{ name, ssh, home, labels }`. |
| `Requires` | `{ os?, arch?, tools? }`: the labels a job needs. |
| `Ran` | `{ code, stdout, stderr }`: what `jobs.run` resolves to. |
| `JobRecord` | `id`, `kind`, `project`, `state`, `reason`, `hold`, `since`, `branch`, `machine`, `cost`, `budget` (text, as in the record), `usage` (per `<provider>/<model>`, `{ messages, input, output, cacheRead, cacheWrite, cost }`, numbers; above, "Changes since entry 51"), `tickets` and `seconds`. |
| `Project` | `{ name, path, prefix }`. |
| `Ticket` | `{ id, title, status, path, updated, after?, project }`. |
| `Plugin`, `Host` | The two shapes above. |

## Core events

Emitted by the core, named `core` unless said otherwise; `data` holds the fields.

| Event | Fields | When |
| --- | --- | --- |
| `job-started` | `id`, `kind`, `project`, `root`, `branch`, `worktree`, `tickets`, `machine` | A spawn or `arthur continue`, as it starts the job's wrapper. |
| `job-state` | `id`, `project`, `ticket` (the id its task names, or null), `machine`, `from`, `to`, `reason` | A job's state changed: `working`, `idle`, `blocked`, `ended`. |
| `job-ended` | `id`, `kind`, `project`, `state` (`ended` or `blocked`), `reason`, `undelivered?` (the steers it never got) | A run ended. |
| `job-steered` | `id`, `kind`, `text`, `via` (`steer` or `continue`) | `arthur steer` (or `/steer`) queued a correction, or `arthur continue` started a run; a plugin's `host.jobs.steer` or `continue` emits none. |
| `stop-all` | `ids` | `arthur stopall`, before it stops them. |
| `ticket-created` | `id`, `project`, `title`, `status`, `path` | A ticket was created; named by the plugin whose `host.board` created it, else `core`. |
| `ticket-moved` | `id`, `project`, `from`, `to` | A ticket moved; named by the plugin whose `host.board` moved it, else `core` (`arthur ticket`, a worker's start). |
| `ticket-after` | `id`, `project`, `after` | `arthur ticket after` changed what a ticket waits for. |
| `notice` | `text` | Something the owner must know: a machine running jobs without a systemd scope, a critical requirement missing at `arthur run`. |
| `doctor` | `lines` | The requirements missing at `arthur run`'s start, none critical. |
| `command-ran` | `command`, `args`, `project?`, `code` | A command run from a shell, the coordinator's included, after it returned, one refused for its project or by a plugin's `command.refuse` too (`code` 1); never inside a job, nor when `arthur.config.ts` did not load. `args` are its first `loggedWords` words when the command sets it, else all. Logged only: `arthur run` delivers it, the next start that of `run` itself. |
| `phone-command` | `channel`, `place?`, `instance?`, `text` | A channel handed `/name text` to `commands.route`, named by that channel; never inside a job. A command whose event cannot be logged (a full disk) still runs and answers, with one line on stderr naming it and the error. |
| `run-started` | `pid`, `plugins` | `arthur run` started every plugin. |

The events plugins share, which channels and the coordinator keep (`arthur send --help`, "Channels"; `@arthur/core/parts`):

| Event | Fields | Emitted by |
| --- | --- | --- |
| `message-received` | `channel`, `parts` (each `Part`), `place?`, `instance?` | A channel, once per owner's message. |
| `coordinator-message` | `text`, `project?`, `agent?`, `job?` | A plugin with a message for the coordinator (schedule, github); one that names a `job` goes to the session that owns it, else one that names a project with an agent to that agent, or to the role agent of it that `agent` names (`arthur coordinator --help`, "Who owns a job", "Project agents" and "Role agents"). |
| `coordinator-replied` | `text`, `answers` (the event numbers it answers), `channels`, `place?`, `instance?` | Orchestration, after a turn, its `text` the agent's reply and, under it, Arthur's own line of the jobs not ended, `Jobs now: ...` (AR0739; `arthur coordinator --help`, "The coordinator's inbox"), and after it `voice note not sent: <why>` when the reply's voice note could not go (AR0553); a claimed part's `reply`. A project agent's names its chat's channel alone, its place and its bot. |
| `agent-told` | `to`, `from` (sessions: `coordinator`, `agent:<project>`, a role agent's `agent:<project>/<agent>`), `text`, `hop` (1 to 4), `chain` (the senders of the tells that led to it, `from` last) | Orchestration's `arthur agent tell`, from one session to another. |
| `schedule-fired` | `id`, `slot` (ISO time), `late`, `does` (`action`, `job` or `run`) | Schedule, once an entry's slot is claimed, before it runs. |
| `room-back` | `machine` | Resources, with its "has room again" `coordinator-message`, once for each: a machine that refused a spawn or continue for lack of room has it again. |
| `notice` | `text`, `place?`, `channel?`, `instance?` | Any plugin; every channel sends it unless `coordinator.silent` holds it, at its place by the bot `instance` names when `channel` is none or its own, else at its main place. |

### Who acted

Every event carries `by: { actor, on? }`, set by the core as it logs the event (AR0528, roadmap 99). `on` is the event numbers of the messages acted on. `actor` is worked out in this order:

1. Inside a job: `job:<id>`; the job's wrapper stamps its own events so too.
2. A channel's `message-received` or `phone-command`: `user:<channel>[/<instance>]`, the owner on that channel.
3. The first answer `{ actor, on? }` a plugin provides as `actor`: orchestration's `coordinator` in the coordinator's session, `agent:<project>` in a project agent's and `agent:<project>/<agent>` in a role agent's, `on` the messages of its turn in progress. A process is in a session by `ARTHUR_ORCHESTRATION_FOLDER`, which the session's start sets, and without that variable (omp's eval kernel holds only a short list of its own) by a parent process that is the session's agent (`arthur coordinator --help`, "Which session a command runs in").
4. In the process that holds `<home>/run.pid` (`arthur run`): `arthur` for the core's own events, `plugin:<name>` for a plugin's.
5. Else `user:terminal:<OS user>`, someone typing in a shell.

An event whose data has `answers`, a list of event numbers (`coordinator-replied`), is `on` them unless the `actor` answer gives its own.

## Provided names

The names plugins provide and ask for today; who provides, who asks, and what the answer is.

| Name | Provided by | Asked by | The answer |
| --- | --- | --- | --- |
| `projects` | projects | the core (`host.board`, a spawn's checkout, a plugin's `piece`, `arthur doctor`), plugins | The projects, inside a job only the job's own (`host.job`), each with its `folder`, the real path of its project folder, and its `pieces`, every other plugin's piece of its file by plugin name (above, "Project pieces"). |
| `prompt` | commit-rules, delivery, develop, findings, manage, projects, youtrack | the core, `collect` at a spawn | A section of the prompt for `(role, job)`. |
| `doctor` | delivery, discord, docker, machines, marketing-meta, models, nvm, orchestration, projects, telegram, umami | the core (`arthur doctor`) | `Requirement`s that need the plugin's setup. |
| `jobs.place` | machines | the core, each spawn | The machine a job runs on. |
| `jobs.limits` | resources | the core, each spawn | The job's own caps. |
| `jobs.keep` | github, delivery | the core (`arthur prune`) | Whether an ended job's record is kept; asked once its worktree and branch are freed, so a provider also frees what it holds of the job: github deletes its branch on origin, delivery its folder of the job (AR0555). |
| `models.pick` | models | the core, each spawn with a model | `{ model, why, free }` for `(list, machine)`. |
| `roles.model` | orchestration | the core, session (its LLM probe), develop (`arthur eval`) | `{ model, thinking, quick, mcp }` of a role; `mcp` its MCP servers in omp's `mcpServers` shape (AR0234). |
| `message.part` | listen, video | the core (`turnText`) | A `Claim` for a part it handles. |
| `listen.transcribe` | listen | listen (`arthur transcribe`), video (a video's sound track, through `collect`: none answering is the listen plugin not enabled), reels-editor (`arthur reel voice`: the words of a reel's voice, `{ words: true, language }`, through `collect`: none answering is the listen plugin not enabled), any plugin | A promise of `{ seconds, text, segments }` for a file's path, each segment `{ start, end, text }` in seconds; `(path, { words?, language? })`, `words: true` a segment per word and `language` in place of the option (above, "Changes since entry 51"); rejects with why it was not transcribed (`docs/listen.md`). |
| `speak.say` | speak | speak (`arthur say`), orchestration (a reply to a voice note, with `{ language: "en" }`, through `collectEach`: none answering is the speak plugin not enabled), reels-editor (`arthur reel voice`: a reel's script with `{ language }`, the spec's, and `engine: "chatterbox"` when its `engine` option says so, through `collect`: none answering is the speak plugin not enabled), any plugin | A promise of the absolute path of an OGG/Opus voice note in `.arthur/speak/` for a text, spoken with the voice of its language by Piper, or by Chatterbox when asked; `(text, { language?, engine? })`, `language` `pl` or `en` in place of the one guessed from the text, `engine` `piper` (the default) or `chatterbox` (above, "Changes since entry 51"); rejects with why it was not spoken (`packages/speak/docs/speak.md`). |
| `channel.send` | discord, telegram | the core (`arthur send`), manage (`/retro`, `/repeats`, only the channel the command came from), orchestration (the voice note of a reply, only the channel the voice note came from; with `{ files: [] }`, never sent, its `arthur doctor` line that a project's chat has a channel) | A check of `{ files, caption?, place?, instance? }` that throws every refusal, or a function that sends, by the bot `instance` names, else the channel's main one. |
| `channel.main` | discord, telegram | orchestration (`collectEach`, as it routes an owner's message to a project agent, and for its `arthur doctor` line that a project's chat is no other project's) | The name of the channel's main bot, the one a project's chat that names no `instance` talks through; undefined for an unnamed one. |
| `channel.alert` | discord | orchestration (its watchdog) and resources (its disk watch), each through `collectEach` in `arthur run` | A text sent at once by the main bot to its main channel over REST, in slices, with no outbox file and no event, never held by silent mode; a promise that rejects with the failed call's line; a text that is not a string or is blank throws (`packages/discord/docs/discord.md`, "Alerts"). |
| `ticket.autopilot` | orchestration | the core (`arthur ticket status --autopilot`) | The pre-approval. |
| `ticket.preApproved` | orchestration | delivery (the hand-back's continue, with `collect`) | `{ project, tickets }`, a worker's project and the ticket files its task names: the budget a pre-approved ticket's worker may have in all, the lowest of them, or undefined when the policy holds none (`arthur coordinator --help`, "Autopilot"). |
| `refusal.lasting` | orchestration, resources | delivery (its hand-back, with `collect`, in the process whose spawn or continue was refused) | Whether a `beforeSpawn` refusal, its reason as the plugin gave it, is one of that plugin's in this process that no wait lifts: resources' at a ticket's money or time cap, orchestration's for a ticket's plan or pre-approved budget; false for any other, `maxAgents` and room included. |
| `coordinator.context` | develop, findings, manage, models, projects, resources, session, umami | orchestration | Lines of the coordinator's context, and of each project agent's, their text unchanged, quoted under the plugin's name (AR0856). |
| `coordinator.wake` | delivery, manage, orchestration, projects | orchestration | Lines of the wake for an ended job, asked with the job-ended data and its final message. |
| `coordinator.extension` | session, stats | orchestration | `{ file, env }`: an OMP extension the agent of a session loads, asked once per session with `{ session }`, `coordinator`, `agent:<project>` or `agent:<project>/<agent>`; undefined adds none. |
| `orchestration.chats` | orchestration | telegram and discord (their `arthur doctor` line on a chat naming a bot they do not have, and telegram's on topics) | Each agent's chat, `{ project, plugin, instance?, place }`, from its `orchestration.project({ chat, agents? })`; a role agent's `project` is `<project>/<agent>`. |
| `orchestration.sessions` | orchestration | session; marketing-meta (`arthur meta`, which projects have their own agent); schedule (`arthur schedule add`, which agents a message may name) | Each session `arthur run` keeps, the coordinator's first, then each agent's, `{ name, project?, agent?, chat?, folder }`. |
| `coordinator.restart` | orchestration | session | Restarts a session by its name, `{ fresh, session? }`: `coordinator` (the default), `agent:<project>` or `agent:<project>/<agent>`. |
| `actor` | orchestration | the core, `collect` at each event it logs; marketing-meta (`arthur meta`, who may run it); umami (`arthur umami`, who may run it) | Who acts in this process, `{ actor, on? }`, or undefined (above, "Who acted"). |
| `actor.chat` | orchestration | the core (`arthur send`) | The chat of the project agent whose session this process runs in, `{ plugin, instance?, place }`, or undefined in any other process: where `arthur send` goes there. |
| `actor.project` | orchestration | the core's CLI, when neither `--project` nor `ARTHUR_PROJECT` names a project | The project of the agent this command runs for, or undefined: the command's default project (`arthur help --help`). |
| `command.refuse` | no plugin yet | the core's CLI, before each command it runs, the core's own included; not for `--help`, an unknown command, one refused inside a job, a channel's `/name`, or without the load | `{ command, inJob }`, the command's name and whether it is one a job may run (`Command.inJob`), not whether this process is in a job: a text refuses the command, which prints `arthur <command>: <text>` and exits 1, the first text when several plugins answer; a throw refuses it too, with its message; anything else, an empty text or a promise included, lets it run. |
| `chat.project` | orchestration | the core (`commands.route`, each phone command) | `{ channel?, place?, instance? }`, where a phone command came from: the project whose agent gets that chat's messages, as the inbox routes them (a chat that names no bot being its channel's main one), or undefined for the coordinator's. |
| `coordinator.silent` | orchestration | discord, telegram | Whether the silent mode holds a notice. |
| `messages.stuck` | orchestration, discord | the core (`/jobs`, with `{}`), session (`/restart`, with `{}`), orchestration (its watchdog, once a minute in `arthur run`, with `{ retry: true }`), each through `collectEach`: a throw is one line naming the plugin | Lines of what of the owner's messages and Arthur's replies is stuck, none when nothing is: orchestration's owner messages not in any inbox and replies left in an outbox, each over 5 minutes; discord's owner messages the event log did not take, at once, and its outbox slices waiting over 5 minutes. With `retry: true` the provider also tries them again (`arthur coordinator --help`, "The watchdog"). |
| `coordinator.turn` | orchestration | develop (`arthur eval`) | A promise of the text the coordinator's agent gets for `(event name, data, result)`, one event handed over alone. |
| `coordinator.checkoutContext` | orchestration | develop (`arthur eval`) | `{ root, at, context, agent? }`, a copy of the main project's repository, a `Date`, `{ <plugin>: <text> }` and a boolean: the coordinator's context there at that instant, a project agent's with `agent: true`, without the live jobs, open or answered decisions and silent mode, each plugin's lines `context`'s instead of its live answer (above, "Changes since entry 51"). |
| `models.lists` | orchestration | models | Every role's model list. |
| `machines.round` | resources | machines | A round of machine checks as it begins: a `Map` of each machine's name to the paths its check's df reads (AR0269). |
| `resources.free` | resources | machines | The jobs a machine has room for. |
| `resources.disk` | docker | resources, each check of a machine with `keepFree.disk`, and its disk watch of `local` every 60 s in `arthur run` (AR0799) | `(machine)`: the absolute paths there its jobs write, besides its home; docker's data root on a machine labelled `tools: docker` (above, "Changes since entry 51"). |
| `machines.labels` | machines | docker | `(machine)`: that machine's labels, `local`'s with its detected `os` and `arch`, undefined for a name not registered by the machines plugin (above, "Changes since entry 51"). |
| `schedule.register` | schedule | orchestration, manage, docker, marketing-meta | Registers another plugin's schedule entries. |
| `schedule.message` | schedule | develop (`arthur eval`) | `(id, message, procedure text)`: the text the coordinator, or the agent an entry names, gets for that action due on time, `[scheduled <id>] <message>` with the procedure's text under a blank line. |
| `projects.install` | projects | delivery (`arthur merge`) | `{ project, commit }`: the command that installs the project at that commit, as a new worktree gets it, `""` for none (above, "Changes since entry 51"). |
| `nvm.path` | nvm | delivery (`arthur merge`) | `{ root }`, a project's checkout here: the PATH with its `.nvmrc`'s Node first, `""` without `.nvmrc` (above, "Changes since entry 51"). |
| `merge.check` | projects, orchestration | delivery (`arthur merge`, `arthur review-needed`) | A check of a job's branch before its merge: a text answer refuses it. |
| `decision.owner` | orchestration | delivery (`arthur merge`, `arthur take-main`), the core (`arthur ticket status <id> planned`), marketing-meta (each `arthur meta` write) | `{ id, what, kind, ticket?, job?, use, project? }`: `""` when `id` is the owner's own answered decision of that kind, ticket or job, for a `plan`, `merge` or `outside` one his answer picking option 1, its approval (AR0677), for a merge flag or an `outside` key with `what` among its ask's `--what` and, with `project`, the decision in that project's own log (AR0785), not used by another use, which it then marks used; else the refusal, one line. |
| `decision.entries` | orchestration | manage (`arthur repeats`, `/repeats`, a retro's prompt) | `{ project }`, a project's name: its decision log's records as `arthur decision` reads them, none without a log; an unknown project or a line broken by hand throws. |
| `findings.onMerge` | findings | delivery (`arthur merge`) | `{ project, ticket, path, root }`, `path` the merged ticket's `findings.md`: the lines of its outcome's `## Left open`. |
| `delivery.alwaysReview` | delivery | orchestration | `{ project, paths }`: the paths on the always-review list. |
| `github.push` | github | delivery (a review's PASS, `arthur review-needed`'s `no review`, `arthur merge`) | A promise of one line: the branch pushed to origin, or why not. |
| `github.ci` | github | delivery (`arthur merge`, `--auto` or not, its CI waits) | `{ project, branch }`: a promise of the run that built the branch with `below`, or undefined (above, "Changes since entry 51"). |
| `github.cancel` | github | delivery (its CI waits) | `{ project, run }`: a promise of one line once GitHub took the cancel (above, "Changes since entry 51"). |
| `delivery.ciEnded` | delivery | github (its poll, as a run ends) | `{ project, branch, below, run }`: whether a CI wait counts the run and delivery woke the job's owner for it (above, "Changes since entry 51"). |
| `delivery.merging` | delivery | session (the fresh start's try, `/restart`, the restart due) | `{ project, job }` of each merge in a run; none while no `merge.lock` names a live process (above, "Changes since entry 51"). |
| `delivery.commit` | delivery | projects (`arthur init`) | `{ project, subject, paths }`: the changed files those paths name, each a file's path or a `:(glob)` pathspec, committed as `arthur commit-board` commits the board, to its one line; a refusal throws (above, "Changes since entry 51"). |
| `health` | manage | manage (`arthur health`, its rounds), session | Lines of what should have happened and has not: a line or a list of lines. |
| `disk.reclaim` | manage | any plugin that must free disk space now | `()`: the daily prune's removal of Arthur's temporary folders, now; one line, how many it removed (above, "Changes since entry 51"). |
| `stats.tickets` | stats | manage (an audit's and a retro's prompt) | `(project, since?)`: the merged tickets' report `arthur stats tickets` prints, of the tickets merged at `since` or later (`arthur stats tickets --help`). |
| `models.windows` | models | stats (`arthur stats windows`) | A promise of each window of the agent's usage report, fetched again once 10 minutes old, `{ provider, label, used, resetsAt?, durationMs?, tier }`, or one line, `the agent has no usage report (<why>)`, without a report or when the last fetch failed (`packages/models/docs/models.md`). |

## Option tables and `./options`

Each package's `./options` export is its options file: it exports `table` (an `OptionTable`), `summary` (one line: what the package is) and `tools` (a `Tool` each it runs), and loads without setting up anything; `arthur setup` reads it by path. The package's own `check` walks the same `table`, so an option without its meaning cannot exist.

An `OptionEntry` is a `ValueOption`, `{ about, default?, check, each?, keys? }`, or an `ObjectOption`, `{ about, default?, fields }`; `about` and `default` are one line each, as a person reads them. A list or record of objects has the table of its items' keys in `each`. A record may name keys of its own in `keys`, each checked by its own entry instead of `each` (AR0178): orchestration's `roles.quick` is no role, and `roles.quick.model` has its own line. `everyOption` walks a table at any depth: a nested option after its parent, a list's or record's items under `*`, then a record's own keys by name.

## Modules

### `@arthur/core`

Exports: `ArthurConfig`, `CoreOptions`, `LoadedConfig`, `QuietHours`, `arthurVersion`, `coreVersion`, `defineConfig`, `describe`, `loadConfig`, `memoryBytes`.

`defineConfig(config)` types `arthur.config.ts` (`ArthurConfig`: `core` as `CoreOptions`, with `QuietHours`, and `plugins`); `loadConfig(path)` loads and checks one, every core option set (`LoadedConfig`). `describe(value)` is a value as an error names it (`"text"`, `a list`, `3`). `arthurVersion()` is what `arthur version` prints, `<release> <hash>`; `coreVersion()` is its hash, which another machine must share. `memoryBytes(text, total)` is systemd's `MemoryMax` syntax in bytes, undefined when systemd would refuse it.

### `@arthur/core/cli`

Exports: none.

The `arthur` binary. A plugin resolves its path (`import.meta.resolve`) to run a command in a process of its own.

### `@arthur/core/clock`

Exports: `Clock`, `Day`, `LocalTime`, `clock`.

`clock(timeZone, quietHours, now?)` makes a `Clock` like `host.clock`, for code that runs outside a host.

### `@arthur/core/env-guard`

Exports: `default`.

The env guard, an OMP extension, which the coordinator loads with `-e` like every job.

### `@arthur/core/git-config`

Exports: `checkConfig`.

`checkConfig(root)`: `{ refusal, pins }`. `refusal`: `""` when the Git config of the repository at `root` itself, its `.git/config`, the main checkout's `config.worktree` (read once `extensions.worktreeConfig` is on) and any file they include, sets only keys that name no program; else one line naming the file and the first key that may (a filter, a merge driver, a credential helper, `core.sshCommand`, `gpg.program`, an alias, an include, any key outside the set), or Git's own line when it cannot read that config. A job can write that config and not the user's own, so a git call of Arthur's in a checkout that may run a program (a checkout, a merge, a reset, a push or fetch) asks first and runs nothing on a refusal. `pins`, empty on a refusal: the `-c` arguments of a git call that reads a key Git reads by a fixed name (a push, a fetch, a commit, a `git log`), each such key as the config outside the repository's own sets it, or Git's default, so a key a job writes after the check names no program in that call. The allowed set, the pinned keys and why: [`deploy.md`](deploy.md), "Threat model".

### `@arthur/core/inside-job`

Exports: `JOB_SCOPE`, `insideJob`.

`insideJob(home, cgroup?, env?)`: the id of the job of Arthur's home `home` this process runs in, undefined outside one. Under systemd it is the job's scope, `arthur-job-<id>.scope`, `arthur-job-<id>.<ms>.scope` for a continued run (`JOB_SCOPE`, the pattern that finds the id at a cgroup path's end), on the last line of `/proc/self/cgroup` (`cgroup`), which no process of the job can change, when `<home>/jobs/<id>` exists; else, a job run bare, the folder name of the record `ARTHUR_JOB` names (`env`, default `process.env`), which a job's shell can clear. Each refusal of a command inside a job asks it, a plugin with its home as `dirname(host.folder)`. Why the scope: [`deploy.md`](deploy.md), "Threat model".

### `@arthur/core/lock`

Exports: `holds`, `queueLock`, `takeLock`, `withLock`.

A lock between processes on one machine, a file holding its holder's pid, taken over from a dead one. `withLock(path, run, waitMs?)` holds it while `run` runs; `takeLock(path)` takes it now or names its holder, for as long as a process runs; `queueLock(path, waitMs?)` waits for it without blocking and resolves to its release; `holds(path)` whether this process holds it (the core's stamp asks it of `<home>/run.pid`).

### `@arthur/core/option-table`

Exports: `Check`, `ObjectOption`, `OptionEntry`, `OptionTable`, `Tool`, `ValueOption`, `everyOption`.

"Option tables and `./options`" above. A `Check` returns what a value should be, or undefined when it is; a `Tool` is `{ name, version }`, the command that prints its version.

### `@arthur/core/options`

Exports: `summary`, `table`, `tools`.

The core's own options file.

### `@arthur/core/parts`

Exports: `Claim`, `Kind`, `NOT_TRANSCRIBED`, `Part`, `Received`, `received`, `turnText`.

The channels' contract (`arthur send --help`, "Channels"). A `Part` is `{ kind, path?, text?, mime, seconds? }`, its `Kind` one of `text`, `photo`, `video`, `voice`, `audio`, `file`; `Received` is a `message-received` event's data, which `received(data)` checks, answering what is wrong with it as text; `turnText(host, seq, message)` makes a message the coordinator's text, asking `message.part` for each part that is not text; `NOT_TRANSCRIBED` is a voice part's line when no plugin claims it.

### `@arthur/core/plugin`

Exports: `Answer`, `Command`, `CommandInput`, `Event`, `Filing`, `Host`, `Job`, `JobRecord`, `Kind`, `Machine`, `OptionProblem`, `Options`, `PhoneFrom`, `Plugin`, `Prepare`, `Project`, `Provider`, `Ran`, `Requirement`, `Requires`, `Role`, `Spawn`, `SpawnCheck`, `SpawnRequest`, `Started`, `Ticket`.

The plugin shape, the host and their types: "A plugin", "The host" and "Types" above.

### `@arthur/core/testing`

Exports: `AgentRun`, `AgentStep`, `FakeHost`, `fakeAgent`, `fakeHost`, `gitRepository`, `jobSlice`, `temporaryFolder`, `until`.

The test kit, which `npm test` loads into every test process as its safety net. `fakeHost({ name, options?, env?, timeZone?, quietHours?, now?, root?, code? })` is one plugin's host alone, its `secrets` the values of `env`, with what the plugin registered, called and emitted, and the test as another plugin, `test` (`call`, `collect`, `provide`, `emit`, and `beforeSpawn`, whose reason refuses as `refused by test: <reason>`), and `setNow` for its clock. Each event's `by` is stamped as the real host stamps it ("Who acted" above), from what the plugin or the test provides as `actor`. `fakeAgent(run)` is an `omp` that plays an `AgentRun` of `AgentStep`s, keeping the conversation its extensions see and going on from it with `--continue`; `temporaryFolder()` a folder removed at exit, after the kit kills each process a test left working in its folder or naming it on its command line; `jobSlice` the test's own systemd slice. `until(what, predicate, { deadlineMs? })` is a test's one wait: it checks `predicate` every 20 ms and returns its first value other than `undefined` and `false`, and past `deadlineMs` (default 20 s) throws `waited <seconds> s for <what>`, both in real time also under `t.mock.timers`. `test/structure.test.ts` refuses a test file's own `until`, a loop that sleeps, and more fixed waits (`sleep`, `setTimeout`, `Atomics.wait`) than the file's baseline there.

`gitRepository(files?, path?, setup?)` gives a test a Git repository of its own and returns its path: `path` (a new folder of the kit's when left out; its parents are made, what lies there stays), on branch `main`, its one commit `first` holding `files`, text by path (an empty commit without any), or with no commit when `files` is `null`; then each Git call of `setup`, a list of words, ran in it. It is a copy, which starts no process, of a template each test process makes once for the same `files` and `setup`, so what a test changes in one is in no other, and two copies of one template start at the same commit, hash included: give two repositories different `files` where a test must tell them apart. A test about `git init`, a bare repository or a commit's date makes its own.
