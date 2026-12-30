# AR0885 - Review 1

- Job: 2026-12-30-review-defbba7a
- Branch: arthur/2026-12-30-worker-98168465
- Commit reviewed: 16ae02c001cc90a7a65daab6b20ef76f913a6bd9
- Verdict: PASS

## Final message

No findings block the merge.

Of two `ads create` or `ads add` runs at once, one does the work. The other sends nothing to Meta and exits 1 with one line naming the campaign and the holder's pid. `ads discard` is refused the same way while a create or an add runs, and the record stays.

- **Lock:** it sits beside the campaign's folder, so neither a discard nor a refused claim of names removes it. The record is read only once the lock is held.
- **Mutate survivors:** both are equivalent to the tip. `ads-commands.ts:72` puts back the same name check inline, and `ads-commands.ts:32` puts back a line after the new `return`, which never runs.
- **Budget and size:** the raise to 3850 and `ads-commands.ts` at 220 lines are both in the ticket's Decisions.
- **`ads start`:** it takes no lock. That is F1 in the ticket's `findings.md`, outside this ticket's scope, so I add no note for it.

## Notes

- (minor) packages/marketing-meta/src/ads-lock.ts:19: a refused command can leave an empty folder. `ads add` or `ads discard` of a campaign that does not exist creates `ads/<project>/` before the refusal; readers list only campaign folders in it, so nothing changes for them.
- (minor) packages/marketing-meta/docs/commands/meta.md:56: the lock is described only in the `ads create` paragraph, as the ticket asks. The `ads discard` and `ads add` paragraphs (lines 64 and 143) do not mention the refusal.

## Checks

All ran on `16ae02c001cc90a7a65daab6b20ef76f913a6bd9`.

- **`npm run check && npm test`:** the type check passed. 2627 tests: 2561 passed, 0 failed, 66 skipped, the same as the worker's counts. The skip lines name no systemd user manager, or Unix sockets refused in this sandbox.
- **`npm run mutate`:** 34 mutants, 32 caught, 2 survived (exit 1), the two above.
- **Mutations by hand, against the two changed test files (70 tests pass unmutated):** each was caught.

| Mutation | Tests failed |
| --- | --- |
| Lock moved inside the campaign's folder | 2 |
| Name check removed from `holding` | 1 |
| Held lock not refused | 5 |
| Lock never released | 35 |
| `discard` reads the record before the lock | 2 |

- **New tests on the base's three source files:** 5 of 6 fail, the create one with `one campaign on Meta, 2 !== 1`. The bad-names test passes either way, as the worker said.
- **Separate processes on one record folder, against the fake Graph API:** I called `metaCommand` directly from a throwaway script, not through the `arthur` CLI.
  - In 7 rounds of two creates and then two adds, each pair gave one exit 0 and one exit 1 with the other's pid. Each round made one campaign and one new ad, and left no lock file.
  - A create killed with SIGKILL left its lock behind. The next create took it over and made one campaign.
- **Checkout:** throwaway edits are restored; `git status --short` is empty.

PASS