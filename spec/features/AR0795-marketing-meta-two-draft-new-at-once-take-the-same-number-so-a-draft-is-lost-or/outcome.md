# AR0795 - Outcome

- Merged: 2026-12-16, `f1c733a6`
- Branch: arthur/2026-12-16-worker-a6dc3866
- Reviews: review-1.md PASS
- Cost: worker $5.73, reviews $0.47; review rounds 1

## What went in

- packages/marketing-meta/src/drafts.ts: `claim` takes `draft new`'s number by creating its folder without `recursive`, over a fixed list of 100 numbers; it moves to the next on `EEXIST` and refuses when all 100 are taken. `numbers` lists only 1–6 digit folders that hold a `draft.json`.
- packages/marketing-meta/src/draft-command.ts: `draft new` writes its picture and `draft.json` only into the folder `claim` created.
- packages/marketing-meta/test/draft-command.test.ts: tests for a taken number (folder or file), the taken folder left untouched, a folder without `draft.json` neither listed nor shown, the `EACCES` refusal, the 100-try limit and its refusal, two processes writing at once, and which folder names count as drafts.
- packages/marketing-meta/docs/commands/meta.md: the Drafts section says how `draft new` claims its number, the 100-try limit, and that a folder without its `draft.json` is not a draft.
- test/structure.test.ts: marketing-meta's line budget goes from 1209 to 1231.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2015/2087 passed.

## Left open

- Findings: none; no findings.md on this ticket.
