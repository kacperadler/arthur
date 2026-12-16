# AR0794 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A scheduled facebook state without an id leaves its draft stuck

- Kind: fix
- Found by: 2026-12-16-worker-15976474 (worker), 2026-12-16
- Where: `packages/marketing-meta/src/meta-writes.ts:99`, `packages/marketing-meta/src/draft-command.ts:24`
- What: a hand edit that drops `id` from a `scheduled` facebook state (or a historical broken write) leaves the draft unmovable: `unschedule` refuses with the misleading line "draft <p>/<n> is scheduled on facebook, not scheduled: nothing to unschedule", `draft edit` and `draft drop` refuse any scheduled draft, and `delete facebook <id>` cannot match a missing id. Seen while testing the no-id hand edit (meta-writes.test.ts, "unschedule refuses an id off the project's Page...").
- Suggestion: treat a `scheduled` state without an id as broken in `unschedule`'s first refusal, naming what to do (restore the id by hand, or a reset path); out: any command that frees a draft silently.
- Budget: 1.5
- Status: deferred (client summary)

## F2. unschedule's key does not cover the slot, so a hand edit of `at` after the yes re-arms it against a live post

- Kind: security
- Found by: 2026-12-16-worker-15976474 (worker), 2026-12-16
- Where: `packages/marketing-meta/src/meta-writes.ts:106`
- What: the live-slot check reads `at` from `draft.json`, but the unschedule key (`meta unschedule <p>/<n> <post id> <hash>`) hashes text, alt, picture and networks only, not `at`. After the owner's yes, a hand edit moving `at` into the future keeps the key valid and passes the new went-live check, so the recorded yes can still DELETE a post that went live. The id is pinned by AR0785; the slot is not. Inference from the key shape in `hashOf` (no `time` argument on the unschedule call); not reproduced end to end.
- Suggestion: name the slot in the unschedule key as schedule's key names the UTC minute, so an edited `at` breaks the key before any request, like a rewritten id (AR0785); out: reading Meta's `scheduled_posts` to correct states (this ticket's Scope Out).
- Budget: 1.5
- Status: deferred (client summary)

## F3. the budget raise Decision is still missing

- Kind: fix
- Found by: 2026-12-16-review-ff54d125 (review), 2026-12-16
- Where: `spec/features/AR0794-.../ticket.md`
- What: Before or at the merge, the coordinator adds `2026-12-16: marketing-meta's line budget in test/structure.test.ts raised from 1190 to 1209: the slot, Page and at checks AR0794 adds to meta-writes.ts.` and `outcome.md` names the raise.
- Status: deferred (client summary)
