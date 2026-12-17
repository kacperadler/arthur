# AR0795 - marketing-meta: two draft new at once take the same number, so a draft is lost or takes the other picture

```json
{
  "id": "AR0795",
  "title": "marketing-meta: two draft new at once take the same number, so a draft is lost or takes the other picture",
  "date": "2026-12-15",
  "budget": 5
}
```

## Description

`arthur meta draft new` picks the next number by reading the existing ones, then writes into that folder without claiming it. Two writers at once take the same number: one draft replaces the other while both are told they exist, or a text-only draft lands in a folder that already holds the other draft's picture and would be published with it. After this ticket a draft claims its number with an exclusive folder creation and takes the next one when it is taken, and a folder without its `draft.json` yet is not listed.

## Goal

Role agents (AR0792, roadmap 116) and an agent's parallel tool calls make two writers in one project likely. A lost draft, or a post going out with the wrong picture under the owner's yes, is public damage.

Evidence (audit `spec/quality/2026-12-15.md`, proposal 2):
- `packages/marketing-meta/src/draft-command.ts:52`: the number is `numbers(...).at(-1) + 1`, read before anything is claimed.
- `draft-command.ts:53-54` and `drafts.ts:20-25`: `keep` makes the folder with `mkdirSync({ recursive: true })` and renames the file into place; nothing claims the number.
- Reproduced by the audit: two processes each ran `draft new` 200 times on one home; 400 answers, 257 drafts.
- `drafts.ts:37-40` with `meta-writes.ts:25`: a text-only draft written into a number the other writer gave a picture still has that `picture.jpg`, and `publish` posts it.

- Kind: fix

## Done means

- `draft new` claims `drafts/<project>/<n>` with a non-recursive `mkdirSync` (its parent made recursively); on `EEXIST` it takes the next number; the picture and `draft.json` are written only into the claimed folder. A test where the next number's folder already exists gets the number after it, and the existing folder is untouched. The test fails on main.
- `drafts` and `draft show` treat a folder without `draft.json` as not there. A test.
- The line budget raise in `test/structure.test.ts` is recorded in this ticket's Decisions.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/draft-command.ts`
- `packages/marketing-meta/src/drafts.ts`
- their tests, and `test/structure.test.ts` (the raise)

Out:
- nothing.

## Decisions

- 2026-12-15: Source: audit spec/quality/2026-12-15.md
- 2026-12-16: Ticket approved by the owner: AR0795, each draft number claimed by an exclusive folder, after AR0794; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D827)
- 2026-12-16: Run AR0795 on the Fable model with no budget limit (--budget 0); the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D828)
- 2026-12-16: marketing-meta's line budget in test/structure.test.ts goes from 1209 to 1231 (+22): claim in drafts.ts, an exclusive folder creation over a fixed list of 100 tries with its refusal, and numbers skipping a folder without its draft.json. No file leaves green: drafts.ts 132 lines, draft-command.ts 83.
