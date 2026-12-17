# AR0802 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Unschedule's "the post is gone" rests on two signals that can also mean something else

- Kind: fix
- Found by: 2026-12-17-worker-6bcb8cf8 (worker), 2026-12-17
- Where: `packages/marketing-meta/src/meta-post.ts` (`postOf`, `scheduledPostOf`)
- What: unschedule frees a draft with nothing sent when (a) a recorded post id's read answers error 100/33, whose message reads "does not exist, cannot be loaded due to missing permissions, or does not support this operation", or (b) no scheduled post of the Page holds a recorded bare photo id. (a) is also what a token without access to the post gets; (b) is also true of a post the owner published early by hand in Meta Business Suite before its slot. In either case the draft says `draft` while the post is still on Meta. Nothing is deleted, so no work is lost, but `arthur meta drafts` misleads until `arthur meta posts`/`scheduled` is checked. Neither case was reproduced against the real API (inference from Meta's error text and the scheduled_posts edge's meaning).
- Suggestion: before freeing the draft, read the post's `is_published` (Page Post field) for (b) and `/{page}/published_posts` for a post holding the photo; for (a), confirm with the Page's `scheduled_posts` edge that the id is not listed. Leave the 100/33 detection in `graph-api.ts` as it is.
- Status: open
