# AR0886 - Review 1

- Job: 2026-12-29-review-2f1dd86e
- Branch: arthur/2026-12-29-worker-1490ddbf
- Commit reviewed: b0b904d9f8e83a7d785c1f346261402740af5125
- Verdict: PASS

## Final message

No blocking findings. The diff does what the ticket asks and stays inside its Scope: one test, plus the ticket's own `findings.md`.

- **Limits:** the cases that end by themselves now have 60 s, for Chatterbox, Piper and ffmpeg. Only `chatterbox-hangs` keeps 1 s, and it is still refused with `chatterbox: timed out after 1 s` (`packages/speak/test/chatterbox.test.ts:216-229`).
- **Still asserted:** each failure's line, the queue going on (after the self-ending failures and after the hang), and only one file left over in both loads.
- **`killed` fake:** the change to `timed out after ${LIMIT} s` is needed. With it, the test still catches a source that matches those words anywhere in stderr.
- **Plugin source:** unchanged, as the Scope's Out requires.

## Notes

None. The same 1 s limit in other packages' tests is already F1 in `findings.md`.

## Checks

All ran at `b0b904d9`.

- **`npm run check && npm test`:** `tsc` printed no errors. 2567 tests, 2501 pass, 0 fail, 66 skipped (no systemd user manager, or no Unix sockets in this sandbox).
- **Speak tests** (`packages/speak/test/**/*.test.ts`): 24 pass, 0 fail.
- **`npm run mutate`:** 0 mutants, 0 caught, 0 survived, as the worker reported; the range changes no source. My first call was refused because my hand mutants had the tree dirty at that moment; this result is from the rerun on the clean tree.
- **The changed test 24 times at once on 2 CPUs, two rounds each, counted by exit code:**

| Version | Round 1 failed | Round 2 failed |
|---|---|---|
| Base `6c253b14` | 2 of 24 | 3 of 24 |
| Tip `b0b904d9` | 0 of 24 | 0 of 24 |

  The base output shows `chatterbox: timed out after 1 s` where another line was expected. This reproduces the worker's 3 of 24 before and 0 of 24 after.
- **Hand mutants, each run against the changed test and restored; all 6 were caught:**
  - `chatterbox.ts`: `endsWith` changed to `includes`.
  - `chatterbox.ts`: the run's limit raised by 5 s.
  - `chatterbox.ts`: the `late` text never matching.
  - `say.ts`: the WAV not removed.
  - `say.ts`: the half OGG not removed.
  - `say.ts`: the queue stopping at a failure.
- **Stale references** (`git grep -nE 'chatterbox-(hangs|killed)|chatterbox failing'`): 8 hits, as the worker said. Five are in the test, and three are in the ticket and the audit, which describe the state before the change.
- **F1:** its `timeoutSeconds: 1` lines are where it says. I did not rerun its load counts for the other packages.
- **Clean-up:** the throwaway copy of the base test is removed, `git status` is clean, and no fake process is left running.

PASS