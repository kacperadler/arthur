# AR0929 - Review 1

- Job: 2027-01-01-review-08343d57
- Branch: arthur/2027-01-01-worker-fb386f01
- Commit reviewed: 0c4860443e7c765093e58dba3ced3e6827f4a774
- Verdict: PASS

## Final message

No findings that block the merge.

- **Routing:** both notices go to the chat of the project's lead, by the bot it names. A role agent's chat never gets them, and a project without an agent falls back to the main place (`packages/uptime/src/uptime.ts:62-66`).
- **Silent mode:** the `site` key is let through at `packages/orchestration/src/silent-end.ts:72`. `test/site-down-silent.test.ts` ties it to the key uptime sets, using the real orchestration and uptime plugins. No other `notice` emitter in `packages/*/src` sets `site`, so every other notice is held as before.
- **Unchanged parts:** the notice texts, `uptime-down`, `uptime-up` and the runbook message are the same in the diff.
- **Vision lines:** `spec/vision.md` lines 80, 86 and 181 are out of date or incomplete. `packages/core/roles/worker.md:15` sends vision lines to `findings.md`, and F1 records them, so this is not a failure.
- **"That agent's chat alone":** this holds with one channel plugin on. With Telegram and Discord both on, the other one also sends the notice to its own main place. I confirmed this by reading `packages/telegram/src/telegram.ts` and `packages/discord/src/discord.ts`, and did not run it. It is how every notice of an agent's chat already works, both packages are outside the Scope, `uptime.md` says so, and F2 puts it to the owner.

## Notes

- (minor) packages/uptime/src/uptime.ts:65: `instance` is set even when the chat names no bot. The notice then holds `instance: undefined`, where `noticeAt` leaves the key out. Both channels treat the two the same, so behavior does not change.
- (minor) arthur.config.example.ts:297-298: the comment was not rewrapped after the insertion, which leaves one short line.

## Checks I ran, on 0c4860443e7c765093e58dba3ced3e6827f4a774

| Check | Result |
| --- | --- |
| `npm run check` | no errors |
| `npm test` | 2811 tests: 2745 pass, 0 fail, 66 skipped (the skip lines name no systemd user manager or a refused Unix socket). No file this branch changes is listed as yellow. |
| `npm run mutate` | First call: 18 caught, 3 not run (time). Second call: 21 mutants, 21 caught, 0 survived. |

I also made four mutations by hand in `uptime.ts`, each run against `packages/uptime/test/uptime.test.ts` and `test/site-down-silent.test.ts`, then restored:

| Mutation | Result |
| --- | --- |
| Drop `each.agent === undefined` | caught, 1 test fails |
| Drop `each.project === project` | caught, 2 tests fail |
| Drop `site: url` | caught, 2 tests fail |
| Drop `instance` | caught, 2 tests fail |

- **Stale lines:** I searched `*.md`, `*.ts` and `*.mmd` outside `spec/features` for `uptime`, and for `silent mode`, `silent is on`, `every notice` and `/silent`. Long lines were cut in that output. Apart from the vision lines in F1, I found none that the change made false.
- **Not run:** a send through a real Telegram or Discord bot.

PASS