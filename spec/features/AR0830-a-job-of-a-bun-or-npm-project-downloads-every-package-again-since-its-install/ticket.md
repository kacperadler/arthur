# AR0830 - A job of a Bun or npm project downloads every package again, since its install cache starts empty

```json
{
  "id": "AR0830",
  "title": "A job of a Bun or npm project downloads every package again, since its install cache starts empty",
  "date": "2026-12-20"
}
```

## Description

Every job's install runs with an empty cache of its own, so a job of a large Bun or npm project downloads every package from the registry before its agent starts. It takes minutes, and longer when the registry is slow. Agents then take the wait for a hang and stop the job. This ticket starts each job's cache from a copy of what is already downloaded, and still never lets a job write the shared cache.

## Goal

Evidence (2026-12-20):
- `cached` and `agentCaches` in `packages/core/src/job-sandbox.ts:156-160` point a job's install and agent at `<record>/cache` (`BUN_INSTALL_CACHE_DIR`, `npm_config_cache`), never the shared caches (AR0456, AR0755), so a job cannot poison another job's install.
- A Bun project's worker of 2026-12-19 logged `750 packages installed [395.89s]` and left a 958 MB `cache` in its record. A worker of 2026-12-20 grew its cache from 297 MB to 761 MB in two minutes while the npm registry answered slowly. A project agent stopped the job before it, after 10 minutes at $0, as hung. The same `bun install --dry-run` in the main checkout finished in 1 s from the shared cache.
- Every finished job's record keeps its own copy of the packages until it is pruned, which costs disk on top.

- Kind: perf
- Plan: yes

## Done means

- `plan.md` in this folder, which the owner approves: the way chosen among those that keep a job from writing the shared cache, measured on this server for Bun and npm (install time and disk with an empty cache and with the chosen way), what happens on a machine or filesystem without reflinks, how the finished jobs' caches are cleaned, and the tickets to build it with their line budgets.
- One way to weigh: before the install, the core fills the record's cache from the shared one (a copy, or a reflink where the filesystem has one; never hardlinks, which would let a job change the shared files), so the job downloads only what is missing.
- The building ticket's test: with a fake shared cache a job's install finds a package there without the network, and a job's write to its copy leaves the shared file unchanged.

## Scope

In:
- `packages/core/src/job-sandbox.ts` or `packages/core/src/wrapper.ts`: fill the cache before the install.
- `packages/core/test/sandbox.test.ts`.

Out:
- Sharing a cache that jobs can write (AR0456, AR0755 keep it closed).

## Decisions
- 2026-12-29: Plan approved by the owner: plan.md at a86131af; the owner: "AR-D972 yes" (AR-D972)
- 2026-12-29: The core's line budget goes from 7750 to 7800, as the approved plan names it (AR-D972); the branch holds exactly 7800.
