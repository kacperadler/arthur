# AR0810 - Outcome

- Merged: 2026-12-18, `97678a0a`
- Branch: arthur/2026-12-18-worker-95f406f5
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $8.37, reviews $1.68; review rounds 2

## What went in

- docs/deploy.md: the threat model says a job cannot signal outside its sandbox on Linux 6.12 or later, and what holds below it; another machine's step 5 names the same kernel need.
- docs/setup.md: step 10 is "CPU, memory and signals for the jobs", with the HWE kernel install, the reboot and a `core signals` check; step 14 lists that check.
- packages/core/docs/commands/doctor.md: the `core signals` line in the example, and its three answers.
- packages/core/docs/commands/spawn.md: "The sandbox" describes the signal scope, what it refuses, and the behaviour below ABI 6.
- packages/core/src/job-sandbox.ts: the ruleset scopes signals on Landlock ABI 6 or later (24-byte attr), and the header comment says so.
- packages/core/src/requirements.ts: the new non-critical `core signals` doctor requirement, which reads the Landlock ABI with `python3 -I`.
- packages/core/test/doctor.test.ts: the signals line in the CLI expectations, at ABI 5, 6 and 8, and the probe ignoring a `ctypes.py` in the working folder.
- packages/core/test/setup.test.ts: a fake `python3` as an ABI 6 kernel, and the requirement slices moved past the extra core line.
- test/structure.test.ts: the core line budget goes from 7722 to 7736 for the doctor line.
- spec/features/AR0810-plan-a-job-can-signal-any-process-of-the-user-and-a-mutant-once-killed-every-one/findings.md: F1, nothing on the main host says when another machine's kernel leaves its jobs' signals unscoped.
- packages/core/test/sandbox.test.ts: not described

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2127/2200 passed.

## Left open

- Tickets from findings: none open.
