# AR0894 - Plan: a t3code plugin, so a T3 Code thread sees the state, hands over work and gives a branch to Arthur

```json
{
  "id": "AR0894",
  "title": "Plan: a t3code plugin, so a T3 Code thread sees the state, hands over work and gives a branch to Arthur",
  "date": "2026-12-29"
}
```

## Description

The owner works in T3 Code, which runs on the same server as Arthur. A new plugin, `t3code`, lets an agent in a T3 thread read Arthur's state, hand Arthur a ticket, and give it a branch made in that thread. This ticket is the plan only, no code.

## Goal

The owner sees the board, the jobs and the decisions that wait for him without leaving his T3 thread, and work begun there goes on through Arthur's checks, review and merge instead of beside them.

- Kind: feat
- Plan: yes

What he asked for (2026-12-29):

Part 1, read:
- `arthur mcp`: an MCP server over stdio, started by T3 Code on demand. Nothing listens and nothing polls.
- Tools: the board, one ticket, the jobs, a job's last lines, the decisions that wait for him. Short answers, filtered by project.
- The board also as an MCP App view: Claude and Codex threads show it, an OMP thread gets the text.

Part 2, hand over:
- `ticket_new`: a ticket with its full text, always in `planning`.
- `ticket_from_branch`: a ticket whose worker starts from a branch made in T3 Code (`t3/...`), then the usual checks, review and merge.

Limits:
- No tool approves, answers a decision, spawns, stops or merges. He approves on Discord only.
- The plugin provides `actor`, so the log says `t3code`, never `user:terminal`.
- No secret, env value or chat text in any answer.
- No runtime dependency, a line budget of its own, tested with the fake host.

Everything about T3 Code lives in the plugin and exists only while it is on:
- Off, or not in the config: no `arthur mcp` command, no tools, no `t3code` actor, no T3 text in any role or prompt. A test proves it.
- The core and the other plugins do not name `t3code`. What the plugin needs new from the core is general, and the plan says so.
- The rules for agents in T3 threads (work on a branch, never merge to main, hand over through these tools) come from the MCP server's own `instructions`, not from an AGENTS.md.
- When the plugin is off and T3 Code still starts `arthur mcp`, it ends at once with one clear line.
- The one exception is AR0893, which stays in the core: T3 Code and the GitHub CLI write those Git config keys whether the plugin is on or not.

## Done means

`plan.md` in this folder, which the owner approves, holds:

- Part 1 and part 2 split into tickets of at most a day each, part 1 first and useful alone, each with its Done means, its tests and a worker budget (`arthur stats budget`), and the plugin's line budget; a raise of another package's budget is named (the core's 7800 lines are full once AR0830 merges).
- Each tool: its name, its arguments, an example answer and its size limit, what it leaves out and how a secret, an env value or chat text is kept out, what it does without a project, with an unknown one and with a broken board file.
- How each limit above is held by code, not by a prompt: what stops an agent in a T3 thread from running `arthur decision answer`, `arthur spawn` or `arthur merge` in its own shell, and what stays open there, said plainly.
- How `actor` is provided beside the plugins that provide it today, and what the log shows for each tool.
- How a worker starts from a `t3/...` branch: what the core and delivery need for it, what happens to the T3 worktree that has it checked out, uncommitted changes, a branch behind main, commits that break the project's commit rule, the branch moving on after the hand-over, and which checks and review its earlier commits get.
- The MCP App view: what the MCP Apps documentation and T3 Code's own documentation or code say today about which threads show it, each claim with its source and version; what a thread that cannot show it gets.
- The text of the MCP server's `instructions` with the short rules for agents in T3 threads, and the evidence, tried and not only read, that Claude and OMP threads in T3 Code really get it; for a thread kind that does not, another way is proposed that keeps T3 text out of the core, the other plugins and their roles.
- Each thing the plugin needs new from the core or another plugin, as a general interface that does not name T3 Code, with its line cost.
- The test that proves nothing of the plugin is there while it is off or not in the config, and what `arthur mcp` prints then, with its exit code: the core's own answer to an unknown command, if that is one clear line, or what makes it one without naming `t3code` in the core.
- The T3 side: the plugin adds its own `mcpServers` entry to `~/.t3/userdata/settings.json`; the owner adds nothing by hand. The plan gives the exact entry and says when the plugin writes it; that every other key and entry of the file stays as it was; what happens when T3 Code is running and holds or rewrites the file, when the file is missing, not JSON or edited by hand, when an entry of that name is there already and is not the plugin's, and when T3 Code is not installed; whether the plugin takes its entry out when it is turned off, and what does it then, since a plugin that is off does not run; and how he sees that it works.
- What of roadmap entries 75, 76, 77 and 95 and of AR0086 this makes needless, what it does not replace, and a proposal; he decides.
- The questions that are his to answer, each with options and a recommendation.

## Scope

In:
- The plan. It reads `spec/vision.md`, `spec/roadmap.md` (75 to 77, 95), AR0086, `docs/plugin-api.md`, the core's command registry, board and spawn, and the MCP, MCP Apps and T3 Code documentation.

Out:
- Any code: the plan itself changes nothing in T3 Code.
- In the tickets the plan proposes: any change to T3 Code's settings or files but the plugin's own `mcpServers` entry.
- `spec/vision.md` and `spec/roadmap.md`: the plan proposes their lines.

## Decisions

- 2026-12-29: Source: asked by the owner on Discord; the plan starts once AR0893 is live. His second message replaced the AGENTS.md rules with the MCP server's `instructions`, and keeps everything about T3 Code in the plugin. His third: the plugin adds its own `mcpServers` entry to T3 Code's settings, he does not add it by hand, and changing that one entry is in scope.
- 2026-12-30: Plan approved by the owner: plan.md at 4ea644f9; the owner: "AR-D987 1" (AR-D987)
