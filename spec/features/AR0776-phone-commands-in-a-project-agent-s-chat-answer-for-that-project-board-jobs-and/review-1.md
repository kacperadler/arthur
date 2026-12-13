# AR0776 - Review 1

- Job: 2026-12-13-review-3e36a179
- Branch: arthur/2026-12-13-worker-bb62ef47
- Commit reviewed: bc73081b4c991245ffad600255dfaebc3b76c390
- Verdict: PASS

## Final message

No finding blocks the merge. Every project-scoped phone command gets its chat's project from one place, and the tests catch the key behaviours when they are removed.

- **One lookup:** `packages/core/src/plugin-host.ts:110-112` throws away any `project` a channel sends. It asks `chat.project` with the channel, bot and place only. `packages/orchestration/src/orchestration.ts:104` answers that with `sessionFor(sessions, {channel, instance, place}, mainBots(host))`, which is the same call the inbox uses (`inbox.ts:35,61`). `/restart` dropped its own copy of the lookup (`sessionFrom`, `packages/session/src/sessions.ts`) and now reads `from.project`.
- **What each command does with it:** `/board`, `/task` and `/plan` (`board-commands.ts:30`), `/findings`, `/log`, `/stats`, `/pyramid`, `/repeats`, `/repeats retro`, `/retro` and `/jobs` (`job-records.ts:119-120`) all read `from.project`.
- **A project named in the command still wins:** `/pyramid` uses `named ? first : from.project`. The board and findings commands pass `from.project` only as the fallback for a bare number or no prefix. The full mutate run hit these hunks and caught every mutant there.
- **The coordinator's chat, another bot and a place with no project:** for these, `chat.project` returns the coordinator's session, whose project is undefined. The commands then answer as they did before the branch. With no channel, `sessionFor` compares an agent's project with the stripped `project` and finds none.
- **Mutations I made by hand**, each caught and then restored with `git checkout -- <file>`:
  - Removing `mainBots(host)` from the `chat.project` lookup made `board-commands.test.ts` fail (1 of 10).
  - Making the route pass the channel's own `from` (with its `project`) when nothing answers made `commands.test.ts` fail (1 of 13).

## Notes
- (minor) packages/session/src/sessions.ts:21: the only mutate survivor puts back the deleted `sessionFrom`. Nothing calls it, so no test can catch that mutant.
- (minor) test/structure.test.ts: the budget raises (core +3, manage +1, orchestration +2) go in outcome.md, as you said. The F1 question about `/stopall` is yours and outside this ticket.

## Checks (on bc73081b)
- `npm run check`: tsc reported no errors.
- `npm test`: 2007 tests, 1942 pass, 0 fail, 65 skipped. My first run's filter matched nothing, so I ran the suite a second time to get the counts.
- `npm run mutate`: 46 mutants run, 45 caught, 1 survived (the one above), 18 not run (time). I did not rerun it, so those 18 have not run in my review and my run does not meet `verify.md`'s count by itself. The worker's two runs reached all 64 and had the same single survivor.
- Hand mutations: both caught, and `git status` showed a clean tree afterwards.
- Six wrapper and fake-agent processes were left running after the test and mutate runs (pids 1974380, 1974494, 1974936, 1975016, 1975056, 1975121). I stopped them all, and `ps -p` now lists none.

PASS