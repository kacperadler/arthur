# AR0807 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A version bump passes as no stray code with a package.json made a symlink, or its mode changed

- Kind: security
- Found by: 2026-12-17-review-335328c2 (review), 2026-12-17
- Where: `packages/delivery/src/strays.ts:15`
- What: the release-commit exemption reads each changed `package.json` with `git cat-file blob` and compares texts, never the file's mode. A commit on main that bumps the version and also makes `package.json` a symlink whose target text is the bumped JSON, or bumps it and changes its mode (`chmod +x`), passes as no stray code: `arthur merge` goes on without the owner's take-main. Reproduce: in a repository with `package.json` at `"version": "1.0.0"`, commit its bumped text with `git update-index --chmod=+x package.json`; `codeCommits` leaves that commit out. A mode change alone, with no bump, is still code (merge-main.test.ts).
- Suggestion: read the changed paths with `git diff-tree -r -z --no-renames` (raw, not `--name-only`) and exempt a `package.json` only when its old and new modes are both `100644`; a test row each for the symlink and the mode change beside a bump. Out: any other check of the file's content.
- Status: deferred (client summary)
