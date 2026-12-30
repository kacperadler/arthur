# AR0747 - Review 1

- Job: 2026-12-30-review-fe9020d5
- Branch: arthur/2026-12-29-worker-f2f38913
- Commit reviewed: ef2aeca03032287b685ef77c61acd8414d53bfcb
- Verdict: PASS

## Final message

No blocking findings.

All five Done means points hold:
- **The refusal:** a chat naming an unknown bot gets a critical line in telegram (`packages/telegram/src/telegram.ts:120-131`) and in discord (`packages/discord/src/discord-doctor.ts:76-87`). It names the project, or `<project>/<agent>`, and the bots that exist.
- **No false refusals:** a chat naming an existing bot, no bot, or another plugin's bot gets no such line. That includes the case where every bot has a name.
- **Fallback kept:** `named` is unchanged in both plugins.
- **Boundaries:** each plugin reads the chats through the host's `orchestration.chats`. No plugin imports another.
- **Surviving mutant:** I agree with the worker that `telegram.ts:112` changes no behaviour. It restores a check for a missing bot in `topics`, whose only caller now always passes an existing bot.

## Notes

- (minor) docs/setup.md:350: critical list still incomplete. The bracketed list of what makes `arthur doctor` exit 1 (git, Node 24, `omp`, a writable home, `tmux`) already left out the env file and project chat lines, and it now also lacks the unknown-bot line.
- (minor) packages/discord/src/discord-doctor.ts:5: header covers only part of the file. It describes one bot's requirements and says "None is critical", which is true of those, but it does not mention the critical `unknownBots` added below.

## Checks

All ran on `ef2aeca03032287b685ef77c61acd8414d53bfcb`.

| Check | Result |
|---|---|
| `npm run check && npm test` | `tsc` clean; 2581 tests, 2515 pass, 0 fail, 66 skipped (no systemd user manager or Unix sockets in this sandbox) |
| `npm run mutate` | 47 mutants, 46 caught, 1 survived (`telegram.ts:112`, above) |
| `^doctor` tests of telegram and discord with the base's sources, then restored | 1 pass, 2 fail: both AR0747 tests fail on the base, as Done means 1 and 2 ask |
| Real CLI in a temporary folder, one telegram and one discord chat naming `shpo` where the bot is `shop` | `arthur doctor` exits 1 with both `chat of` lines; `arthur run` exits 1, prints both lines and `refused: a critical requirement is missing` |
| The same folder with both names fixed | `arthur doctor` exits 0 with neither line; I did not start `arthur run` there |
| `git grep -nF` for `no bot named`, `orchestration.chats`, `topics are off`, `five lines per bot`, `has_topics_enabled`, `unknownBots`, `chat of ` and the "critical" wordings | no line made false by the change; the two incomplete ones are in the notes |

For the CLI runs I used stand-in `tmux` and `omp` programs and unreachable API addresses. The throwaway test file is removed, and `git status --short` was empty afterwards.

PASS