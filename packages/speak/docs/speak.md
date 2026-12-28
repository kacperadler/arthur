# The speak plugin

AR0553, the listen plugin's reverse: the coordinator's reply to the owner's voice note also goes back as a voice note, spoken on this server by Piper (a local neural text-to-speech engine, on the CPU) and made an OGG/Opus file by ffmpeg; nothing leaves the server. The text reply is still sent first, so nothing is lost when the voice is unclear. Any plugin speaks a text the same way through `speak.say`, and a person through `arthur say` (`arthur say --help`). A caller of `speak.say` may ask for a second engine, Chatterbox, which speaks in the voice of a clip, far slower ("Chatterbox" below); the reply and `arthur say` are always Piper's.

```ts
plugins: [orchestration({}), telegram({ ... }), listen({ model: "medium" }), speak({ maxChars: 1500 })],
```

## Options

Each is checked at load; a wrong one refuses the start, `speak.<key>: expected <what>, got <value>`, and any other key is refused as unknown.

| Option | Default | Meaning |
| --- | --- | --- |
| `voices` | `{ pl: "pl_PL-gosia-medium", en: "en_US-lessac-medium" }` | The Piper voice of each language, `pl`, `en` or both: a name such as `pl_PL-darkman-medium`, the file `.arthur/speak/voices/<name>.onnx` with its config `<name>.onnx.json` beside it; or the absolute path of a `.onnx` file, its config at `<path>.json`. Given, it replaces the default whole: a language it leaves out has no voice, and a text in it is refused, so without `en` every reply to a voice note goes as text alone. |
| `maxChars` | `1500` | The longest text spoken, in characters, by either engine; a positive whole number. |
| `timeoutSeconds` | `120` | Seconds piper, then ffmpeg, may each run on one text; past it the process is killed. A positive whole number. |
| `chatterbox` | off | Chatterbox, `{ python, reference, cpu?, memory?, timeoutSeconds? }`, the keys below; left out, the engine is off. |
| `chatterbox.python` | must be given | The absolute path of the python of the venv Chatterbox is installed in. |
| `chatterbox.reference` | must be given | The absolute path of the clip whose voice Chatterbox speaks with; yours to put there. |
| `chatterbox.cpu` | `4` | The cores one text may use (`CPUQuota`, and torch's threads); a positive whole number. |
| `chatterbox.memory` | `"8G"` | The memory one text may use, as systemd's `MemoryMax` (`"8G"`, `"25%"`, `"infinity"`), with no swap. |
| `chatterbox.timeoutSeconds` | `1800` | Seconds Chatterbox may run on one text before it is killed; a positive whole number. ffmpeg after it has the `timeoutSeconds` above. |

## `speak.say`

`host.call("speak.say", text)` answers a promise of the absolute path of a new voice note in `.arthur/speak/`, `<uuid>.ogg`, for `text`; the plugin writes nothing anywhere else. An optional second argument, `{ language?, engine? }`, names the text's language, `pl` or `en` (AR0826), and who speaks it, `piper` (the default) or `chatterbox` (AR0838): `host.call("speak.say", text, { language: "pl", engine: "chatterbox" })`.

1. The language: the one `{ language }` names when given; else Polish when the text holds a Polish letter (`ą ć ę ł ń ó ś ź ż`) or one of the words `nie`, `tak`, `jest`, `czy`, `dla`, `oraz`, `przez`, `tylko`, `jeszcze`, `teraz`, in any case; English otherwise. Piper's voice is the one `voices` names for it; Chatterbox speaks either language in the voice of its `reference`.
2. The engine speaks the text into `.arthur/speak/<uuid>.wav`. piper reads it on its stdin (`piper --model <voice> --output_file <wav>`); for Chatterbox, see below.
3. ffmpeg makes that WAV a mono 48 kHz Opus file at 32 kb/s, `.arthur/speak/<uuid>.ogg`, the shape Telegram plays as a voice note. The WAV is removed, whatever happened, and so is a half-written OGG.

One text at a time, whichever its engine: a queue in the order they were asked, so two replies at once are spoken one after the other. The queue is one process's: the `arthur run` service and a command of the CLI each have their own. A text that fails or is refused never stops the queue. The promise rejects, nothing run, for:

- a text longer than `maxChars`: `the text has <n> characters, over maxChars <maxChars>`; a blank one: `the text is empty`; anything but a text: `speak.say: expected a text, got <value>`;
- a second argument other than `{ language?, engine? }`: `speak.say: expected { language?, engine? } as the second argument, got <value>`, `speak.say: unknown key <key> in the second argument; keys: language, engine`, `speak.say: language: expected pl or en, got <value>`, or `speak.say: engine: expected piper or chatterbox, got <value>`;
- with Piper, a language `voices` gives no voice: `no voice for <pl | en> in voices`;
- with Piper, `piper`, the voice's model, its config or `ffmpeg` missing: `piper not found on PATH; see arthur doctor`, `no file <path>; see arthur doctor`, or `ffmpeg not found on PATH; see arthur doctor`;
- with Chatterbox and no `chatterbox` option: `engine chatterbox: speak has no chatterbox option; give it speak({ chatterbox: { python, reference } })`;
- with Chatterbox, its python, its clip, `systemd-run` or `ffmpeg` missing: `no executable python at <python>; see arthur doctor`, `no file <reference>; see arthur doctor`, `systemd-run not found on PATH; see arthur doctor`, or `ffmpeg not found on PATH; see arthur doctor`;

and, once a tool ran, for piper or ffmpeg exiting non-zero or killed after `timeoutSeconds`: `<piper | ffmpeg>: <the last line it printed on stderr>`, or `<piper | ffmpeg>: timed out after <timeoutSeconds> s`; for Chatterbox's own failures, see below.

The voice notes stay in `.arthur/speak/` once made; the plugin removes none.

## Chatterbox

[Chatterbox](https://github.com/resemble-ai/chatterbox) (AR0838) is a multilingual text-to-speech model, MIT licensed, run on this server's CPU. It speaks in the voice of the clip `reference` (a few seconds of one speaker). It is installed by hand and the plugin downloads nothing.

```ts
speak({ chatterbox: { python: "/home/you/.local/share/chatterbox/.venv/bin/python", reference: "/home/you/arthur/.arthur/speak/voices/ref-darkman.wav" } })
```

Install, once: a venv with `chatterbox-tts` 0.1.7 and PyTorch for the CPU (about 1.6 GB), then the model in Hugging Face's cache (about 3.0 GB). setuptools stays under 81: from 81 on, the watermarker's import of `pkg_resources` fails.

```sh
mkdir -p ~/.local/share/chatterbox && cd ~/.local/share/chatterbox
uv venv --python 3.11 .venv
uv pip install --python .venv/bin/python torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu
uv pip install --python .venv/bin/python chatterbox-tts==0.1.7 'setuptools<81'
.venv/bin/python -c "from chatterbox.mtl_tts import ChatterboxMultilingualTTS as M; M.from_pretrained(device='cpu')"
```

How it runs:

- The text is split into lines of at most 300 characters, about 21 s of speech, at sentence ends, else at the last space: one `generate` of the model makes at most 40 s of audio. The model is loaded once for the text, each line is spoken in turn and the parts are joined; a seam between two of them may be heard.
- One process: `systemd-run --user --scope --quiet --collect -p CPUQuota=<cpu*100>% -p MemoryMax=<memory> -p MemorySwapMax=0 -p RuntimeMaxSec=<chatterbox.timeoutSeconds + 60> -- <python> -I -c <program> <language> <reference> <wav> <cpu>`, the lines on its stdin. It needs Linux with a systemd user manager, systemd 244 or later; a job cannot start it, and needs not: a job cannot run `arthur say` or `arthur reel` either.
- The time limit is there twice. `chatterbox.timeoutSeconds` is counted by the process that asked for the text, so it is gone when that process is killed (a shell's own timeout on `arthur reel voice`); `RuntimeMaxSec`, 60 s longer, is counted by systemd, which then ends Chatterbox itself. The 60 s let the caller end a run first, with its `timed out` line below.
- It runs at nice 10 and offline (`HF_HUB_OFFLINE=1`): the model is the cached one, and nothing is sent anywhere.
- **Cost.** About 10 times the length of the voice on 4 cores (a 60 s voice takes about 10 min), about 26 times on 2; its memory peaked at 6.6 GiB. A long text may need a larger `chatterbox.timeoutSeconds`, and a shell that waits for it its own long timeout.
- **Watermark.** Chatterbox marks every voice it makes with Resemble's inaudible watermark (PerTh); the program refuses to run without it. The mark survives the Opus voice note.
- **AI label.** A voice it speaks is made by AI (Meta asks that AI-made content be marked): mark what you publish with it. For a reel, `arthur reel render` prints its `arthur meta draft new` line with `--ai` for any voice this plugin said, and the reel so marked goes up as AI-made (`packages/marketing-meta/docs/commands/meta.md`).

It fails, once it ran, with `chatterbox: <the last line it printed on stderr>` (without one, `chatterbox: exited with code <n>`), `chatterbox: timed out after <chatterbox.timeoutSeconds> s`, or `chatterbox: killed (over memory <memory>, or a signal)`. No WAV or voice note is left.

## A reply to a voice note

The orchestration plugin asks `speak.say` for the text of each reply it sends that answers a message holding a `voice` part, and sends the voice note through the `channel.send` of the channel that voice note came from, where the reply's text goes: to a project agent's chat, by its bot and to its place, and for the coordinator's reply with neither (`arthur coordinator --help`, "The coordinator's inbox"). Telegram sends an `.ogg` file as a voice note (`sendVoice`); Discord, whose `channel.send` has no voice message yet, sends it as the file it is. A reply that answers only text messages goes as text alone. When the voice note cannot go (a refusal above, the channel refusing or failing the send), the text has gone already, and one more line goes to that channel: `voice note not sent: <why>`. Without the speak plugin enabled, the text goes alone and nothing is said.

A reply's voice note is always spoken in English (AR0842): orchestration asks with `{ language: "en" }`, so a Polish word the reply quotes never turns it to the Polish voice.

## `arthur doctor`

A requirement for piper, one for each voice `voices` names and one for ffmpeg, none critical, each costing `a reply to a voice note goes as text alone, and arthur say refuses`, but `voice pl`, costing `arthur say and a reel voiced by Piper refuse a Polish text`, since a reply's voice note is always English. For the same reason a `voices` without `en` still gets `voice en`, `missing: no voice for en in voices`:

- `piper`: on `PATH`; fix: `pipx install piper-tts (https://github.com/OHF-Voice/piper1-gpl), which puts piper on PATH`.
- `voice pl`, `voice en`: the voice's model and its config (`no file <path>` names the first missing); fix, for a voice named as [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) names them (`<language>_<REGION>-<speaker>-<quality>`): `curl -fL --create-dirs -o <home>/speak/voices/<name>.onnx <url> && curl -fL -o <home>/speak/voices/<name>.onnx.json <url>.json`, `<url>` its file on Hugging Face; for a path or any other name, put the voice and its config there.
- `ffmpeg`: on `PATH`; fix: `sudo apt-get install -y ffmpeg`.

With the `chatterbox` option, one more, `chatterbox`, not critical, costing `speak.say with engine chatterbox refuses`: `ok (chatterbox-tts <version>, torch <version>, setuptools <version>)`, or the first thing missing, in this order, with its fix:

- `no executable python at <python>`; fix: the venv and its two installs above.
- `no chatterbox-tts in the venv`; fix: the two installs.
- `no pkg_resources for the watermarker: setuptools 81 or later`; fix: `uv pip install --python <python> 'setuptools<81'`.
- `no cached model (about 3.0 GB)`; fix: the download line above.
- `python failed: <why>`: the look into the venv did not answer; fix: the two installs, or, for one killed (after 8 s), the command that shows why it hangs, `<python> -I -c 'import pkg_resources, huggingface_hub'`.
- `no file <reference>`; fix: put the clip there.
- `systemd-run not found on PATH`; fix: Linux with a systemd user manager.

Installing any of it is the owner's call; the plugin never downloads anything.
