# AR0842 - Review 2

- Job: 2026-12-28-review-d6830c9e
- Branch: arthur/2026-12-28-worker-042f8d9a
- Commit reviewed: e279cdd75222abf94368af024b078ad1cefa5ebc
- Verdict: PASS

## Final message

No blocking findings. The branch does what the ticket and its Decision ask, and it fixes review 1's finding.

- **Behavior:** `packages/orchestration/src/voice-reply.ts:29` always asks `speak.say` with `{ language: "en" }`. speak uses that in place of its own guess (`packages/speak/src/say.ts`, `asked ?? ...`). The new test uses a text with `ó` and fails when the argument is removed.
- **Required docs:** `coordinator.md:44` and `speak.md:80` both say a reply's voice note is always spoken in English.
- **Review 1, finding 1 (stale example config):** fixed. `arthur.config.example.ts:410-416` now matches the code on the reply's voice, on the guess for `arthur say` and for `speak.say` without a language, and on which missing tools stop a voice note.
- **Review 1, notes:** both are addressed. `arthur doctor` reports `voice en` as missing when `voices` has no `en`, and the `voice pl` cost now names Piper reels. This is outside the ticket's In list, but the worker's message gives the reason, and it is small and tested.
- **Unchanged commands:** `say.ts`, `say-command.ts`, `speak.ts` and `packages/reels-editor` are not in the range.
- **Stale lines:** my search for the old language rule outside `spec/features` found only `spec/vision.md:83` (already F1) and the dated entries in the note below.

## Notes

- (minor) docs/plugin-api.md:154: dated change entries read as current. The AR0826 entry, and AR0838 at line 156, say orchestration's reply calls `speak.say` without the second argument. That was true at their dates, and the current table row at line 262 is correct.

## Checks

All ran on `e279cdd7`.

| Command | Result |
| --- | --- |
| `npm run check && npm test` | `tsc` printed no errors; 2547 tests, 2481 pass, 0 fail, 66 skipped (skip reasons shown: no systemd user manager, or no Unix socket in this sandbox) |
| `npm run mutate` | 12 mutants, 12 caught, 0 survived |
| By hand: `{ language: "en" }` removed from `voice-reply.ts` | `voice-reply.test.ts`: 8 pass, 1 fail (the new test) |
| By hand: no `voice en` line when `voices` has no `en` | `speak.test.ts`: 10 pass, 1 fail (the doctor test) |
| By hand: the missing line given for `pl` too | `speak.test.ts`: 10 pass, 1 fail (the doctor test) |
| By hand: the `voice pl` cost moved to `voice en` | `speak.test.ts`: 10 pass, 1 fail (the doctor test) |
| `speak.test.ts`, `chatterbox.test.ts` and `voice-reply.test.ts` after restoring | 33 pass, 0 fail; `git status --short` empty |

- **F2:** the Chatterbox timeout did not occur in my runs.
- **Not checked from the command line:** `npx arthur say --help` answered `unknown command say`, because this checkout has no `arthur.config.ts`. I did not try `arthur doctor`; its change is checked through `speak.test.ts` only.
- **Not checked by ear:** no real audio was produced.

PASS