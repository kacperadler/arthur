# AR0798 - Outcome

- Merged: 2026-12-16, `5bf5aa94`
- Branch: arthur/2026-12-16-worker-5d20db59
- Reviews: review-1.md PASS
- Cost: worker $3.34, reviews $0.41; review rounds 1

## What went in

- test/mutate.ts: gives each mutant's test run its own TMPDIR and removes it (closed folders opened first with `chmod -R u+rwx`) when the run ends, is killed for time, or mutate exits on a signal; the header comment says so.
- test/mutate.test.ts: the deadline-cut test and the signal test use a blocking fixture that closes a folder (chmod 0) in its TMPDIR, and both assert that the TMPDIR and every `arthur-mutate-*` folder are gone.
- packages/core/test/git-config.test.ts: the read-only `.git` test restores its mode in `t.after`, so a throw in `checkConfig` can't leave it closed.
- packages/delivery/test/merge-checks.test.ts: the two tests whose steps chmod folders closed reopen the checkout with `chmod -R u+rwx` in `t.after`.
- packages/dokploy/test/dokploy.test.ts: the unreadable `site/sub` folder is reopened in a `finally`, so the folder's removal at the test's end succeeds even when the line differs.
- spec/features/AR0798-a-mutated-test-run-can-fill-the-disk-a-marketing-meta-draft-test-made-1-7/findings.md: F1, a test run's growth is unbounded while it lasts; suggests an inode floor in `passes`.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2015/2087 passed.

## Left open

- Deferred (client summary): F1. A mutant's test run can still fill the inodes before mutate kills it
- Deferred (client summary): F2. in the `exit` handler, `clear(scratch)` runs before `writeFileSync(kept.path, kept.bytes)`
- Deferred (client summary): F3. `clear(folder)` inside the child's `exit` listener is not guarded, so a throw from `rmSync` crashes mutate in the middle of a run instead of moving on to the next mutant
- Deferred (client summary): F4. `chmod -R u+rwx` also changes a file outside the folder when a test left a hard link to it inside a killed run's TMPDIR
