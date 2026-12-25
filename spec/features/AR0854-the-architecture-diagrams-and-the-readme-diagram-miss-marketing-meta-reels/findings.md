# AR0854 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. arthur.mmd draws built links as planned

- Kind: docs
- Found by: 2026-12-25-worker-c4b98159 (worker), 2026-12-25
- Where: `arthur.mmd`, the `docker`, `youtrack`, `telegram` and `discord` arrows to the outside
- What: the legend says "dotted arrow: planned", and these four arrows are dotted (`-.->`), though their plugins are classed `built` (`docker`: `partial`).
- Suggestion: make the four arrows solid; `slack -.-> sl` stays dotted.
- Status: deferred (client summary)

## F2. The README diagram leaves out activity

- Kind: docs
- Found by: 2026-12-25-worker-c4b98159 (worker), 2026-12-25
- Where: `README.md`, the mermaid block, node `self`
- What: the node reads "manage, develop, stats"; the README's Features list and `arthur.mmd` also have `activity`, built.
- Suggestion: add `activity` to the node. herdr, also absent from the block, stays with AR0703 unless that ticket leaves the README out.
- Status: deferred (client summary)
