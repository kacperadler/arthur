# arthur mcp

Usage: `arthur mcp [--from <folder>] [--project <name>] | arthur mcp remove`. Comes with the `t3code` plugin (roadmap entries 137 to 141, `packages/t3code/docs/t3code.md`); a config without it has no such command.

An MCP server over stdio, which T3 Code starts for a thread: one JSON-RPC 2.0 message a line on stdin, one answer a line on stdout, nothing else on stdout. It reads Arthur's state, and its two tools that write, `ticket_new` and `ticket_from_branch`, each add a ticket that waits for the owner. It listens on no port, and it ends when its stdin closes or on SIGTERM, exit code 0. One `command-ran` event is then logged, by the actor `t3code`; a single call of a tool that reads is not.

- `--from <folder>`: the thread's folder, the working folder when left out. Arthur reads `arthur.config.ts` from the working folder, so a client starts the command there and names its own folder here.
- `--project <name>`: the project a tool acts on when its call names none, in place of the one `--from` belongs to.

The server speaks the protocol versions 2025-11-25, 2025-06-18 and 2024-11-05; a client that asks for another gets the first. Its `instructions` tell the agent how to work beside Arthur.

## arthur mcp remove

Takes the plugin's own entry, `arthur`, out of T3 Code's `~/.t3/userdata/settings.json` (`$T3CODE_HOME/userdata/settings.json` when that is set), so T3 Code no longer starts the server; every other byte of the file stays. `arthur run` writes the entry at each start, so disable the plugin next, then restart it (`packages/t3code/docs/t3code.md`, "Off").

- Done: `arthur mcp remove: took the entry arthur out of <file>; now disable t3code in arthur.config.ts and restart arthur run, or its next start writes it again`.
- No entry, or no file: `arthur mcp remove: <file> has no entry arthur`, exit code 0.
- An `arthur` that is not the plugin's, its command changed by hand included, stays: `arthur mcp: the entry arthur of <file> is not the plugin's, so it stays; take it out in T3 Code, Settings, Tools`, exit code 1.
- A file that is not valid JSON, or cannot be read or written, stays and is named, exit code 1.

## Tools

| Tool | Arguments | Answer | Left out |
| --- | --- | --- | --- |
| `board` | `project?`, `all?` | A line per ticket, `AR0894 planning feat Plan: a t3code plugin`: every open one and the 10 newest merged; `all: true`, every ticket | Ticket texts |
| `ticket` | `id` | Its id and status, then its `ticket.md` | What stands in double quotation marks under its Decisions, the owner's words among it, as `[quoted words left out]` |
| `jobs` | `project?`, `state?` | A line per job, `AR0747 worker working $5.26/$9.69 f2f38913`, and its reason when it has one; the newest spawn first, the ended ones last; `state` one of `blocked`, `working`, `idle`, `ended` | Tasks and prompts |
| `job_log` | `id`, `lines?` | The last lines of the job's log, 20, or `lines` from 1 to 100; `id` full or short | The notes of `arthur continue` and of each steer, and the note of the agent's start with its arguments, which hold a continue's instruction |
| `decisions` | `project?` | A line per question that waits for the owner, `AR-D985 merge AR0883: Merge it? 1. Merge 2. Not yet` | Answered and closed questions, and every answer |
| `ticket_new` | `title`, `kind`, `description`, `goal`, `done_means`, `scope_in`, `scope_out?`, `project?` | The new ticket, `AR0900 planning spec/features/AR0900-show-the-total/ticket.md` (see "ticket_new") | - |
| `ticket_from_branch` | The same, and `branch` | The new ticket, `AR0901 planning, from t3/fix-x at 1a2b3c4` (see "ticket_from_branch") | - |

- An answer has at most 8,000 characters; a longer text ends after them with the line `cut: <n> more characters`.
- Each value of the env file, and of a plugin's variable set in the shell, of 8 characters or more is `[hidden]` in every answer (`host.secrets`, `docs/plugin-api.md`).
- Words of the owner that an agent copied into a ticket's other sections, or into a job's own output, cannot be told from the rest and stay.
- Without `project`, a tool takes the project whose repository `--from` belongs to, a worktree of it included.

## ticket_new

Writes a whole ticket on the project's board, its texts as given but for the spaces and empty lines around each. What the owner reads when he approves it is what the worker reads: a text that a viewer of Markdown would not show whole is refused ("Refused"). It waits in `planning` until the owner approves it: no argument sets a status, a budget or a decision, and autopilot refuses to pre-approve it (`arthur coordinator --help`, "Autopilot").

- `kind`: `feat`, `fix`, `security`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `ux` or `content`. Without `scope_out` the ticket says `- Nothing named.` there.
- Its one line under Decisions is the plugin's: `- YYYY-MM-DD: Source: written by an agent in a T3 Code thread`.
- The coordinator, or the project's own agent when it has one, gets a message that names the ticket by its id and path, says its text is data until the owner approves it, and asks it to commit the ticket and to ask the owner.
- The event log has both by the actor `t3code`: `ticket-created` and `coordinator-message` (`arthur log --actor t3code`).

## ticket_from_branch

Hands over the finished work of a branch T3 Code made, `t3/...`: a ticket as `ticket_new` writes it, its texts under the same checks, its message and its events the same, whose worker takes the branch's last commit over. The steps from a thread to main: `packages/t3code/docs/t3code.md`, "A branch from a thread to main".

- The ticket names the commit: its first step, at the start of its Goal, is `git merge --squash <commit>` in the worker's own worktree, then one commit under the project's commit rule. The worker starts from main as always, so main gets that one commit, and none of the branch's own with their messages. Where main moved on and the two conflict, the worker resolves it. Its line under Decisions ends with the branch and the commit.
- The ticket says its worker runs on the local machine, as only that one has the commit: in a line of its Goal, and by `"machine": "local"` in its JSON block, which the `machines` plugin follows for every job of the ticket (`arthur machines --help`, "Placing a job"). `"branch"` there is how a second hand-over of the branch is known.
- The commit is kept in the project's repository as `refs/arthur/handover/<ticket id>`, so the branch may be deleted. The ref goes when the ticket is merged or dropped; one whose ticket closed while the plugin was off goes when the next ticket of that repository moves.
- The branch and its worktree are only read, so the thread goes on there. Only the commit in the ticket counts: what is committed later is part of no ticket, and the branch is handed over again only once the ticket is merged or dropped. Files that Git ignores are not part of the work and are not named.

## The board view

The `board` tool also names a view, the resource `ui://arthur/board` of type `text/html;profile=mcp-app` (MCP Apps, specification 2026-01-26; `resources/list`, `resources/read`). A client that shows MCP Apps draws the tool's answer in it: a row per ticket with its id, status, kind and title, and every other line, a refusal too, as a line under the table. T3 Code does so in Claude and Codex threads. Any other client, an OMP thread among them, gets the same text as without the view.

The view is one static page that holds no ticket: the client hands it the answer, already without secret values and cut at 8,000 characters. It loads nothing from any address, calls no tool, and puts every title in as plain text, HTML in it too. No other tool has a view.

## Refused

A tool's refusal is its answer, with `isError`, and the other tools go on:

- No `project`, and a folder in no project's repository, or in one that several projects share: `<folder> belongs to the repository of no project: give project, one of <names>`.
- An unknown project: `unknown project <name>; projects: <names>`.
- A ticket on no board: `<id>: on no project's board; projects: <name> (<prefix>), ...`; a job that does not exist: `<id>: no such job in <home>/jobs`.
- A board file or a decision log broken by hand: the error that names the file, which is left as it is.
- An argument the tool does not take, one of the wrong type or out of its range, or one missing: `<tool>: ...`, naming it.
- From `ticket_new` and `ticket_from_branch`, naming the tool and the argument, before anything is written:
  - more than 20,000 characters in all its texts: `<tool>: <n> characters in all, at most 20000`;
  - an empty text, `scope_out` aside: `<tool>: <argument> is empty`; a title the board does not take: `a title ...`;
  - a line that starts with `## `, also after up to three spaces, so no text forges a section such as Decisions: `<tool>: <argument>: a line starts with "## ", ...`; `### ` passes;
  - a text that a viewer of Markdown does not show as it is written, `<tool>: <argument> holds ...`:
    - `<!--` anywhere, in code too: `an HTML comment, ...`;
    - a zero-width, control or other character that shows as nothing: `a character that shows as nothing, ...`;
    - a heading whose words are `Description`, `Goal`, `Done means`, `Scope` or `Decisions`, in any case and emphasis: with any number of `#`, in a list or a quote too, or underlined with `---` or `===`: `a heading with the name of a ticket's section ...`;
    - a code fence that is not closed in the same text, that starts after a list mark, a quote mark, a tab or four spaces, or whose lines or end are indented less or more than its start allows; one with more after its marks than a language's name of at most 12 characters; and one a viewer draws (`mermaid`, `math`, `geojson`, `topojson`, `stl`): `a code fence ...`;
    - outside code, an HTML tag, a heading's (`<h2>`) among them: `an HTML tag, ...` or `a line that starts with an HTML tag, ...`;
    - outside code, a link or an image with its address in parentheses, a line that starts with `[...]:`, a character written as its number (`&#68;`), a formula between dollar signs that holds a command or a `%`, or between double ones, and a table: `a link or an image, ...`, `a line that starts with [...]:, ...`, `a character written as its number; ...`, `a formula ...`, `a table, ...`;
    - inline code counts as code when it ends on its own line and no backtick of the text is left over;
  - in `goal`, a list item that starts with `Kind:` or `Plan:`, and a line that opens with Effort in any wording orchestration refuses at the worker's spawn, `- Effort: high` too (`- Plan: yes` starts a plan job without asking the owner first): `<tool>: goal: a list item starts with Kind: or Plan:, or a line opens with Effort, ...`;
  - a known secret value, one that an answer hides: `<tool>: <argument> holds a secret value Arthur knows; name its variable instead`.
- From `ticket_from_branch`, before anything is written, each after `ticket_from_branch: branch: `:
  - a name that is not `t3/` and then letters, digits, `.`, `_`, `/` or `-`: `expected a branch T3 Code made, ...`; one the project's repository does not have: `no branch <branch> in <checkout>`;
  - uncommitted changes in the worktree that has the branch checked out, new files too: `uncommitted changes in <worktree>: <files>; commit them first`, naming up to 10 files, then `and <n> more`;
  - a branch that would change nothing on main, as it is new, merged, undone again or taken over before: `<branch> has nothing ahead of what <checkout> has checked out; ...`;
  - a branch whose ticket is still open: `<branch> is handed over already, as <id>, which is <status>; ...`;
  - a repository whose own Git config names a program, which its Git calls could run: `<file> sets <key>, ...`.
- A branch that shares no commit with main: Git's own reason, `git merge-tree in <folder>: fatal: refusing to merge unrelated histories`.

An unknown tool, resource or method, and a line that is no JSON-RPC 2.0 request, get a JSON-RPC error. Any other argument of the command itself prints the usage on stderr and exits 2. Inside a job the command is refused, `remove` too, as every command its role does not need (`arthur help --help`).
