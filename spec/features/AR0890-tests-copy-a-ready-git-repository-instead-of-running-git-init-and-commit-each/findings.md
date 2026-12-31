# AR0890 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The fake docker starts a node process for each docker call, 840 in one npm test

- Kind: perf
- Found by: 2026-12-30-worker-b6a7dbae (worker), 2026-12-30
- Where: `packages/docker/test/fake-docker.ts` (`fakeDocker`), `packages/docker/test/sweep.test.ts`, `packages/docker/test/cleanup.test.ts`
- What: `strace -f -e trace=execve npm test` before this ticket counted 6267 `node` starts, 840 of them `fake-docker.ts` (423 from sweep.test.ts, 306 from cleanup.test.ts, 79 from fake-shapes.test.ts). The plugin runs `docker` in a shell, there or over the fake ssh, so the fake has to be a program and cannot be a call in the test's process.
- Suggestion: one node process a test file holds the fake's state and answers, and the `docker` on PATH is a small `sh` script that asks it through two files or a pipe. Out: the answers themselves and their shape test.
- Status: deferred (client summary)

## F2. Arthur asks Git for the same top folder and Git folder again and again within one command

- Kind: perf
- Found by: 2026-12-30-worker-b6a7dbae (worker), 2026-12-30
- Where: `packages/core/src/git.ts:22` (`topLevel`), `packages/core/src/job-sandbox.ts:128` (`gitCommon`), `packages/core/src/job-checkout.ts:35`
- What: of the 45209 `git` starts of one npm test before this ticket (`strace -f -e trace=execve npm test`), 13683 were `git rev-parse`, most from Arthur's own code: 2213 asked `--show-toplevel` and 2112 `--path-format=absolute` (`--git-common-dir`). `hand-back.test.ts` alone started 1859 `git rev-parse` for 169 job runs. Each start costs a few ms on the server too, not only in the tests. How often one spawn repeats a question for the same folder was not measured.
- Suggestion: measure one spawn, then have it ask each folder once and hand the answer on. Out: an answer kept across commands, since a checkout may move.
- Status: deferred (client summary)

## F3. The signing half of the `gitRepository` test proves nothing inside a job

- Kind: fix
- Found by: 2026-12-31-review-474ddd6d (review), 2026-12-31
- Where: `packages/core/test/testing.test.ts:400`
- What: With `"-c", "commit.gpgsign=false"` removed from `packages/core/src/test-env.ts:46`, all 28 tests of the file still pass here. A job's sandbox exports `GIT_CONFIG_COUNT` entries that turn signing off (`job-sandbox.ts:162`), and they override the test's own config file. From reading the code, a run without those entries, as in CI, should catch it; I did not run that. `merge-main.test.ts:75` and `commit-board.test.ts:305` set `GIT_CONFIG_COUNT` to `"0"` for this reason, and this test should too.
- Status: deferred (client summary)
