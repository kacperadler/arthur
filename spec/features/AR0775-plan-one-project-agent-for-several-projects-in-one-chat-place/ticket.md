# AR0775 - Plan: one project agent for several projects, in one chat place

```json
{
  "id": "AR0775",
  "title": "Plan: one project agent for several projects, in one chat place",
  "date": "2026-12-13"
}
```

## Description

The owner keeps several small projects of one client (four landing pages, mostly maintenance) and wants one agent and one chat for all of them, the way a project with a `chat` gets its own agent today. Today each project agent has exactly one project and one place: a second project in the same place is refused at load.

## Goal

- Plan: yes
- Kind: feat

The owner, 2026-12-13: "can we have an agent with multiple projects? for example chanell energia-direct and in this chanell all ED** projects?"

Evidence: `arthur coordinator --help`, "Project agents": "a second project in the same place of the same plugin and instance ... `its chat <chat> is project <other>'s too; each project agent needs a place of its own`". Roadmap 120 (group places, AR0214) puts several agents in one place, but each member is still one project's agent with a place of its own, so it does not give one agent for several projects.

What the plan settles:
- How the config names one agent for several projects (a shared `chat` that several project files name, or a group declared once in `arthur.config.ts`), and what is refused at load.
- What the agent gets: the routing of the place's messages, the `job-ended` and coordinator messages of each of its projects, its context with each project's vision and board, and its working folder and role overrides.
- What `--project` defaults to in its commands, and how it names the project of each job, ticket and decision so one is never mistaken for another.
- How it relates to roadmap 86 to 88 (project agents) and 116 to 121 (role agents, group places), and which roadmap entries it adds or extends.

## Done means

- `plan.md` in this folder, approved by the owner, covering each point above, with the line budget it adds to orchestration.
- The plan's worker writes only `spec/roadmap.md`; the code comes in those entries' own tickets.

## Scope

In:
- `spec/features/AR0775-plan-one-project-agent-for-several-projects-in-one-chat-place/plan.md`: the plan.
- `spec/roadmap.md`: the entries, by the worker after approval.

Out:
- Moving any project to such an agent: the owner's config change after the code exists.

## Decisions
- 2026-12-13: Plan approved by the owner: plan.md at 1e291e64; the owner: "AR-D783 yes" (AR-D783)
