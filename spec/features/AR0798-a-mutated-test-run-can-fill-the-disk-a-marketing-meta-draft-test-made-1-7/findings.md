# AR0798 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A mutant's test run can still fill the inodes before mutate kills it

- Kind: fix
- Found by: 2026-12-16-worker-5d20db59 (worker), 2026-12-16
- Where: `test/mutate.ts:20` (`RUN_MS`, 600 s) and `passes`
- What: mutate now removes a test run's TMPDIR when the run ends, but nothing bounds what the run writes while it lasts. The runaway mutant of AR0795's `claim` (33994c45, `return String(n);` deleted) made 1,698,336 folders in about 125 s in a reproduction (`ps` etimes 125 when it was killed), about 13,500 a second; at that rate the 600 s RUN_MS allows about 8 million inodes, far more than the 5,257,254 free on `/` that day (`df -i /`), so the disk fills before the kill and the removal come. The bound AR0795 puts on that loop (36ee952d) stops this one mutant, not the next loop of another file.
- Status: open
