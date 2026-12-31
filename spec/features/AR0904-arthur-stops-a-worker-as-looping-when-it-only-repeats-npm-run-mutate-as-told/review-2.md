# AR0904 - Review 2

- Job: 2026-12-31-review-94a23254
- Branch: arthur/2026-12-30-worker-625a82b9
- Commit reviewed: 8847f7f4c22ab469911ea4b671b7977fd25626d9
- Verdict: PASS

## Final message

## Findings

None block the merge.

**Review 1's finding is fixed in `8847f7f4`**, which changes only `packages/core/test/run-record.test.ts`. With `if (!event.failed || ended === undefined) failures = 0;` cut to `if (ended === undefined) failures = 0;`, 2 of that file's 7 tests now fail.

**Done means, point by point:**
- **Moving output is no loop:** five failed `npm run mutate` calls with different counts end `finished` with their final message (`limits.test.ts:235-240`). The unit test covers the same case.
- **Same output is still a loop:** when only `Wall time` differs, the job is stopped with the same message.
- **The other rules hold:** a successful call, another call, other arguments, another tool or an end with no known start each start the count again. The loop is told once.
- **Descriptions are current:** `spawn.md`, roadmap entry 12 and the comments in `run-record.ts` and `agent-stream.ts` state the new rule. My search of the docs, roles and criteria files found no line with the old one.
- **Checks pass:** the one mutation survivor is equivalent, as listed below.

**Left out beyond `Wall time`:** the busy-shell line, blank lines and the `artifact://` number are also ignored. These are omp's own varying words, and both the busy-shell line and `artifact://` numbers appeared in this session's tool output. Each has a test that fails without it.

## Notes

- (minor) packages/core/src/run-record.ts:17: a command's own line identical to omp's is left out too. Already named in review 1; the worker keeps it, since the text alone cannot show who printed it.

F1 in `findings.md` already covers commands that print their own timings, so I add nothing to it.

## Checks

All ran on `8847f7f4`.

- **`npm run check && npm test`:** `tsc` clean. 2632 tests, 2566 pass, 0 fail, 66 skipped, which matches the worker's claim. The skips I saw name a missing systemd user manager or refused Unix sockets. No file the branch touches is in the yellow list.
- **`npm run mutate`:** 24 mutants, 23 caught, 1 survived, none left unrun. The survivor, `packages/core/src/agent-stream.ts:9: hunk reverted to the base`, is equivalent: the line is only a type, which Node strips.
- **Mutations by hand in `run-record.ts`, against `run-record.test.ts`:** 14 tried, 14 caught.
  - Count rules: success condition removed, unknown end no longer resetting, limit 6, count restarting at 0, loop told again.
  - Comparison: call left out, output left out, raw output compared.
  - Omp's words: blank lines kept, all omp lines kept, busy-shell line kept, artifact number kept, no start anchor, no end anchor.
- **Unmutated control:** `run-record.test.ts` and `limits.test.ts` together, 26 tests, 26 pass.
- **`npx arthur spawn --help`:** prints the updated `limit: loop` text.
- **Tree:** every mutation is restored, `git status --short` was empty after them, and HEAD is `8847f7f4`.

PASS