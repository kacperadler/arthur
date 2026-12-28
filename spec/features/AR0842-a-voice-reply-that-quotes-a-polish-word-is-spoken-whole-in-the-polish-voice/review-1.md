# AR0842 - Review 1

- Job: 2026-12-28-review-6d86b7cc
- Branch: arthur/2026-12-28-worker-042f8d9a
- Commit reviewed: 41a9b6c22c4bc97ca3616aeb33de264210488070
- Verdict: FAIL

## Final message

## Findings

1. **`arthur.config.example.ts:410-414`: the example config still describes the behavior this branch removes.** This is a reason to fail under the review criteria ("a line of the docs ... or a code comment still says what the branch changed ... in a file the Scope's Out does not name").
   - **Lines 411-412** say a reply's voice note is spoken "with the voice of the reply's language (Polish when it holds a Polish letter or word, else English)". That is the guess AR0842 replaces: `packages/orchestration/src/voice-reply.ts:29` now always passes `{ language: "en" }`. An owner copying this file would read the old bug as the intended behavior.
   - **Line 414** says `arthur doctor` checks "each voice", and "while one is missing the text goes alone". The branch made this false for the Polish voice, and corrected the same claim in `packages/speak/src/speak-tools.ts:146` and `packages/speak/docs/speak.md:84`.
   - The file is not in the diff, the ticket's Out does not name it, and neither the worker's final message nor `findings.md` mentions it.
   - **Fix:** say the reply's voice note is always spoken in English, that the guess applies to `arthur say` and to `speak.say` without a `language`, and that a missing Polish voice does not stop a reply's voice note.

The rest of the ticket holds:
- The code change is correct, and the new test fails without it.
- Both required docs say a reply's voice note is always in English.
- The code of `arthur say` and `arthur reel voice` is untouched.
- The worker gave a reason for the `arthur doctor` change outside the Scope, and it is tested.

## Notes

- (risk) packages/speak/src/speak-tools.ts:138: `arthur doctor` stays silent when `voices` has no `en`. With `voices: { pl: ... }` alone, every reply to a voice note now fails with `no voice for en in voices`, but doctor lists only the voices configured, so it can report all ok. `speak.md:15` documents the effect.
- (minor) packages/speak/src/speak-tools.ts:146: the `voice pl` cost names only `arthur say`. A Polish reel voiced by Piper through `arthur reel voice` is refused too; the old text also left this out.

## Checks

All ran on `41a9b6c2`.

| Command | Result |
| --- | --- |
| `npm run check && npm test` | `tsc` printed no errors; 2547 tests, 2481 pass, 0 fail, 66 skipped (skip reasons shown: no systemd user manager, or no Unix socket in this sandbox) |
| `npm run mutate` | 8 mutants, 8 caught, 0 survived |
| By hand: `{ language: "en" }` removed from `voice-reply.ts`, then `node --import @arthur/core/testing --test packages/orchestration/test/voice-reply.test.ts` | 8 pass, 1 fail (the new test), as the worker claimed; file restored, `git status --short` empty |
| `git grep` for the old language rule outside `spec/features` | the only stale description of a reply's voice is `arthur.config.example.ts:411-412` |

I did not repeat the worker's end-to-end script, which was removed. The existing test at `packages/speak/test/speak.test.ts:139` covers speak's side: Polish text with `{ language: "en" }` uses the English voice.

FAIL