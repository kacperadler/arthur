# AR0885 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A discard during ads start deletes the campaign and leaves a record of it

- Kind: fix
- Found by: 2026-12-30-worker-98168465 (worker), 2026-12-30
- Where: `packages/marketing-meta/src/ads-commands.ts`, `campaignCommand` and `start`
- What: `ads start` does not hold the campaign's lock, which AR0885 gives to `ads create`, `ads add` and `ads discard` alone. Reproduced on the fake Graph API: an `ads discard` run while a first `ads start` waits for the answer to an ad's `ACTIVE` deletes the campaign on Meta and its record; the start then writes the record again (`mark`), state `paused`, and fails at the next ad set, which Meta no longer has. The record names a campaign that is gone, and the next `ads discard` fails at its `DELETE`, so only removing the record by hand frees the name. From the code, not run: `ads pause`, `resume`, `budget` and `end` hold no lock either.
- Suggestion: run `ads start` and the four changes of `ads-changes.ts` through `holding` of `ads-lock.ts` too, reading the record under it; `ads show` and `ads stats`, which only read, stay out.
- Budget: 1.5
- Status: deferred (client summary)

## F2. ads-commands.ts holds the start beside show and discard

- Kind: refactor
- Found by: 2026-12-30-worker-98168465 (worker), 2026-12-30
- Where: `packages/marketing-meta/src/ads-commands.ts`, 220 lines, yellow
- What: AR0885 took it from 215 lines to the last yellow one, so the next line added makes it red. What reads a campaign back from Meta and makes its key (`every`, the `*_FIELDS`, `campaignLine`, `setLine`, `adLine`, `digest`, `readBack`, `hashOfBack`) is a job apart, with callers in `ads-add.ts`, `ads-changes.ts` and `ads-stats.ts`.
- Suggestion: move those into a file of their own; no behavior changes.
- Budget: 1
- Status: dropped (F1 of AR0872 records the split of this file already)
