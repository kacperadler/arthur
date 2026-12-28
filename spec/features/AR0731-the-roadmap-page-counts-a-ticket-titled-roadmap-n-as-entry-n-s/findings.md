# AR0731 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. An entry shows as built once any one of its tickets merges

- Kind: risk
- Found by: 2026-12-27-worker-83ba2c91 (worker), 2026-12-27
- Where: `site/scripts/roadmap.ts:85`
- What: `joinBoard` lets a merged ticket win over every open one, so an entry split over tickets, such as `(roadmap N, core half)` and `(roadmap N, docker half)`, shows as built while the second half is still open, and the open half is not in "Other open tickets" either. On the same day's `spec/build.json` both halves of entry 71 (AR0644, AR0646) are merged, so the page is not wrong today.
- Suggestion: count an entry as built only when none of the tickets naming it is open, or show both states; the title forms stay as they are.
- Status: deferred (client summary)
