# AR0805 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. resources' doc says the disk watch asks `collect("channel.alert")`; the code asks `collectEach`

- Kind: docs
- Found by: 2026-12-17-worker-b77dcb4b (worker), 2026-12-17
- Where: `packages/resources/docs/resources.md:74`
- What: "Each alert goes through `collect("channel.alert", text)`", while `packages/resources/src/disk-watch.ts:106` calls `host.collectEach<unknown>("channel.alert", text)` and names the failing plugin in its stderr line (`resources: channel.alert of <plugin> failed: <error>`), which `collect` could not do. Part 3 of AR0799 merged it this way; this branch touches neither file.
- Suggestion: say `collectEach("channel.alert", text)` in that line; nothing else changes.
- Status: deferred (client summary)

## F2. AR0799's two open findings from part 1 land under a ticket that is already merged

- Kind: chore
- Found by: 2026-12-17-worker-b77dcb4b (worker), 2026-12-17
- Where: `spec/features/AR0799-disk-and-inbox-watchdog-alerts-before-the-disk-or-its-inodes-fill-test-folders/findings.md`, F2 and F3
- What: part 1's branch numbered its two findings F1 and F2; main's AR0799 findings.md already held an F1 (from part 3's review), so this merge keeps main's F1 and puts part 1's as F2 (a phone command does not run while the event log cannot be written) and F3 (a handler that throws a value with no prototype makes `emit` throw). Both stay `Status: open`, but AR0799 is merged, so its merge will not settle them.
- Suggestion: AR0805's merge settles them as it settles this file's entries, or the coordinator files them by hand.
- Status: deferred (client summary)
