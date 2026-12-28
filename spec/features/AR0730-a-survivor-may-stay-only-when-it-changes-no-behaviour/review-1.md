# AR0730 - Review 1

- Job: 2026-12-27-review-65feb5d6
- Branch: arthur/2026-12-27-worker-0c921cc2
- Commit reviewed: d12e576b3f2b6d7b68318936d89583b27a94b86c
- Verdict: PASS

## Final message

No findings: nothing in the range fails the review criteria.

- **Diff against ticket:** the range changes one line, `packages/core/roles/worker.md:19`. It is byte-identical to the ticket's After text (`cmp` against the ticket at `e8f8b4f8`).
- **Scope:** no other file changes, and the one commit has the ticket id as its scope. The ticket's one approval Decision is not contradicted.
- **Stale wording:** I found no line that still says a survivor may stay for any reason. The delivery texts that ask the worker to "name each mutant that survives" (`checks-extension.ts:58`, `hand-back.ts:84`, `review.md:65`, `review-needed.md:46`) still agree with the new rule. A survivor that changes no behaviour is still named in the final message.
- **Worker's claims:** the check, test and mutate results reproduce with the same counts. There is no `findings.md` on the branch, which matches "Findings: none".
- **No new test:** the change is role prose with no code behaviour to pin, and the ticket asks only that the existing role tests pass.

## Notes

- (minor) .agents/arthur/criteria/verify.md:9: the project's criteria are stricter than the role. It calls every `survived:` line a missing test, with no exception for a mutant that changes no behaviour. This is outside the range, and the ticket's Out leaves criteria changes to their own ticket.

## Checks

All ran on `d12e576b3f2b6d7b68318936d89583b27a94b86c`; the checkout was clean afterwards.

| Check | Result |
|---|---|
| `npm run check && npm test` | `tsc` printed no errors; 2531 tests, 2465 pass, 0 fail, 0 cancelled, 66 skipped |
| `npm run mutate` | `mutate: 0 mutants, 0 caught, 0 survived` (no source file changed) |
| `git merge-tree --write-tree` against `e8f8b4f8` | merges with no conflict |

- **Skipped tests:** the skip lines give this sandbox's limits as the reason (no systemd user manager, Unix sockets refused).
- **Wording search:** the repo-wide `git grep` hit its 300-second limit after printing results as far as `spec/build.json`. I then searched the top-level `spec/*.md` files and `test/` separately and found no stale line. I left `spec/features` and `spec/retro` out as historical records.
- **Not tried:** I did not spawn a worker job to see the new prompt line in use.

PASS