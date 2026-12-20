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

## Done means

To be set with the owner. One way: before the install, the core fills the record's cache from the shared one (a copy, or a reflink where the filesystem has one; never hardlinks, which would let a job change the shared files), so the job downloads only what is missing, and nothing a job writes reaches the shared cache. A test with a fake shared cache shows a job's install finding a package there without the network, and a job's write to its copy leaving the shared file unchanged.

## Scope

In:
- `packages/core/src/job-sandbox.ts` or `packages/core/src/wrapper.ts`: fill the cache before the install.
- `packages/core/test/sandbox.test.ts`.

Out:
- Sharing a cache that jobs can write (AR0456, AR0755 keep it closed).

## Decisions

<!-- - YYYY-MM-DD: one decision the human made, in one line. -->
