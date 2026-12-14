# AR0781 - The owner config loads marketing-meta, with a named instance, for his project that has its own agent

```json
{
  "id": "AR0781",
  "title": "The owner config loads marketing-meta, with a named instance, for his project that has its own agent",
  "date": "2026-12-14"
}
```

## Description

The marketing-meta plugin is merged (AR0774) but the owner's `arthur.config.ts` does not load it, so `arthur meta` is unknown on his server. He has put his Page token in the env file under the name of a named instance. Loading the plugin with that instance, and giving his project its `marketingMeta.project(...)` piece, switches the reads on for that project's agent. The config and the project file are his and not committed, so the change goes in only on his word.

## Goal

Evidence:
- `grep marketingMeta arthur.config.ts projects/` finds nothing (2026-12-14).
- The owner, 2026-12-14: the Page token is in the env file as `ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for the instance named after his project, and the ads token as `..._ADS_TOKEN` beside it (read by roadmap 125, not yet built).

- Kind: chore

## Done means

- `arthur.config.ts` imports `marketingMeta` from `@arthur/marketing-meta` and lists `marketingMeta({ instances: [{ name: "<his instance>", tokenEnv: "ARTHUR_MARKETING_META_<INSTANCE>_TOKEN" }] })`; no `adsTokenEnv` until roadmap 125 adds the option.
- His project's file has `marketingMeta.project({ instance: "<his instance>", page: "<Page id>", instagram: "<IG user id>" })`, the ids from the owner.
- `arthur config check` passes; after a restart, `arthur doctor`'s marketing-meta lines are ok, and the project's own agent runs `arthur meta status` and sees the Page's name and the Instagram username (the coordinator does not run it, per AR0780).

## Scope

In:
- `arthur.config.ts` (the owner's, not committed): one import and one plugin entry, on his word.
- His project's `project.config.ts` (not committed): one piece.

Out:
- No code change. The ads token's option comes with roadmap 125.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0781, load marketing-meta in his config with the named instance for his project with its own agent, Page 1561753227012769, Instagram 17841472409132539; the owner: "AR-D794 1" (AR-D794)
