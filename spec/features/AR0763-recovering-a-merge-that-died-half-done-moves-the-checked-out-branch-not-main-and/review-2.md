# AR0763 - Review 2

- Job: 2026-12-12-review-1f20bf49
- Branch: arthur/2026-12-11-worker-9859a39e
- Commit reviewed: f0e29353f177b134b95eafcb86e35152fab904b1
- Verdict: PASS

## Final message

No blocking findings. The one new commit, f0e29353, changes only the index-lock row of the "died half done is left as it is" test in `packages/delivery/test/pass-forward.test.ts`. As you said, everything up to 1f7f8a99 was already reviewed and passed, so I judged only this commit.

- **What changed:** `packages/delivery/test/pass-forward.test.ts:250-255`. The test used to hard-code Git's refusal text ("remove the file manually to continue."). It now runs the same `git read-tree -m -u <merged> <before>` itself while `.git/index.lock` is still there, and expects the last line of what that Git prints. Different Git versions word this refusal differently, which is the reason the commit gives.
- **It still tests the behaviour:** the row checks that Git's refusal has more than one line, so it can tell whether the code reports the last line or the first. It also checks that this extra `read-tree` left HEAD on the merge commit. The full message the coordinator gets is still compared exactly. `merge-recovery.ts` still takes the last line of the refusal (`tree.ran?.stderr.trim().split("\n").at(-1)`), so the new expected value matches the code.
- **Scope:** the commit touches no other file. It is inside the ticket's Scope "In", which names `pass-forward.test.ts`, and uses no production resource name.

## Notes

None.

## Checks run (on f0e29353, Git 2.43.0)

- `node --import @arthur/core/testing --test --test-name-pattern="died half done is left as it is" packages/delivery/test/pass-forward.test.ts`: 1 test, 1 passed, 0 failed.
- Mutation by hand: in `packages/delivery/src/merge-recovery.ts`, I changed `.at(-1)` to `[0]` so the code reports Git's first line instead of its last. The same test then failed (0 passed, 1 failed), so it catches that change. I restored the file with `git checkout -- packages/delivery/src/merge-recovery.ts`, and `git status --short` printed nothing.
- I did not rerun `npm run check`, `npm test` or `npm run mutate`, as you asked. The worker reports 61 mutants, 61 caught, 0 survived on f0e29353.

PASS