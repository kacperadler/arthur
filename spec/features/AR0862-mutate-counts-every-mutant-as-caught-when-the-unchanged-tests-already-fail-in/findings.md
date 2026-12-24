# AR0862 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. State a mutant's test run leaves behind can still make later mutants count as caught

- Kind: test
- Found by: 2026-12-24-worker-88769e7c (worker), 2026-12-24
- Where: `test/mutate.ts`, `unchanged`
- What: a test file is run on the unchanged tree once a call (AR0862 Done means), after the first mutant it catches. A later mutant's run that leaves state outside its TMPDIR (an untracked file in the checkout, a fixed path) can make that file fail from then on, and each later mutant it fails on counts as caught with no new unchanged run. Inference from the code (`sound` is never cleared); not reproduced, and no test of this repository is known to do it.
- Suggestion: after the last mutant, run the files that caught one once more on the unchanged tree, within the deadline, and refuse when one fails; this needs the ticket's "at most once per test file and call" changed.
- Status: deferred (client summary)
