# AR0815 - Plan

- Job: 2026-12-18-plan-4b4a2e54
- Planned at: 7d059ad0cc1acc0423a1c9aea9f5185fd5bd4295

## Approach

Build a new plugin, `reels-editor` (`packages/reels-editor/`), that makes a 9:16 MP4 with plain **ffmpeg**, using the `speak` and `listen` plugins through the host. Before any render, the owner gets a key-frame sheet and the voice. The only change outside the new package is small: `listen.transcribe` gains word-level timing. The core, orchestration, video, speak, marketing-meta and the channels stay as they are. The plan follows the recommended option of each item under Not available directly. This ticket writes only this `plan.md`. Once the owner approves it, the coordinator creates tickets T1 to T5 below, in that order.

**1. Plugin, skills, or both: a plugin, and no installed skills.**
- The studio's skills are Claude Code / Codex skill folders (`.agents/skills/`, copied to `.claude/skills/` by `npm run setup`, README read 2026-12-18). Arthur's agents are OMP (vision "Not the goal": OMP only).
- A skill would run inside a job, and a job's sandbox cannot reach what this needs. Measured in this planning job:
  - `whisper-cli -m /home/kacper/arthur/.arthur/listen/models/ggml-medium.bin` failed with `error: model file not found`, although `ls` lists the file. The home is hidden (`arthur spawn --help`, "The sandbox"; plugin-api `folder`: "Inside a job's sandbox it cannot be read").
  - `hyperframes browser ensure` failed with `EACCES: permission denied, mkdir '/home/kacper/.cache/hyperframes'`.
- What the plugin adds:
  - the commands `arthur reel spec|voice|sheet|render|show|list|drop`, run by the coordinator outside jobs (no `inJob`, so they are refused inside a job);
  - its tools checked by `arthur doctor`: ffmpeg and ffprobe with libass, and the font;
  - its own folder `.arthur/reels-editor/<name>/`.
- No job kind: a reel is not code and the board stays the one workflow state. The coordinator writes the script and the spec file, as it writes `arthur meta` drafts.
- The studio's know-how goes into the command's doc page as rules the coordinator reads (`arthur reel --help`), credited to the MIT studio, with no file copied:
  - 1080x1920, 130 px side margins, caption block above the bottom ~20%;
  - chunks of at most 3 words / 18 characters, breaking at sentence ends and pauses;
  - Polish voice-over text with numbers spelled out and no dashes;
  - -14 LUFS;
  - one board, then stop until the owner's word.

**2. The renderer: plain ffmpeg.** Measured on this server today (2 CPUs, 23 GB RAM, 38 GB free; ffmpeg 6.1.1 built with libass, x264/x265, `loudnorm`, `zoompan`, `sidechaincompress`, `tile`):
- **Full render.** A 30 s 1080x1920 film: one picture with a slow zoom, Polish karaoke ASS captions (`\k` fill; `ŻÓŁTA ŁÓDŹ PŁYNIE` drew correctly), voice plus a ducked tone bed, `loudnorm=I=-14:TP=-1.5`, H.264 CRF 16 preset medium, 30 fps, AAC. It took **49.4 s wall, 199% CPU, 1.1 GB max RSS**; the output was **11.3 MB** and 30.000 s long. `ebur128` read it at **I -13.8 LUFS**.
- **Key-frame sheet with no encode of the film.** The same graph with `select` and `tile` for 6 frames took 19.5 s. A 10-frame sheet from the rendered file took 2.8 s and came out at 1668x1176 and 176 KB.
- **Smaller watchable copy.** 720x1280 CRF 28 took 9.5 s and came to 1.0 MB.
- **Licence.** ffmpeg is a system binary that listen, speak and video already need. No npm package and no vendored code are involved.
- **HyperFrames** (`npm view hyperframes@0.10.46`, 2026-12-18): Apache-2.0, 28 MB unpacked, depends on `puppeteer-core`, `@puppeteer/browsers`, `esbuild` and `hono`. `npm install` added 76 packages and **117 MB**. On its first run it printed "Hyperframes collects usage data … pseudonymous … Disable anytime", then the EACCES above; it ignores `XDG_CACHE_HOME`. Its dist reads `OPENROUTER_API_KEY`/`GEMINI_API_KEY` for vision features and has a HeyGen share upload. GSAP would be needed under GSAP's own standard licence.
  - Chrome download size and render time here: not measured, since it could not start in the sandbox [INFERENCE]: slower than ffmpeg on 2 CPUs, as it screenshots every frame in Chrome and then encodes with ffmpeg. The studio's skill says "22 s renders in under a minute" on its author's machine.
- **Remotion** (LICENSE.md, read 2026-12-18): free for individuals and companies of up to 3 employees; a company licence otherwise; npm licence "SEE LICENSE IN LICENSE.md". That conflicts with Arthur being Apache-2.0 for anyone (vision "Licence"). Its cost here was not measured [INFERENCE: Chrome plus React bundling, as above]. The other project's Remotion reel named in the ticket was not read, since jobs cannot read other projects.
- **What ffmpeg leaves out:** HTML, GSAP and Three.js motion graphics. Scenes are pictures with a slow zoom or clips, hard cuts, title text and karaoke captions. HyperFrames as an optional second renderer is an open question, not built.

**3. What it reuses through the host, and what it adds.**
- `speak.say` (Piper, `pl_PL-gosia-medium` by default; `speak-options.ts` `DEFAULTS`) speaks the script. Asked with `collect`: none answering means "the speak plugin is not enabled". Its OGG is copied into the reel's folder and left in `.arthur/speak/` (the styleguide forbids writing another plugin's folder; speak removes none anyway, `docs/speak.md`). Piper is **not installed on this server** (`command -v piper`: none), so the quality of the Polish voice was not heard. The spec may name the owner's own recording instead.
- `listen.transcribe` gives only segment times (`transcribe.ts`, `SEGMENT`). Word timing is what it lacks. Measured with `whisper-cli -ml 1 -sow` (base model, a 6.65 s flite voice, 2.2 s wall): one segment per word, in the exact `[hh:mm:ss.mmm --> …] text` lines listen already parses, e.g. `[00:00:00.210 --> 00:00:00.460] Arthur`. It misheard "light up word" as "lie upward". So captions keep the **script's** words and take the heard words' times by alignment.
  - The medium model's time on 2 CPUs was not measured (the model is unreadable from the sandbox) [INFERENCE: about 1 to 2 min for 30 s].
  - T1 adds `{ words?: boolean, language?: string }` as a second argument.
- The video plugin provides nothing through the host but `message.part` (`video.ts` `setup`), so its frames cannot be reused (Not available directly). The sheet is the reel's own `select` and `tile` ffmpeg call.
- The loudness target is `loudnorm` in the render (measured above). The speed is `atempo` on the voice, the studio's rule.
- Every ffmpeg call goes through `host.jobs.run("local", ["nice", "-n", "10", "ffmpeg", …], timeoutSeconds)`, as video does, so a render does not starve the coordinator on 2 CPUs.

**4. The owner's gate and the handoff.**
- `arthur reel voice <name>` makes `voice.wav` and `words.json`. `arthur reel sheet <name>` writes `sheet.jpg` and prints its path, the voice path and a **key**: 12 hex characters of sha256 over the spec, the media copies, the voice and the words.
- The coordinator sends both with `arthur send <sheet.jpg> <voice.wav> --caption …` and stops.
- On the owner's yes: `arthur reel render <name> --sheet <key>`. A missing key is refused with the next step. A key that no longer matches the inputs is refused: `the reel changed since sheet <key>; make a new sheet`. So the film is exactly what he saw.
- The render writes:
  - `reel.mp4`: 1080x1920, H.264 yuv420p, CRF 16, 30 fps, AAC 48 kHz stereo, `+faststart`;
  - `cover.jpg`: a full-size frame at the first key frame's time;
  - `watch.mp4`, only when `reel.mp4` is over 20 MiB (Discord's per-file cap in `discord.md`; Telegram's is 50 MB): 720x1280, CRF 28.
- It prints the line for roadmap 133: `arthur meta draft new --kind reel --video <reel.mp4> --cover <cover.jpg> [--ai] --text-file <caption> --project <p>`, with `--ai` when the voice came from speak (AR-D821's flag).
- 133 is not built (`grep --video packages/marketing-meta/src`: nothing). Until it is, the doc page says the handoff is the path alone. Publishing stays marketing-meta's, on its own `outside` decision.

**5. Left out (each also under Open questions):**
- downloading other creators' reels (yt-dlp with an Instagram `cookies.txt`, which is a session secret in a file);
- cloud generators (Higgsfield skills, ElevenLabs re-voice);
- third-party skill installs at run time (`tools/install-skills.mjs` pulls the latest unpinned skills from three outside repos);
- the speaker split and re-voice merge (torch, faster-whisper; "several GB", studio README);
- music and effects generated in code (`synth.py`, NumPy): music is a file the spec names, or none;
- HEVC 60 fps, GSAP and Three.js;
- style copy from a sample reel: the video plugin already gives the coordinator a sent video's frames and words.

**The spec** is data written by an agent: a trust boundary, checked whole before anything runs. A JSON file:
- `voice`: `{ text }` or `{ file, text? }`;
- `language`: `pl` or `en`;
- `speed`: 0.5 to 2;
- `scenes`: 1 to 20, each `{ picture | clip, seconds?, title? }`; scenes without `seconds` share the voice's remaining time evenly;
- `captions`: `fill` or `none`;
- `accent`: `#RRGGBB`;
- `music?`: an absolute path.

Paths are absolute. Each file is checked by ffprobe (a picture or clip has a video stream, an audio file has an audio stream) and copied into the reel's folder under a temporary name, then renamed, as marketing-meta copies a draft's picture. One reel at a time is held by `@arthur/core/lock`.

**Tickets, in order.** All are tested against `fakeHost` with fake `ffmpeg`, `ffprobe` and `fc-list` on PATH, as `packages/video/test/video.test.ts` does, since CI installs no ffmpeg (`.github/workflows/ci.yml`). Each ticket also runs `npm run check` and `npm test` and updates CHANGELOG.

- **T1. listen: word times.**
  - Delivers: `listen.transcribe(path, { words: true, language? })` adds `-ml 1 -sow`, one segment per word; `language` overrides the option for that call. A call with no second argument stays as it is today, so video is unchanged.
  - Done means: a provider-shape change recorded in its ticket's Decisions (plugin-api.md line 3) and in plugin-api.md's row and "Changes since entry 51"; `docs/listen.md`; listen's budget raised from 262 (it is at exactly 262 counted lines now, measured with the 160-character width rule) by about 15, recorded in Decisions.
  - Tests: a fake `whisper-cli` sees `-ml 1 -sow` only with `words: true`; per-word segments are parsed; a language override reaches `-l`; a bad second argument (not an object, `words` not a boolean, a bad language) rejects naming it; the queue order is kept.
- **T2. reels-editor package, spec, doctor.**
  - Delivers: the first step is `arthur plugin new reels-editor --budget 800 --root <its worktree>`. The worker runs on the local machine: `"machine": "local"` in the ticket's JSON block, spawned with `--machine local` (`docs/commands/plugin.md`).
  - Options: `font` (default `Montserrat`), `maxSeconds` (90), `timeoutSeconds` (600).
  - Doctor, none critical: `ffmpeg` (ffmpeg, ffprobe and the `ass` filter in `ffmpeg -filters`), and `font` (`fc-list : family`; fix `sudo apt-get install -y fonts-montserrat`, candidate 7.222-2 in apt today).
  - Commands: `arthur reel spec <name> <file>` (creates or replaces; keeps the voice only when the voice part is unchanged), `list`, `show`, `drop`.
  - Tests: each refusal (unknown key; no voice, or both text and file; blank text; relative or missing path; a file ffprobe rejects; 0 or 21 scenes; seconds ≤ 0 or summing over `maxSeconds`; bad accent, speed or language; a name with `/`, `..` or uppercase); a hand-broken `spec.json` refused in one line; `drop`; the doctor lines; refused inside a job.
- **T3. Voice and words.**
  - Delivers: `arthur reel voice <name>`: speak (via `collect`) or the given file, then `atempo` into `voice.wav`, then `listen.transcribe(..., { words: true, language })`. The script's words are aligned to the heard words by edit distance on normalised words; a script word with no match takes a time between its neighbours. Writes `words.json` (temporary name, then rename). Over `maxSeconds` is refused. Prints the length and `word@seconds`.
  - Tests: alignment when the words are identical, the measured mishearing ("lie upward"), a dropped word, an added filler, no speech, a recording without text (the heard words are used); speed scales the times; speak's or listen's refusal and "not enabled" go through; an unchanged voice calls speak again never.
- **T4. Captions and the sheet.**
  - Delivers: `arthur reel sheet <name>` refuses without a current voice. It builds `captions.ass`: ≤ 3 words and ≤ 18 characters per chunk, a break at a sentence end or a pause over 0.3 s, `\k` fill in the accent colour, margins 130/130, titles in a top style, `{ } \` stripped, Polish letters kept. It builds the graph: pictures cover-scaled with a slow zoom, clips cover-scaled, cropped, set to 30 fps and trimmed with their own audio dropped, concat, `ass`. Key frames: each scene's middle and each cut, at most 12, at 324x576, labelled with their time, 6 per row, into `sheet.jpg`. Prints the paths and the key.
  - Tests: chunk limits (exactly 3 words / 18 characters against 19; a 0.3 s against a 0.31 s pause); frame times chosen and capped at 12; filter-path escaping for a home holding `'`, `:`, `,` and a space; an ffmpeg failure or timeout leaves no half-written sheet; the key is stable on a repeat and changes with any input.
- **T5. Render and handoff, docs.**
  - Delivers: `arthur reel render <name> --sheet <key>` as in point 4, with the result checked by ffprobe (1080x1920, length) and its loudness printed.
  - Docs: `docs/reels-editor.md` and `docs/commands/reel.md` (the coordinator's steps and the borrowed rules, crediting the studio), a README Features line, a row in `spec/vision.md`'s plugin table, `arthur.config.example.ts`, and `speak.say` / `listen.transcribe` "Asked by" in plugin-api.md.
  - Tests: no key, or a stale key, is refused before any ffmpeg call; `watch.mp4` is made at 20 MiB + 1 byte and not at exactly 20 MiB (a fake ffmpeg writes the size); `--ai` appears only for a speak voice; a failed render leaves the earlier `reel.mp4` whole.
  - Smoke, by hand, once: a real 30 s reel on this server.

## Not available directly

- **Word-level timing.** `listen.transcribe` answers segments only (`packages/listen/src/transcribe.ts`, `docs/listen.md`).
  - Option 1: T1's `{ words: true }` adds whisper's own `-ml 1 -sow` (measured) - cost about 15 lines and a budget raise in listen; risk: a provided name's shape changes, but its old call stays as it is.
  - Option 2: reels-editor runs `whisper-cli` itself - cost: it duplicates listen's model lookup; risk: it reads listen's folder, which the styleguide forbids.
  - Option 3: split each segment's time across its words by length - cost: none; risk: captions light up off the voice.
  - Recommendation: Option 1.
- **The video plugin's frames through the host.** `packages/video/src/video.ts` provides only `message.part`, which needs a finished video, so a sheet made that way would come after the render.
  - Option 1: reels-editor's own `select` and `tile` call (measured 19.5 s, no encode) - cost: about 20 lines; risk: a short ffmpeg argv duplicated, which the styleguide prefers to a helper.
  - Option 2: a new provided name `video.frames` in video - cost: a change in another plugin and the plugin API; risk: its fixed-step and scene-change frames are not a reel's key moments.
  - Recommendation: Option 1.
- **"Render only on his word" as a recorded decision.** `arthur decision` has seven kinds; `outside` is for writes to an outside service (`packages/orchestration/docs/commands/decision.md` lines 28 to 36), and nothing fits a local render.
  - Option 1: the sheet's key pins the render to what he saw; the coordinator asks him in chat and runs it on his yes - cost: none outside the plugin; risk: no decision record for a local, reversible render (the irreversible step, publishing, keeps marketing-meta's `outside` decision).
  - Option 2: reuse `--kind outside` with the key as `--what` - cost: about 10 lines; risk: it bends that kind's meaning.
  - Option 3: a new kind `render` in orchestration - cost: an orchestration ticket; risk: more workflow surface.
  - Recommendation: Option 1.

## Files

- `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md`: this plan. It is the only file this ticket changes.
- T1:
  - `packages/listen/src/transcribe.ts`, `packages/listen/src/listen.ts`: the second argument, `-ml 1 -sow` and `-l`;
  - `packages/listen/docs/listen.md`, `packages/listen/test/listen.test.ts`;
  - `docs/plugin-api.md`: the row and the change entry;
  - `test/structure.test.ts`: listen's budget about 277;
  - `CHANGELOG.md`.
- T2:
  - `packages/reels-editor/` made by `arthur plugin new`: `package.json` with no dependencies, `src/reels-editor.ts` (plugin and option table), `test/reels-editor.test.ts`, `docs/reels-editor.md`; it also adds `"reels-editor": 800` to `test/structure.test.ts` and the package to `package-lock.json`;
  - new: `src/reel-tools.ts` (doctor), `src/reel-spec.ts` (check, copy, key), `src/reel-command.ts`, `docs/commands/reel.md`.
- T3: `packages/reels-editor/src/reel-voice.ts` (speak, listen, `atempo`, alignment) and its tests.
- T4: `packages/reels-editor/src/reel-captions.ts` (ASS), `src/reel-ffmpeg.ts` (graph, sheet) and their tests.
- T5:
  - `packages/reels-editor/src/reel-ffmpeg.ts` (render, cover, watch copy), `src/reel-command.ts` (`render`), and both doc pages;
  - `README.md`, `spec/vision.md` (plugin table row), `arthur.config.example.ts`, `docs/plugin-api.md` (the "Asked by" cells), `CHANGELOG.md`.

## Risks

- **CPU on 2 cores.** A render uses both cores for about 50 s per 30 s of film (measured), and whisper medium more. Every tool runs under `nice -n 10`, with `timeoutSeconds`, one reel at a time under the lock.
- **Jobs cannot run it.** The plugin folder and listen's model are hidden in a job (measured). The commands are refused inside a job, and the doc page says the coordinator runs them.
- **A file over a channel's cap.** At CRF 16, about 11 MB per 30 s means a 60 s reel can pass Discord's 20 MiB. `watch.mp4` (1 MB per 30 s, measured) covers it.
- **Captions off the voice, or wrong words.** The script's words are kept; times come from whisper's per-word segments by alignment; the sheet and the voice go to the owner before any render.
- **The Polish Piper voice may be too robotic for a reel** [INFERENCE: not heard; Piper is not installed here]. The spec takes the owner's own recording instead (open question).
- **Paths inside the filter graph.** ffmpeg's filter quoting breaks on `'`, `:` and `,`. T4 escapes them and tests a home holding each.
- **Spec as untrusted input.** It is checked whole at the boundary; media are copied, never edited in place; the reel name is limited to `[a-z0-9-]`. Media paths come from the coordinator, as `arthur meta draft new --picture` takes them; the plugin writes only in its own folder.
- **Licences.** No studio file, font or GSAP is copied. Montserrat comes from apt (OFL), and the doc page credits the studio (MIT). No npm dependency and no Chrome.
- **Disk.** About 11 MB per 30 s plus copies. `arthur reel drop` removes a reel; nothing prunes on its own.
- **listen's shape change.** A call without the second argument keeps today's argv, so video and `arthur transcribe` are unchanged. T1 tests that.

## How to test

- **Points 1 to 5 answered with evidence:** Approach 1 to 5, each with the command and its output above, run 2026-12-18 in this job: `nproc`, `ffmpeg -filters` / `-encoders`, the render under `/usr/bin/time` (49.4 s, 11.3 MB, -13.8 LUFS), the sheet (19.5 s / 2.8 s), the watch copy (9.5 s, 1.0 MB), `whisper-cli -ml 1 -sow` per-word output, `npm view` and `npm install` for hyperframes, `hyperframes browser ensure` (EACCES), and the Remotion and studio pages read the same day. Anything not run is marked `[INFERENCE]`.
- **The styleguide holds:** `packages/reels-editor/` made by `arthur plugin new`, with no `dependencies`, imports only of `@arthur/core` (host `collect` for speak and listen), English only; the first budget, 800, is in Open questions. The structure test in T2 enforces this.
- **Tickets, each for one worker, in order, with Done means and fake-host tests:** T1 to T5 above, each running `npm run check` and `npm test` (with a `timeout` of 1800).
- **Open questions with options and a recommendation:** below.

## Open questions

- **First line budget:** `reels-editor` at 800 (T2 about 300, T3 about 200, T4 about 200, T5 about 100), and listen raised from 262 to about 277? Options: 800 / 600 (drop `watch.mp4`, music and titles) / another number. Recommendation: 800.
- **The gate:** is the sheet's key plus your yes in chat enough for a render (Not available directly, gate Option 1), or do you want a recorded decision (Option 2 or 3)? Recommendation: Option 1.
- **The voice:** Piper `pl_PL-gosia-medium` (needs `pipx install piper-tts` and the voice; not heard yet) / another Piper Polish voice / your own recording as the spec's `voice.file` / a cloud voice (ElevenLabs). Recommendation: support Piper and your recording, and you judge a Piper sample (`arthur say`) before the first reel; no cloud.
- **The renderer later:** ffmpeg only / HyperFrames as an optional second renderer later (117 MB of npm plus Chrome, telemetry on by default, writes `~/.hyperframes` and `~/.cache/hyperframes`, cannot run in a job) / Remotion (company licence above 3 employees). Recommendation: ffmpeg only, and revisit if the reels need motion graphics.
- **Music:** a file you supply, or none / music generated in code, as the studio's `synth.py` does. Recommendation: a supplied file or none; the licence of the track is yours to clear.
- **Other creators' reels:** leave out downloads with yt-dlp and an Instagram session cookie / add them later with the cookie file's path in an `...Env` variable. Recommendation: leave out (the platform's terms, a session secret on disk, and copyright); a video you send already reaches the coordinator through the video plugin.
- **Third-party skills and cloud generators** (Higgsfield, HeyGen's, GSAP's skills installed at run time): leave out / pin and vendor some. Recommendation: leave out; the rules Arthur needs are in `arthur reel --help`.
- **Roadmap:** create T1 to T5 as tickets straight from this plan, or as roadmap entries 136 to 140 first (as AR0791 did)? Recommendation: tickets straight from this plan, since this ticket's Scope names only `plan.md`; T5 adds the vision row.