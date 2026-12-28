# AR0842 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision's speak row reads as if a reply's voice note followed its language

- Kind: docs
- Found by: 2026-12-28-worker-042f8d9a (worker), 2026-12-28
- Where: `spec/vision.md:83`
- What: the row says the coordinator's reply to a voice note goes back as a voice note, "a voice per language (Polish, English)". Since AR0842 that voice note is always spoken in English; the voice per language serves `arthur say`, `arthur reel voice` and other callers of `speak.say`.
- Suggestion: the owner's edit, for example "a voice per language (Polish, English), a reply's voice note always in English". No code.
- Status: deferred (client summary)

## F2. A Chatterbox failure test times out on a loaded machine

- Kind: test
- Found by: 2026-12-28-worker-042f8d9a (worker), 2026-12-28
- Where: `packages/speak/test/chatterbox.test.ts:215`
- What: the test gives Chatterbox `timeoutSeconds: 1` for every case. In one run of the speak and root test files together, its first fake, which should fail with `chatterbox: RuntimeError: out of tea`, answered `chatterbox: timed out after 1 s`. The file run alone passed 13 of 13.
- Suggestion: a longer limit for the cases that fail by themselves, the 1 s limit only for the case that hangs; no change in `packages/speak/src/`.
- Status: deferred (client summary)
