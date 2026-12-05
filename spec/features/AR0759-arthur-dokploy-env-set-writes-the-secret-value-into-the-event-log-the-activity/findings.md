# AR0759 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A value given as a word to `env set` is refused, yet its `command-ran` still logs it

- Kind: security
- Found by: 2026-12-05-worker-1762c024 (worker), 2026-12-05
- Where: `packages/core/src/cli.ts:50`
- What: `arthur dokploy env <app> set <NAME> <value>` is now refused before any request (`env set reads the value of <NAME> on standard input, never as a word, ...`), but the core logs `command-ran` with the full `args` after every command, refused or not, so the value typed by mistake still lands in `events.jsonl`, the activity day files and `/log`. The dokploy test "env set run by arthur takes the value on stdin ..." shows it: the second `command-ran` holds `["env", <app>, "set", "OTHER", "s3cr3tAsWord"]`. The doc's refusal line says so, so the owner knows to replace such a secret.
- Suggestion: let a command declare which of its words are never logged (or have the core log only the words up to a plugin-given count for a refused call), so a mistyped secret never reaches the log; out: cleaning lines already written.
- Status: deferred (client summary)

## F2. `env set` waits forever on a standard input that stays open

- Kind: ux
- Found by: 2026-12-05-review-53b45d95 (review), 2026-12-05
- Where: `packages/dokploy/src/dokploy-env.ts:30`
- What: a caller that forgets the pipe while its stdin is an open pipe that never ends (a tool runner's, for one) gets no refusal: `Array.fromAsync(process.stdin)` waits for an end that never comes, with no message. A terminal and an empty input are refused; this case is neither. Also seen in the same review: a value piped as `value\r\n` keeps its `\r`, as only one `\n` is dropped.
- Suggestion: give the read a time limit (a few seconds with no byte at all) that refuses with the same `pipe it in` line; out: a limit on how long a value may take once bytes came.
- Status: deferred (client summary)
