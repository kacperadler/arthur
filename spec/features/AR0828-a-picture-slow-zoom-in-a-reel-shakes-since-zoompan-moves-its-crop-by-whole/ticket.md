# AR0828 - A picture slow zoom in a reel shakes, since zoompan moves its crop by whole pixels at the film size

```json
{
  "id": "AR0828",
  "title": "A picture slow zoom in a reel shakes, since zoompan moves its crop by whole pixels at the film size",
  "date": "2026-12-19",
  "machine": "local"
}
```

## Description

Every picture scene in a reel zooms slowly to 110 %, and the owner saw the picture shake while it zooms. The zoom must glide: the picture grows smoothly, never steps back and forth between frames.

## Goal

The owner asked on 2026-12-19, after the first reel: "why the screen is shaking when you do zoom?"

Evidence:
- `packages/reels-editor/src/reel-ffmpeg.ts:57`: `zoompan=z='1+0.1*in/<frames>':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920`, fed by `COVER` (line 19), which already scales the picture to 1080x1920.
- zoompan takes its crop window at whole pixels of its input. At the film's own size, over a 4.7 s scene (141 frames), x moves 0 to 49 px, about 0.35 px a frame, and the window's width (1080/zoom) is rounded too, so the picture jumps by a pixel every few frames and its scale steps: the shake.
- The usual cure is to zoom on a larger picture (scale it several times up before zoompan, then out to 1080x1920), or a zoom by `scale` and `crop` evaluated per frame; the worker picks, measured.

- Kind: fix

## Done means

- A test renders a picture scene of at least 2 s with its zoom (a picture with a sharp edge or a grid), reads the edge's position in each frame, and finds it moving one way only, by a step that never differs from the one before by more than 0.5 px; it fails on main's zoom.
- The sheet and the render use the same graph as before (the sheet's key frames still match the film); `arthur reel render` of a 30 s reel takes no more than twice its time on main on this server, measured and written in the worker's final message.
- `packages/reels-editor/docs/commands/reel.md` describes the zoom as built.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/reels-editor/src/reel-ffmpeg.ts`: the picture zoom.
- `packages/reels-editor/test/`: the test above.
- `packages/reels-editor/docs/commands/reel.md`: the zoom's line.

Out:
- The loudness of the render (AR0829).
- Clips, captions, the sheet's layout.

## Decisions

- 2026-12-19: Source: the owner's question on 2026-12-19, after the first reel ("why the screen is shaking when you do zoom?")
- 2026-12-19: Ticket approved by the owner: AR0828, a reel picture zoom that glides without shaking; the owner: "AR-D885: approve" (AR-D885)
