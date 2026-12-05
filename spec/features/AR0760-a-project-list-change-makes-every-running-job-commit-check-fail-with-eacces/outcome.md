# AR0760 - Outcome

- Merged: 2026-12-05, `cb924637`
- Branch: arthur/2026-12-05-worker-33811750
- Reviews: review-1.md PASS
- Cost: worker $1.57, reviews $0.83; review rounds 1

## What went in

- packages/core/src/job-sandbox.ts: `hidden()` shows the job the projects plugin's folder `<home>/projects` instead of its three list files, so a list renamed over the old one, or made, while the job runs reads anew
- packages/core/test/sandbox.test.ts: the `hidden()` rows expect `+<home>/projects`; a new real-sandbox test renames a new `prefixes` over the old one and makes `checkouts` during a job's run, and the job reads both while an entry made beside the folder stays denied
- packages/core/docs/commands/spawn.md: "The sandbox" says the home shows the folder `<home>/projects` with all it holds (lists and onboarding question counts), and that a list renamed while the job runs reads anew
- docs/deploy.md: what a job reads of the home names the projects plugin's folder, read anew after a project is added or removed, and the onboarding question counts it can now read
- packages/projects/docs/commands/projects.md: the sandbox shows the job the folder `<home>/projects`, so the job reads each list anew after a load rewrites it
- spec/features/AR0760-a-project-list-change-makes-every-running-job-commit-check-fail-with-eacces/findings.md: F1, a projects folder made after a run starts stays hidden to that run

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1912/1984 passed.

## Left open

- Deferred (client summary): F1. A projects folder made after a job's run started stays hidden to that run
