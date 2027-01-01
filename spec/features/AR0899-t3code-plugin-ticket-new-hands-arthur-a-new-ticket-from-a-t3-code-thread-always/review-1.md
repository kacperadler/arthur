# AR0899 - Review 1

- Job: 2027-01-01-review-51a2378d
- Branch: arthur/2027-01-01-worker-2b4250ed
- Commit reviewed: 203167f3bab569f9a817bdaea81274662962372e
- Verdict: PASS

## Final message

No finding blocks the merge. The branch meets the ticket's Done means and the T5 row of the approved plan. I found no departure from the plan's approach or files.

- **Always in planning:** `ticket_new` has no argument for a status, a budget or a decision, and an unknown argument is refused. The ticket's only Decisions line is the plugin's.
- **Refusals:** the forged section, bad kind, over 20,000 characters, known secret value and unknown project are each refused with a test. Each test also checks that nothing was written and nothing sent.
- **Forged section, other spellings:** I ran the pattern over nine heading spellings. Every one that orchestration's `section()` would read as a section or as its end is refused. That includes a byte order mark in front, which the trim removes.
- **Forged Plan or Kind line:** I ran the pattern over 13 spellings. None passes `ticket_new` and is still read by orchestration's `MARK` or `goalKind`.
- **Autopilot:** the rule is general and does not name T3 Code. It also holds when a finding is named beside the source line, and ordinary tickets still pass. `test/t3-thread.test.ts` shows this with the real plugins.
- **Docs:** I searched for the tool, the roadmap entries and the autopilot rules, and found no line the branch made false.

## Notes

- (minor) packages/t3code/src/mcp-server.ts:112: the one surviving mutant is equivalent. Reverting the hunk puts back the same list of secret forms inline, so no test is missing.

F1 (`<!--` in a handed-over text) and F2 (wider spellings of Effort) in `findings.md` are still open for the merge to settle. I have nothing to add to either.

## Checks

All ran on `203167f3`; the checkout was clean afterwards.

| Check | Result |
| --- | --- |
| `npm run check && npm test` | `tsc` printed no errors; 2784 tests: 2718 passed, 0 failed, 66 skipped. The skip lines name no systemd user manager or no Unix sockets in this sandbox. This matches the worker's counts. |
| `npm run mutate` (mutants 27 to 126 of 126) | The first call left 14 not run (time). The second finished: 100 mutants, 99 caught, 1 survived (the one in the note). The 26 not run are the first 26, which the worker's run took. |
| 18 mutations by hand in `hand-over.ts` and `autopilot.ts` | All caught. They covered the size limit, heading indent and tab, each of Kind, Plan and Effort, case, the goal-only check, JSON-escaped secrets, trimming, the message's project, the local date, and the `WRITTEN` rule, its section and its anchor. |
| `git merge-tree --write-tree` with main at `0d2949c8` | A tree and no conflict. |
| `arthur mcp --help` in a temporary folder | Exit 0, and it prints the `ticket_new` section. |
| `arthur mcp` by hand in the same folder | Not exercised: the CLI refuses it inside a job, as designed. The suite's own real-CLI tests in `packages/t3code/test/t3code.test.ts` and `test/t3-thread.test.ts` cover the hand-over and its log, and passed. |

PASS