# AR0851 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision still calls role agents planned

- Kind: docs
- Found by: 2026-12-26-worker-4096139f (worker), 2026-12-26
- Where: `spec/vision.md:66`
- What: the orchestration row of the plugins table says "Planned: role agents beside a project's agent, each in its own chat, each waking on the jobs it started, talking to each other directly with a hop limit, and later questions with answers, group places and a daily cap". Roadmap 116 (AR0792), 117 (AR0850) and 118 (AR0851) are built; 119 to 121 are not. The vision is the owner's.
- Suggestion: move the role agents, job ownership and the talk with a hop limit to "Later, built" in that row; questions with answers, group places and the daily cap stay planned.
- Status: open
