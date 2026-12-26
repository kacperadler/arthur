# AR0847 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A draft edited or dropped while it is being published is recorded published over the new content

- Kind: fix
- Found by: 2026-12-26-worker-bccdaf92 (worker), 2026-12-26
- Where: `packages/marketing-meta/src/meta-facebook.ts` (`facebookReel`, `facebookPost`), `packages/marketing-meta/src/draft-command.ts:21`
- What: from the code, not run: while `publish` sends a draft, its Facebook state stays `draft`, so `draft edit` and `draft drop` are accepted; the publish then writes `published` and the post's id into the edited draft (`setState` reads the draft again), or nowhere when it was dropped. What goes to Meta is what the owner approved (text read at the start, the video copied aside); only the record is wrong. The window was one 30 s request for a post (entry 123); a reel's upload has up to 15 minutes, twice.
- Suggestion: mark the network `publishing` under the draft's lock before the first request, as the Instagram slot does, and turn a `publishing` left by a killed command into `unknown`.
- Status: deferred (client summary)

## F2. a reel that fails Meta's processing after the finish call loses its video id

- Kind: fix
- Found by: 2026-12-26-review-6dd8d510 (review), 2026-12-26
- Where: `packages/marketing-meta/src/meta-facebook.ts:62`
- What: `failure(write, "facebook", error)` gets no `id`, so the draft is `failed` and only its error line names the video. In a probe, a reel scheduled with `video_state=SCHEDULED` and then answered `video_status: error` could not be removed: `delete facebook <video id>` said "is not a post id" and `unschedule` said "not scheduled". Whatever Meta still holds must be removed in the app. Suggestion: keep the id on this `failed` state and let `delete` accept it.
- Status: deferred (client summary)
