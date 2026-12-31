# AR0890 - Tests copy a ready Git repository instead of running git init and commit each time

```json
{
  "id": "AR0890",
  "title": "Tests copy a ready Git repository instead of running git init and commit each time",
  "date": "2026-12-29"
}
```

## Description

The tests build a Git repository from nothing, with `git init`, `git add` and `git commit`, each time they need one. They copy a ready one instead, and start fewer `node` processes, so a job's checks use less CPU and the server has room for other work.

## Goal

A cheaper full suite and a cheaper mutation run, with the same tests. Measured on the server on 2026-12-29 with 5 jobs running:

- `arthur-jobs.slice` used 10.9 of 12 cores, 4.3 of them system time; `arthur.service` used 0.2. About 600 processes were started per second.
- In a 25 s sample of 3164 new processes: 235 `git init`, 227 `git commit`, 127 `git add`, 130 `git rev-parse`, and more than 1000 `node`.
- Median of 25 runs: `git init`, `add` and `commit` 25.0 ms, a copy of a ready repository 2.6 ms, a bare `node` start 36.5 ms.
- `"init"` stands on 158 lines of the tests and their helpers. AR0671 made the suite faster before (waits, split files); this is what it left.

- Kind: perf

## Done means

- One helper in the test kit gives a test its own copy of a template repository, made once per test process; a test shows that two copies share no state (a commit in one is not in the other).
- The tests that need only a plain repository use it. A test about `git init` itself, or about a special config, keeps its own.
- The outcome names the CPU time (user and system) and the wall time of `npm test` before and after, on the same 2 cores, and the count of `git` and `node` processes started.
- No test is removed or skipped, and `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/core/src/testing.ts`, `packages/core/src/test-env.ts`: the helper.
- `packages/*/test/`, `test/`: the tests that build a plain repository; those that start a `node` process only to call one function call it in the process, where the test is not about the process itself.

Out:
- How many mutants a run or a review tries (the next ticket).
- Moving the tests to another runtime (AR0683).

## Decisions

- 2026-12-29: Source: a review of the server's load that the owner asked for.
- 2026-12-29: Ticket approved by the owner: AR0890, tests copy a ready Git repository instead of building one each time, budget $42.38; the owner: "AR-D975 AR-D976 AR-D977 yes" (AR-D975)
- 2026-12-30: Line budget: the test kit (`core/testing`) goes from 500 to 550 (`test/structure.test.ts`): it stood at 500 and has 526 lines with the helper.
- 2026-12-31: Merge AR0890 (tests copy a ready Git repository) into main; the owner: "AR-D1027 1" (AR-D1027)
