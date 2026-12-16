# AR0789 - Review 1

- Job: 2026-12-15-review-d663239c
- Branch: arthur/2026-12-15-worker-7a0d8c90
- Commit reviewed: b949e97781b50961d9c52a90321c8a9886953a40
- Verdict: FAIL

## Final message

**Review of AR0789 (alt text on marketing-meta draft pictures), commit `b949e977`: FAIL.** Two different drafts can end up with the same key, so an owner's yes can cover a post he never saw.

## Findings

1. **`packages/marketing-meta/src/drafts.ts:101`: two different drafts can share one key.**
   - **Cause:** `hashOf` adds the alt as `` `alt:${draft.alt}\n` `` right after `` `${text}\n${time}\n` ``, with nothing marking where the text ends. Neither the text nor `--alt` is refused for holding a newline (`draft-command.ts:51-54`, `badAlt` at `drafts.ts:92`).
   - **Reproduced:** I called the real `hashOf` with the same JPEG bytes on two drafts:
     - draft A: text `"X\n\nalt:Z"`, no alt;
     - draft B: text `"X"`, alt `"Z\n"`.
     - Both return `ea5a03da3514`.
   - **Why it fails the ticket:** Done means point 2 says the hash is there so "the owner's yes on a post covers it, and a changed alt text needs a new yes". An agent can get a yes on draft A, run `draft edit` to turn it into draft B (a different posted `message`, a new `alt_text_custom`), and the old decision still fits the publish or schedule key. `draft edit` even prints "its key changed, so an old decision no longer fits", which is false here.
   - **Schedules too:** a schedule's key has the same weakness. An alt ending in `\n<utc>` collides with a text ending in `\n<utc>\nalt:…`.
   - **Before this branch:** the key had no such ambiguity. The networks hold no newline and the time has a fixed form.
   - **No test catches it:** the hash tests only check that changing the alt alone changes the key.
   - **Fix:** either refuse a newline (or any control character) in `--alt`, or hash the fields with unambiguous framing. For framing, encode the alt with `JSON.stringify` inside the `alt:` part; that keeps old drafts' hashes. Then add a test that these two drafts get different keys.

## Notes
- (risk) `packages/marketing-meta/src/draft-command.ts:72`: `draft show` prints the alt as one `alt: …` line before the `key:` line. An alt holding `\nkey: <other>` adds a fake key line to what the owner reads. Refusing newlines in `--alt` (finding 1) closes this too.
- (minor) `packages/marketing-meta/src/drafts.ts:49`: `readDraft` accepts any string as a hand-edited `alt`, including an empty one or one over 1000 characters, and publish sends it. This matches how the text is handled today (`badText` is only checked at draft time).
- (minor) `packages/marketing-meta/src/draft-command.ts:51`: `draft edit` cannot remove an alt once it is set, because `--alt ''` is refused as empty. Only a new draft drops it.

## What holds
- **Old drafts keep their hash:** the base hashed `` `${nets}\n${text}\n${time}\n` `` and the tip appends nothing when there is no alt. The pinned-hash test covers it, and the key is omitted from `draft.json` when absent, so old files stay byte-identical.
- **`alt_text_custom` only goes with a photo:** it is set only when there is a picture (`meta-writes.ts:59`), so never on `/{page}/feed`. A test covers a hand-edited draft that has an alt but no picture.
- **`--alt` refusals:** refused without a picture, when empty, and over 1000 code points, all in `save` before any write. Draft commands send no request.
- **Line budget 900 → 930 is justified:** the branch's `src` grew by 17 net lines, plus several lines that are now over 160 characters and count twice. That puts the package at 919 by the worker's count, above 900. The structure test passes at 930.
- **The three surviving mutants are equivalent:**
  - `draft-command.ts:43`: `draft new` always needs `--networks` and `--text-file`, so its flags are never empty.
  - `drafts.ts:49` (twice): if `networks` is not an array, the next `.every` call throws inside the `try`, which gives the same "is broken" refusal.
- **Instagram:** AR0782 is not merged, so per Done means point 6 the coordinator has to tell AR0782's worker to send `alt_text`. Roadmap entry 124 already states it.

## Checks
- `npm run check`: tsc finished with no errors. The call exited 1 only because the `grep` I had piped `npm test` into matched nothing.
- `npm test` on `b949e977`: 2059 tests, 1994 pass, 0 fail, 65 skipped.
- `npm run mutate` on `b949e977`: 81 mutants, 78 caught, 3 survived (the equivalent ones above), none `not run (time)`.
- Collision script against the real `hashOf`: both drafts gave `ea5a03da3514`. I deleted the script afterwards; `git status --short` is clean.

FAIL