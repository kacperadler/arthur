# AR0837 - Plan: Chatterbox as a second speak voice, so a reel speaks Polish in the darkman voice clone the owner picked

```json
{
  "id": "AR0837",
  "title": "Plan: Chatterbox as a second speak voice, so a reel speaks Polish in the darkman voice clone the owner picked",
  "date": "2026-12-21"
}
```

## Description

The owner finds Piper's Polish voices too flat for reels. He heard four Polish samples made on this server by Chatterbox (Resemble AI's open multilingual TTS) and picked the darkman clone. This ticket is the plan: how Arthur makes a voice with Chatterbox, where it plugs in (speak, reels-editor or both), and what it costs on this server.

## Goal

- Plan: yes
- Kind: feat

What exists (data, measured 2026-12-20 on the local machine):
- Chatterbox is installed by hand outside the repository: `~/.local/share/chatterbox/.venv` (uv venv, `chatterbox-tts` 0.1.7, `torch` 2.6.0+cpu), its model in `~/.cache/huggingface`. It failed first with `TypeError: 'NoneType' object is not callable` at `mtl_tts.py:155`, because its watermarker `perth` imports `pkg_resources`; `setuptools<81` (80.10.2) fixed it.
- `~/.local/share/chatterbox/sample.py` made one Polish sentence of about 8 s with `ChatterboxMultilingualTTS.generate(text, language_id="pl", audio_prompt_path=ref)`, run under `systemd-run --user --wait -p Nice=10 -p CPUQuota=400%`: default voice 73.1 s, gosia clone 88.4 s, mc_speech clone 64.7 s, darkman clone 84.5 s, so about 10x real time on CPU. The clone's reference clip is `ref-darkman.wav` beside it, spoken by Piper's Polish darkman voice.
- In Arthur: `speak` (Piper, `speak.say`, `arthur say`, the voice reply to the owner's voice note, `packages/speak/src/`) and `reels-editor` (`arthur reel voice` calls `speak.say` through the host, then aligns the words with `listen`).

The plan decides, with evidence:
1. Where Chatterbox plugs in: a second engine of `speak` chosen per voice or per call, a voice option of `reels-editor` only, or both; and whether the voice reply to the owner's voice note keeps Piper, given about 10x real time.
2. How it runs: the Python environment as an outside tool `arthur doctor` checks (its path, versions, the `setuptools<81` pin), its CPU and memory caps and a time limit per call, the model download, and the reference clip it clones (where it lives, its licence: Piper's darkman voice and its training data).
3. The watermark Chatterbox adds (`perth`), and how a reel with a cloned voice is marked AI-made when it is published.
4. The tests against the fake host, without running the model in CI.

## Done means

- `plan.md` in this folder answers points 1 to 4 above, each with what was measured or read and where (a command and its output, a page and the date it was read), and marks anything not run as `[INFERENCE]`.
- It holds the styleguide: no runtime dependency in `package.json` (Chatterbox is a tool on the machine, checked by `arthur doctor`), no import of another plugin, English only, the line budget raise it needs for each package it touches.
- It splits the build into tickets, each small enough for one worker, in order, each with its Done means and the tests that prove it.
- It lists the open questions for the owner, each with options and a recommendation.

## Scope

In:
- `spec/features/AR0837-plan-chatterbox-as-a-second-speak-voice-so-a-reel-speaks-polish-in-the-darkman/plan.md`: the plan.

Out:
- Any code or install: the tickets the plan names do it, each on the owner's approval.
- Publishing a reel: `marketing-meta` (roadmap 133).

## Decisions
- 2026-12-21: Reels speak with the Chatterbox darkman clone; AR0837 plans how; the owner: "Darkman sounds best I think" (AR-D894)
- 2026-12-21: Plan approved by the owner: plan.md at b872df50; the owner: "AR-D895 yes" (AR-D895)

