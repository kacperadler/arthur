# AR0791 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision names marketing-meta's entries as 122 to 129, without 133 to 135

- Kind: docs
- Found by: 2026-12-16-worker-392e567d (worker), 2026-12-16
- Where: `spec/vision.md:78`, `spec/vision.md:98`
- What: the marketing-meta row of the plugin table says "being built (roadmap 122 to 129, AR0770)", and the order of the later plugins says "marketing-meta (roadmap 122 to 129) is being built beside them"; this branch adds entries 133 to 135 (Reels and Stories) to the same plugin, so both ranges are now short. The vision is the owner's, so this branch does not change it.
- Suggestion: the owner widens both ranges to "122 to 129, 133 to 135" and names Reels and Stories in the row; roadmap 133's Package line already plans the row's wording, so its ticket can carry this. AR0797 (the vision's marketing-meta row rewritten) touches the same row and may take it first.
- Status: deferred (client summary)
