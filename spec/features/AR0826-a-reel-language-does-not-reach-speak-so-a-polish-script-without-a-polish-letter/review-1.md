# AR0826 - Review 1

- Job: 2026-12-19-review-54ebd986
- Branch: arthur/2026-12-19-worker-b251b5b9
- Commit reviewed: 95b361e607dc5486d4814cd958e759b794737f24
- Verdict: PASS

## Final message

I found no blocking problems. The branch does what AR0826 asks: a caller that passes no second argument still gets the guessed voice, and `arthur reel voice` sends the spec's `language` to `speak.say`.

## Risks checked
- **Callers with no second argument (the orchestration voice-note reply, `arthur say`):** these behave as before. In `packages/speak/src/speak.ts:32` a missing argument defaults to `{}`, so no language is given. In `packages/speak/src/say.ts` the guess is then exactly what it was (`given ?? (POLISH.test(text) ? "pl" : "en")`).
  - The existing speak tests call `say(text)` with no argument at all. The new test also covers `{}`, `undefined` and `{ language: undefined }`, and all of them get the guessed voice.
  - The non-text refusal moved from `Promise.reject` to a `throw` inside an `async` function. Callers still get a rejected promise with the same message.
- **reels-editor passes the spec's language:** `packages/reels-editor/src/reel-voice.ts:132` passes `{ language: spec.language }`. `reel-spec.ts:79` only lets `pl` or `en` into that field, so speak's own check can never refuse a valid spec.
- **Line budget:** speak's budget goes from 248 to 259 in `test/structure.test.ts`. That raise is recorded in the ticket's Decisions on main (765bed24).
- **Done means:**
  - The speak test checks that `Zobacz to, Arthur pokazuje trzy rzeczy.` with `{ language: "pl" }` gets `pl_PL-gosia-medium`.
  - The reel test checks that a fake speak sees `{ language: "pl" }` for that script.
  - `docs/plugin-api.md` has the AR0826 entry under "Changes since entry 51", and the `speak.say` row is updated.
  - `speak.md` and `reel.md` name the argument.
  - `arthur.config.example.ts` and `say.md` still describe the guessing correctly for callers that pass no language.
- **Second-argument check:** it rejects `null`, a string, a list, an unknown key, `de` and `PL` before the text joins the queue. That matches listen's AR0816 check.

## Notes
None. The ticket has no `findings.md` on the branch.

## Checks (on 95b361e6)
- **Tests:** `node --import @arthur/core/testing --test "packages/speak/test/**/*.test.ts" "packages/reels-editor/test/**/*.test.ts"` gave 53 tests, 53 pass, 0 fail.
- **Mutations by hand:** I made each one with `sed`, ran that package's test file, then restored it with `git checkout --`. `git status` was clean afterwards. Every one was caught:

| # | Mutation | Result |
|---|---|---|
| M1 | `given ??` removed in `say.ts` | 1 fail |
| M2 | language not passed on (`one(text, undefined)`) | 1 fail |
| M3 | default `= {}` removed | 8 fail |
| M4 | unknown-key check changed from `> 0` to `> 1` | 1 fail |
| M5 | `en` rejected | 1 fail |
| M6 | language check turned off | 1 fail |
| M7 | array check removed | 1 fail |
| M8 | `null` check removed | 1 fail |
| M9 | reel passes no language | 2 fail |

- **Not run, as you instructed:** `npm run mutate`, `npm run check`, `npm test`, and the root `test/structure.test.ts`. So I did not confirm the 259-line budget myself; a plain `wc -l` puts `packages/speak/src` at 251 lines before the extra count for long lines.

PASS