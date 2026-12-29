# AR0832 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. What marketing-meta reports later reaches the project's lead, never the role agent that uses it

- Kind: feat
- Found by: 2026-12-29-worker-20f7246c (worker), 2026-12-29
- Where: `packages/marketing-meta/src/ads-send.ts:60`, `packages/marketing-meta/src/ads-watch.ts:74`, `packages/marketing-meta/src/instagram-slots.ts:43` and `:70`
- What: read in the code, not run: the daily ads report, the money watch's proposal and the end of an Instagram slot are each a `coordinator-message` with `project` and no `job`, and orchestration's `inbox.ts` gives such a message to the project's lead (`ownerOf`). A role agent that scheduled the post or started the campaign is not told how it ended, and the lead is asked to propose the changes. The roadmap's entry 116 said the plugin "reaches it through 117's routing by `job`"; this branch removed that sentence, since no message of the plugin names a job.
- Suggestion: let a message of the plugin reach the agent that made the draft or the campaign, or one role agent the project's file names. Which of the two is the owner's choice. What stays out: who may run `arthur meta`, and the owner's notices.
- Status: deferred (client summary)
