# AR0865 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The 40-link symlink test of the merge's sweep failed once with ELOOP

- Kind: test
- Found by: 2026-12-25-worker-3dffd84a (worker), 2026-12-25
- Where: `packages/delivery/test/merge-checks.test.ts:259`
- What: one `npm run check && npm test` on `d46ff5e0` failed this test alone: `ELOOP: too many symbolic links encountered, stat '<temporary folder>/c7'`, thrown by the test's own `realpathSync`. The full `npm test` before it, on the same commit, had no failure, and the file run alone passed 27 of 27. The branch does not touch `packages/delivery`. The cause was not found.
- Suggestion: reproduce it by running the file repeatedly beside the whole suite, then make the test's setup assertion hold under load; the sweep's code stays unless the failure shows in it too.
- Status: deferred (client summary)
