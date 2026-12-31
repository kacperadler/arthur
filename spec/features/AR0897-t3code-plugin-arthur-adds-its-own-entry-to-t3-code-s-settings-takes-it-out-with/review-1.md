# AR0897 - Review 1

- Job: 2026-12-31-review-f8b92328
- Branch: arthur/2026-12-31-worker-a64c1c2b
- Commit reviewed: fae167cf95a4321ba2fd369c78d49a2be8eaca54
- Verdict: PASS

## Final message

No finding blocks the merge. The diff meets each point of the ticket's Done means that can be checked before the merge. The check of real Claude and OMP threads comes after the merge by the ticket's own wording, and its steps are in `packages/t3code/docs/t3code.md`, "Checking real threads".

What I judged closely:
- **Ownership:** an `arthur` entry with another command, another transport type or another Arthur's folder stays, both at the start and on `mcp remove`. I disabled each refusal by hand, and a test failed each time.
- **T3 Code saving at the same moment:** the plugin does not rename over a file that changed since it was read. I removed that check by hand, and two tests failed.
- **Departure from the plan's files:** `json-members.ts` is not in the AR0894 plan, and `t3-thread.ts` now exports `userdata`. The final message gives the reason for in-place editing: a parse and rewrite would move a key like `"1"` and round a long number. That serves the ticket's "keeps its value and order".
- **Surviving mutant:** `t3-thread.ts:14`, "hunk reverted to the base", survives in both the worker's run and mine. It is equivalent, since the base line builds the same path `userdata(env)` returns, so it is not a missing test.
- **Docs:** the README, both diagrams, `docs/setup.md`, the example config, `doctor.md`, `mcp.md` and `t3code.md` match the code. I found no stale line in the roadmap's entry 138.

## Notes

- (minor) packages/t3code/src/t3code.ts:29: `running` ignores the boot id in `run.pid`. After a reboot, a stale file whose pid another process now has makes `arthur doctor` print `t3code entry: missing` instead of `ok (...; arthur run writes it at its next start)`, until `arthur run` starts. The core's own lock reader compares the boot.
- (minor) packages/t3code/src/json-members.ts:17: a single string of about 10 MB in the settings overflows the regular expression's stack (`RangeError`; 1 MB strings pass). `start()` would catch it and leave the file, but its line would not name the file.

## Checks

All ran on `fae167cf`. The checkout was clean after the last one.

| Check | Result |
| --- | --- |
| `npm run check && npm test` | type check passed; 2719 tests, 2653 passed, 0 failed, 66 skipped (no systemd user manager or Unix sockets refused in this sandbox); no t3code file in yellow or red |
| `npm run mutate` | a review's run, mutants 101 to 200 of 269: 99 caught, 1 survived (the equivalent one above), 169 not run (`--max 100`) |
| By hand: `if (textOf(file) === before)` removed in `replace` | 2 of 12 tests in `t3-settings.test.ts` failed |
| By hand: ownership refusal disabled in `removeEntry` | 1 of 12 failed |
| By hand: ownership check removed in `writeEntry` | 1 of 12 failed |
| Random test of `placeAt`, `added` and `without` against `JSON.parse`, 300,000 objects | 0 mismatches |

- **Earlier random runs:** they showed mismatches. In the four I printed, Node v24.21.0's own `JSON.parse` returned the key `"\""` or `"\n"` as `\`, while the plugin's code read it correctly. The 300,000-object run leaves out such one-character escaped keys.
- **Not run by hand:** `arthur run` is refused inside a review job. The evidence for the real CLI is the test in `t3code.test.ts` that starts `arthur run`, `doctor` and `mcp remove`, which passed in the full run. I did not repeat the worker's `t3 doctor --dry-run`.

PASS