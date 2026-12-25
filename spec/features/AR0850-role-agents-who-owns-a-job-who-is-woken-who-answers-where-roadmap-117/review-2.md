# AR0850 - Review 2

- Job: 2026-12-25-review-ef7916b0
- Branch: arthur/2026-12-25-worker-7fb97695
- Commit reviewed: ab758d8e1126bfad69a64063a1eca9d3530363d1
- Verdict: FAIL

## Final message

## Findings

The code behaves as the ticket and roadmap entry 117 ask, and I found no bug in it. All three findings from review 1 are fixed. The branch still fails on two lines that give the old destination for a wake it re-routed. The review criteria count a doc line or code comment that still says what the branch changed as a FAIL. Review 1 missed both lines. The fix is text only.

1. **`docs/plugin-api.md:296`: the provided-names table still gives the old destination for the CI wait's wake.**
   - It describes `delivery.ciEnded` as "whether a CI wait counts the run and delivery woke the coordinator for it".
   - Since this branch, `ci-wait.ts:86` and `pass-forward.ts:71` emit that wake with `job`, and `inbox.ts` queues it for the job's owner. For a job started by `shop/landing`, the coordinator is not woken.
   - This table is the current reference for plugin authors. The branch edited this same file (the `coordinator-message` row and the AR0850 entry) but left this row.
   - Fix: "delivery woke the job's owner for it".

2. **`packages/github/src/github.ts:102`: the code comment says the same.**
   - It reads "A branch whose CI wait delivery woke the coordinator for (`delivery.ciEnded`) is left out".
   - The branch corrected the matching comment at the other end of this call, `packages/delivery/src/delivery.ts:129`, to "woke the job's owner", so the two now contradict each other.
   - The worker's reason for leaving the `github` lines is that "This branch does not change how those are routed". That holds for GitHub's own wakes (`github.ts:15`, `github.md:3`, `:26` and `:52`). It does not hold here, because this line is about delivery's wake.
   - Fix: "delivery woke the job's owner for".

## Notes

- (minor) docs/plugin-api.md:116: the AR0257 history entry also says "delivery woke the coordinator with its verdict". It records an earlier change, so it can stay, but it is worth correcting along with line 296.
- (minor) test/ci-wait-wake.test.ts:28: the fake merge still prints the old text, "the coordinator is woken with its verdict", which `auto-merge.ts:82` no longer produces. The branch updated the same fixture in `pass-forward.test.ts`.
- (minor) packages/delivery/test/auto-merge.test.ts:389: this test title, and others in `hand-back.test.ts` and `pass-forward.test.ts`, still say delivery "wakes" or "tells" the coordinator.

## Checks on `ab758d8e`

- **`npm run check && npm test`:** `tsc` gave no errors. 2461 tests: 2395 pass, 0 fail, 66 skipped, because this sandbox has no Unix socket or systemd user manager. This matches the worker's claim.
- **`npm run mutate`, three calls until no `not run (time)` was left:** 100 mutants, 100 caught, 0 survived; 104 not run (`--max 100`). This matches too.
- **11 mutations by hand**, against `job-owners.test.ts` and `project-routing.test.ts`: all caught, each restored. They covered:
  - matching an earlier job by ticket folder: any folder matches, the exact path only, and the job itself counted as earlier
  - the starter's precedence over an earlier job
  - an owner rewritten by a continue
  - both conditions of the continue refusal
  - the routing of the job end, the message naming a job and the blocked notice
  - the 24-hour limit
- **Review 1's items:** `telegram.md:78`, the `orchestration.ts` header, the `inbox.ts` header, the ticket-folder match and the stop refusal are all corrected.
- **Size and budget:** `orchestration.ts` is yellow at 214 lines, the count review 1 recorded as already yellow. The budget of 3756 is in the ticket's Decisions.
- **Not checked:** a real `omp`, tmux session or chat, which this sandbox cannot run. I did not repeat the worker's `git merge-tree` check or its end-to-end script.
- `git status` is clean after the mutations.

FAIL