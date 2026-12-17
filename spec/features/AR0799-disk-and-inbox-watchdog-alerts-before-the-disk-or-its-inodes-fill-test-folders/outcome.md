# AR0799 - Outcome

- Merged: 2026-12-17, `d093063c`
- Branch: arthur/2026-12-17-worker-90642595
- Reviews: review-1.md FAIL, review-3.md PASS
- Cost: worker $49.66, reviews $1.27; review rounds 2

## What went in

- packages/resources/src/disk-watch.ts: new; the disk watch of `local`'s space and file slots: df on the home, the `resources.disk` paths that exist and the temporary folder; alerts at 85%, 95% and back under 80% through `channel.alert`, each at most once an hour; `disk.reclaim`, df again and `du` of the `arthur-*` temporary folders, worktrees, records and `resources.disk` paths before a rising alert. The alert goes with "not measured" for whatever fails after the first df, and its level is kept. An unreadable df line skips its filesystem for that kind. Failures and skips are said once on stderr.
- packages/resources/src/resources.ts: starts the disk watch at `arthur run`'s start and every 60 s beside the sweep and local's room check; stop clears all three timers.
- packages/resources/test/disk-watch.test.ts: new; fake `df` (`-Pk`, `-Pi`, a line of dashes) and fake `du` on PATH, fake `channel.alert` and `disk.reclaim` on the fake host. Covers the levels (the drop after 95% included), the hourly limit, both kinds and several filesystems, the five largest of the `arthur-*` folders only, a missing path, df and provider failures, a skipped df line, the alert after a failing second df or folder listing, the du cut, the busy skip, and the plugin's timers.
- packages/resources/docs/resources.md: the intro names the disk watch; new "Disk watch" section with the filesystems, levels, alert text, reclaim, du, the "not measured" lines, skipped df lines and failures.
- docs/plugin-api.md: the `resources.disk` row names the disk watch of `local` every 60 s as a caller.
- test/structure.test.ts: resources line budget 661 → 830.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2063/2135 passed.

## Left open

- Deferred (client summary): F1. `disk.reclaim` runs before the alert with no time limit
