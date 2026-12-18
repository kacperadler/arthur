# AR0815 - Plan: a reels-editor plugin that makes short vertical videos from a script, with captions, voice and sound, previewed before the render

```json
{
  "id": "AR0815",
  "title": "Plan: a reels-editor plugin that makes short vertical videos from a script, with captions, voice and sound, previewed before the render",
  "date": "2026-12-18"
}
```

## Description

The owner wants Arthur to help make short vertical videos (Reels, Stories, Shorts): a script, scenes, captions that light up word by word, a voice and a sound mix, rendered to a 9:16 MP4 he sees first as a sheet of key frames. He pointed at a public studio of agent skills that does this, as the model to start from. This ticket is the plan: what the plugin does, what it borrows, what it leaves out, split into tickets.

## Goal

- Plan: yes
- Kind: feat

What exists:
- The owner's model (data, read 2026-12-18): `github.com/MatSzyman/szyman-reel-studio`, MIT (its fonts OFL 1.1; its copy of GSAP under GSAP's own standard licence). Agent skills (`.agents/skills/`: a reel script with a voice-over length check, a style copy from a sample reel, karaoke captions, a speaker split, a re-voice merge) and Python and Node tools: Whisper transcription and word alignment (`tools/audio/`), a HyperFrames caption project and render (`tools/captions/`), voice edit, generated sound effects and a mix to -14 LUFS (`tools/motion/`, `tools/synth.py`), downloads from Instagram and LinkedIn with yt-dlp and a browser's `cookies.txt` (`tools/download/`), and a contact sheet of key frames for approval before the render (`tools/sheet.py`). Its renderer is HyperFrames (`npx hyperframes@0.10.46`, HeyGen's, frames of HTML, GSAP and Three.js in a headless Chrome). Its rules: 1080x1920, H.264 30 fps CRF 16 or 10-bit HEVC 60 fps, 130 px side margins, one paused GSAP timeline per composition with a fixed seed, music and effects generated in code. Its full setup asks for Python 3.12 with torch and faster-whisper (several GB) and pulls third-party skills, some of them cloud generators.
- In Arthur already: `listen` (local whisper.cpp, `listen.transcribe` with each segment's time), `speak` (local Piper, `speak.say`), `video` (ffmpeg frames and scene changes), `arthur send` (media to the owner's channels), and roadmap 133 to 135 in `marketing-meta`, which publish a finished video as a Reel or Story on the owner's word but do not make one.

The plan decides, with evidence:
1. Plugin, skills, or both: what an Arthur plugin adds over skills installed in a project (a command, a job kind, the machine's tools checked by `arthur doctor`, the preview sent to the owner), and where each piece lives.
2. The renderer: HyperFrames, Remotion (another project's job already rendered a reel with it), or plain ffmpeg; its cost on this server (Chrome, disk, CPU, time per 30 s at 1080x1920), its licence, and how it runs inside a job's sandbox.
3. What it reuses through the host (`listen.transcribe` for word times, `speak.say` for a voice, the `video` plugin's frames for the preview sheet) and what it needs that they lack (word-level timing, a Polish voice good enough for a reel, a loudness target).
4. The owner's gate: the key-frame sheet sent before the render, the render only on his word, and how a finished file hands over to marketing-meta's reel drafts (133).
5. What it leaves out or asks the owner: downloading other creators' reels (Instagram with a session cookie), cloud generators, third-party skill installs at run time.

## Done means

- `plan.md` in this folder answers points 1 to 5 above, each with what was measured or read and where (a command and its output, a page and the date it was read), and marks anything not run as `[INFERENCE]`.
- It holds the styleguide: a plugin package `packages/reels-editor/`, no runtime dependency in `package.json` (outside tools are binaries on the machine, checked by `arthur doctor`), no import of another plugin, English only, a first line budget proposed for the owner.
- It splits the build into tickets, each small enough for one worker, in order, each with its Done means and the tests that prove it against the fake host.
- It lists the open questions for the owner, each with options and a recommendation.

## Scope

In:
- `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md`: the plan.

Out:
- Any code: the tickets the plan names build it, each on the owner's approval.
- Publishing: roadmap 133 to 135 (`marketing-meta`).
- Copying the studio's files into Arthur: the plan names what to borrow and how its licence is kept.

## Decisions

- 2026-12-18: Source: the owner asked on Discord to check `github.com/MatSzyman/szyman-reel-studio` and, based on it, create a reels-editor plugin that helps make reels and videos.
- 2026-12-18: Plan approved by the owner: plan.md at 8855329d; the owner: "AR-D872 1" (AR-D872)
