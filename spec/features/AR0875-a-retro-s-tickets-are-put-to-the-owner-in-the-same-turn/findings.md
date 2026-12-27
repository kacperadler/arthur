# AR0875 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A retro with no proposals asks about no earlier retro's ticket

- Kind: chore
- Found by: 2026-12-27-worker-785058e7 (worker), 2026-12-26
- Where: `packages/manage/roles/coordinator/retro-ended.md`, the `On NO PROPOSALS` line
- What: the sentence that asks about an earlier retro's tickets still at `planning` with no question is in step 2, which runs for proposals. The `On NO PROPOSALS` line says to file, commit, create nothing and prune, so a retro with no proposals leaves such a ticket unasked until a later retro that has one. AR0875's Scope is step 2 and the reply lines.
- Suggestion: add to the `On NO PROPOSALS` line that the earlier retros' unasked tickets are asked as step 2 says, before its commit, with `spec/decisions.jsonl` in that commit.
- Status: deferred (client summary)

## F2. The night reply relies on a morning report that may be off

- Kind: fix
- Found by: 2026-12-27-review-95c1fdf2 (review), 2026-12-27
- Where: `packages/manage/roles/coordinator/retro-ended.md:14`
- What: `morningReport` is optional. Without it, the owner only gets a line saying questions wait, with no ids and no later message carrying them. `audit-ended.md` step 4 makes the same assumption. The worker's final message says this, but `findings.md` does not.
- Status: deferred (client summary)
