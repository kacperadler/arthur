# AR0817 - reels-editor T2: the reels-editor plugin, its reel spec checked whole, and its doctor lines

```json
{
  "id": "AR0817",
  "title": "reels-editor T2: the reels-editor plugin, its reel spec checked whole, and its doctor lines",
  "date": "2026-12-18",
  "machine": "local"
}
```

## Description

T2 of the reels-editor plugin's plan (AR0815): A new plugin package `packages/reels-editor/`, made by `arthur plugin new reels-editor --budget 800 --root <its worktree>`, which needs the local machine.

## Goal

T2 of the plan the owner approved, `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md` at 8855329d (AR-D872): its "Tickets, in order" entry T2, its Approach and its Risks are this ticket's. A new plugin package `packages/reels-editor/`, made by `arthur plugin new reels-editor --budget 800 --root <its worktree>`, which needs the local machine. It holds the reel spec (a JSON file an agent writes: a trust boundary, checked whole), the commands `arthur reel spec|list|show|drop`, its options (`font` Montserrat, `maxSeconds` 90, `timeoutSeconds` 600) and its doctor lines. The first line budget, 800, was approved with the plan.

- Kind: feat

## Done means

- `arthur reel spec <name> <file>` creates or replaces a reel from a spec checked whole as the plan's "The spec" says; each media file checked by ffprobe and copied into `.arthur/reels-editor/<name>/` under a temporary name, then renamed; the voice kept only when its part is unchanged; one reel at a time under `@arthur/core/lock`.
- `list`, `show`, `drop`; every `arthur reel` command refused inside a job.
- Doctor lines, none critical: `ffmpeg` (ffmpeg, ffprobe and the `ass` filter) and `font` (`fc-list : family`, fix `sudo apt-get install -y fonts-montserrat`).
- Tests against the fake host with fake `ffmpeg`, `ffprobe` and `fc-list` on PATH: each refusal the plan lists for T2 (unknown key; no voice, or text and file; blank text; relative or missing path; a file ffprobe rejects; 0 or 21 scenes; seconds <= 0 or over `maxSeconds`; bad accent, speed or language; a name with `/`, `..` or uppercase), a hand-broken `spec.json` refused in one line, `drop`, the doctor lines, the refusal in a job.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/reels-editor/` as `arthur plugin new` makes it (no dependencies), `test/structure.test.ts` (`"reels-editor": 800`), `package-lock.json`
- new: `src/reel-tools.ts`, `src/reel-spec.ts`, `src/reel-command.ts`, `docs/commands/reel.md`

Out:
- The other parts of the plan: each is its own ticket (AR0816 to AR0820, in order).
- Publishing: roadmap 133 (marketing-meta).

## Decisions

- 2026-12-18: Source: T2 of the AR0815 plan (plan.md at 8855329d), approved by the owner (AR-D872).
- 2026-12-18: Ticket approved by the owner: AR0817, reels-editor T2 of the AR0815 plan, budget $16.60; the owner: "AR-D873 1, AR-D874 1, AR-D875 1, AR-D876 1, AR-D877 1" (AR-D874)
- 2026-12-19: Merge AR0817 (reels-editor T2); the owner: "AR-D880 yes" (AR-D880)
- 2026-12-19: Accept a reel voice given as a recording with its script, as built; the owner: "AR-D881 1" (AR-D881)
