# AR0754 - The memory-kill test at scope.test.ts:536 waits a fixed 20 s on CI and fails one main run in two

```json
{
  "id": "AR0754",
  "title": "The memory-kill test at scope.test.ts:536 waits a fixed 20 s on CI and fails one main run in two",
  "date": "2026-11-29"
}
```

## Description

A core test from AR0740 fails main's CI now and then, with no change to the code it tests. Each failure leaves main red until someone reruns the run by hand. The test gets a wait that fits a GitHub runner, or the fault behind it is found and fixed, so that CI on main fails only for a real fault.

## Goal

`packages/core/test/scope.test.ts:536`, "a job without a cap whose process the kernel kills at the joint slice's cap ends limit: memory, not stopped, its log naming the process", failed on 2 of 4 CI runs of main on 2026-11-29:

- run 46295304749 attempt 1, on 62f51af: failed. Attempt 2 of the same commit passed.
- run 46297365558, on 9cc1f0a0: passed.
- run 46299519509 attempt 1, on ad2b328: failed.

Both failures read `Error: waited 20 s for 2026-10-16-worker-<id>'s end at until (packages/core/src/until.ts:9:31)`, from `endedWith` at line 546, in the `test 2/4` shard. Neither commit touched `packages/core`. The last change to the test or `scope.ts` is 5cc161c4 (AR0740).

A second test, `packages/delivery/test/fake-npm.test.ts:48` (a SIGTERM to npm while its script runs), failed once on AR0753's branch on 2026-11-29 (run 46294136325 attempt 1) and passed on its rerun. It is in scope if the same cause applies; otherwise its own ticket.

- Kind: test

## Done means

- The cause is named in the final message, with evidence from a run on a slow or loaded machine. For example: the kernel's OOM kill or systemd's scope stop taking longer than 20 s on a 2-core runner, or the hog never reaching the cap.
- The test waits until the very state it asserts holds, within a limit that fits CI, or the fault in the code is fixed. No `sleep` and no blind retry.
- The test still fails when the behaviour is removed (an OOM kill recorded as `arthur stop`). Shown by a mutation.
- The test passes in 10 runs in a row of `node --import @arthur/core/testing --test packages/core/test/scope.test.ts` under `stress` or `taskset -c 0`, the output in the final message.
- `npm run check && npm test` pass.

## Scope

In:
- `packages/core/test/scope.test.ts`: the wait, or the setup of the test at line 536.
- `packages/core/src/scope.ts` or the wrapper, only if the cause is there.
- `packages/delivery/test/fake-npm.test.ts`, only if the same cause.

Out:
- Other slow tests, and CI's sharding or runner choice.

## Decisions
- 2026-11-29: Ticket approved by the owner: The memory-kill test at scope.test.ts:536 waits a fixed 20 s on CI and fails one main run in two; the owner: "AR-D749 yes" (AR-D749)

