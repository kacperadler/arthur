# AR0904 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A failed command that prints its own timings is never a loop

- Kind: fix
- Found by: 2026-12-30-worker-625a82b9 (worker), 2026-12-30
- Where: `packages/core/src/run-record.ts:18`
- What: a repeated failed call counts only when its output repeats, as the ticket decides, and only omp's own words are left out of the comparison. A command that prints a time of its own differs at each run: `node --test` ends each test's line with `(1.23ms)` and prints `duration_ms`, so an agent that runs the same failing `npm test` again and again with nothing changed is no longer stopped after 5 times, as it was before this ticket; its time and budget limits still stop it.
- Suggestion: only if a job is seen doing it: a second, higher count for the same failed call whatever it prints (above the parts a mutation run needs). Parsing the timings of each test runner stays out.
- Status: deferred (client summary)
