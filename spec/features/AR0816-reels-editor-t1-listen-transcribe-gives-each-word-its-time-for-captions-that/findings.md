# AR0816 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. "two arthur spawn processes at once" failed once under the full suite, and its error hides why

- Kind: test
- Found by: 2026-12-18-worker-382be2aa (worker), 2026-12-18
- Where: `packages/core/test/spawn.test.ts:236`
- What: `npm test` on fd3fd622 failed this one test (2197 tests, 2130 passed, 1 failed, 66 skipped) with only `Error: exit 1` from line 236; the same file run alone right after passed 17 of 17, and the next full `npm test` passed it. The branch touches neither the core nor this file. The rejection keeps the child's exit code and drops its stderr, so the line `arthur spawn` printed (a lock, a Git refusal, a timeout under load) is lost and the cause cannot be told from the run.
- Suggestion: collect the child's stderr in `once` and put it in the error, `exit ${code}: ${err}`, so the next failure names its cause; a fix of the race itself waits for that line. Nothing else in the test changes.
- Status: deferred (client summary)
