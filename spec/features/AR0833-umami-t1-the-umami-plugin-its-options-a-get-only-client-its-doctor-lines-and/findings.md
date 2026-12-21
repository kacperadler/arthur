# AR0833 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. dokploy and marketing-meta hide the token before they drop control characters, so a server's text can rebuild it

- Kind: security
- Found by: 2026-12-20-worker-f578bbcf (worker, from review 2026-12-20-review-e6ff33ca's finding 1 on umami), 2026-12-20
- Where: `packages/dokploy/src/dokploy-api.ts:28`, `packages/marketing-meta/src/graph-api.ts:72`, `packages/marketing-meta/src/meta-command.ts:83`
- What: `fail` writes the token `[token]` first and only then runs `text()`, which drops C0 and C1 control characters. An error message that holds the token with a control character inside it (`<first half>\u0001<second half>`) is not matched by `replaceAll`, and dropping the character rebuilds the whole token in the error line, which reaches the coordinator's transcript and logs. `meta-command.ts`'s `print` masks after `text()`, so it is safe for control characters, but a value cut later could still print part of a token. The same `text()` keeps Unicode's direction marks (U+202A to U+202E, U+2066 to U+2069) and line separators (U+2028, U+2029), which can reorder what a terminal shows. Only the configured server, or a proxy before it, can send such text; both already hold the token. Reproduce: script a 500 whose message is the token split by `\u0001`, and read the error line.
- Suggestion: clean first (whitespace, control and direction characters), then mask, then cut, as `packages/umami/src/umami-api.ts` `fail` and `text` do since this branch, with a test row of a token split by a control character in each plugin. Out: any change to what the plugins print otherwise.
- Status: deferred (client summary)
