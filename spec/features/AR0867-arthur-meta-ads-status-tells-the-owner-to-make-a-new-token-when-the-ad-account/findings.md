# AR0867 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A long refusal of the prepaid funds leaves a cut piece of the token advice before the Business Settings step

- Kind: ux
- Found by: 2026-12-26-worker-e2b72b6c (worker), 2026-12-26
- Where: `packages/marketing-meta/src/meta-ads.ts`, `funds`; the 300-character cut is in `packages/marketing-meta/src/graph-api.ts`, `fail`
- What: `funds` drops Meta's token advice by splitting on `; the token lacks`. When the cut at 300 characters falls inside those words, the split finds nothing and their start stays: with a refused funds read (error 200) and a reason of 234, 240 or 245 characters, `ads status` and the doctor print `...; the token la; in Business Settings ...`, `...; the to; ...` and `...; t; ...` (a throwaway run against the fake Graph API). No new-token advice is printed. The doctor did this before AR0867, which left its line unchanged.
- Suggestion: have `call` give the refusal without its advice (or take the caller's next step) so nothing is split out of a cut message; test it with a reason that ends the message inside `; the token lacks`. Other refusals stay as they are.
- Status: deferred (client summary)
