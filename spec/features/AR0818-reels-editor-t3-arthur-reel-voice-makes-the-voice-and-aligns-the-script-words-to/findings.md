# AR0818 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A reel's language does not reach speak: a Polish script without a Polish letter is spoken in English

- Kind: fix
- Found by: 2026-12-19-worker-c424415b (worker), 2026-12-19
- Where: `packages/speak/src/say.ts:13`; `packages/reels-editor/src/reel-voice.ts` (`make`, the `speak.say` call)
- What: `speak.say` takes only the text and picks the voice by its own rule: Polish when the text holds `ą ć ę ł ń ó ś ź ż` or one of ten common words, English otherwise. The reel spec's `language` goes to `listen.transcribe` but has no way to reach speak. A Polish script such as `Zobacz to, Arthur pokazuje trzy rzeczy.` matches neither, so speak says it with the English voice (`node -e` with that regex printed `en` for it, `pl` for `Cześć, tu Arthur.`), and listen, told `pl`, transcribes an English-voiced read.
- Suggestion: give `speak.say` an optional second argument `{ language }` in place of its guess, as AR0816 gave `listen.transcribe` (a provider-shape change, plugin-api.md "Changes since entry 51"), and pass the spec's `language` from `arthur reel voice`. Out: anything else in speak.
- Status: deferred (client summary)

## F2. a run killed mid-way leaves `.voice.<pid>.wav`, and a failed `writeFileSync` leaves `.words.json.<pid>`

- Kind: fix
- Found by: 2026-12-19-review-9baf95e7 (review), 2026-12-19
- Where: `packages/reels-editor/src/reel-voice.ts:121,142`
- What: Neither the next `voice` (different pid) nor `spec`'s `COPY` cleanup removes them; only `drop` does.
- Status: deferred (client summary)
