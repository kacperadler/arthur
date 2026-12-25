# AR0850 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision still calls role agents planned

- Kind: docs
- Found by: 2026-12-25-worker-7fb97695 (worker), 2026-12-25
- Where: `spec/vision.md:66`
- What: the orchestration row of the plugins table says "Planned: role agents beside a project's agent, each in its own chat, each waking on the jobs it started, talking to each other directly with a hop limit, ...". Role agents with their own chats (roadmap 116) and waking on the jobs they started (117) are built; talking to each other (118) and what follows are not. The vision is the owner's, so the worker did not change it.
- Suggestion: move "role agents beside a project's agent, each in its own chat, each waking on the jobs it started (roadmap 116, 117)" from "Planned" to "built"; 118 to 121 stay planned.
- Status: open
