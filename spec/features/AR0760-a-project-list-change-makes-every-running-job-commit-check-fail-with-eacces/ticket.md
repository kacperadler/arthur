# AR0760 - A project-list change makes every running job commit check fail with EACCES until the job is continued

```json
{
  "id": "AR0760",
  "title": "A project-list change makes every running job commit check fail with EACCES until the job is continued",
  "date": "2026-12-04",
  "budget": 5
}
```

## Description

When a project is added or removed while jobs run, every running job loses read access to the project lists its commit check needs, so each of its commits fails at the hook until the job is continued. After this ticket a job keeps reading the new lists, and adding a project mid-run breaks nothing.

## Goal

The vision says adding a project is one folder and one config line. Doing that while jobs run makes every commit in a running Arthur job fail at the hook until the coordinator continues each job.

Evidence (audit 2026-12-04):

- `packages/projects/src/projects.ts:54,91-99`: on a project-list change, any `arthur` load outside a job rewrites `<home>/projects/checkouts`, `folders` and `prefixes` under a temporary name and renames it over the old file, giving each a new inode.
- `packages/core/src/job-sandbox.ts:116` shows the job those three files by path; the script at `:49-52` grants the read on the inode it opens (`O_PATH`) when the run starts.
- Throwaway run: a sandboxed `sh` read `prefixes`; after a rename over it from outside, the second read failed with `cat: …/home/projects/prefixes: Permission denied`.
- `test/other-projects.ts`, Arthur's commit-msg check, in the sandbox: `first commit check exit 0`, then after the outside rewrite `Error: EACCES: permission denied` and `second commit check exit 1`; `test/other-projects.ts:38` calls `readFileSync` after `existsSync` with nothing to catch it.
- `spec/features/AR0749-*/plan.md:62-66` named this and it was never ticketed.

- Kind: fix

## Done means

- A sandbox test renames a new `prefixes` over the old one during a job's run and the job then reads the new content; it fails on today's code.
- The job sees the `<home>/projects` folder instead of the three files; what else of the home a job sees stays as it is.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/core/src/job-sandbox.ts`: show the `<home>/projects` folder, not the three files.
- `packages/core/test/`: the sandbox test above.

Out:
- `keep()` in `projects.ts` keeps writing under a temporary name and renaming.
- Hiding the `onboarding/<job>` counts that folder also holds: jobs can read them after this change.

## Decisions

- 2026-12-04: Source: audit spec/quality/2026-12-04.md
- 2026-12-05: Ticket approved by the owner: A project-list change makes every running job commit check fail with EACCES until the job is continued; the owner: "AR-D752 yes" (AR-D752)
