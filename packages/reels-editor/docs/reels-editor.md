# The reels-editor plugin

Short vertical videos (1080x1920 reels) made on this server from a script with plain ffmpeg, never in the cloud: the plan of AR0815, built in five tickets (AR0816 to AR0820). `arthur reel spec|list|show|drop` keeps each reel's spec, checked whole, with copies of its media in `.arthur/reels-editor/<name>/`; `arthur reel voice` makes the reel's voice with the speak plugin (or takes the spec's recording) and times the script's words with the listen plugin; `arthur reel sheet` makes the karaoke captions and the key-frame sheet the owner sees before any render, with the key that pins the render to it; `arthur reel render <name> --sheet <key>` makes `reel.mp4` (1080x1920, H.264, 30 fps, -14 LUFS), its `cover.jpg` and, over 20 MiB, a `watch.mp4` for a chat, only while the key still matches, and prints the line that hands it to the marketing-meta plugin (`arthur reel --help`, with the coordinator's steps and the rules borrowed from the MIT-licensed szyman-reel-studio); and its doctor lines.

```ts
plugins: [orchestration({}), reelsEditor()],
```

The coordinator runs `arthur reel`; a job cannot, since its sandbox hides the plugin's folder, so the commands are refused inside one. `arthur reel voice` asks the speak plugin's `speak.say` for a voice from text and the listen plugin's `listen.transcribe` for the words' times, through the host: enable both for a voice from text, listen alone for a recording.

With `engine: "chatterbox"`, a voice from text is Chatterbox's, speak's second engine, in the voice of its clip: give speak its `chatterbox` option too (`packages/speak/docs/speak.md`, "Chatterbox"). Without it, `arthur reel voice` refuses with speak's line. A Chatterbox voice takes about 10 times its length on 4 cores (a 60 s voice about 10 min), so whoever waits for `arthur reel voice` gives it a long timeout: the coordinator runs it with a bash `timeout` of 3600.

## Options

| Option | Default | What it is |
| --- | --- | --- |
| `font` | `Montserrat` | The font family of the captions and titles, as `fc-list : family` names it: letters, digits, spaces and dashes. |
| `maxSeconds` | `90` | The longest reel, in seconds: the scenes' given seconds may not add up to more, nor its voice at its speed last longer. |
| `timeoutSeconds` | `600` | Seconds ffprobe or ffmpeg may run on one step of a reel before it is killed. |
| `engine` | `piper` | Who says a voice from text: `piper`, or `chatterbox`. A recording is taken as it is under either. |

Any other option is refused at load (`reels-editor.<key>: unknown option; options: font, maxSeconds, timeoutSeconds, engine`), as is another `engine` (`reels-editor.engine: expected piper or chatterbox, got <value>`).

## What it needs

`arthur doctor` lists two lines, none critical:

- `ffmpeg`: `ffmpeg` and `ffprobe` on `PATH`, and ffmpeg built with libass (the `ass` filter in `ffmpeg -filters`), which draws the captions. Fix: `sudo apt-get install -y ffmpeg`. Without it, `arthur reel spec` cannot check a spec's media, nor `arthur reel voice` make the voice, nor `arthur reel sheet` the sheet, nor `arthur reel render` the film. The render also needs ffmpeg's libx264 and AAC encoders and its `alimiter`, `loudnorm`, `sidechaincompress` and `ebur128` filters, which Ubuntu's ffmpeg 6.1.1 has (AR0820 rendered with it; AR0829 added `alimiter`).
- `font`: `fc-list : family` lists the `font` family. Fix: `sudo apt-get install -y fonts-montserrat` for Montserrat; for another family, install it and run `fc-cache -f`. Without it, the captions would be drawn in another font.
