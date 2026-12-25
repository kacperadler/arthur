# AR0857 - Outcome

- Merged: 2026-12-25, `a7ecb0e9`
- Branch: arthur/2026-12-25-worker-6afbb6ad
- Reviews: none
- Cost: worker $0.91, reviews $0.00; review rounds 0

## What went in

- docs/deploy.md: the token sentence in "Threat model" now says omp's transcript `<record>/session/` is not masked, for the token or the env file's values, until `arthur prune` or `arthur merge` removes the record.
- packages/core/docs/commands/config.md: a new paragraph after "Where a value never goes" says the same for every value listed there.
- spec/features/AR0857-a-job-transcript-in-its-record-keeps-the-long-lived-claude-token-unmasked-though/findings.md: new, with F1 on the coordinator's and project agents' transcripts.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2374/2447 passed.

## Left open

- Deferred (client summary): F1. The docs do not say the coordinator's own transcripts keep a printed token, and no prune removes them
