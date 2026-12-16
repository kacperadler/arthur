# AR0780 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. the coordinator can get past the refusal by changing one environment variable

- Kind: security
- Found by: 2026-12-14-review-c56e93a9 (review), 2026-12-14
- Where: `packages/marketing-meta/src/meta-command.ts:61`
- What: `actor` comes only from `ARTHUR_ORCHESTRATION_FOLDER` (`sessions.ts:46`), which the coordinator's own bash inherits and can change. `ARTHUR_ORCHESTRATION_FOLDER=<home>/orchestration/agents/shop arthur meta scheduled --project shop` passes as `agent:shop`, and `env -u ARTHUR_ORCHESTRATION_FOLDER arthur meta ...` passes as "the owner's shell". The same holds for the older check on another project's agent. So this refusal guards against a slip, as orchestration's docs already say of `actor.chat`, while `meta.md:14` reads as if the Meta accounts were "that agent's alone".
- Status: deferred (client summary)
