# AR0826 - Outcome

- Merged: 2026-12-19, `57efb28c`
- Branch: arthur/2026-12-19-worker-b251b5b9
- Reviews: review-1.md PASS
- Cost: worker $2.28, reviews $0.52; review rounds 1

## What went in

- packages/speak/src/say.ts: `Say` takes an optional `language` that replaces the guess from the text's letters and words.
- packages/speak/src/speak.ts: the `speak.say` provider takes an optional `{ language }` (`pl` or `en`), checks it with `checkAsk`, and refuses any other shape, key or language before queueing.
- packages/speak/test/speak.test.ts: tests the given language against the guess (the ticket's Polish script without Polish letters gets the Polish voice), the default, each refusal, and a given language that has no voice.
- packages/speak/docs/speak.md: documents `speak.say`'s optional `{ language }` and its refusals.
- packages/reels-editor/src/reel-voice.ts: `make` passes the spec's `language` to `speak.say`.
- packages/reels-editor/test/reel-voice.test.ts: the fake speak records each call's second argument; a new test checks that `pl` and `en` specs reach speak, including a Polish script without a Polish letter.
- packages/reels-editor/docs/commands/reel.md: the voice step says speak speaks the text in the spec's `language`.
- docs/plugin-api.md: AR0826 entry under "Changes since entry 51"; the `speak.say` row names `(text, { language? })` and that reels-editor passes the spec's language.
- test/structure.test.ts: speak line budget raised from 248 to 259 for the argument check.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2180/2253 passed.

## Left open

- Findings: none; no findings.md on this ticket.
