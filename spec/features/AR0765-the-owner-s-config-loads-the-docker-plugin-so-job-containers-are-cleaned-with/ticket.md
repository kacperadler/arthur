# AR0765 - The owner's config loads the docker plugin, so job containers are cleaned with their worktree and a daily sweep frees disk

```json
{
  "id": "AR0765",
  "title": "The owner's config loads the docker plugin, so job containers are cleaned with their worktree and a daily sweep frees disk",
  "date": "2026-12-11"
}
```

## Description

The docker plugin is built (roadmap 70 to 72: AR0644 to AR0647, AR0690), but the owner's `arthur.config.ts` does not load it. So nothing Docker leaves behind is ever cleaned on this server, and `arthur docker` does not exist here. Loading it, with the example's settings, turns on the cleanup with each worktree, the cap on Docker's build cache and a daily sweep of leftovers. The config is his file, so the change goes in only on his word.

## Goal

Free disk on this server is close to the floor that stops every job, and Docker's leftovers are most of what could be freed.

Evidence (2026-12-11, ~20:00):
- `df -h /`: 125G, 93G used, 26G free; `keepFree.disk` is `20G` (`arthur.config.ts:41`), so 6 GB more and no job starts.
- `docker system df`: build cache 14.58 GB, 12.02 GB reclaimable; local volumes 242, 7.12 GB, 6.96 GB reclaimable; containers 23, 6 running.
- `arthur.config.ts`: no `@arthur/docker` import and no `docker(` line; `packages/docker` exists.
- `arthur.config.example.ts:430-435`: `docker({ buildCache: "10G", leftoverHours: 48, sweep: { at: "04:00" } })`.

- Kind: chore

## Done means

- `arthur.config.ts` imports `docker` from `@arthur/docker` and lists `docker({ buildCache: "10G", leftoverHours: 48, sweep: { at: "04:00" } })` among its plugins; `arthur config check` passes.
- After the restart, `arthur docker` prints what Docker holds on `local`, and `arthur schedule` lists the daily sweep at 04:00.
- `arthur docker sweep --dry-run` lists what the first sweep would remove, and nothing in it is a running container, a named volume without Arthur's label, or a tagged image; the owner's own preview containers are not in it.

## Scope

In:
- `arthur.config.ts` (the owner's, not committed): one import and one plugin line, on his word.

Out:
- No code change.
- Docker access for jobs: jobs still cannot reach Docker.

## Decisions

- 2026-12-11: Source: the owner's question on the diagram, 2026-12-11
- 2026-12-11: Ticket approved by the owner: AR0765, load the docker plugin in the owner config; the owner: "AR-D764 yes" (AR-D764)
