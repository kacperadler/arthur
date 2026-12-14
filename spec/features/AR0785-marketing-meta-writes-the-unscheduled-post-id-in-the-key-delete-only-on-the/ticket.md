# AR0785 - marketing-meta writes: the unscheduled post id in the key, delete only on the project Page, the decision of the write project, and no grant answers an outside ask

```json
{
  "id": "AR0785",
  "title": "marketing-meta writes: the unscheduled post id in the key, delete only on the project Page, the decision of the write project, and no grant answers an outside ask",
  "date": "2026-12-14"
}
```

## Description

AR0778 put every Facebook write behind the owner's own `outside` decision for an exact key. Its reviews and findings name four gaps where the key or the decision covers less than the owner believes he approved. After this ticket, the yes he gives names exactly the post that changes, on the project's own Page, in that project's own decision log, and a silent-mode grant never answers such a question in his place.

## Goal

Evidence (AR0778 reviews 2 and 3, `findings.md` F3, main at 5280bb3f):
- `packages/marketing-meta/src/meta-writes.ts:91`: unschedule's key is `meta unschedule <p>/<n> <hash of text and picture>`, while the `DELETE` goes to `draft.states.facebook.id`, read from `draft.json`; an id rewritten in that file after the yes deletes whatever post it names.
- `packages/marketing-meta/src/meta-writes.ts:99-112`: `delete` takes any post id under the key `meta delete <p>/facebook/<id>`, never checking the id is the project's Page's (`<page id>_<post id>`); a token that reaches several Pages could delete another Page's post.
- `packages/orchestration/src/decision-use.ts:35`: the decision's log is chosen from its id's prefix (`projectOf`), not from the project the write is for, so a decision from another project's log whose `--what` names this project's key lets the write through.
- `packages/orchestration/src/silent.ts:25`: the owner's silent-mode grant answers by recommendation every kind but class, plan, budget and merge, so it answers `outside` asks; `decision.owner` refuses that answer at use, so no write goes out, but the question is closed without the owner seeing it.

- Kind: security

## Done means

- Unschedule's key holds the Facebook post id it deletes (`meta unschedule <p>/<n> <post id> <hash>`); a `draft.json` whose id changed after the ask is refused before any request. A test edits the id after the yes and sees the fake Graph API get no request.
- `delete` is refused, before the decision and before any request, for a post id that is not the project's Page's (`<page id>_...`); a test.
- A write is refused when its decision is not in the log of the project the write is for; a test with a decision from another project's log whose `--what` names this project's key, run as the coordinator.
- A silent-mode grant answers no `outside` ask by recommendation: it stays open for the owner; a test.
- `packages/marketing-meta/docs/commands/meta.md` and `packages/orchestration/docs/commands/decision.md` (and `arthur silent --help`'s page) say each rule.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/meta-writes.ts`, its tests and `docs/commands/meta.md`.
- `packages/orchestration/src/decision-use.ts`, `packages/orchestration/src/silent.ts`, their tests and their docs pages.

Out:
- The vision's stale marketing-meta row (AR0778 F1): AR0783 rewrites that row.
- The 900-line budget (AR0778 F2): the next entry records its raise.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0785, close four gaps in the Facebook write approvals; the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D805)
- 2026-12-14: Run AR0785 on the Fable model with no budget limit (--budget 0); the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D806)
