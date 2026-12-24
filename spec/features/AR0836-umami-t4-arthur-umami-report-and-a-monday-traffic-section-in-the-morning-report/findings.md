# AR0836 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The diagrams and the setup guide do not name the umami plugin

- Kind: docs
- Found by: 2026-12-24-worker-1d5ef5e8 (worker), 2026-12-23
- Where: `arthur.mmd`, `docs/architecture/core-and-plugins.mmd`, `docs/architecture/versions.mmd`, the README's Mermaid block, `docs/setup.md`
- What: a search for `umami` in `arthur.mmd`, `docs/setup.md` and the other diagrams finds nothing, while each names `dokploy`. The AR0831 plan's T4 lists only the vision row, the README line and the example config, so the branch changes none of them.
- Suggestion: add umami beside dokploy in the three diagrams and a short paragraph to `docs/setup.md` pointing at `packages/umami/docs/umami.md`.
- Status: deferred (client summary)

## F2. The vision's order of the later plugins leaves umami out

- Kind: docs
- Found by: 2026-12-24-worker-1d5ef5e8 (worker), 2026-12-23
- Where: `spec/vision.md`, the paragraph "Order of the later plugins, cheapest first"
- What: the branch adds umami to the plugin table as `later, built`, as the ticket asks. The paragraph under the table says which later plugins were built beside the order (project agents, marketing-meta) and does not name umami. The paragraph is the owner's.
- Suggestion: the owner adds one sentence that umami was built beside the order, or says the row should read `first`.
- Status: deferred (client summary)
