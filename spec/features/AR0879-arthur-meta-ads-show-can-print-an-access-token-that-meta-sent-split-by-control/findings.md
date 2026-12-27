# AR0879 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. `mask` throws an error that quotes the token when the token is thousands of characters long

- Kind: security
- Found by: 2026-12-27-worker-4212790b (worker), 2026-12-27
- Where: `packages/marketing-meta/src/graph-api.ts`, `mask`
- What: `mask` builds one regex per token. For an 8000-character token V8 refuses it with `SyntaxError: Invalid regular expression: /.../: Stack overflow`, whose message holds the regex source, so every character of the token. Run in node with the regex of the base (`[\p{Cc}\p{Cf}]*` between characters) and of AR0879's branch: both throw at 8000 and work at 2000. Meta's tokens are a few hundred characters, so this takes a wrong value in the env file or a hostile `access_token` in the Page's answer.
- Suggestion: refuse a token over 1000 characters where it enters `hide` (the load in `marketing-meta.ts`, `readPage` in `meta-page.ts`), never naming its value. marketing-meta is at its line budget.
- Budget: 1
- Status: deferred (client summary)

## F2. The `targeting:` and `special [...]` lines of `ads show` print DEL, C1 and bidi characters as Meta sent them

- Kind: security
- Found by: 2026-12-27-worker-4212790b (worker), 2026-12-27
- Where: `packages/marketing-meta/src/ads-commands.ts`, `shown()`
- What: every other value of `ads show` goes through `text`, which drops control characters. `JSON.stringify` escapes C0 controls and lone surrogates only: `JSON.stringify("a\u009b\u007f\u202eb")` keeps U+009B, U+007F and U+202E raw (run in node). `special [...]` joins Meta's strings without `text`, so it keeps C0 too (by that line's code). U+009B starts a terminal control sequence and U+202E reorders what the owner reads before his yes. A token split by any of them is still masked.
- Suggestion: clean the strings of both lines with `text` (and format characters) before they are printed; the key's hash stays over what Meta holds. A targeting holding such a character then prints differently than today.
- Budget: 1
- Status: deferred (client summary)
