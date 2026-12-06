# AR0755 - bun install --frozen-lockfile hangs or fails with EACCES on its tempdir inside a sandboxed job

```json
{
  "id": "AR0755",
  "title": "bun install --frozen-lockfile hangs or fails with EACCES on its tempdir inside a sandboxed job",
  "date": "2026-11-30",
  "budget": 9.69
}
```

## Description

A Bun project's install, the job's own install step or the agent's `bun install --frozen-lockfile` inside a sandboxed job, hangs or fails with `EACCES` on Bun's tempdir, so the job cannot install and its agent works without dependencies. After this change Bun installs inside a sandboxed job as npm does, with its cache and tempdir in paths the sandbox lets it write.

## Goal

In a sandboxed worker of a Bun project on 2026-11-30, the job's install step `bun install --frozen-lockfile` hung for 12 minutes (the agent never started; the coordinator stopped and continued the job), and in the continued run the agent's own `bun install --frozen-lockfile` failed at once with `error: bun is unable to write files to tempdir: EACCES`, also with `BUN_TMPDIR`/`TMPDIR` inside the worktree. The sandbox log lists the writable paths (the worktree, the job folder, the repository's git folders, `/tmp`, `/dev`, `~/.omp`); Bun's install cache under the home folder is not among them, which is the likely cause (not confirmed). Two other installs of the same project in jobs that evening passed.

- Kind: fix

## Done means

1. The cause found first, by a repro in a sandboxed job (the sandbox of `packages/core/src/job-sandbox.ts`) on a small Bun project with a lockfile: which path Bun writes that the sandbox refuses, for the install step (`stepSandbox`, which already sets `BUN_INSTALL_CACHE_DIR`) and for the agent's own command (`writable`). The finding names that path and the command's output.
2. A new test in `packages/core/test/sandbox.test.ts` runs `bun install --frozen-lockfile` (skipped with its reason where `bun` is not on the PATH) inside the sandbox and asserts it ends 0 within a time limit; it fails on main today.
3. The fix gives Bun only the path it needs (its cache or tempdir in the job's own folder, as `cached` does for npm), never the whole home folder.
4. `npm test` and `npm run check` pass.

## Scope

In:
- `packages/core/src/job-sandbox.ts`: Bun's cache and tempdir for the agent's commands and the install step.
- `packages/core/src/job-install.ts`: only if the cause is in the install step.
- `packages/core/test/sandbox.test.ts`: the test of Done means 2.

A cause outside these files is reported as a finding and becomes a new ticket, not a larger one.

Out:
- Projects' own install scripts.

## Decisions
- 2026-12-06: Ticket approved by the owner: bun install --frozen-lockfile hangs or fails with EACCES on its tempdir inside a sandboxed job; the owner: "AR-D753 approve, AR-D754 approve, AR-D755 approve" (AR-D754)
