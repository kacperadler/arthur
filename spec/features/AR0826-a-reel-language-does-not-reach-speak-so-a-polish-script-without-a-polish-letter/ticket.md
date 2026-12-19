# AR0826 - A reel language does not reach speak, so a Polish script without a Polish letter is spoken with the English voice

```json
{
  "id": "AR0826",
  "title": "A reel language does not reach speak, so a Polish script without a Polish letter is spoken with the English voice",
  "date": "2026-12-19",
  "machine": "local"
}
```

## Description

`arthur reel voice` asks `speak.say` for the voice with the script's text only, and speak guesses the language from the text. A Polish reel whose script has no Polish letter and none of speak's common words is read by the English voice, while listen, told the spec's `pl`, transcribes it as Polish. After this, the reel spec's `language` picks the voice.

## Goal

F1 of AR0818 (`spec/features/AR0818-reels-editor-t3-arthur-reel-voice-makes-the-voice-and-aligns-the-script-words-to/findings.md`):
- `packages/speak/src/say.ts:13`: the voice is Polish when the text holds `ą ć ę ł ń ó ś ź ż` or one of ten common words, English otherwise; `say` takes no language.
- `packages/reels-editor/src/reel-voice.ts` (`make`): the spec's `language` goes to `listen.transcribe`, never to `speak.say`.
- The worker ran that rule with `node -e`: `Zobacz to, Arthur pokazuje trzy rzeczy.` gave `en`, `Cześć, tu Arthur.` gave `pl`.

- Kind: fix

## Done means

- `speak.say` takes an optional second argument `{ language }` (`pl` or `en`) that replaces its guess; without it, the guess is as today. A speak test fails before the change: `Zobacz to, Arthur pokazuje trzy rzeczy.` with `{ language: "pl" }` gets the Polish voice.
- `arthur reel voice` passes the spec's `language` to `speak.say`; a reels-editor test with a fake speak sees `pl` for a Polish spec whose script has no Polish letter.
- The provider-shape change is listed in plugin-api.md under "Changes since entry 51", as AR0816 listed `listen.transcribe`'s `words`; the speak and reel docs name the argument.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/speak/src/say.ts` and its test: the optional `{ language }`.
- `packages/reels-editor/src/reel-voice.ts` and its test: pass the spec's `language`.
- `docs/plugin-api.md`, `packages/speak/docs/`, `packages/reels-editor/docs/commands/reel.md`: the argument named.

Out:
- Any other change to speak (voices, how it guesses).
- F2 of AR0818 (leftover temporary files after a killed run).

## Decisions

- 2026-12-19: Source: F1 of AR0818
- 2026-12-19: Ticket approved by the owner: AR0826, a reel spoken in the language its spec names; the owner: "AR-D883 yes" (AR-D883)
- 2026-12-19: speak's line budget raised from 248 to 259 (+11): it was full, and the check of speak.say's second argument (one import, a 10-line checkAsk, the shape of listen's AR0816 check) is the change this ticket asks for; its Scope allows no other cut in speak
