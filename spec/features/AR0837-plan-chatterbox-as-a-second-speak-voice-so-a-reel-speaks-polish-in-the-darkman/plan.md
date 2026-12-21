# AR0837 - Plan

- Job: 2026-12-21-plan-28110b30
- Planned at: aa38b61237c98ded43866243261e5ee8f7a64aa3

## Approach

Chatterbox becomes a second engine inside the `speak` plugin. A caller picks it per call with `speak.say(text, { language, engine: "chatterbox" })`. With no engine named, `speak.say` speaks with Piper exactly as today. So the voice reply to the owner's voice note (`packages/orchestration/src/voice-reply.ts:28` calls `speak.say` with the text only) and `arthur say` stay on Piper, and orchestration does not change. `reels-editor` gets one option, `engine`, which `arthur reel voice` passes to `speak.say`; the owner's config sets it to `chatterbox`, as AR-D894 decided. Chatterbox stays a tool installed by hand on the machine and checked by `arthur doctor`. No package gains a dependency, no plugin imports another, and the plugin never downloads anything.

Left alone: the core (no new host API), orchestration, listen, marketing-meta, `arthur say`, Piper's voices and queue, and the reel's `--ai` handoff, which already covers a Chatterbox voice (point 3). This ticket writes only this `plan.md`. Once the owner approves it, the coordinator creates T1 and T2 below, in that order. The plan follows the recommended option of each item under Not available directly.

**What was measured** (2026-12-21, in this planning job, unless the ticket's own 2026-12-20 runs are named). This job runs on a 12-processor host with 23 GB of RAM, in a job scope capped at 2 CPUs (`cpu.max` `200000 100000`). The jobs' slice is capped at 11 CPUs and 16.4 GiB (`arthur-jobs.slice` `cpu.max` `1100000 100000`, `memory.max` 17630375936).
- **Versions.** `.venv/bin/python -I -c "import importlib.metadata …"` printed `0.1.7 2.6.0+cpu 80.10.2 1.0.1` (chatterbox-tts, torch, setuptools, resemble-perth) in 0.05 s. `pyvenv.cfg`: CPython 3.11, uv 0.14.0. No `nvidia*` packages are installed, so torch is CPU only.
- **Disk.** The venv is 1.6 GB. The model files are 3.0 GB (`t3_mtl23ls_v2.safetensors` 2.0 GB, `s3gen.pt` 1009 MB). `~/.cache/huggingface/hub` holds 5.5 GB in total, because a second 2.5 GB copy (`models--ResembleAI--chatterbox`) sits inside the snapshot folder.
- **Why it failed first.** `perth/__init__.py` sets `PerthImplicitWatermarker = None` on an ImportError, and `perth/perth_net/__init__.py:1` is `from pkg_resources import resource_filename`. With setuptools 81 or later that import fails, so `mtl_tts.py:155` `perth.PerthImplicitWatermarker()` raises `'NoneType' object is not callable`. `import pkg_resources` now warns: "pin to Setuptools<81".
- **Speed.**
  - Ticket's run (2026-12-20, `CPUQuota=400%`): `out-darkman.wav` is 8.50 s long (ffprobe) and took 84.5 s, so 9.9x real time on 4 cores.
  - My run (2 cores, darkman clone, "Cześć, tu Arthur. Pokażę ci trzy rzeczy."): model load 18.2 s, then generate 102.0 s for 3.86 s of audio, so 26x real time. torch used 6 threads on 2 cores.
- **Memory.** Peak RSS was 6,951,044 kB (6.6 GiB) for that one call (`/usr/bin/time -v`).
- **Length cap.** `generate` stops at `max_new_tokens=1000` (`mtl_tts.py:297`), and the tokenizer makes 25 tokens per second (`s3tokenizer.py:18`, `S3_TOKEN_RATE = 25`; the ticket's log ends at 213 tokens for 8.5 s). So one `generate` makes at most 40 s of audio, and nothing in `mtl_tts.py` splits a long text.
- **Model version.** The model card (huggingface.co/ResembleAI/chatterbox, read 2026-12-21) is MIT and advertises V3 (`t3_model="v3"`). The installed 0.1.7 `from_pretrained(cls, device)` loads only `t3_mtl23ls_v2.safetensors`, with `revision="main"` (`mtl_tts.py:202-216`), so the owner heard V2.
- **Watermark.** `perth.PerthImplicitWatermarker().get_watermark` gave:
  - `out-darkman.wav` 1.0 and `out-default.wav` 1.0;
  - `ref-darkman.wav` (Piper) 0.0;
  - 1.0 after speak's own step (Opus, mono, 48 kHz, 32 kb/s);
  - 1.0 after that Opus file went through `atempo=1.1` and AAC at 192 kb/s stereo, the reel's path. The music bed and `loudnorm` were not part of this test [INFERENCE: they leave it too, as the model card says the mark survives "MP3 compression, audio editing"].
- **Caps inside a job.** `systemd-run --user --scope … -p MemoryMax=1G -- sh` inside this job failed: `Failed to connect to bus: Permission denied`.
- **Line budgets** (160-character rule): speak 259 of 259, reels-editor 843 of 843. Both are full.

**1. Where it plugs in: speak, chosen per call; reels-editor picks it; the voice reply keeps Piper.**
- **Not inside reels-editor alone.** That would be a second text-to-speech engine with its own doctor lines, and no other caller could use it.
- **The voice reply keeps Piper.** At 10x on 4 cores, a 300-character reply (about 21 s of speech at the 14 characters per second measured) would take about 3.5 min, and a `maxChars` 1500 reply about 18 min [INFERENCE: scaled from the runs above], plus 18 s to load the model.
- **No new queue.** Chatterbox texts go through speak's existing queue (`say.ts`, `last`). The queue is per process: `arthur reel voice` runs speak in its own CLI process, and in `arthur run` nothing asks for Chatterbox. So a reel never holds up a voice reply. reels-editor's own lock already allows one reel at a time.

**2. How it runs.**
- **The option.** `speak({ chatterbox: { python, reference, cpu?, memory?, timeoutSeconds? } })`. Left out, the engine is off.
  - `python`: the absolute path of the venv's python.
  - `reference`: the absolute path of the clip to clone, for example `.arthur/speak/voices/ref-darkman.wav`, put there by the owner.
  - `cpu` (default 4), `memory` (default `8G`, checked with `memoryBytes` from `@arthur/core`, as resources and docker check theirs) and `timeoutSeconds` (default 1800).
- **The command.** One `host.jobs.run("local", argv, timeoutSeconds, chunks)` call, with argv `systemd-run --user --scope --quiet --collect -p CPUQuota=<cpu*100>% -p MemoryMax=<memory> -p MemorySwapMax=0 -- <python> -I -c <PROGRAM> <language> <reference> <wav> <cpu>`.
  - These are the same scope properties the core gives a job (`packages/core/src/job-scope.ts:62,130-135`).
  - `--scope` runs the command as a child of `jobs.run` (job-scope.ts:60: systemd-run "execs"), so the timeout's SIGKILL reaches python (`job-machine.ts:106`).
  - `-I` works with the venv (measured above).
- **The program.** `PROGRAM` is a Python string constant, as `job-sandbox.ts:11,142` and `merge-sweep.ts:116` already keep theirs. It:
  - runs `os.nice(10)`, sets `HF_HUB_OFFLINE=1` (so `from_pretrained` never calls Hugging Face and never picks up a changed model), and calls `torch.set_num_threads(cpu)`;
  - exits with `perth has no watermarker (pkg_resources missing: setuptools 81 or later); see arthur doctor` when `perth.PerthImplicitWatermarker is None`, so it never makes an unmarked voice;
  - loads the model, calls `prepare_conditionals(reference)` once, makes one `generate(line, language_id=…)` per line of stdin, joins the parts with `torch.cat` and saves the WAV.
- **After it.** The existing ffmpeg step turns the WAV into the OGG/Opus voice note, as for Piper.
- **The text.** The text is split in TypeScript into lines of at most 300 characters (about 21 s of speech, under the 40 s cap), at sentence ends, else at the last space. A language comes from `{ language }` or speak's own guess.
- **The doctor.** One more requirement, `chatterbox`, only when the option is given, not critical. It runs one `spawnSync(python, ["-I", "-c", …])` that prints the versions, imports `pkg_resources` and finds the model with `snapshot_download(…, local_files_only=True)` (0.05 s + 0.10 s + 0.23 s measured; the doctor's limit is 10 s, `doctor.ts:16`). It also checks that `reference` is a file and `systemd-run` is on PATH.
  - Answers `ok (chatterbox-tts 0.1.7, torch 2.6.0+cpu, setuptools 80.10.2)`, or the first thing missing.
  - Each missing thing has a fix: the venv install, `uv pip install … 'setuptools<81'`, the one-time model download (`<python> -c "from chatterbox.mtl_tts import ChatterboxMultilingualTTS as M; M.from_pretrained(device='cpu')"`, about 3.0 GB), or "put the clip at …".
  - The same checks that need no Python (python executable, reference file, systemd-run) refuse a call before it runs: `<why>; see arthur doctor`.
- **The reference clip.** `ref-darkman.wav` (9.56 s, 24 kHz mono, ffprobe) was spoken by Piper's `pl_PL-darkman-medium`.
  - Its model card (huggingface.co/rhasspy/piper-voices `…/darkman/medium/MODEL_CARD`, read 2026-12-21) gives the dataset licence as CC0, and the base model rdh as CC0.
  - OHF-Voice/voice-datasets (README, read 2026-12-21) says the darkman recordings were crowdsourced for Home Assistant's Year of Voice and are CC0.
  - Chatterbox and perth are MIT (dist-info `License: MIT License`; perth `LICENSE`).
  - The clip and the venv live on the machine, never in the repository; tests use a made-up file.

**3. Watermark and the AI label.**
- **The watermark.** Chatterbox marks every output (`mtl_tts.py:316` `apply_watermark`). The mark survived speak's Opus step and the reel's atempo and AAC steps (measured, 1.0 against 0.0 for Piper). The program refuses to run without the watermarker.
- **The label.** `arthur reel render` already prints `--ai` for every voice the speak plugin said (`reel-ffmpeg.ts:162`: `spec.voice.file ? "" : " --ai"`), so a Chatterbox voice is covered with no change. Roadmap 133 to 135 send it as `is_ai_generated=true` (roadmap.md, entry 133's Delivers, AR-D821).
- **Not read.** Meta's own help page on AI labels came back empty (facebook.com/help/1858733211223237, 2026-12-21) [INFERENCE: Meta asks for a label on realistic AI audio, as `reel.md` already says].

**4. Tests without the model.**
- All tests run against `fakeHost`, with node fakes of `systemd-run` (it logs its argv and runs what follows `--`), `python` (it logs argv and stdin, and writes the WAV, or fails or hangs when the text holds a marker word) and `ffmpeg`, alone on PATH. This is the way `packages/speak/test/speak.test.ts` fakes `piper` and `ffmpeg`; CI has no Chatterbox.
- The Python program runs for real only in the smoke run, which the coordinator does, since `systemd-run` cannot start inside a job (measured).

**Tickets, in order.** Each one runs `npm run check` and `npm test` (bash `timeout` 1800) and updates `CHANGELOG.md`.

- **T1. speak: Chatterbox as a second engine.**
  - **Delivers:**
    - the `chatterbox` option and its check;
    - `speak.say`'s second argument becomes `{ language?, engine? }`, `engine` `piper` (the default) or `chatterbox`; anything else rejects, naming it, before the text joins the queue;
    - `src/chatterbox.ts`: the program, the 300-character split, the argv, and its doctor requirement;
    - Chatterbox's failures as `chatterbox: <the last line on stderr>`, or `chatterbox: timed out after <n> s`; a kill by a signal says `chatterbox: killed (over memory <memory>, or a signal)`. The WAV and any half-written OGG are removed, as for Piper.
  - **Done means:**
    - speak's budget raised from 259 by about 120, measured and recorded in the ticket's Decisions;
    - the change of a provided name's shape recorded in Decisions, in `docs/plugin-api.md`'s `speak.say` row and in "Changes since entry 51";
    - `docs/speak.md` updated (option, engine, doctor line, the 10x cost, the watermark, the AI label);
    - the speak row of `spec/vision.md` and its README line name Chatterbox;
    - a commented `chatterbox` block in `arthur.config.example.ts`.
  - **Tests:**
    - The argv in order: the CPUQuota, MemoryMax and MemorySwapMax=0 values from the options, `-I -c`, the language, the reference and the WAV.
    - stdin lines: a 300-character text is one line, a 301-character one is two; the split falls at a sentence end, and a sentence with no break falls at the last space.
    - The language is the one given, else the guessed one.
    - Refused before anything runs: an engine but piper or chatterbox; an unknown key (keys: `language, engine`); `chatterbox` with no option; python not executable; a missing reference; no `systemd-run`.
    - A python failure, a hang past `timeoutSeconds` and a kill each give their line and leave no WAV or OGG.
    - With no engine named, Piper runs exactly as today (the existing tests unchanged); two texts on different engines keep the queue's order.
    - Options: python or reference relative, `cpu` 0 or 1.5, `memory` not systemd syntax, `timeoutSeconds` 0, an unknown key inside `chatterbox`.
    - Doctor: no line without the option; `ok (…)` with versions from the fake python; missing, with its fix, for setuptools 81, no chatterbox-tts, no cached model, no reference, no systemd-run.
- **T2. reels-editor: the `engine` option, the docs, the smoke run.**
  - **Delivers:**
    - `reelsEditor({ engine })`, `piper` (default) or `chatterbox`;
    - `arthur reel voice` asks `speak.say(text, { language, engine })`;
    - `voicePart(spec, engine)` adds `"chatterbox"` only for a voice from text when the engine is chatterbox. Existing reels on Piper keep their `words.json`, and changing the engine makes the voice again. The callers: `reel-voice.ts:144,160`, `reel-ffmpeg.ts:73`, `reel-command.ts:72`.
  - **Done means:**
    - reels-editor's budget raised from 843 by about 12, recorded in Decisions;
    - `docs/reels-editor.md` and `docs/commands/reel.md` updated: "The voice" names the engine; the coordinator's steps say a Chatterbox voice takes about 10x its length on 4 cores (a 60 s voice about 10 min), so `arthur reel voice` runs with a bash `timeout` of 3600;
    - the plugin-api row's "Asked by" updated; `arthur.config.example.ts`.
  - **Tests:**
    - The options: the default, a wrong value refused.
    - speak is asked with `{ language, engine: "chatterbox" }` only when the option says so.
    - A `words.json` made by Piper is kept under `piper` and made again under `chatterbox`; a recording ignores the engine.
    - `--ai` is printed for a Chatterbox voice and not for a recording.
  - **Smoke** (by the coordinator after merge, once, since a job cannot start `systemd-run`): `arthur reel voice` of a real Polish reel of about 30 s with `engine: "chatterbox"`, its time, and `perth` reading 1.0 on `reel.mp4`.

## Not available directly

- **A whole reel script in one Chatterbox call.** `generate` stops at 1000 tokens, 40 s of audio (`mtl_tts.py:297`, `S3_TOKEN_RATE = 25`), and splits nothing.
  - Option 1: speak splits the text into lines of at most 300 characters at sentence ends, one `generate` per line in one process, joined - cost about 15 lines, risk: a seam in the voice between two sentences.
  - Option 2: raise `max_new_tokens` by calling `model.t3.inference` directly - cost: copying the internals of `generate`, risk: breaks on any upgrade, and the model card warns of drift on long generations.
  - Option 3: refuse texts over about 500 characters - cost: none, risk: no reel over about 35 s can use the clone.
  - Recommendation: Option 1.
- **CPU and memory caps on a plugin's tool call.** `host.jobs.run(machine, argv, limitSeconds?, input?)` has none (`packages/core/src/host-jobs.ts:22`). The caps are the core's for jobs only (`job-scope.ts`).
  - Option 1: `systemd-run --user --scope -p CPUQuota -p MemoryMax -p MemorySwapMax=0 --` in speak's argv, as job-scope.ts does - cost: a few lines, risk: Linux with a systemd user manager only, and it fails inside a job's sandbox (measured), which is fine since `arthur reel` and `arthur say` are refused there.
  - Option 2: a host API for capped runs - cost: a core change and a plugin-api change for one caller, risk: more core surface.
  - Option 3: `nice` and torch threads only - cost: none, risk: 6.6 GiB uncapped beside up to 16.4 GiB of jobs on a 23 GB machine.
  - Recommendation: Option 1.

## Files

- `spec/features/AR0837-plan-chatterbox-as-a-second-speak-voice-so-a-reel-speaks-polish-in-the-darkman/plan.md`: this plan, the only file this ticket changes.
- T1:
  - `packages/speak/src/speak-options.ts`: the `chatterbox` option, its check, the `Engine` type;
  - `packages/speak/src/speak.ts`: `checkAsk` takes `engine`;
  - `packages/speak/src/say.ts`: the speaker sends a chatterbox text through `chatterbox.ts`, then the same ffmpeg step and the same queue;
  - `packages/speak/src/chatterbox.ts` (new): `PROGRAM`, the split, the argv, `missing` and the doctor requirement;
  - `packages/speak/src/speak-tools.ts`: `requirements` adds the chatterbox line when the option is given;
  - `packages/speak/test/chatterbox.test.ts` (new);
  - `packages/speak/docs/speak.md`;
  - `docs/plugin-api.md`;
  - `spec/vision.md` (speak row), `README.md` (speak line), `arthur.config.example.ts`;
  - `test/structure.test.ts` (speak about 380), `CHANGELOG.md`.
- T2:
  - `packages/reels-editor/src/reels-editor.ts`: the `engine` option;
  - `packages/reels-editor/src/reel-voice.ts`: `voicePart`, and the call to `speak.say`;
  - `packages/reels-editor/src/reel-ffmpeg.ts`, `src/reel-command.ts`: the `voicePart` calls;
  - `packages/reels-editor/test/reel-voice.test.ts`, `test/reels-editor.test.ts`;
  - `packages/reels-editor/docs/reels-editor.md`, `docs/commands/reel.md`;
  - `docs/plugin-api.md`, `arthur.config.example.ts`;
  - `test/structure.test.ts` (reels-editor about 855), `CHANGELOG.md`.

## Risks

- **The coordinator's bash call ends at 300 s** when it names no timeout (`packages/orchestration/test/plans.test.ts:14`, AR0566), and a Chatterbox voice takes minutes. T2's doc page tells it to use 3600. speak's own 1800 s limit stops the run first.
- **Memory.** One call peaked at 6.6 GiB (measured). The `8G` cap with no swap kills a runaway, and reels-editor's lock allows one reel at a time. A second caller running Chatterbox at the same time is not guarded [INFERENCE: none exists today].
- **CPU.** 4 cores at nice 10 for about 10 min a reel compete with jobs, which have 11 of the 12 cores. On 2 cores it was 26x (measured), so a 90 s reel would pass the 1800 s timeout; the `cpu` option sets it.
- **Seams between chunks**, and Opus at 32 kb/s for a richer voice, may be audible [INFERENCE]. The owner hears the voice with the sheet before any render.
- **A broken or upgraded venv.** With setuptools 81 or later, the program refuses with its own line and the doctor names the pin. A chatterbox-tts that changes `from_pretrained` or `generate` shows in the smoke run; the doc names 0.1.7.
- **The install line for the doctor's fix** (uv with PyTorch's CPU index) is not recorded from the manual install and was not run here [INFERENCE]. T1's doc page marks it as such.
- **Publicity.** darkman is a real, crowdsourced speaker under CC0. CC0 waives copyright, and whether it covers the speaker's rights in his likeness was not checked [INFERENCE]. The watermark and the `--ai` label keep the voice marked as made by AI.
- **Disk.** The model files are 3.0 GB and the venv 1.6 GB. The cache also holds a stray 2.5 GB copy inside its snapshot folder, which the owner may remove; the plugin touches none of it.
- **Network.** `HF_HUB_OFFLINE=1` keeps every run off the internet, as the vision's "nothing sent to the cloud" requires.

## How to test

- **Points 1 to 4 answered with evidence:** Approach 1 to 4 above. Each claim comes with the command run in this job on 2026-12-21 and its output (versions, `du`, the 2-core generate with `/usr/bin/time -v`, `get_watermark` on four files, `systemd-run` inside the job), the source lines read (`mtl_tts.py`, `perth/__init__.py`, `s3tokenizer.py`, Arthur's own files), and the pages read the same day (the Chatterbox and darkman model cards, OHF-Voice/voice-datasets). The ticket's own measurements are named as its own. Anything not run is marked `[INFERENCE]`.
- **The styleguide holds:**
  - Chatterbox is an outside tool checked by `arthur doctor`; no `dependencies` change in any `package.json`, which `test/structure.test.ts` enforces.
  - reels-editor reaches speak only through `collect("speak.say")`.
  - English only.
  - The budget raises are speak about +120 and reels-editor about +12, each recorded in its ticket's Decisions.
- **Tickets for one worker each, in order, with Done means and tests:** T1 then T2 above. Each is tested against the fake host with fake tools on PATH and runs `npm run check` and `npm test`. T2 ends with the coordinator's smoke run.
- **Open questions, each with options and a recommendation:** below.

## Open questions

- **Line budgets:** speak 259 to about 380, and reels-editor 843 to about 855? Options: as proposed / a smaller speak (no doctor version check: about 340). Recommendation: as proposed.
- **Cores for Chatterbox:** 4 (about 10x real time, a 60 s reel about 10 min) / 2 (26x measured, over the timeout for a long reel) / 8 (faster, not measured, takes cores from jobs). Recommendation: 4.
- **Where the reel's engine is chosen:**
  - Option 1: the `engine` option in your config, for every reel;
  - Option 2: a key in each reel's spec, which the coordinator writes;
  - Option 3: Chatterbox as reels-editor's default.
  - Recommendation: Option 1, set to `chatterbox` in your config, with the default kept `piper` for a machine without Chatterbox.
- **The clip to clone:** the Piper-made `ref-darkman.wav` you heard / a recording from darkman's own CC0 dataset (a real voice, not heard yet). Recommendation: the clip you heard.
- **Roadmap:** create T1 and T2 as tickets straight from this plan / add them as roadmap entries first. Recommendation: tickets straight from this plan, since this ticket's Scope names only `plan.md`.