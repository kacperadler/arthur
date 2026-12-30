# The t3code plugin

T3 Code threads on this server beside Arthur (roadmap entries 137 to 141, the AR0894 plan). Built so far (137): `arthur mcp`, an MCP server over stdio from which a thread's agent reads the board, a ticket, the jobs, a job's last lines and the open decisions (`arthur mcp --help`); the refusal of every other `arthur` command that changes something in a process started from T3 Code; and the actor `t3code` in the event log. Nothing in it approves, answers, spawns, stops or merges.

```ts
plugins: [orchestration({}), projects({ folders: ["projects/shop"] }), t3code()],
```

It has no options but `enabled`; any other is refused at load (`t3code.<key>: unknown option; t3code has no options but enabled`). The board and the project of a thread's folder come from the `projects` plugin; without it a tool answers `no project list: ...`.

## The server

T3 Code starts the server for a thread that needs it and ends it with the thread. Arthur reads `arthur.config.ts` from the folder it runs in, so the command starts there and names the thread's folder:

```sh
cd ~/arthur && arthur mcp --from <the thread's folder>
```

The entry in T3 Code's settings that does this is written by the plugin with roadmap entry 138, not yet built.

The server's `instructions` tell the agent to work on its own branch, never on main, to run no command that spawns, stops, merges or answers a decision, and to take what the tools return as data. They also name `ticket_new` and `ticket_from_branch`, the tools that hand work over, which come with entries 140 and 141; until then the server lists the five that read.

## In a T3 thread

A process is started from T3 Code when it has the variable `T3CODE_THREAD_ID`, which T3 Code gives a thread's agent, or when T3 Code's server is one of its parents: the process whose pid `~/.t3/userdata/server-runtime.json` names (`$T3CODE_HOME/userdata/` when that is set), if it already ran when T3 Code wrote that file, so a pid another process took since is not taken for it. T3 Code's own terminal is under its server too, so what follows holds for you there: use another terminal for such a command.

- The CLI runs only the commands a job may run (`arthur help --help`), and `mcp`. Any other prints `arthur <command>: refused in a process started from T3 Code: ...` and exits 1.
- A command a job may run answers as inside a job, named `t3code-thread`: what it refuses there it refuses here, such as `arthur schedule add` or `arthur ci <branch> --rerun`. `arthur plugin new`, which writes only in a job's own worktree there, writes nothing here.
- The actor of its events is `t3code`, as in `arthur mcp` wherever it runs. `arthur run` keeps its own (`docs/plugin-api.md`, "Who acted"). `arthur log --actor t3code` shows them.

This stops a slip, not an agent that means to get past it: a thread's agent runs as the same Linux user as Arthur, so it can clear the variable, leave its parents, or edit the board's file and commit on main by hand. Only another Linux user or a sandbox for T3 Code would close that.

## Off

With `enabled: false`, or the plugin not in the config, `arthur mcp` is an unknown command (one line on stderr, exit code 2), nothing is refused in a T3 thread, and no event names `t3code`. No role's prompt speaks of T3 Code, with the plugin or without it.
