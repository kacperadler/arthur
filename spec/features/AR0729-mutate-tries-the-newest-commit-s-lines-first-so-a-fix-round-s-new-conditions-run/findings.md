# AR0729 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A fix in a file the branch added is not tried before that file's other lines

- Kind: test
- Found by: 2026-12-26-worker-ecfc5748 (worker), 2026-12-27
- Where: `test/mutate.ts`, `aged` (each hunk's `age`)
- What: mutate ranks a hunk by its newest line, as this ticket asks. `git diff base HEAD` shows a file the branch added as one hunk, so after a fix commit changes one line of it, all the file's mutants rank as newest and are taken in the hash order of `spread`: the fix's own lines have no precedence within the file, and with more than 100 mutants in the newest group they can be left unrun. The same holds for any hunk that joins the fix's lines to older ones. `test/mutate.test.ts`, "a run takes the newest commit's hunks first", shows the older line of `one.ts` taken in the newest group.
- Suggestion: rank each line mutant by its own line's commit (`ages[at + index]`), and each hunk revert by the hunk's newest line; round-robin within a rank as now. It changes what AR0729's Done means says ("the newest commit among each hunk's lines"), so it is the owner's call.
- Budget: 2
- Status: deferred (client summary)
