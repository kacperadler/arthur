# AR0928 - A ticket handed over from a T3 Code thread can hide words from the owner who approves it

```json
{
  "id": "AR0928",
  "title": "A ticket handed over from a T3 Code thread can hide words from the owner who approves it",
  "date": "2027-01-01"
}
```

## Description

AR0899 lets an agent in a T3 Code thread hand over a ticket, which the owner then approves. Its text can hold Markdown that a viewer does not show, or shows as something else, so the owner could approve words he did not see. `ticket_new` refuses such text.

## Goal

What the owner reads when he approves a ticket is what the worker reads.

- Kind: security

Evidence (F1 and F2 of AR0899 and a note of its first review; read in the code, how a given viewer shows it was not tried):
- `packages/t3code/src/hand-over.ts`, `check`, refuses only a line that starts with `## `. A text with `<!--` is written: a viewer shows nothing of a comment, and one never closed hides the rest of the ticket, its Source line too.
- `# Decisions`, `### Decisions`, `<h2>Decisions</h2>`, `Decisions` underlined with `---` or `===`, and a code fence never closed are written too. A rendered ticket can then show a false approval line, or swallow the real Source line. Arthur's own code reads only `## Decisions`, so the ticket still waits in planning.
- `check` knows fewer wordings of an Effort line in `goal` than `packages/orchestration/src/plans.ts` refuses, so such a ticket is approved and then its worker is refused.

## Done means

- `ticket_new` refuses, before anything is written and naming the argument: `<!--` in any text; a heading in any form that Markdown knows (`#` of any level, underlined, an HTML heading tag) whose words are a section name of the ticket template; a code fence that is not closed in the same text.
- Ordinary text still passes: `### ` headings with other words, closed code fences, lists, inline code, a `<` in a sentence. A test row for each.
- In `goal`, each wording of an Effort line that orchestration refuses at the spawn is refused here. A test with both real plugins holds the two together, so that neither drifts: the t3code plugin never imports orchestration.
- `packages/t3code/docs/commands/mcp.md` lists the refusals.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/t3code/src/hand-over.ts`, its tests and `packages/t3code/docs/commands/mcp.md`; `test/t3-thread.test.ts`.
- `test/structure.test.ts`: a line budget raise of `t3code`, if it is needed.

Out:
- Tickets that Arthur's own agents write.
- `packages/orchestration/`.

## Decisions

- 2027-01-01: Source: F1 and F2 of AR0899, and a note of its first review.
- 2027-01-01: Ticket approved by the owner: AR0928, a handed-over ticket with text the owner would not see is refused, budget $8.64; the owner: "AR-D1038 1" (AR-D1038)
- 2027-01-01: t3code's line budget goes from 800 to 850, the package counts 850: the checks that refuse hidden text took it past 800 (coordinator).
