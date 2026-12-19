# arthur reel

Usage: `arthur reel spec <name> <file> | arthur reel voice <name> | arthur reel list | arthur reel show <name> | arthur reel drop <name>`.

A reel is a short vertical video made on this server from a script (the reels-editor plugin, AR0815's plan; docs/reels-editor.md). Each reel is a folder `.arthur/reels-editor/<name>/` holding its `spec.json`, a copy of each media file the spec names, and its voice. The coordinator runs these commands: they are refused inside a job, whose sandbox hides that folder. So far the plugin keeps the spec and makes the voice; the key-frame sheet and the render come with the next tickets of the plan.

```
$ arthur reel spec launch /home/owner/reels/launch.json
reel launch created: /home/owner/arthur/.arthur/reels-editor/launch/spec.json, 3 scenes
$ arthur reel voice launch
reel launch voice made: /home/owner/arthur/.arthur/reels-editor/launch/voice.wav, 2.4 s, 7 words
Cześć,@0.21 tu@0.5 Arthur.@0.75 Pokażę@1.12 ci@1.5 trzy@1.66 rzeczy.@1.93
$ arthur reel list
launch: 3 scenes, 12 s given, pl, voice from text
$ arthur reel drop launch
reel launch dropped: /home/owner/arthur/.arthur/reels-editor/launch removed
```

- `spec <name> <file>`: creates the reel `<name>`, or replaces it, from the spec in `<file>` (a path relative to the folder `arthur` runs in, or absolute). It prints the `spec.json` it wrote and the count of scenes.
- `voice <name>`: makes the reel's voice, `voice.wav`, and the time of each of its words, `words.json` (below, "The voice").
- `list`: each reel, one line, in name order: its scenes, the seconds its scenes give, its language and where its voice comes from.
- `show <name>`: the reel's folder, then its spec as kept, each media path the path of its copy.
- `drop <name>`: removes the reel's folder, with every copy and file made for it, also a folder a crash left without its `spec.json`. The files the spec named stay where they are.

A name is lowercase letters, digits and single dashes, at most 64 characters, such as `launch-teaser`.

## The spec

A JSON object, written by an agent, so checked whole before anything runs:

```json
{
	"voice": { "text": "Cześć, tu Arthur. Pokażę ci trzy rzeczy." },
	"language": "pl",
	"speed": 1,
	"scenes": [
		{ "picture": "/home/owner/reels/board.jpg", "seconds": 4, "title": "Arthur" },
		{ "clip": "/home/owner/reels/terminal.mp4" }
	],
	"captions": "fill",
	"accent": "#FFCC00",
	"music": "/home/owner/reels/bed.mp3"
}
```

- `voice`: `{ "text": ... }`, the script the speak plugin will say, or `{ "file": ... }`, a recording, with the script as `text` beside it or not. A text is not blank.
- `language`: `pl` or `en`.
- `speed`: the voice's speed, a number from 0.5 to 2.
- `scenes`: 1 to 20, each `{ "picture": ... }` or `{ "clip": ... }`, one of the two, with `seconds` (a number over 0) and `title` (one line of text) if wanted. The seconds given add up to `maxSeconds` (default 90) at most; scenes without `seconds` will share the voice's remaining time evenly.
- `captions`: `fill` or `none`.
- `accent`: a colour `#RRGGBB`.
- `music`: a recording, or left out for none.

Every path is absolute and a file there. ffprobe checks each one: a picture or a clip has a video stream, the voice's file and the music an audio stream. Each file is copied into the reel's folder under a temporary name, checked there, and only once every copy passed is each one kept, under the first 12 hex characters of its sha256 and its own extension; `spec.json` comes last, naming the copies. ffprobe runs under `nice -n 10`, killed after `timeoutSeconds` (default 600).

A spec replacing a reel keeps the reel's `voice.wav` and `words.json` only when its voice part (`voice`, `language` and `speed`, the copy of a voice file by its content) is the same as before; otherwise they are removed, before the new `spec.json` is written. Copies the new spec no longer names are removed after it.

Refused, exit code 1, on stderr, nothing written:

- each problem of the spec, one line each: `refused: <file>: <key>: <why>`, such as `refused: launch.json: scenes[0].seconds: expected seconds over 0, got 0` or `refused: launch.json: colour: unknown key; keys: voice, language, speed, scenes, captions, accent, music`;
- a file that is not JSON or cannot be read: `refused: <file>: <why>`;
- a media file ffprobe refuses: `refused: <path>: ffprobe: <the last line it printed>`, `refused: <path>: ffprobe: timed out after <timeoutSeconds> s`, or `refused: <path>: ffprobe finds no <video | audio> stream in it`; a refused new reel leaves no folder, a refused replacement leaves the reel as it was;
- another `arthur reel spec`, `voice` or `drop` at work: `refused: another arthur reel (pid <pid>) is at work; one reel at a time: run this again once it ends`;
- a name not as above: `refused: reel name "<name>": lowercase letters, digits and single dashes, at most 64, such as launch-teaser`;
- `show` or `voice` of a reel that does not exist, or `drop` of a name with no folder: `refused: no reel <name>; arthur reel list names them`;
- a `spec.json` not as `arthur reel spec` wrote it (edited by hand, a copy gone): `refused: reel <name> is broken: <path> is not what arthur reel spec wrote (<why>); run arthur reel spec <name> <file> again, or arthur reel drop <name>`; `list` prints that line for that reel.

## The voice

`arthur reel voice <name>` makes the reel's voice in three steps, then keeps the script's words with the voice's times:

1. The sound: with `voice: { text }`, the speak plugin says the text (`speak.say`, `packages/speak/docs/speak.md`; Piper picks the voice by the text's language) and its voice note stays in `.arthur/speak/`; with `voice: { file }`, the copy of the recording.
2. ffmpeg sets it to the spec's `speed` with `atempo` into `voice.wav`, 48 kHz mono, under a temporary name first; ffprobe reads its length. A voice longer than `maxSeconds` (default 90) at that speed is refused here, before listen runs. Both run under `nice -n 10`, killed after `timeoutSeconds` (default 600).
3. The listen plugin times its words (`listen.transcribe` with `{ words: true, language }`, the spec's `language`; `packages/listen/docs/listen.md`). A heard word of punctuation only is no word.

With a script (`text`, with or without a file), the words are the script's, split at spaces with their punctuation kept, since whisper mishears some ("light up word" heard as "lie upward"). Each takes its time from the heard word the fewest letter edits away, comparing words in lower case without punctuation: two script words heard as one share its time by their letters ("up" and "word" in "upward"), one heard as two takes both; a heard word the script does not hold (a filler) is skipped; a script word heard as none shares the gap between its neighbours evenly, from the voice's start or to its end at the edges. Without a script, the heard words are the words.

`words.json`, written under a temporary name and renamed: `{ "voice", "seconds", "words": [{ "word", "start", "end" }] }`, times in seconds from the start of `voice.wav`, so at the reel's speed; `voice` is the voice part it was made for. It prints the length, the count of words, and each word with its start, `word@seconds`.

A reel whose `voice.wav` and `words.json` were made for its voice part as it is now (`voice`, `language` and `speed`), within `maxSeconds`, keeps them: `reel <name> voice kept, its voice part unchanged: ...`, with speak and listen not asked again. Anything else is made again, `words.json` removed first, so a `voice.wav` without it is never taken for the reel's voice.

Refused, exit code 1, on stderr, `voice.wav` and `words.json` removed:

- the speak plugin not enabled, for a voice from text: `refused: the speak plugin is not enabled, so nothing says the script; enable it, or give the spec a recording as voice.file`; its refusal: `refused: speak.say: <why>`;
- ffmpeg or ffprobe failing: `refused: <the sound's path>: ffmpeg: <the last line it printed | timed out after <timeoutSeconds> s>`, `refused: <voice.wav>: ffprobe: <why>`, or `refused: <voice.wav>: ffprobe finds no duration in it`;
- too long: `refused: <voice.wav>: the voice lasts <seconds> s at speed <speed>, over maxSeconds <maxSeconds>; shorten the script or raise its speed`;
- the listen plugin not enabled: `refused: the listen plugin is not enabled, so nothing times the voice's words; enable it`; its refusal: `refused: listen.transcribe: <its message>`;
- no speech: `refused: <voice.wav>: listen.transcribe hears no speech in it; listen to it, and check the spec's voice and language`;
- a reel that does not exist or a broken `spec.json`, as above.

Exit code 2 for a verb other than these five, or the wrong count of words. Without the reels-editor plugin enabled, `arthur` has no `reel` command.
