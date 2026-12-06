# AR0758 - Outcome

- Merged: 2026-12-06, `95111704`
- Branch: arthur/2026-12-06-worker-b1af99c5
- Reviews: review-1.md PASS
- Cost: worker $6.71, reviews $0.65; review rounds 1

## What went in

- packages/core/src/job-scope.ts: `ownLimits(cpu, memory)` adds `-p OOMPolicy=continue` to every job's scope when `systemctl --version` says 253 or more, with or without caps; below 253 or with no version, none.
- packages/core/test/scope.test.ts: six rows "the scope's properties: ..." check everything `systemd-run` gets before `--` (capless on 253, 252 and no version; memory cap on 253 and 252; ticket cap on 255), replacing the two earlier OOMPolicy tests; the real-manager caps test asserts `OOMPolicy` is `continue` on a scope without a memory cap from systemd 253 on; comments of the two memory-kill tests updated.
- packages/core/test/spawn.test.ts: the systemd-run failure test expects systemctl's second call, `--version`, after `set-property`.
- packages/core/docs/commands/spawn.md: "Caps per job" says every job's scope gets `OOMPolicy=continue` from systemd 253 on, and why (SIGKILL at a second kill while a scope stops); the ticket-cap bullet no longer names it as a special case; the SIGTERM bullet is reworded for the cases left.
- packages/core/docs/commands/stop.md: the SIGTERM paragraph says systemd stops only a scope without `OOMPolicy=continue`, which every job's scope has from 253 on.
- spec/features/AR0758-a-job-with-no-memory-cap-of-its-own-keeps-systemd-oom-stop-so-a-second-kill-can/findings.md: new, with F1 (systemd 252 sends SIGKILL at the first kill, per its source), F2 (two stale comments and the SIGTERM check) and F3 (a cut mutate run can leave a test's job running), all open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1921/1993 passed.

## Left open

- Deferred (client summary): F1. systemd 252 has no SIGTERM path: its source sends SIGKILL to a running scope at the first out-of-memory kill
- Deferred (client summary): F2. Two comments still say systemd stops a job's scope after a kill, and the wrapper's SIGTERM check has no job's scope left to serve from systemd 253 on
- Deferred (client summary): F3. A test run that `npm run mutate` cuts at its deadline can leave a test's job running, and the kit's folder in /tmp
