# AR0864 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A start after a failed first start turns on an ad set paused by hand meanwhile

- Kind: fix
- Found by: 2026-12-25-worker-f61ec888 (worker), 2026-12-25
- Where: `packages/marketing-meta/src/ads-commands.ts`, `start`: `const before = kept.state === "started"`
- What: a first start that Meta refuses after it set some ad sets `ACTIVE` (the campaign's own POST, or a later ad set's) leaves the record `paused`, so the next start is a first start again and sets every ad set and ad `ACTIVE`, one the owner paused in Ads Manager between the two included, without naming it. Read from the code, not reproduced.
- Suggestion: record that a start wrote ad sets before the first of those POSTs, and treat such a campaign's paused ad sets and ads as a started one's, while still turning on those the failed start never reached. Needs a decision on how the two are told apart.
- Budget: 3
- Status: deferred (client summary)
