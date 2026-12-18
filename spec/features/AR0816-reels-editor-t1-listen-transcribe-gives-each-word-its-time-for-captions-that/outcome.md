# AR0816 - Outcome

- Merged: 2026-12-18, `8d9f3175`
- Branch: arthur/2026-12-18-worker-382be2aa
- Reviews: review-1.md PASS
- Cost: worker $2.46, reviews $0.56; review rounds 1

## What went in

- `packages/listen/src/transcribe.ts`: a new `Ask` type `{ words?, language? }` as the transcriber's third argument and through the queue; `words: true` adds `-ml 1 -sow`, and `language` replaces the option in `-l`.
- `packages/listen/src/listen.ts`: `listen.transcribe(path, ask?)` checks the second argument (`checkAsk`) and refuses a bad one naming it, before the queue; otherwise it passes it on.
- `packages/listen/src/listen-options.ts`: exports the `language` check, used by both the option table and `listen.transcribe`.
- `packages/listen/docs/listen.md`: the second argument, what it does, and each refusal message.
- `docs/plugin-api.md`: the `listen.transcribe` row gives the new shape, and an AR0816 entry is added under "Changes since entry 51".
- `test/structure.test.ts`: listen's budget goes from 262 to 278.
- `spec/features/AR0816-reels-editor-t1-listen-transcribe-gives-each-word-its-time-for-captions-that/findings.md`: new, with F1.
- packages/listen/test/listen.test.ts: not described

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2130/2203 passed.

## Left open

- Deferred (client summary): F1. "two arthur spawn processes at once" failed once under the full suite, and its error hides why
