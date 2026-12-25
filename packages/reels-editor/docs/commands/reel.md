# arthur reel

Usage: `arthur reel spec <name> <file> | arthur reel voice <name> | arthur reel sheet <name> | arthur reel render <name> --sheet <key> | arthur reel list | arthur reel show <name> | arthur reel drop <name>`.

A reel is a short vertical video made on this server from a script (the reels-editor plugin, AR0815's plan; docs/reels-editor.md). Each reel is a folder `.arthur/reels-editor/<name>/` holding its `spec.json`, a copy of each media file the spec names, its voice, its sheet and its film. The coordinator runs these commands: they are refused inside a job, whose sandbox hides that folder. Its steps are below, "The coordinator's steps".

```
$ arthur reel spec launch /home/owner/reels/launch.json
reel launch created: /home/owner/arthur/.arthur/reels-editor/launch/spec.json, 3 scenes
$ arthur reel voice launch
reel launch voice made: /home/owner/arthur/.arthur/reels-editor/launch/voice.wav, 2.4 s, 7 words
Cześć,@0.21 tu@0.5 Arthur.@0.75 Pokażę@1.12 ci@1.5 trzy@1.66 rzeczy.@1.93
$ arthur reel sheet launch
reel launch sheet made: /home/owner/arthur/.arthur/reels-editor/launch/sheet.jpg, 5 key frames at 2 s, 4 s, 7 s, 10 s, 11 s
captions: /home/owner/arthur/.arthur/reels-editor/launch/captions.ass
voice: /home/owner/arthur/.arthur/reels-editor/launch/voice.wav
key: 3f9c0a17b2e4
$ arthur reel render launch --sheet 3f9c0a17b2e4
reel launch rendered: /home/owner/arthur/.arthur/reels-editor/launch/reel.mp4, 1080x1920, 12 s, 4.4 MiB, -14.1 LUFS
cover: /home/owner/arthur/.arthur/reels-editor/launch/cover.jpg
arthur meta draft new --kind reel --video /home/owner/arthur/.arthur/reels-editor/launch/reel.mp4 --cover /home/owner/arthur/.arthur/reels-editor/launch/cover.jpg --ai --text-file <caption> --project <p>
$ arthur reel list
launch: 3 scenes, 12 s given, pl, voice from text
$ arthur reel drop launch
reel launch dropped: /home/owner/arthur/.arthur/reels-editor/launch removed
```

- `spec <name> <file>`: creates the reel `<name>`, or replaces it, from the spec in `<file>` (a path relative to the folder `arthur` runs in, or absolute). It prints the `spec.json` it wrote and the count of scenes.
- `voice <name>`: makes the reel's voice, `voice.wav`, and the time of each of its words, `words.json` (below, "The voice").
- `sheet <name>`: makes the reel's captions, `captions.ass`, and its key-frame sheet, `sheet.jpg`, and prints the key that pins a render to them (below, "The sheet").
- `render <name> --sheet <key>`: makes the reel's film, `reel.mp4`, its `cover.jpg` and, when it is large, `watch.mp4`, only while `<key>` is the key of the reel's inputs as they are now (below, "The render").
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
- another `arthur reel spec`, `voice`, `sheet`, `render` or `drop` at work: `refused: another arthur reel (pid <pid>) is at work; one reel at a time: run this again once it ends`;
- a name not as above: `refused: reel name "<name>": lowercase letters, digits and single dashes, at most 64, such as launch-teaser`;
- `show`, `voice`, `sheet` or `render` of a reel that does not exist, or `drop` of a name with no folder: `refused: no reel <name>; arthur reel list names them`;
- a `spec.json` not as `arthur reel spec` wrote it (edited by hand, a copy gone): `refused: reel <name> is broken: <path> is not what arthur reel spec wrote (<why>); run arthur reel spec <name> <file> again, or arthur reel drop <name>`; `list` prints that line for that reel.

## The voice

`arthur reel voice <name>` makes the reel's voice in three steps, then keeps the script's words with the voice's times:

1. The sound: with `voice: { text }`, the speak plugin says the text in the spec's `language` and its voice note stays in `.arthur/speak/`; with `voice: { file }`, the copy of the recording. The plugin's `engine` option picks who says a text (docs/reels-editor.md): `piper`, the default, with `speak.say` and `{ language }`, Piper's voice of that language, whatever letters the text holds; `chatterbox` with `{ language, engine: "chatterbox" }`, speak's second engine, in the voice of its clip (`packages/speak/docs/speak.md`). A recording is the same under either. A Chatterbox voice takes about 10 times its length on 4 cores (a 60 s voice about 10 min) and is killed after speak's `chatterbox.timeoutSeconds` (default 1800).
2. ffmpeg sets it to the spec's `speed` with `atempo` into `voice.wav`, 48 kHz mono, under a temporary name first; ffprobe reads its length. A voice longer than `maxSeconds` (default 90) at that speed is refused here, before listen runs. Both run under `nice -n 10`, killed after `timeoutSeconds` (default 600).
3. The listen plugin times its words (`listen.transcribe` with `{ words: true, language }`, the spec's `language`; `packages/listen/docs/listen.md`). A heard word of punctuation only is no word.

With a script (`text`, with or without a file), the words are the script's, split at spaces with their punctuation kept, since whisper mishears some ("light up word" heard as "lie upward"). Each takes its time from the heard word the fewest letter edits away, comparing words in lower case without punctuation: two script words heard as one share its time by their letters ("up" and "word" in "upward"), one heard as two takes both; a heard word the script does not hold (a filler) is skipped; a script word heard as none shares the gap between its neighbours evenly, from the voice's start or to its end at the edges. Without a script, the heard words are the words.

`words.json`, written under a temporary name and renamed: `{ "voice", "seconds", "words": [{ "word", "start", "end" }] }`, times in seconds from the start of `voice.wav`, so at the reel's speed; `voice` is the voice part it was made for. It prints the length, the count of words, and each word with its start, `word@seconds`.

A reel whose `voice.wav` and `words.json` were made for its voice part as it is now (`voice`, `language`, `speed` and, for a voice from text, Chatterbox when the `engine` option names it), within `maxSeconds`, keeps them: `reel <name> voice kept, its voice part unchanged: ...`, with speak and listen not asked again. So changing `engine` makes a voice from text again, and a recording's stays. Anything else is made again, `words.json` removed first, so a `voice.wav` without it is never taken for the reel's voice.

Refused, exit code 1, on stderr, `voice.wav` and `words.json` removed:

- the speak plugin not enabled, for a voice from text: `refused: the speak plugin is not enabled, so nothing says the script; enable it, or give the spec a recording as voice.file`; its refusal: `refused: speak.say: <why>`;
- ffmpeg or ffprobe failing: `refused: <the sound's path>: ffmpeg: <the last line it printed | timed out after <timeoutSeconds> s>`, `refused: <voice.wav>: ffprobe: <why>`, or `refused: <voice.wav>: ffprobe finds no duration in it`;
- too long: `refused: <voice.wav>: the voice lasts <seconds> s at speed <speed>, over maxSeconds <maxSeconds>; shorten the script or raise its speed`;
- the listen plugin not enabled: `refused: the listen plugin is not enabled, so nothing times the voice's words; enable it`; its refusal: `refused: listen.transcribe: <its message>`;
- no speech: `refused: <voice.wav>: listen.transcribe hears no speech in it; listen to it, and check the spec's voice and language`;
- a reel that does not exist or a broken `spec.json`, as above.

## The sheet

`arthur reel sheet <name>` shows the owner the film before any render: its key frames with the captions drawn, tiled into one picture, to send with the voice (`arthur send <sheet.jpg> <voice.wav> --caption ...`), then stop until his word. It needs the reel's voice made for its spec as it is now (`arthur reel voice`).

1. The scenes: a scene with `seconds` lasts that long, the others share the voice's length left evenly, in whole frames at 30 fps (a scene shorter than a frame gets one). When every scene gives its `seconds`, the film is that long whatever the voice lasts: a longer voice is cut at its end (below, "A voice past the scenes").
2. The captions, `captions.ass` (temporary name, then renamed), for ffmpeg's `ass` filter on 1080x1920, in the `font` option's family (default Montserrat):
   - with `captions: fill`, the words in chunks of at most 3 words and 18 characters, a new chunk after a word ending a sentence (`.`, `!`, `?` or `…`, a closing quote after it or not) or a pause over 0.3 s; each word white until it is said, then filled in the `accent` colour (`\k`); bottom centre, 400 px above the bottom, 130 px side margins;
   - each scene's `title` at the top, while the scene lasts, in white, same margins;
   - `{`, `}` and `\` are taken out of words and titles, since ASS reads them as its own syntax; every other letter, Polish ones too, stays.
3. The film, one ffmpeg filter graph the render will use too: each picture fills 1080x1920 (scaled to cover, the rest cropped) with a slow zoom about its centre, the same step each frame (a tenth of the picture over the scene's count of frames), to 110 % at its last frame; ffmpeg's `perspective` (cubic, evaluated each frame) sends the picture's corners to their zoomed places to a 256th of a pixel, so the picture glides, where `zoompan` moved its window by whole pixels and shook it (AR0828). Each clip from its start, scaled to cover and cropped, at 30 fps, its last frame held if it is shorter than its scene, cut at the scene's end, its own sound never used; the scenes joined in order, the captions drawn on them.
4. The key frames: each scene's middle and each cut between two scenes, at most 12 (with more, 12 spread evenly from the first to the last), each 324x576 with its time (`hh:mm:ss.mmm`) at the top left, 6 in a row, into `sheet.jpg`. ffmpeg runs under `nice -n 10`, killed after `timeoutSeconds` (default 600), and writes under a temporary name first; the sheet before goes as it starts, so a failure leaves no `sheet.jpg`.

It prints the sheet's path, its key frames' times, the paths of `captions.ass` and `voice.wav`, and the key: 12 hex characters of sha256 over the sha256 of `spec.json`, each media copy, `voice.wav` and `words.json`. The same inputs give the same key; any change to one of them gives another.

A voice past the scenes: when every scene gives its `seconds` and the voice, its length rounded to whole frames, holds more frames than the film, `sheet` and `render` each print one line more, after their first, and make the reel as before:

```
reel launch: the voice runs 3.5 s past the film's end at 8 s, cut from "rzeczy." on; give the scenes more seconds, or leave one scene without its own seconds
```

The word named is the first that ends after the film does; when every word is said by then, the line reads `cutting no word` instead. To change it, edit the spec, run `arthur reel spec <name> <file>` again, then `arthur reel sheet <name>`: the voice is kept, its voice part unchanged.

Refused, exit code 1, on stderr:

- no voice made for the spec as it is (no `voice.wav`, or a `words.json` made for another voice part, broken, or over `maxSeconds`): `refused: reel <name> has no voice made for its spec; run arthur reel voice <name> first`, nothing written;
- scenes without `seconds` with less than a frame each of the voice left: `refused: the scenes' own seconds leave none of the voice's <seconds> s to the <count> without; give those seconds, or shorten the others`, nothing written;
- ffmpeg failing: `refused: <sheet.jpg>: ffmpeg: <the last line it printed | exited with code <code> | timed out after <timeoutSeconds> s>`, no `sheet.jpg` left;
- a reel that does not exist or a broken `spec.json`, as above.

## The render

`arthur reel render <name> --sheet <key>` makes the film of the sheet the owner saw, on his word.

1. The key: computed again over `spec.json`, each media copy, `voice.wav` and `words.json`, as `arthur reel sheet` prints it. Without `--sheet <key>`, with another key, or with `voice.wav` or `words.json` gone, it is refused before ffmpeg runs: the film is only ever the one he saw.
2. The film: the sheet's own graph, with `captions.ass` written again from the same inputs (in the `font` option's family). The sound: `voice.wav`; with `music`, the music looped under the voice at 30 % and ducked while the voice speaks (`sidechaincompress`); the whole in stereo, as the film holds it. Its loudness is measured first, by ffmpeg's `ebur128` over the film's length; then the encode gives the sound the gain that takes it to -14 LUFS (`volume`), limits its peaks above -4 dBFS (`alimiter`), and brings it to -14 LUFS with a true peak of at most -2 dB (`loudnorm=I=-14:TP=-2`), so that `reel.mp4`, after the AAC encoder, keeps a true peak of at most -1.5 dB; then it is silent to the film's end. `loudnorm` alone left a voice whose peaks stand far above its loudness short of -14: its limiter took back what it gave (AR0829). The film lasts as long as its scenes, as the sheet showed them; a voice longer than the scenes' own seconds is cut at their end.
3. `reel.mp4`: 1080x1920, H.264 (libx264, preset medium, CRF 16), yuv420p, 30 fps, AAC 192 kb/s 48 kHz stereo, `+faststart` (a player starts it before the whole file is down). ffprobe then reads it: a video of 1080x1920, within a quarter of a second of the scenes' length.
4. `cover.jpg`: a full-size frame of `reel.mp4` at the sheet's first key frame (the first scene's middle).
5. `watch.mp4`, only when `reel.mp4` is over 20 MiB (Discord's per-file cap, `packages/discord/docs/discord.md`; Telegram's is 50 MB): 720x1280, CRF 28, the same sound, small enough to send in a chat. A `watch.mp4` of a larger render before goes when this one needs none.
6. The loudness: ffmpeg's `ebur128` reads the integrated loudness of `reel.mp4`.

Each ffmpeg and ffprobe call runs under `nice -n 10`, killed after `timeoutSeconds` (default 600). Each file is made under a temporary name and renamed only once every step passed, `reel.mp4` last; a failure leaves the `reel.mp4`, `cover.jpg` and `watch.mp4` of the render before as they were. On this server's 2 CPUs a 30 s reel (two test pictures, a clip, a 30 s tone as the recording, and music) rendered in 30 s, came to 3.3 MiB and read -14.1 LUFS (AR0820); with the gliding zoom such a reel renders in 44 s, against 32 s with `zoompan`, and its sheet takes 24 s, against 7 s (AR0828). A 6 s voice like speech (sharp pulses at 120 Hz, in phrases with pauses between them) read -18.3 LUFS with `loudnorm` alone and -14.0 LUFS, true peak -1.9 dB, as above; a steady tone -14.0 LUFS both ways (AR0829, `test/reel-loudness.test.ts`).

It prints the reel's path, its size, length and loudness, the cover's path, the watch copy's when made, and the line that hands the reel to the marketing-meta plugin: `arthur meta draft new --kind reel --video <reel.mp4> --cover <cover.jpg> [--ai] --text-file <caption> --project <p>`, with `--ai` when the speak plugin said the voice (Meta asks that AI-made content be marked, AR-D821), never for a recording. The coordinator writes `<caption>` and names `<p>`. That line needs roadmap 133 (`--kind reel` in `arthur meta draft new`), which is not built yet: until it is, the handoff is the path alone, `arthur send <reel.mp4>` (`watch.mp4` when made) to the owner. Publishing stays marketing-meta's, on its own recorded decision.

Refused, exit code 1, on stderr, the reel before left as it was:

- no key: `refused: no key: arthur reel render <name> --sheet <key>, the key arthur reel sheet <name> printed for the sheet the owner saw`;
- a key that no longer matches: `refused: the reel changed since sheet <key>; make a new sheet`;
- a voice no longer within `maxSeconds`, or one from text made before the `engine` option changed: `refused: reel <name> has no voice made for its spec; run arthur reel voice <name> first`;
- ffmpeg or ffprobe failing: `refused: <reel.mp4 | cover.jpg | watch.mp4>: <ffmpeg | ffprobe>: <the last line it printed | exited with code <code> | timed out after <timeoutSeconds> s>`;
- a film not as made: `refused: <reel.mp4>: ffprobe finds <width>x<height | no video>, <seconds | no> s in it, not 1080x1920, <seconds> s`; no loudness read, of the sound before the encode or of `reel.mp4`: `refused: <reel.mp4>: ffmpeg's ebur128 prints no loudness for it`;
- a reel that does not exist or a broken `spec.json`, as above.

## The coordinator's steps

1. Write the script by the rules below, put the pictures and clips where `arthur` can read them, write the spec to a file, then `arthur reel spec <name> <file>`.
2. `arthur reel voice <name>`, and read the words it prints: a word timed wrong shows in the captions. With `engine: "chatterbox"`, a voice from text takes about 10 times its length on 4 cores (a 60 s voice about 10 min), so run `arthur reel voice <name>` with a bash `timeout` of 3600.
3. `arthur reel sheet <name>`, then send the sheet and the voice, `arthur send <sheet.jpg> <voice.wav> --caption '<what the reel is>; key <key>'`, and stop until the owner's word. One sheet a round: no second sheet, no render, before he answers.
4. On his yes: `arthur reel render <name> --sheet <key>`, with the key of the sheet he saw. On his changes: change the spec, then from step 1 again.
5. Hand the reel over as the render says (above).

## The rules borrowed

These rules come from the MIT-licensed szyman-reel-studio, github.com/MatSzyman/szyman-reel-studio (its README, read 2026-12-18); no file of it is copied, only what the rules say. The plugin holds the ones marked so; the coordinator keeps the others as it writes the spec.

- The frame is 1080x1920; text keeps 130 px from each side, and the captions stay above the bottom fifth (the plugin: margins of 130 px, captions 400 px above the bottom).
- A caption chunk holds at most 3 words and 18 characters, breaking at a sentence's end and at a pause (the plugin).
- A Polish voice-over has its numbers spelled out ("trzy", not "3") and no dashes, so the voice reads it as said (the coordinator).
- The sound ends at -14 LUFS (the plugin's render).
- One sheet, then stop until the owner's word (the coordinator, step 3).

Exit code 2 for a verb other than these seven, or the wrong count of words (`render <name>` without its key is refused, as above). Without the reels-editor plugin enabled, `arthur` has no `reel` command.
