# AR0766 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The eval baseline of manage/audit-autopilot predates its new expectation

- Kind: test
- Found by: 2026-12-12-worker-7b5cf0c8 (worker), 2026-12-12
- Where: `evals/baseline.json`, key `manage/audit-autopilot`
- What: this branch adds to `packages/manage/evals/audit-autopilot/scenario.json` the expected call `arthur decision ask --kind plan` for SH0017 with the feat budget $7.80, and a `never` for asking the pre-approved SH0016. The baseline's rate for the scenario was measured by a real model against the scenario without them, so the next `arthur eval` compares a new rate with an old question. A job cannot run the real agent to measure it.
- Suggestion: after the merge, the coordinator runs `arthur eval manage/audit-autopilot --save-baseline` in the main checkout and commits `evals/baseline.json`. Nothing else changes.
- Status: deferred (client summary)
