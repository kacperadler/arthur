# AR0214 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The public decision log names a real client

- Kind: security
- Found by: 2026-12-13-worker-1d0b5788 (worker), 2026-12-13
- Where: `spec/decisions.jsonl:1556-1557` (AR-D774)
- What: the question and the answer of AR-D774 name a real client of the owner and the project built for it, in Arthur's public repository; the review criteria forbid a committed file naming a real client or what is built for it. `git grep -c -i '<the client name>'` finds these 2 lines and no others.
- Suggestion: the coordinator's role (or `arthur decision ask`) writes a made-up name or the project's prefix for work outside Arthur in Arthur's own decision log; whether to rewrite the two lines already pushed (history keeps them) is the owner's call. Out: the rest of the log.
- Status: deferred (client summary)
