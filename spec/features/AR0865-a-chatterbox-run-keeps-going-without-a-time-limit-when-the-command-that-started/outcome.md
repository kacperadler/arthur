# AR0865 - Outcome

- Merged: 2026-12-25, `5f160ad3`
- Branch: arthur/2026-12-25-worker-3dffd84a
- Reviews: none
- Cost: worker $0.80, reviews $0.00; review rounds 0

## What went in

- packages/speak/src/chatterbox.ts: gives the Chatterbox scope `RuntimeMaxSec`, 60 s above `chatterbox.timeoutSeconds`; the header comment says why.
- packages/speak/test/chatterbox.test.ts: pins `RuntimeMaxSec=1860` for the default and `RuntimeMaxSec=69` for `timeoutSeconds: 9`.
- packages/speak/docs/speak.md: shows the command with `RuntimeMaxSec`, explains the two time limits and names systemd 244 or later.
- spec/features/AR0865-a-chatterbox-run-keeps-going-without-a-time-limit-when-the-command-that-started/findings.md: F1, the merge sweep's 40-link symlink test that failed once with `ELOOP`.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2374/2447 passed.

## Left open

- Deferred (client summary): F1. The 40-link symlink test of the merge's sweep failed once with ELOOP
