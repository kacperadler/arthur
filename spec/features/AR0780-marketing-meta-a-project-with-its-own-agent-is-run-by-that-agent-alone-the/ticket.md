# AR0780 - marketing-meta: a project with its own agent is run by that agent alone, the coordinator refused

```json
{
  "id": "AR0780",
  "title": "marketing-meta: a project with its own agent is run by that agent alone, the coordinator refused",
  "date": "2026-12-14"
}
```

## Description

Today `arthur meta` runs for a project from the coordinator, or from that project's own agent; a job never, and no agent ever reads a token. The owner wants a project that has its own agent to have its Facebook Page, Instagram account and ad account used by that agent alone. After this, the coordinator's `arthur meta ... --project <p>` for such a project is refused, naming the agent that runs it; a project without an agent stays the coordinator's.

## Goal

The owner, 2026-12-14, of his ad token: "only the [project's] agent should have access to it". The vision already gives a project with its own agent to that agent ("its chat, its job ends and the plugins' messages about it go to it"); the plugin should hold that for the owner's Meta accounts, not leave it to the coordinator's prompt.

Evidence: `packages/marketing-meta/src/meta-command.ts:32-33` refuses only an agent of another project; `packages/marketing-meta/docs/commands/meta.md:7` says "the coordinator for any project".

- Kind: security

## Done means

- From the coordinator's session, every `arthur meta` command (reads, drafts and writes, and every command later entries add) for a project with its own agent (a `chat` in its `orchestration.project(...)`) is refused before it asks Meta anything: `arthur meta: project <p> has its own agent; only agent:<p> runs arthur meta for it`. A test with the fake host: the coordinator refused, the fake Graph API saw no request.
- The project's own agent, and its role agents (`agent:<p>/<name>`), still run every command for it; another project's agent is still refused; a job is still refused. Tests for each.
- A project without its own agent: the coordinator still runs every command for it. A test.
- How the plugin learns a project has its own agent goes through the host (an event, a `collect` or `call` answer orchestration provides), never an import of another plugin, per the styleguide.
- `packages/marketing-meta/docs/commands/meta.md` and `packages/marketing-meta/docs/marketing-meta.md` say who may run it.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/meta-command.ts`: the refusal.
- `packages/orchestration/src/`: an answer naming the projects with their own agent, if no host answer gives it yet.
- `packages/marketing-meta/test/meta-command.test.ts`: the tests.
- `packages/marketing-meta/docs/commands/meta.md`, `packages/marketing-meta/docs/marketing-meta.md`: the rule.

Out:
- The env file: no agent reads a token today (the env guard), and that does not change.
- Other plugins' commands (dokploy, youtrack, github) for a project with its own agent: not asked for.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0780, for a project with its own agent only that agent runs arthur meta, the coordinator refused; the owner: "AR-D792 1, AR-D793 1" (AR-D792)
- 2026-12-14: Run AR0780 on the Fable model with no budget limit (--budget 0); the owner: "AR-D792 1, AR-D793 1" (AR-D793)
- 2026-12-14: Run AR0780 on the Fable model with no budget limit (--budget 0); the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D807)
- 2026-12-14: Merge AR0780; the owner: "AR-D817 1" (AR-D817)
