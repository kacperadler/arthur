# AR0778 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision's marketing-meta row still says drafts and the Facebook writes are to come

- Kind: docs
- Found by: 2026-12-14-worker-46c93687 (worker), 2026-12-14
- Where: `spec/vision.md:78`
- What: the row says "drafts, and each publish, schedule, unschedule or delete, only on the owner's recorded decision, come with roadmap 123 and 124"; entry 123 (drafts and Facebook's writes) is built on this branch, so only Instagram's side (124) is still to come. The vision is the owner's file, so the worker did not touch it.
- Suggestion: one owner's edit of that cell, e.g. "drafts and Facebook's writes are built (123); Instagram's side comes with 124".
- Budget: 0.1
- Status: deferred (client summary)

## F2. marketing-meta sits at exactly its 900-line budget; entry 124 cannot fit without a raise

- Kind: build
- Found by: 2026-12-14-worker-46c93687 (worker), 2026-12-14
- Where: `test/structure.test.ts:42`
- What: with entry 123 the package counts 900 of 900 lines (the structure test's width formula). Entry 124 (the Instagram container path, the timer and its lock, `content_publishing_limit`, unschedule and delete) needs roughly 150 more, and roadmap 124 names no budget raise, unlike 125, which names one of about 120.
- Suggestion: ask the owner for a budget raise in AR0124's planning (a `budget` decision, recorded in that ticket's Decisions), or plan a split that frees lines.
- Status: deferred (client summary)

## F3. the owner's grant still auto-answers an `outside` ask by recommendation (its exclusion list covers class, plan, budget and merge, not outside)

- Kind: fix
- Found by: 2026-12-14-review-bb0df10a (review), 2026-12-14
- Where: `packages/orchestration/src/silent.ts:25`
- What: Use refuses that answer, so no write goes through. But the question shows as answered, and the owner has to answer it again himself. Adding `outside` to that list would keep it open for him, as AR0779 does for policy.
- Status: deferred (client summary)
