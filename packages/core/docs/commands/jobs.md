# arthur jobs

Usage: `arthur jobs [--state <state> | --follow <id>]`; on a channel `/jobs`.

Every project's jobs, from their records in `<home>/jobs/`, answered without the model; `no jobs` when there is none. Inside a job, the records its sandbox shows: its own and those of its project that were there when its run started (`arthur spawn --help`, "The sandbox"). One group per state, under its heading, in this order, each newest spawn first: `blocked`, `working`, `idle`, `ended`. One line per job:

```
AR0018  worker  blocked  1h15m  $0.40/$2.00  acme  436045b4  user: may I drop the old table?
```

- The ticket: the first `Ticket:` path of the task that lies in `spec/features/<id>-<slug>/`, else `-`.
- The kind and the state.
- A job that has not ended: how long it has been in its state (since `since`); an ended one: the time it ended in `timeZone` when that was today, else its date.
- Its cost against its budget, in USD; `$0.00/$0.00` is a job without a budget.
- Its project, when the records hold jobs of more than one project.
- Its short id, the 8 hex digits that end its id. `arthur stop`, `steer`, `continue`, `prune`, `jobs --follow` and `/steer` take it in place of the full id; a short id that matches two jobs is refused, naming both.
- Its reason, when it has one.

`--state <state>` shows only the jobs in that state, `no <state> jobs` when there is none.

On a channel, `/jobs` sent in a project agent's chat (its channel, bot and place, as its messages reach that agent: `arthur coordinator --help`, "Project agents") lists that agent's project's jobs alone, so without the project, `no jobs of project <name>` when there is none; in any other place, every project's.

On a channel `/jobs` then adds what of the owner's messages and Arthur's replies is stuck (AR0799), after a blank line, `Stuck:` and one line `- <line>` per line each plugin answers to `messages.stuck`, asked with `{}`, in setup order (orchestration's and discord's: `arthur coordinator --help`, "The watchdog"); a plugin whose answer throws is the line `<plugin>: messages.stuck failed: <error>`, and nothing is added when no line is. `arthur jobs` in a shell prints the list alone.

## --follow <id>

`arthur jobs --follow <id>`, by its full or short id, prints one job's run as it happens, read from its record alone, without the model: its `log` from the first line, then each line as the wrapper writes it (`arthur spawn --help`, the record's `log`): `[arthur <time>] ...` notes, one line per tool call with its path, command or pattern, `> <line>` per line of the agent's text, and what the agent printed on stderr. A line is printed once its line break is written. A line `state: <state> (<reason>)` comes at the start and after each change of the state or its reason, once the move has written `state` (`state: without a state` for a record that has none yet). It wakes on each change in the record's folder, so it costs nothing while the job is quiet.

It ends once the run is over, exit code 0, its last line the final state: `ended`, or `blocked` once the run ended (a job a plugin holds `blocked` is still in its run, and it follows on). An ended job prints its whole log and ends at once. `arthur continue` starts a new run, which a new `--follow` shows. A job on another machine is followed in its record here, which the sweep of `arthur run` copies from there (`arthur spawn --help`). The `herdr` plugin runs it in a herdr tab per job (`packages/herdr/docs/herdr.md`).

Refused: an unknown id, or a short id that matches two jobs, as `arthur stop` refuses it, and a record removed while it follows (`<id>: its record is gone`), exit code 1; `--follow` without an id, or with `--state`, prints the usage line and exits 2.

## States

Every job is in one of four states, kept in its record as `state`, with `reason` and `since` (the ISO time it took that state); `reason` and `since` are written first and `state` last. Each change, of the state or of its reason, emits `job-state` with `id`, `project`, `ticket` (the ticket id of the task's first `Ticket:` path in `spec/features/`, else `null`), `machine` (`local`, or the machine the job runs on; see `arthur spawn --help`), `from`, `to` and `reason`; a move to the state and reason the job is in already writes and emits nothing. A spawn writes the record `working`, with no event (`job-started` is the first).

- `working`: the agent is in a run, with output (any line on its stdout or stderr) or a tool call within the last `core.jobs.idleMinutes` (default 10). No reason.
- `idle`: its run goes on, but its agent has printed nothing for `core.jobs.idleMinutes`; its next output, a tool call for example, turns it `working` again with one event. `0` turns idle off. No reason.
- `blocked`: it cannot go on until something outside it happens; the reason says what, `user: <question>` or `dependency: <what>`. A run that would end `finished` ends `blocked` when the first line of the agent's final message is `Blocked: user <question>` (reason `user: <question>`) or `Blocked: on <ticket or job id>` (reason `dependency: <ticket or job id>`); the line anywhere else ends it `finished`. A plugin holds a job in a run with `host.jobs.block(id, reason)`: `blocked` on `dependency: <reason>` (its spaces and line breaks made one space), whatever its agent does, until its run ends. `block` is refused for an empty reason (`block <id>: the reason is empty`), an id with no record (`<id>: no such job in <home>/jobs`) and a job not in a run (`block <id>: it is <state> (<reason>), not in a run; only a job in a run is held`).
- `ended`: nothing more will happen. The reason is the outcome: `finished`, `stopped` (by `arthur stop`), `limit: time: ...`, `limit: budget: ...`, `limit: memory: ...` (out of memory, an out-of-memory kill included), `limit: loop: ...`, or `failed: <why>`, `failed: process gone` and `failed: machine offline` among them (see `arthur spawn --help`).

`arthur continue` moves a job that is `blocked` at the end of its run, or `ended`, back to `working` and clears its reason. A job is in a run while it is `working` or `idle`, or held by a plugin: `arthur stop`, `steer` and `stopall` reach only those, `arthur continue` none of them; `arthur stop` also ends a job `blocked` on the user at the end of its run (see `arthur stop --help`). The sweep of `arthur run` ends a `working` or `idle` job whose wrapper (any process with its command line, also one that has not written its `pid` yet) and agent were gone on two sweeps in a row, never a `blocked` one nor one on another machine, whose record the sweep copies from there instead. A job on another machine that stops answering is `blocked` on `dependency: machine <name> unreachable since <time>`, then, past `core.jobs.offlineGraceMinutes`, ended `failed: machine offline` (see `arthur spawn --help`, "On another machine"). `arthur prune` frees only an `ended` job.

The record also holds `hold` (the reason of a plugin's block, while it holds the job), `active` (its time is the agent's last output), `ran` (the seconds the job spent in a run before its `since`: each move out of `working`, `idle` or a plugin's hold adds the time since `since`; a copy from another machine never overwrites it), `idle-minutes` (the job's `core.jobs.idleMinutes`) and `state.lock` (held for a moment by each change); a job on another machine also `synced` (where the next copy from there starts) and, while its machine has not answered or its run there has not been copied since, `offline` (when it was first found unreachable).

`host.jobs.block(id, reason, true)` also stops the run, as `arthur stop` does, here or over SSH on another machine, and resolves once it is over: the job is `blocked` on `user: <reason>` at once, and its run's end keeps it so, whatever the outcome (the log keeps the outcome), with `job-ended` saying `blocked` and that reason; the hold goes, so `arthur continue` resumes it. The `resources` plugin stops a job at its ticket's feature cap so (roadmap entry 33).

A plugin reads the same records with `host.jobs.list()`: every job in any state, the newest spawn first, each as `{ id, kind, project, state, reason, hold, since, branch, machine, cost, budget, usage, seconds, tickets }`, a missing file read as `""`, `since` the time it took its state (ISO 8601), `branch` empty for a read-only kind, `machine` the machine it runs on (`local` when the record names none), `cost` and `budget` its files (USD), `usage` its `usage` file per model (`arthur spawn --help`), `{}` when it is missing or not a JSON object, a field that is no number read as 0, `seconds` its `ran` plus, while it is in a run, the time since `since` by the host's clock, and `tickets` the paths its task names on `Ticket:` lines. `host.jobs.running()` is the ids of the jobs of `list()` in a run, the set `arthur stopall` stops.

Refused: a config or a plugin that does not load (`arthur.config.ts did not load:`, then the reasons), exit code 1; on a channel the reply is `/jobs failed: <reason>`. Any argument in the shell, an unknown flag, or `--state` without one of `blocked`, `working`, `idle`, `ended` prints the usage line and exits 2.
