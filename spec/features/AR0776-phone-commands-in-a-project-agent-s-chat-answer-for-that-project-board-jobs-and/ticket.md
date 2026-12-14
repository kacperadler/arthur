# AR0776 - Phone commands in a project agent's chat answer for that project: /board, /jobs and the other project-scoped ones

```json
{
  "id": "AR0776",
  "title": "Phone commands in a project agent's chat answer for that project: /board, /jobs and the other project-scoped ones",
  "date": "2026-12-13"
}
```

## Description

In a project agent's own chat place, a phone command that answers for a project answers for the main project, or for every project, instead of the one whose place it is. The owner asked that a project's channel answers with that project's context: `/board` there shows that project's board, `/jobs` its jobs, and so on for every project-scoped phone command.

## Goal

- Kind: feat

The owner, 2026-12-13, with two screenshots of a project agent's Discord channel: `/jobs` there listed a worker of the `arthur` project beside that project's two workers, and `/board` there listed Arthur's board (AR0086, AR0129, ...), not that project's. His words: "when we have chanell for sepparated project than it should answear with context of this project".

Evidence:
- `arthur board --help`: "Without `PREFIX`, the main project".
- `arthur jobs --help`: "Every project's jobs".
- `arthur help --help`, "Phone commands": a channel routes `/<name> <text>` to the host "with where it came from, its channel, the place the message names ... which the command gets beside the text", so a command can know the place, and `orchestration.project({ chat })` maps a place to its project.

## Done means

- A phone command sent in a project agent's place, with no project of its own (no prefix, no `--project`), answers for that place's project: at least `/board` and `/jobs`, and every other phone command whose shell form takes `--project` or a prefix (the worker lists them in its final message, each with what it answers there).
- A project named in the command (`/board AR`) still wins, in any place.
- In the coordinator's place, and in any place no project agent has, every command answers as today.
- The project's place is read from the same `orchestration.project({ chat })` mapping that routes messages to the agent (one source), comparing channel, instance and place as the routing does, so a message through another bot or the bot's main chat stays the coordinator's.
- Each command's doc page (`--help`) says what it answers in a project's place.
- Tests against the fake host: each scoped command in a project's place, in the coordinator's place, with an explicit project in a project's place, through another bot in the same place, and in a place no project has. `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- The core command registry's routing of a phone command (how the place reaches a command) and the orchestration plugin's place-to-project lookup.
- The phone commands that take a project: their handlers and doc pages.
- Their tests.

Out:
- One agent for several projects in one place: AR0775.
- The project agent's own answers (its turns), which already have its project's context.

## Decisions
- 2026-12-13: Ticket approved by the owner: AR0776, project-scoped phone commands answer for the chat project, budget $13.62; the owner: "AR-D782 yes" (AR-D782)
- 2026-12-14: /stopall stops every job of every project, from any chat, as today; no ticket; the owner: "stop all should stop all" (AR-D790)
