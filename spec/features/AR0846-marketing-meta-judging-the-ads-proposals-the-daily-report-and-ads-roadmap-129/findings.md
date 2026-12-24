# AR0846 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision still says roadmap 129 is to come

- Kind: docs
- Found by: 2026-12-23-worker-6580846d (worker), 2026-12-23
- Where: `spec/vision.md:78` and `spec/vision.md:99`
- What: both lines say `roadmap 122 to 126 built, 127 to 129 ... to come`; with this branch 129 is built (127 and 128 are on main already). The vision is the owner's, so the branch does not edit it. AR0858's scope covers the words for 127 and 128 only.
- Suggestion: say `122 to 129 built` in both places, in AR0858's edit of those lines, and add the daily ads report and `/ads` to the marketing-meta row.
- Budget: 0.5
- Status: deferred (client summary)

## F2. `npm run mutate` reports every marketing-meta mutant as caught

- Kind: test
- Found by: 2026-12-24-review-8a94d46e (review), 2026-12-24
- Where: `test/mutate.ts` (the `SCOPE` Landlock domain), `packages/marketing-meta/test/meta-ads-campaign.test.ts:273`
- What: inside mutate's Landlock domain `linkSync` across two folders fails with `EXDEV`, so that test file fails with no mutant applied, and every mutant that reaches it counts as caught: a no-op mutant was reported caught. `test/mutate.ts` never checks that the unmutated tests pass first.
- Suggestion: mutate runs each test tier unmutated, inside the same domain, and refuses (or names it) when it fails; then either `SCOPE` allows linking across folders or the test makes its hard link where the domain lets it.
- Budget: 2
- Status: deferred (client summary)
