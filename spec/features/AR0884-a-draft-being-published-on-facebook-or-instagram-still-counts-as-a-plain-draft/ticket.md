# AR0884 - A draft being published on Facebook or Instagram still counts as a plain draft, so an edit, a drop or a killed command leaves a false record

```json
{
  "id": "AR0884",
  "title": "A draft being published on Facebook or Instagram still counts as a plain draft, so an edit, a drop or a killed command leaves a false record",
  "date": "2026-12-29",
  "budget": 6
}
```

## Description

While `arthur meta` sends a post or a reel, its draft still counts as an unsent draft. An edit, a drop or a killed command in that time leaves a record that does not match what is live. After this ticket a draft being sent is marked so, and nothing else can change it until the send ends.

## Goal

The draft is the only record of what went out on the owner's yes. It can show him a text that was never posted, or call a live post an unsent draft. Evidence, from the audit of 2026-12-29 at `6d2368c9`, on the fake Graph API:

- `packages/marketing-meta/src/meta-facebook.ts:33-41` (a post), `:46-59` (a reel) and `meta-writes.ts:94-95` (Instagram): the state is written only after Meta answers. Until then it stays as it was, normally `draft`.
- `packages/marketing-meta/src/draft-command.ts:21-27` refuses an edit or drop of a `publishing` draft, but only the Instagram slot timer sets that state.
- Reproduced, an edit during a Facebook publish: Meta got "The approved text", and the draft then held "A new text nobody approved", marked `published` with the live post's id and link.
- Reproduced, a drop during a publish: the post went out, and `publish` then failed with `ENOENT ... draft.lock`, so a successful post reads as an error.
- In both runs the record still said `draft` once Meta had taken the post. Inferred, not run: a command killed at that moment leaves it so, and asking the owner again would post twice.
- `packages/marketing-meta/src/rupload.ts:14`: a reel's upload may take 15 minutes, twice, while a bash call that names no timeout ends after 300 s.

- Kind: fix

## Done means

- `publish` and `schedule` mark each network they send to as `publishing`, under the draft's lock, before the first request, for a Facebook post, a reel and Instagram. During a send, an edit, a drop and a second publish are refused and the draft stays as approved; a test for each fails before the change.
- A `publishing` state whose command is dead becomes `unknown`, and the output says to check `arthur meta posts` before publishing again; tested with a killed command.
- The Instagram slot timer leaves a publish that a live command is still sending alone; tested with the timer running beside a live command.
- The "is publishing" line of `meta-writes.ts` names the network being sent to, not only an Instagram slot.
- "Drafts" and "Writing" in `packages/marketing-meta/docs/commands/meta.md` say this.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`: `meta-facebook.ts`, `meta-writes.ts`, `draft-command.ts`, `drafts.ts` and `instagram-slots.ts`, whose lines 29 and 54 turn any `publishing` slot the timer is not sending into `unknown`, so the mark says which live process holds it.
- The package's tests, and `packages/marketing-meta/docs/commands/meta.md`.

Out:
- Instagram Reels (AR0848) and Stories (AR0849), which will send through the same path.
- Nothing is sent to the real Meta.

## Decisions

- 2026-12-29: Source: audit spec/quality/2026-12-29.md
- 2026-12-29: Source: F1 of AR0847
- 2026-12-29: Ticket approved by the owner: AR0884, a Facebook or Instagram draft is locked while it is being sent, budget $9.69; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D961)
- 2026-12-30: AR0884 total budget raised to $16: it finishes npm run mutate on its tip, writes its report and goes to review; the owner: "AR-D986 1" (AR-D986)
- 2026-12-30: marketing-meta's line budget in test/structure.test.ts goes from 3683 to 3800, for the new draft-sending.ts and the marks in the writes; recorded by the coordinator from the worker's report.
