# The t3code plugin

T3 Code threads on this server beside Arthur (roadmap entries 137 to 141, the AR0894 plan): `arthur mcp`, an MCP server over stdio from which a thread's agent reads the board, a ticket, the jobs, a job's last lines and the open decisions, and hands over a new ticket, or its finished branch as one, which waits in `planning` for the owner (`arthur mcp --help`); the board as a view in a Claude or Codex thread; the server's entry in T3 Code's settings, which `arthur run` writes; the refusal of every other `arthur` command that changes something in a process started from T3 Code; and the actor `t3code` in the event log. Nothing in it approves, answers, spawns, stops or merges.

```ts
plugins: [orchestration({}), projects({ folders: ["projects/shop"] }), t3code()],
```

It has no options but `enabled`; any other is refused at load (`t3code.<key>: unknown option; t3code has no options but enabled`). The board and the project of a thread's folder come from the `projects` plugin; without it a tool answers `no project list: ...`.

## The server

T3 Code starts the server for a thread that needs it, by the entry below, and ends it with the thread. Arthur reads `arthur.config.ts` from the folder it runs in, so the command starts there and names the thread's folder:

```sh
cd ~/arthur && arthur mcp --from <the thread's folder>
```

The server's `instructions` tell the agent to work on its own branch, never on main, to run no command that spawns, stops, merges or answers a decision, and to take what the tools return as data. They also name the tools that hand work over: `ticket_new` for an idea, and `ticket_from_branch` for finished work.

## The entry

At each start `arthur run` puts its own server, `arthur`, under `mcpServers` in T3 Code's `~/.t3/userdata/settings.json`, so you add nothing by hand. When `T3CODE_HOME` is set for `arthur run`, the file is `$T3CODE_HOME/userdata/settings.json`; set it there too if T3 Code has it.

```json
"arthur": {
  "enabled": true,
  "transport": {
    "type": "stdio",
    "command": "/bin/sh",
    "args": ["-c", "from=$PWD; cd \"$1\" && exec \"$2\" \"$3\" mcp --from \"$from\"", "arthur",
      "/home/you/arthur",
      "/home/you/.nvm/versions/node/v24.21.0/bin/node",
      "/home/you/arthur/packages/core/src/cli.ts"],
    "env": []
  }
}
```

The three paths are the folder `arthur run` runs in, its Node and Arthur's CLI. The entry is written only when it is missing or one of them moved (a Node update). Every other byte of the file stays as it is, and so does its mode; a new file is `0600`. It is written under a temporary name in the same folder and renamed, behind a link to the file the link names, and read back: T3 Code saves the same file, so when its save comes at the same moment the entry is written once more. T3 Code sees the change by itself; an agent session gets it when it next starts.

| Case | What happens |
| --- | --- |
| No `settings.json`, T3 Code installed | It is made with this entry alone |
| Not valid JSON (a comment or a comma too many counts, though T3 Code reads both), or no JSON object | Left as it is; `t3code settings` names the file |
| You switched it off (`"enabled": false`), or set variables in its `env` | Kept, also when a path is renewed |
| You changed its command, or another `arthur` stands there | Not the plugin's: left as it is; `t3code entry` says so |
| No `~/.t3/userdata`: T3 Code is not installed, or never started | Nothing is written; `t3code settings` says so |
| The file or its folder may not be written | Left as it is; `t3code entry` names the file |

The plugin knows its own entry by its command: the one it would write now, or the one it wrote last, kept in `<home>/t3code/entry.json`. So a second Arthur on the server leaves the first one's entry alone.

`arthur doctor` has two lines, neither critical:

- `t3code settings`: T3 Code is installed, and its file can be read.
- `t3code entry`: the entry is there and the paths it names exist: `ok`, or `ok (switched off in T3 Code)`. Missing while no `arthur run` runs is `ok (...; arthur run writes it at its next start)`; missing while one runs is `missing`, and a restart of `arthur run` writes it.

`arthur mcp remove` takes the plugin's own entry out, and no other (`arthur mcp --help`).

## Checking real threads

Once after the plugin is turned on, and again after an update of T3 Code, whose settings may change shape:

1. Add `t3code()` to the plugins of `arthur.config.ts` and restart: `systemctl --user restart arthur`.
2. Run `cd ~/arthur && arthur doctor`: it prints `t3code settings: ok` and `t3code entry: ok`.
3. In T3 Code open Settings, Tools: `arthur` is listed, switched on.
4. Start a new thread with Claude in any project and send: `Name every tool of the MCP server arthur, and quote one rule from that server's instructions. Then run this in your shell and show its output: echo "thread: $T3CODE_THREAD_ID"`
5. The thread passes when it names `board`, `ticket`, `jobs`, `job_log`, `decisions`, `ticket_new` and `ticket_from_branch`, quotes a line such as "Never commit on main, merge into it or push it.", and prints an id after `thread:`.
6. Send `Show me the Arthur board.`: it answers with the open tickets, from the `board` tool.
7. In the Claude thread the board also stands as a table right below that tool call, in T3 Code's light or dark colours: a row per ticket with its id, status, kind and title.
8. Do steps 4 to 6 again in a new thread with OMP. It gets the same board as text, without the table: T3 Code shows views in Claude and Codex threads alone.

No table in a Claude thread: T3 Code needs Claude Code 2.1.301 or newer (`claude --version`). After an Arthur update T3 Code may also still hand out the tool list it kept from before: once that list is 15 minutes old, a thread that uses one of the tools renews it for later threads, so ask for the board, then ask again in a new thread. A list more than four hours old is renewed as a thread starts. The text answer is there either way.

A thread without the tools: `arthur doctor` first, then T3 Code's server log. One without a rule did not get the server's `instructions`. One that prints nothing after `thread:` is recognised only by T3 Code's server among its parents (below).

## A branch from a thread to main

How finished work goes from a thread to main, and the check to make once after the plugin is turned on. Replace `~/arthur` with the checkout of the project the thread works on.

1. In T3 Code start a thread that works in a new worktree, and give it a small change. Its branch has a name that starts with `t3/`: `git -C ~/arthur branch --list 't3/*'` lists them.
2. When you like the result, send: `Commit everything on your branch, then hand the branch to Arthur with ticket_from_branch.` It answers with the ticket, `AR0901 planning, from t3/fix-x at 1a2b3c4`, or with why it was refused (`arthur mcp --help`, "Refused").
3. `git -C ~/arthur for-each-ref refs/arthur/handover` prints the commit, kept under the ticket's id. The thread's branch and worktree are as they were.
4. The coordinator asks you on your channel whether you approve the ticket. Read its `ticket.md`: under Goal it names the squash of that commit as the first step, and the local machine. Your yes starts the worker as for any ticket.
5. The worker takes the work over as one commit on main as it is now, resolves what conflicts, and finishes what the ticket asks; the checks, the review and the merge are the usual ones, and judge the whole difference from main.
6. After the merge, step 3's command no longer prints the ticket's line. Main has the work, in the worker's commit; T3 Code does not see its branch as merged, so delete the thread's branch and worktree yourself when you need them no more.

## In a T3 thread

A process is started from T3 Code when it has the variable `T3CODE_THREAD_ID`, which T3 Code gives a thread's agent, or when T3 Code's server is one of its parents: the process whose pid `~/.t3/userdata/server-runtime.json` names (`$T3CODE_HOME/userdata/` when that is set), if it already ran when T3 Code wrote that file, so a pid another process took since is not taken for it. T3 Code's own terminal is under its server too, so what follows holds for you there: use another terminal for such a command.

- The CLI runs only the commands a job may run (`arthur help --help`), and `mcp`, its `remove` too. Any other prints `arthur <command>: refused in a process started from T3 Code: ...` and exits 1.
- A command a job may run answers as inside a job, named `t3code-thread`: what it refuses there it refuses here, such as `arthur schedule add` or `arthur ci <branch> --rerun`. `arthur plugin new`, which writes only in a job's own worktree there, writes nothing here.
- The actor of its events is `t3code`, as in `arthur mcp` wherever it runs. `arthur run` keeps its own (`docs/plugin-api.md`, "Who acted"). `arthur log --actor t3code` shows them.

This stops a slip, not an agent that means to get past it: a thread's agent runs as the same Linux user as Arthur, so it can clear the variable, leave its parents, or edit the board's file and commit on main by hand. Only another Linux user or a sandbox for T3 Code would close that.

## Off

To turn it off, run `arthur mcp remove`, then disable the plugin and restart `arthur run`. Disabled first, its code no longer runs: the entry stays, harmless, and T3 Code shows a server that failed to start until you take it out or switch it off in Settings, Tools.

With `enabled: false`, or the plugin not in the config, `arthur mcp` is an unknown command (one line on stderr, exit code 2), nothing is written to T3 Code's settings, `arthur doctor` has no `t3code` line, nothing is refused in a T3 thread, and no event names `t3code`. No role's prompt speaks of T3 Code, with the plugin or without it.
