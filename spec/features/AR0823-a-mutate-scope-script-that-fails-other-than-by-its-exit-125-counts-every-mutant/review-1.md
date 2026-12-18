# AR0823 - Review 1

- Job: 2026-12-19-review-affe953d
- Branch: arthur/2026-12-18-worker-f3bf5ddf
- Commit reviewed: dc01b89a98e11067c30abc65a9a59701cc8e7e5d
- Verdict: PASS

## Final message

I found nothing that blocks the merge. On this host (Landlock ABI 8), every failure of the scope script before it hands over to node now exits 125. Mutate then stops with exit 2, puts the mutated file back and leaves no `arthur-mutate-` folder. The new test catches each way of breaking that.

Your five risks:

1. **Failures before node takes over:** `test/mutate.ts:29-42` puts everything after `import sys` inside `try: … except BaseException: sys.exit(125)`. That covers the imports, the ABI read, the ruleset, `prctl` and `landlock_restrict_self`, and `os.execv`. The `sys.exit(125)` inside the `try` (the kernel refusing the domain) is caught by `BaseException` and exits 125 again, so nothing changes there. `import sys` cannot be shadowed under `python3 -I`, because it is a built-in module. The new test (`test/mutate.test.ts:450-474`) has one row each for the import, the ABI read, the exec and the ruleset. Each row asserts exit 2, the refusal on stderr, no test run, `limit.ts` restored, a clean tree and no temp folder.
2. **After the exec:** a successful `os.execv` replaces the Python process, so the `try` wraps nothing that runs after node starts. The existing tests still pass: one whose test kills its runner (`process.kill(process.ppid, "SIGKILL")`), and the ones where failing tests exit 1 and count as caught. The scope's processes die by `SIGKILL` to their group (`stopGroup`), so no `KeyboardInterrupt` can be caught and turned into 125.
3. **Scope still applied on ABI 6+:** none of the scope tests were skipped on this host. The "signals outside" test still gets `Operation not permitted`, the ABI 6/5 test passes, and so does the test where the kernel refuses bit 9.
4. **New test fails on main:** with the base's `test/mutate.ts`, the new test fails with actual `['mutate: 12 mutants, 12 caught, 0 survived\n', '', 0]`, which is the bug.
5. **Wording:** the only text changes are the refusal message (`test/mutate.ts:289`, plus the two tests that expect it) and the comment at `test/mutate.ts:25-28`. Searching for the old message and "exit 125"/"exited 125" outside `spec/features` finds no doc stating the old behaviour, only the ticket's title in `spec/build.json`.

The worker's claims I could check against the diff and my runs hold. The `PYTHON` shim is now resolved on any Linux host, so the new test also runs on hosts below ABI 6; the ruleset row is added only from ABI 6. The ticket has no `findings.md` on the branch.

## Notes
- (minor) test/mutate.test.ts:454-465: the rows run in sequence on one repo, so each later row is only proven by a run that targets that failure alone. I did this for the exec row (moved out of the `try`) and the ruleset row (`except` narrowed to `ImportError, AttributeError, OSError`); both failed the test.

## Checks (on dc01b89a)
- `npm run check`: tsc, no errors.
- `node --import @arthur/core/testing --test test/mutate.test.ts test/structure.test.ts`: 38 tests, 38 pass, 0 fail, 0 skipped.
- Mutation `except BaseException: sys.exit(125)` → `sys.exit(1)`: the new test fails (`12 caught … 0`, exit 0). Restored.
- Mutation `except BaseException` → `except (ImportError, AttributeError, OSError)`, so a `struct.error` in the ruleset escapes: the new test fails. Restored.
- Mutation `os.execv` moved outside the `try`: the new test fails. Restored.
- Base `test/mutate.ts` (f694f4f1) with the new test: fails as above. Restored; `git status --porcelain` is empty and no `arthur-mutate-` folder is left in `/tmp`.
- As you asked, I did not run `npm test` (the full suite) or `npm run mutate`.

PASS