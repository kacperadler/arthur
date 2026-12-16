# AR0789 - Outcome

- Merged: 2026-12-15, `6a4ee862`
- Branch: arthur/2026-12-15-worker-7a0d8c90
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $16.60, reviews $0.95; review rounds 2

## What went in

- `packages/marketing-meta/src/drafts.ts`: `Draft.alt?`; `CONTROL`; `readDraft` refuses a non-string alt or one holding a control character; `badAlt` (empty / control character / over 1000 code points); `hashOf` appends `alt:<alt>\n` only when the draft has one, unambiguous because the alt holds no line break, so old drafts keep their hash.
- `packages/marketing-meta/src/draft-command.ts`: `--alt` on new/edit (kept across edits, refused without a picture), written to `draft.json`, printed by `draft show`.
- `packages/marketing-meta/src/meta-command.ts`: `--alt` in USAGE and the draft verbs' flag spec.
- `packages/marketing-meta/src/meta-writes.ts`: publish and schedule send `alt_text_custom` beside `source` on `/{page}/photos`, never without a picture.
- `packages/marketing-meta/docs/commands/meta.md`: `--alt` in usage, Drafts (one plain line, the limits and their Meta sources), the key's contents, the publish field and the refusal list.
- `packages/marketing-meta/test/draft-command.test.ts`: alt kept/shown/hashed, all `--alt` refusals (no picture, empty, control characters, over 1000), 1000-exactly passes, pre-alt draft keeps its pinned hash, the review's collision pair gets distinct keys, broken-draft rows for alt type, alt with a line break, mixed/empty networks and non-object states.
- `packages/marketing-meta/test/meta-writes.test.ts`: `alt_text_custom` seen by the fake Graph API on publish and schedule, absent without `--alt` and on a feed post even when a hand-edited draft holds an alt.
- `packages/marketing-meta/test/meta-command.test.ts`: USAGE must name `--alt`.
- `test/structure.test.ts`: marketing-meta line budget 900 → 930.
- `spec/roadmap.md`: entry 123 states `--alt` (one plain line with no control character, 1000 characters), the alt in the key and `alt_text_custom`; entry 124 states the container's `alt_text` (AR0789) for Instagram.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1987/2059 passed.

## Left open

- Findings: none; no findings.md on this ticket.
