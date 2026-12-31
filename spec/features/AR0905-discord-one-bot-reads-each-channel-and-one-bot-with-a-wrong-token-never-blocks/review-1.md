# AR0905 - Review 1

- Job: 2026-12-31-review-42cfb622
- Branch: arthur/2026-12-31-worker-7bfc6d4c
- Commit reviewed: 53ee427bb33cb8038eb20ee93a7de35b5375500b
- Verdict: PASS

## Final message

## Findings

None that the review criteria count as a reason to fail. Every Done means point is implemented and has a test. The three places where the branch goes past the plan's wording or files (taking over a channel after a failed login or off-server bot, `rest.ts` and `media-in.ts`, the `orchestration.ts` comment) each have a reason in the worker's final message.

## Notes

- (bug) packages/discord/src/outbox.ts:73: a bot whose connection ended for good sends a project's messages to its main channel, with one bot too. `sees` turns `false` for every channel once the bot is `lost`.
  - I closed a one-bot setup with 4014 (intent refused, token still valid). A notice for the project's channel arrived in the main channel, both at the start and mid-run.
  - On the base, the mid-run notice reached the project's channel, and the one at the start waited in the outbox.
  - `discord.md` hints at it ("or ended for good"), but the worker's final message does not name the change for one bot. Nothing is lost, and a 401 still waits.
- (risk) packages/discord/src/seen.ts:28: a stop can lose a message when its channel changes bots at that moment. If one bot is still downloading message A and the other bot already heard a later message B there, the shared mark is past A. A stop before A is saved means the next start does not read it again, though `discord.md` says a stop during a download is read again. Read in the code, not run; the window is narrow.
- (minor) packages/discord/src/discord.ts:59: every flush flushes every bot's queue, so a bot with a refused token repeats one 401 call each time any bot sends, and at each watchdog retry.
- (minor) packages/discord/src/discord-options.ts:19: the worker's survivor there is only the option's description, so no behavior is untested.

## Checks, on 53ee427b

- **`npm run check && npm test`:** the type check passed. 2661 tests: 2595 passed, 0 failed, 66 skipped (this sandbox has no systemd user manager and refuses Unix sockets).
- **`npm run mutate`, mutants 101 to 200 of 418:** five calls, until none was left unrun by time. 99 caught, 1 survived, 318 beyond the cap.
  - The survivor, `receive.ts:92` reverted, is equivalent: `id` is `String(message.id)`. The worker named it too.
- **The worker's two survivors:** both change no behavior. `gateway.ts:27` gives the same 4004 text from the new helper.
- **Mutations by hand:** 11, each caught by the discord tests:
  - `lost()` removed after a fatal close
  - a 401 at login not final
  - a 401 slice set aside
  - every channel heard
  - the reader rule removed
  - no `place` on a chat's main channel
  - a hidden channel kept by its own bot
  - the shared "taken" check removed
  - the member count off by one
  - the doctor ignoring another reader
  - READY without the server ignored
- **One rerun:** the first of these overlapped with my 4014 probe in the same checkout, so I discarded both results and ran them again one after the other. The results above are from the rerun.
- **`test/structure.test.ts` alone:** 21 passed, 0 failed. No file of `packages/discord/src` is over 200 lines.
- **Discord's channel documentation:** it confirms `CHANNEL_OBFUSCATED` (`1 << 17`), that only the gateway sets it, and that a CHANNEL_UPDATE comes when a bot sees the channel again. The code and the fake match.
- **Not run:** the real Discord, and the doc's shell lines on an env file.
- The checkout is clean at 53ee427b.

PASS