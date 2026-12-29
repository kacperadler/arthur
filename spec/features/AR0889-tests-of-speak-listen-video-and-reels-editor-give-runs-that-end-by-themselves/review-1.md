# AR0889 - Review 1

- Job: 2026-12-29-review-acb1684d
- Branch: arthur/2026-12-29-worker-cf9c4ca4
- Commit reviewed: 66e873a96e87be77fd4072ec2460e717a205fe3d
- Verdict: PASS

## Final message

No finding blocks the merge. In each of the seven tests only the run that hangs on purpose keeps 1 s, and every other run gets the plugin's default of 120, 300 or 600 s. This is a different way from AR0886's split into two setups. The ticket asks for the same result, and the worker's final message gives the reason, which holds: a split would leave the steps before a hang at 1 s.

- **Scope:** only the six test files the ticket names changed. The plugins' source and `reel-command.test.ts` are untouched.
- **The fake `nice`:** `process.execve` keeps the process id, so the host's `SIGKILL` (`packages/core/src/job-machine.ts`, `execute`) reaches the hanging tool itself. Dropping the orphan-killing hooks is therefore safe, and I found no fake left running after my runs. The repository requires Node 24 or later, and `execve` ran on v24.21.0 here.

## Notes

- (minor) packages/reels-editor/test/reel-command.test.ts:19: the package now has two kinds of fake `nice`. This file still starts the tool as a child and kills its orphan, while the other three become the tool; the ticket's Out names this file, so it was right to leave it.

## Checks

All ran on `66e873a9`; every throwaway edit was restored and `git status --short` is empty.

- **`npm run check && npm test`:** the type check passed. 2567 tests, 2501 passed, 0 failed, 66 skipped, the same counts as the worker's. The skip reasons printed are no systemd user manager, or Unix sockets refused in this sandbox.
- **`npm run mutate`:** `0 mutants, 0 caught, 0 survived`, as the worker reported for a branch that changes only tests.
- **24 runs at once on CPUs 0 and 1, for each test:** speak, listen, video sound track, video ffprobe/ffmpeg, `reel-ffmpeg`, `reel-render` and `reel-voice` each had 0 of 24 failed, and 0 logs named `timed out after 1 s`.
- **Control, the base's `reel-render.test.ts` under the same load:** 24 of 24 failed. Those logs don't name the limit, because the assertion that fails first under load prints no reason. Run once with no parallel copies it failed too, naming `ffmpeg: timed out after 1 s`. I ran no control for the other six tests.
- **Mutations by hand, each run against its timeout test:** all 11 runs failed as they should, each in 0.8 to 2.3 s.
  - Limit removed: `say.ts:23`, `transcribe.ts:59` and `:65`, video's `ffmpeg.ts:18`, `:31` and `:38`, `reel-ffmpeg.ts:66` (against both the sheet and the render test), `reel-voice.ts:125` and `reel-spec.ts:105`.
  - Limit moved by one second: `say.ts:23`.
- **Stale lines:** `git grep -nE "AR0886|AR0889"` over `*.md`, `*.ts` and `*.mmd` outside `spec/features` gave 8 hits, as claimed, none made false. A search for `orphan` in the four packages hits only `reel-command.test.ts`, where it is still true.
- **Findings:** the ticket's folder on the branch has no `findings.md`.

PASS