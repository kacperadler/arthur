# AR0789 - marketing-meta: a draft picture carries alt text, sent to Meta with the photo

```json
{
  "id": "AR0789",
  "title": "marketing-meta: a draft picture carries alt text, sent to Meta with the photo",
  "date": "2026-12-14"
}
```

## Description

A draft of `arthur meta` holds a text and one JPEG, but no description of the picture for people who cannot see it. Posts that had alt text written for them went to the Facebook schedule without it, since `arthur meta draft` takes none (`arthur meta --help` names no such flag). After this ticket a draft takes an alt text, the owner's yes covers it, and a Facebook photo post sends it to Meta with the photo.

## Goal

Evidence (2026-12-14): `grep -i alt packages/marketing-meta/src/*.ts` finds no alt text; `packages/marketing-meta/src/meta-writes.ts:58-61` posts `POST /{page}/photos` with `source` and the text only. A project agent scheduled two posts without the alt texts it had written for them.

- Kind: feat

## Done means

- `arthur meta draft new` and `draft edit` take `--alt '<text>'` (only with a picture; refused without one, and above Meta's length limit, checked against Meta's Graph API docs of the Page photo upload), kept in the draft and shown by `draft show`.
- The alt text is part of the draft's hash, so the owner's yes on a post covers it, and a changed alt text needs a new yes. A test.
- Publish and schedule of a Facebook photo post send it in the field Meta's docs name for the photo's alt text (`alt_text_custom` on `/{page}/photos`, to be checked by the worker); a fake Graph API test sees it in the request, and one without `--alt` sends none.
- A draft written before this ticket (no alt) still reads, publishes and keeps its hash.
- `arthur meta --help` and the plugin's docs name `--alt`.
- Instagram's alt text (`alt_text` on the media container) is sent too if Instagram writes (AR0782) are merged first; else AR0782's worker is told by the coordinator to send it.
- The plugin's line budget: a raise, if needed, is named in the outcome.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/drafts.ts`, `draft-command.ts`, `meta-writes.ts`, their tests and the plugin's docs.

Out:
- Generating alt text: the draft's author writes it.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0789, alt text on marketing-meta draft pictures; the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D811)
- 2026-12-14: Run AR0789 on the Fable model with no budget limit (--budget 0); the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D812)
