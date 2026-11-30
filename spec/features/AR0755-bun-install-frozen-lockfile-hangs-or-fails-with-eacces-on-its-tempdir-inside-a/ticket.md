# AR0755 - bun install --frozen-lockfile hangs or fails with EACCES on its tempdir inside a sandboxed job

```json
{
  "id": "AR0755",
  "title": "bun install --frozen-lockfile hangs or fails with EACCES on its tempdir inside a sandboxed job",
  "date": "2026-11-30"
}
```

## Description

<!-- Two or three sentences: what changes, and for whom. -->

## Goal

In a sandboxed worker of a Bun project on 2026-11-30, the job's install step `bun install --frozen-lockfile` hung for 12 minutes (the agent never started; the coordinator stopped and continued the job), and in the continued run the agent's own `bun install --frozen-lockfile` failed at once with `error: bun is unable to write files to tempdir: EACCES`, also with `BUN_TMPDIR`/`TMPDIR` inside the worktree. The sandbox log lists the writable paths (the worktree, the job folder, the repository's git folders, `/tmp`, `/dev`, `~/.omp`); Bun's install cache under the home folder is not among them, which is the likely cause (not confirmed). Two other installs of the same project in jobs that evening passed.

- Kind: fix

## Done means

<!-- To write with the owner: the cause first (a repro in a sandboxed job), then the fix and the test that fails before it. -->

## Scope

In:
<!-- To write once the cause is known. -->

Out:
- Projects' own install scripts.

## Decisions
