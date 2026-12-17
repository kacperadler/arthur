# AR0782 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision still says Instagram's writes come with roadmap 124

- Kind: docs
- Found by: 2026-12-16-worker-83a078ac (worker), 2026-12-16
- Where: `spec/vision.md:78`
- What: the marketing-meta row says "Instagram's writes come with roadmap 124"; this branch builds them. The vision is the owner's, so the worker left it.
- Suggestion: the owner rewrites the row so publish, schedule, unschedule and delete cover Facebook and Instagram (roadmap 123 and 124).
- Status: deferred (client summary)

## F2. Meta's media_publish page names 50 posts in 24 hours; the roadmap and the status doc say 100

- Kind: docs
- Found by: 2026-12-16-worker-83a078ac (worker), 2026-12-16
- Where: `packages/marketing-meta/docs/commands/meta.md:21`, `spec/roadmap.md` entry 124
- What: https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media_publish (read 2026-12-16) says "An Instagram professional account can only publish 50 posts within a 24 hour moving period"; roadmap 124 and the `status` line of the command page say 100. The plugin compares `quota_usage` with the `quota_total` Meta answers, so its refusal follows Meta either way; only the two texts may be wrong.
- Suggestion: the owner's smoke run reads `arthur meta status` (`posts left today: <left> of <total>`); the roadmap and the `status` line then say Meta's answered total, not a number.
- Status: deferred (client summary)

## F3. An Instagram slot rewritten by hand together with its key hash publishes at a time the owner never approved

- Kind: security
- Found by: 2026-12-16-worker-83a078ac (worker), 2026-12-16
- Where: `packages/marketing-meta/src/instagram-slots.ts:59`
- What: the timer publishes a due slot when the hash kept in the slot (`key`) is the draft's hash for the slot's `at`. Someone who can write `.arthur/marketing-meta/drafts/<project>/<n>/draft.json` can move `at` and recompute the 12-character sha256 (its inputs are in the draft and `picture.jpg`), and the slot goes at the new time on the old yes; the decision itself was used at `schedule` and is not asked again. A text, picture or time changed without the hash is caught (tests in `instagram-writes.test.ts`).
- Suggestion: keep the decision id in the slot and have `decision.owner` confirm, without using it again, that its key names this exact time and hash before the timer publishes; or keep the slot outside a folder any agent's shell can write.
- Status: deferred (client summary)

## F4. README and the example config still say ads come with 125 to 129

- Kind: docs
- Found by: 2026-12-16-worker-83a078ac (worker), 2026-12-16
- Where: `README.md:49`, `arthur.config.example.ts:320`
- What: the marketing-meta line says "ads with 125 to 129" and the config comment "the ads reads ... come with roadmap 125"; 125 (the ads reads and post stats) and 126 (campaigns from a brief) are merged.
- Suggestion: say the ads reads, stats and campaigns are built, and only each ad's stats, changes and the money watch come with 127 to 129.
- Status: deferred (client summary)

## F5. if two `arthur run` processes sweep at once, one marks the other's live `publishing` slot `unknown` and tells the owner "Arthur stopped while it was publishing it"

- Kind: fix
- Found by: 2026-12-17-review-0dc8dd50 (review), 2026-12-17
- Where: `packages/marketing-meta/src/instagram-slots.ts:29`
- What: The final state is still right (`setState` writes `published` afterwards), so nothing publishes twice. Only `run.ts` calls `start()`.
- Status: deferred (client summary)

## F6. the temporary Page photo is never deleted

- Kind: fix
- Found by: 2026-12-17-review-0dc8dd50 (review), 2026-12-17
- Where: `packages/marketing-meta/src/instagram-post.ts:33`
- What: A throttled slot uploads a new one each minute, up to about 30 for one post. They stay unpublished.
- Status: deferred (client summary)
