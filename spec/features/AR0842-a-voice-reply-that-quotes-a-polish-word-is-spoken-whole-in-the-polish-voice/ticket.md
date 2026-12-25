# AR0842 - A voice reply that quotes a Polish word is spoken whole in the Polish voice

```json
{
  "id": "AR0842",
  "title": "A voice reply that quotes a Polish word is spoken whole in the Polish voice",
  "date": "2026-12-21"
}
```

## Description

The coordinator's and a project agent's replies are English, but their voice note is spoken in the Polish voice whenever the reply quotes a Polish word, so the owner hears English read with Polish pronunciation. After this ticket every voice reply is spoken with the English voice.

## Goal

Seen by the owner on 2026-12-21: the reply quoting his voice note "Raz, dwa, trzy, cztery. Próba mikrofonu." "does not sound right", the next reply, all English, "sounds good". Cause: `packages/orchestration/src/voice-reply.ts:28` asks `speak.say` with the text alone, so speak guesses the language (`packages/speak/src/say.ts:13`, `:27`): one Polish letter (`ó` of "Próba") or a word such as `nie`, `tak`, `teraz` makes the whole reply Polish. The vision says Arthur answers in English, so a reply's language is known: orchestration passes `{ language: "en" }`, the second argument AR0826 added for reels.

- Kind: fix

## Done means

- A reply to a voice note that holds a Polish letter is spoken with the `en` voice: a test in `packages/orchestration/test/voice-reply.test.ts` sees `speak.say` asked with `{ language: "en" }` for such a text; it fails before the change and passes after.
- `packages/orchestration/docs/commands/coordinator.md` and `packages/speak/docs/speak.md` say a reply's voice note is always spoken in English.
- `arthur say` and `arthur reel voice` are unchanged.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/orchestration/src/voice-reply.ts`: `speak.say` asked with `{ language: "en" }`.
- `packages/orchestration/test/voice-reply.test.ts`: the test above.
- `packages/orchestration/docs/commands/coordinator.md`, `packages/speak/docs/speak.md`: one line each.

Out:
- Speaking the quoted Polish words in the Polish voice, sentence by sentence: not asked.
- speak's own guess for `arthur say`: unchanged.

## Decisions
- 2026-12-25: Ticket approved by the owner: AR0842, every voice reply is spoken with the English voice, budget $9.87; the owner: "AR-D900 yes" (AR-D900)

