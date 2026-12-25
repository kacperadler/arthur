# AR0852 - A reel whose voice runs past its scenes is cut at the film end, and neither the sheet nor the render says so

```json
{
  "id": "AR0852",
  "title": "A reel whose voice runs past its scenes is cut at the film end, and neither the sheet nor the render says so",
  "date": "2026-12-22",
  "machine": "local"
}
```

## Description

When every scene of a reel gives its own seconds and the voice is longer than those seconds together, the film ends with the scenes and the last words of the script are lost. After this ticket `arthur reel sheet` and `arthur reel render` each print one line saying so: by how many seconds the voice runs past, from which word on it is cut, and what to do (give the scenes more seconds, or leave one scene without its own seconds). The reel is still made as before.

## Goal

Reels are the owner's current marketing work, and a reel that drops its last words can reach Facebook and Instagram before he notices it in the MP4. Evidence, from the audit of 2026-12-22 (F1 of AR0820):

- `packages/reels-editor/src/reel-ffmpeg.ts:33-45` (`cuts`): when every scene gives its own `seconds`, each scene keeps its own frames; the voice's length only feeds `left`, and nothing compares the two. A throwaway script: `cuts([{ picture, seconds: 4 }, { picture, seconds: 4 }], 11.5)` gave `[[0,120],[120,120]]`, an 8 s film for an 11.5 s voice, with no word.
- `reel-ffmpeg.ts:104-106`: `arthur reel sheet` prints the sheet, key frames, captions, voice and key, never the voice's length against the film's.
- `reel-ffmpeg.ts:138-139`: the render encodes with `-t ${seconds}`, the scenes' length; `:158` prints only the film's own length.
- `packages/reels-editor/docs/commands/reel.md:128` documents the cut; the spec check and the voice step compare only against `maxSeconds`.

- Kind: ux

## Done means

- `arthur reel sheet` on a reel whose scenes all give their own seconds and whose voice is longer prints one line naming the seconds past the film's end, the first word cut, and the next step; a test in `packages/reels-editor/test/reel-ffmpeg.test.ts` fails before the change and passes after.
- `arthur reel render` prints the same line for such a reel; a test in `packages/reels-editor/test/reel-render.test.ts` fails before and passes after.
- A voice that ends exactly at the scenes' end, and a reel with a scene without its own seconds, print no such line; each has a test.
- `packages/reels-editor/docs/commands/reel.md` documents the line.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/reels-editor/src/reel-ffmpeg.ts`: the line in `arthur reel sheet` and `arthur reel render`.
- `packages/reels-editor/test/reel-ffmpeg.test.ts`, `packages/reels-editor/test/reel-render.test.ts`: the tests above.
- `packages/reels-editor/docs/commands/reel.md`: the line.

Out:
- Refusing such a reel: the owner's call; the docs promise a cut today.
- The other reels-editor deferred findings (AR0819 F1 to F5, AR0820 F2 and F4): separate defects.

## Decisions

- 2026-12-22: Source: audit spec/quality/2026-12-22.md
- 2026-12-22: Source: F1 of AR0820
- 2026-12-25: Ticket approved by the owner: AR0852, a reel says when its voice runs past its scenes, budget $2.36; the owner: "AR-D911 yes" (AR-D911)
- 2026-12-25: Line budget of `reels-editor` raised 849 to 863 (+14) by the branch (2026-12-25-worker-ec14ad44), for the `overrun` function, its call and the two prints: the plugin was at its budget. `test/structure.test.ts` is therefore changed too, beside the files the Scope names.
