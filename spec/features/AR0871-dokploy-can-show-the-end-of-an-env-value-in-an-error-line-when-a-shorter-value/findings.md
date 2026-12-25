# AR0871 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. dokploy hides a sent env value only where Dokploy quotes it as it was sent

- Kind: security
- Found by: 2026-12-25-worker-a1314e9b (worker), 2026-12-25
- Where: `packages/dokploy/src/dokploy-api.ts`, `call`, the `line.startsWith(each, at)` match
- What: a value is matched as it was sent, after the cleaning of control characters and runs of spaces. An error that quotes it in another form, JSON-escaped (`a"b` as `a\"b`, a newline as `\n`) or cut short, would show it or its part. That Dokploy words an error that way is an inference: none was observed.
- Suggestion: first see which forms Dokploy's error bodies really use; then match those forms too, or print no Dokploy message for a write that sends env values.
- Status: deferred (client summary)
