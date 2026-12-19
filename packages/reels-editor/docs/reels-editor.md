# The reels-editor plugin

Short vertical videos (1080x1920 reels) made on this server from a script with plain ffmpeg, never in the cloud: the plan of AR0815, built in five tickets. Built so far (AR0817, its T2): the plugin, `arthur reel spec|list|show|drop`, which keeps each reel's spec, checked whole, with copies of its media in `.arthur/reels-editor/<name>/` (`arthur reel --help`), and its doctor lines. The voice, the key-frame sheet and the render come with the plan's next tickets.

```ts
plugins: [orchestration({}), reelsEditor()],
```

The coordinator runs `arthur reel`; a job cannot, since its sandbox hides the plugin's folder, so the commands are refused inside one.

## Options

| Option | Default | What it is |
| --- | --- | --- |
| `font` | `Montserrat` | The font family of the captions and titles, as `fc-list : family` names it: letters, digits, spaces and dashes. |
| `maxSeconds` | `90` | The longest reel, in seconds: the scenes' given seconds may not add up to more. |
| `timeoutSeconds` | `600` | Seconds ffprobe or ffmpeg may run on one step of a reel before it is killed. |

Any other option is refused at load (`reels-editor.<key>: unknown option; options: font, maxSeconds, timeoutSeconds`).

## What it needs

`arthur doctor` lists two lines, none critical:

- `ffmpeg`: `ffmpeg` and `ffprobe` on `PATH`, and ffmpeg built with libass (the `ass` filter in `ffmpeg -filters`), which draws the captions. Fix: `sudo apt-get install -y ffmpeg`. Without it, `arthur reel spec` cannot check a spec's media.
- `font`: `fc-list : family` lists the `font` family. Fix: `sudo apt-get install -y fonts-montserrat` for Montserrat; for another family, install it and run `fc-cache -f`. Without it, the captions would be drawn in another font.
