# AR0827 - The owner config loads reels-editor and speak, and Piper speaks on this server, so arthur reel makes a reel from a script

```json
{
  "id": "AR0827",
  "title": "The owner config loads reels-editor and speak, and Piper speaks on this server, so arthur reel makes a reel from a script",
  "date": "2026-12-19"
}
```

## Description

The reels-editor plugin is built (AR0815, AR0816 to AR0820), but the owner's `arthur.config.ts` does not load it, so `arthur reel` does not exist on this server. A voice from a script also needs the speak plugin, which is not loaded either, and Piper with its two voices, which are not installed. This loads both plugins with the example's settings and installs Piper without sudo, so the coordinator can make a reel from a script. The config is the owner's file, so it changes only on his word.

## Goal

The owner asked for it on 2026-12-19 ("add reels-editor to the config"), to see an example reel.

Evidence (2026-12-19, ~18:20):
- `arthur.config.ts`: no `@arthur/reels-editor` and no `@arthur/speak` import or plugin block; `listen` and `video` are loaded.
- `arthur.config.example.ts:394-399` lists `speak({ voices: { pl: "pl_PL-gosia-medium", en: "en_US-lessac-medium" }, maxChars: 1500, timeoutSeconds: 120 })`, and `:416-420` lists `reelsEditor({ font: "Montserrat", maxSeconds: 90, timeoutSeconds: 600 })`.
- `which piper`: none; `.arthur/speak/voices`: missing; no `pipx`, no `pip3`, Python 3.12 without `ensurepip`, and `sudo` needs a password.
- ffmpeg with the `ass` filter and the Montserrat font are installed (`ffmpeg -filters`, `fc-list`).
- `packages/reels-editor/docs/commands/reel.md`, "The voice": a voice from text is refused while speak is not enabled.

What the owner will notice beyond `arthur reel`: with speak on, the coordinator's reply to one of his voice notes also comes back as a voice note, after the text (`packages/speak/docs/speak.md`); a reply to text stays text only.

- Kind: chore

## Done means

- `uv` (Astral's standalone installer, into `~/.local/bin`) and `uv tool install piper-tts` put `piper` on `PATH`; no sudo, no system package.
- `.arthur/speak/voices/` holds `pl_PL-gosia-medium` and `en_US-lessac-medium`, each `.onnx` and `.onnx.json`, from rhasspy/piper-voices on Hugging Face.
- `arthur.config.ts` imports `speak` from `@arthur/speak` and `reelsEditor` from `@arthur/reels-editor` and lists both blocks as in the example; `arthur config check` passes.
- `arthur doctor` prints `ok` for speak's piper, voice pl, voice en and ffmpeg, and for reels-editor's ffmpeg and font.
- `arthur say 'Cześć, tu Arthur.' --out <file>` makes a voice file, and `arthur reel list` runs.
- Once `arthur run` has restarted on it, the speak plugin's voice reply is live.

## Scope

In:
- `arthur.config.ts` (the owner's, not committed): two imports and two plugin blocks, on his word.
- `~/.local/bin/uv`, the `piper-tts` tool, and the two voices in `.arthur/speak/voices/`.

Out:
- No code change.
- The example reel: made by the coordinator after this, sheet first, render only on the owner's word.

## Decisions

- 2026-12-19: Source: the owner asked for it on 2026-12-19 ("add reels-editor to the config"), with an example reel
- 2026-12-19: Ticket approved by the owner: AR0827, load reels-editor and speak in the owner config and install Piper with its two voices; the owner: "AR-D884 yes" (AR-D884)
