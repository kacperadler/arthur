# AR0872 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. ads-commands.ts is past the green zone; `ads start` is a part of its own

- Kind: refactor
- Found by: 2026-12-26-worker-851f6d21 (worker), 2026-12-26
- Where: `packages/marketing-meta/src/ads-commands.ts`, `start`
- What: `test/structure.test.ts` prints the file as yellow (over 200 lines). `start` has one caller, `campaignCommand`, and its own job (the account's limit, the decision, the writes to Meta); the rest of the file is the verbs' dispatch, `show`, `discard` and the reads that `ads-changes.ts`, `ads-add.ts` and `ads-stats.ts` import.
- Suggestion: move `start` to `ads-start.ts`; no behavior change. It needs a few lines of the package's budget for the imports.
- Status: deferred (client summary)

## F2. a JSON server error counts as a refusal

- Kind: fix
- Found by: 2026-12-26-review-586b56c6 (review), 2026-12-26
- Where: `packages/marketing-meta/src/ads-commands.ts:177`
- What: Only failures with cause `unanswered` stay in `sent`. `graph-api.ts` gives any JSON error body no such cause, a 5xx or Meta's transient codes included. If Meta had applied that write anyway (inferred from the code, not reproduced), the id leaves `sent`, and a later pause by hand would be undone without a word.
- Status: deferred (client summary)
