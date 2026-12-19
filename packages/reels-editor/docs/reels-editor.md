# The reels-editor plugin

Short vertical videos (1080x1920 reels) made on this server from a script with plain ffmpeg, never in the cloud: the plan of AR0815, built in five tickets. Built so far (AR0817, AR0818 and AR0819, its T2 to T4): the plugin, `arthur reel spec|list|show|drop`, which keeps each reel's spec, checked whole, with copies of its media in `.arthur/reels-editor/<name>/`; `arthur reel voice`, which makes the reel's voice with the speak plugin (or takes the spec's recording) and times the script's words with the listen plugin; `arthur reel sheet`, which makes the karaoke captions and the key-frame sheet the owner sees before any render, with the key that pins the render to it (`arthur reel --help`); and its doctor lines. The render comes with the plan's next ticket.

```ts
plugins: [orchestration({}), reelsEditor()],
```

The coordinator runs `arthur reel`; a job cannot, since its sandbox hides the plugin's folder, so the commands are refused inside one. `arthur reel voice` asks the speak plugin's `speak.say` for a voice from text and the listen plugin's `listen.transcribe` for the words' times, through the host: enable both for a voice from text, listen alone for a recording.

## Options

| Option | Default | What it is |
| --- | --- | --- |
| `font` | `Montserrat` | The font family of the captions and titles, as `fc-list : family` names it: letters, digits, spaces and dashes. |
| `maxSeconds` | `90` | The longest reel, in seconds: the scenes' given seconds may not add up to more, nor its voice at its speed last longer. |
| `timeoutSeconds` | `600` | Seconds ffprobe or ffmpeg may run on one step of a reel before it is killed. |

Any other option is refused at load (`reels-editor.<key>: unknown option; options: font, maxSeconds, timeoutSeconds`).

## What it needs

`arthur doctor` lists two lines, none critical:

- `ffmpeg`: `ffmpeg` and `ffprobe` on `PATH`, and ffmpeg built with libass (the `ass` filter in `ffmpeg -filters`), which draws the captions. Fix: `sudo apt-get install -y ffmpeg`. Without it, `arthur reel spec` cannot check a spec's media, nor `arthur reel voice` make the voice, nor `arthur reel sheet` the sheet.
- `font`: `fc-list : family` lists the `font` family. Fix: `sudo apt-get install -y fonts-montserrat` for Montserrat; for another family, install it and run `fc-cache -f`. Without it, the captions would be drawn in another font.
