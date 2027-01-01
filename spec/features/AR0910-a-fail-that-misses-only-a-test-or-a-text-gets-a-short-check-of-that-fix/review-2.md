# AR0910 - Review 2

- Job: 2027-01-01-review-d6cfa52e
- Branch: arthur/2027-01-01-worker-410b49ec
- Commit reviewed: 9a23f4f69eed4368302a28803c76b38a321d6ff3
- Verdict: PASS

## Final message

**No finding blocks the merge.** The code does what the ticket and the plan's "Reviews" section ask. All four findings of review 1 are fixed: I repeated each of its mutations, and each now fails a test. The only source change since review 1 is the text of the note to the worker.

## Findings

None.

## Notes

- (risk) packages/delivery/src/fix-diff.ts:27: A failed Git call reads as "nothing changed". `fullRound` never sees Git's exit status, so an empty answer from `diff-tree` allows a short check. I confirmed this with a fake Git whose `diff-tree` returns nothing. The reviewer still reads the whole diff, and I know of no ordinary case where that call fails after `merge-base` succeeded.
- (risk) packages/delivery/src/fix-diff.ts:35: Two file names can be confused. If a fix adds code in `src/<byte 0xFF>.ts` and a `//` line in a file really named `src/U+FFFD.ts`, Git shows the second file's lines for both, and the code gets a short check. I confirmed it in a temporary repository. It takes deliberately chosen names, and the reviewer still sees the code in the diff.
- (minor) packages/delivery/src/delivery-options.ts:26: `published` accepts patterns that never match. `./README.md`, `./docs/**`, `docs/` and `docs` all load, but protect no page. `alwaysReview` uses the same check and already had this gap. The values proposed for the owner's config, `README.md` and `docs/**`, have the right form.
- (minor) Worker's final message: It does not list the words it searched and their number of hits, which `verify.md` step 4 asks for. My own searches found no line the branch made false.

**Still to do outside the branch:**
- Add `published` to the owner's project file; until then a fix to those pages can get a short check.
- List the next 20 FAILs after the merge, as the ticket asks.

## Checks, on `9a23f4f6`

- **`npm run check && npm test`:** passed. 2783 tests: 2717 passed, 0 failed, 66 skipped, the same counts as the worker's. The line-budget test passes with `delivery` at 2800, which the ticket's Decisions record.
- **`npm run mutate`: incomplete.** It took mutants 101 to 200 of 311. One call of 1500 s tried 10: 10 caught, 0 survived, 90 not run (time). I did not run it again and mutated by hand instead.
- **Mutations by hand:** 37 tried, 37 caught, run against the delivery test files that cover them. They include:
  - review 1's four survivors
  - the ancestry, merge, deletion, type and mode rules
  - the `AGENTS.md`/`CLAUDE.md`, always-review and published-page rules
  - the `Recheck:` line, `Follows:` and the range judged
  - the `mutate` exemption, the checks on the project's piece, and the hand-back note
- **Worker's earlier survivor, `delivery.ts:141`:** equivalent, as it says. The hunk changes a comment, a return type and the `follows` field, and a test catches the loss of `follows` in the record.
- **Stale lines:** I searched for "next review", `npm run mutate`, `delivery.project(`, `expected { autoMerge` and the renamed functions, and for "review" in the README, the vision and the diagrams.
- **Not checked:** `arthur review --help` as a command (I read the page's source), and a real reviewer doing a short check.
- **Tree:** every mutation is restored and `git status` is clean.

PASS