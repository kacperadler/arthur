# AR0789 - Review 2

- Job: 2026-12-15-review-fdbadaf5
- Branch: arthur/2026-12-15-worker-7a0d8c90
- Commit reviewed: 6accd8780b3e7435c27144c09b8760c3a6170a09
- Verdict: PASS

## Final message

I found nothing that blocks the merge. The earlier FAIL, where two different drafts could share one approval key, is fixed, and every point of the ticket's Done means is met.

**Your four checks:**
- **Control characters.** `CONTROL = /[\u0000-\u001f\u007f-\u009f]/` (`drafts.ts:17`) covers `\n`, `\r`, the other C0 characters, DEL and C1. `--alt` refuses a match through `badAlt` (`drafts.ts:99`). A hand-written `draft.json` with a non-string alt, or one that matches, is refused as broken by `readDraft` (`drafts.ts:53-54`). Tests cover `"Z\n"`, `"two\nlines"`, `"a\rb"` and `"bell\u0007"` on `--alt`, and `alt: "Z\n"` and `alt: 5` in a hand-written `draft.json`.
- **No field of `hashOf` can imitate another.** The hash input is the string `N\nT\nTIME\n[alt:A\n]`, then the picture bytes. A picture written by the commands is a JPEG, so it starts with byte `0xFF`, and UTF-8 text never contains that byte. So two inputs can only match if their string parts match exactly.
  - The networks line has no line break.
  - TIME is `""` or a UTC time the code writes, never something starting with `alt:`.
  - The alt has no line break. With an alt the last line is `alt:A`; without one it is TIME. A text alone cannot make one draft's input equal another's.
  - Without the `CONTROL` refusal, the alt `"Z\n"` against the text `"X\n\nalt:Z"` would collide again. The refusal tests are what catch that.
- **Old drafts keep their hash.** With no alt, the string is byte-for-byte the base's (`${N}\n${T}\n${time ?? ""}\n`). The test pins it with `createHash(...).update("facebook\nOld post\n\n").update(JPEG)`.
- **Line raise 900 → 930.** The plugin's `src/*.ts` grows from 849 to 873 lines by `wc -l`. Several of the changed lines are over 160 characters and count twice under the width rule (`readDraft`'s `sound`, `show`'s return, USAGE). That plausibly takes the counted total past 900; I did not run the width-weighted count. `npm test` passes, including the structure test. The raise is in its own commit, and the ticket allows a raise named in the outcome.

**Rest of the ticket:**
- `alt_text_custom` is sent only with a picture (`meta-writes.ts:59`). Fake Graph API tests see it on publish and schedule, and see none without `--alt` or on a feed post.
- `--help` and `docs/commands/meta.md` name `--alt`. Searching the docs, README and roadmap found no stale line for the changed message, field or flag.
- Instagram writes (AR0782) are not merged, so the coordinator still has to tell AR0782's worker to send `alt_text`. Roadmap entry 124 states it and the worker's message flags it.
- No `findings.md` exists for the ticket on the branch.

## Notes
- (minor) `packages/marketing-meta/test/draft-command.test.ts:77-80`: the collision-pair test does not test the guard. Text `"X\n\nalt:Z"` against alt `"Z"` gives different hash inputs even without the control-character refusal (`…alt:Z\n\n` vs `…alt:Z\n`), so the `"Z\n"` refusal rows are what hold the fix.
- (minor) `packages/marketing-meta/src/drafts.ts:17`: `CONTROL` lets through U+2028/U+2029 and bidi overrides. They cannot break the hash, which splits only on `\n`, but some terminals may show them as a line break or reordered text in `draft show`.
- (risk) `packages/marketing-meta/src/drafts.ts:110` (older than this branch, not in the range): `hashOf` appends the picture bytes with no frame. A hand-written non-JPEG `picture.jpg` could shift bytes between the text and the picture and give another draft the same key.

## Checks (all on `6accd878`, clean `git status --short`)
- `npm run check`: pass (tsc, no errors).
- `npm test`: 2059 tests, 1994 pass, 0 fail, 65 skipped.
- `npm run mutate`: 100 mutants, 97 caught, 3 survived, 5 not run (`--max 100`, none cut by time). The three survivors change nothing in practice:
  - `draft-command.ts:43`, dropping `draft !== undefined`: `draft new` always has its required flags, so its flags are never empty.
  - `drafts.ts:54` twice, dropping `Array.isArray`: a JSON `networks` that is not an array has no `.every`, so the call throws inside the `try` and gives the same "is broken" refusal.

PASS