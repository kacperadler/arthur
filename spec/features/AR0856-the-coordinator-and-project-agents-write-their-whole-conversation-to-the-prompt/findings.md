# AR0856 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A usage window at or over limits.warnAt changes the models lines on every turn

- Kind: perf
- Found by: 2026-12-23-worker-2fbf5892 (worker), 2026-12-23
- Where: `packages/models/src/usage.ts:83`
- What: `windowText` says `resets in <time left>`, and the models plugin's `coordinator.context` lines carry it for each window at or over `limits.warnAt`. The text then differs from minute to minute with the time alone, so the context's message sends the models part again on each turn (read from the code; not run). The system prompt and the cache are not affected: it is a few lines per window.
- Suggestion: give the context's line the reset as an instant (`resets at <HH:MM> on <day> <date>`); `arthur usage` may keep the time left.
- Status: deferred (client summary)

## F2. The fake agent's conversation is a part with its own job inside fake-agent.ts

- Kind: refactor
- Found by: 2026-12-23-worker-2fbf5892 (worker), 2026-12-23
- Where: `packages/core/src/fake-agent.ts:58`
- What: AR0856 took `fake-agent.ts` to 220 lines, yellow, at the edge of red. Its new part, omp's session entries (`session.jsonl`, `--continue`, compaction and `/clear`, the conversation the model is sent), stands apart from the playing of steps.
- Suggestion: move the entries and the conversation into `packages/core/src/fake-session.ts`, added to the test kit's list in `test/structure.ts`; behavior unchanged.
- Status: deferred (client summary)

## F3. A raw secret can match across a JSON escape and break `coordinator context --parts`

- Kind: fix
- Found by: 2026-12-24-review-63ddffbc (review), 2026-12-24
- Where: `packages/core/src/secret-names.ts:19`
- What: the CLI names secrets in the text it prints, after `--parts` wrote the context as JSON. A value `nabcdefgh` matches from the `n` of a `\n` before `abcdefgh`, and a value ending in `\` takes the backslash of a following `\"`; `JSON.parse` then fails (the review ran both on `secretNames` alone). No value leaks; from the extension's code, the agent gets the shipped role with "could not build your context" while such a text is in the context.
- Suggestion: give `coordinator context --parts` the names per string, before `JSON.stringify`; that needs the core to offer a plugin its hiding function. Other printed text stays as it is.
- Status: deferred (client summary)
