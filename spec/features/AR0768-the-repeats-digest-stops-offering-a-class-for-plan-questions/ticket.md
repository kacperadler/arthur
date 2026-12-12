# AR0768 - The repeats digest stops offering a class for plan questions

```json
{
  "id": "AR0768",
  "title": "The repeats digest stops offering a class for plan questions",
  "date": "2026-12-11"
}
```

## Description

The repeats digest offers a decision class for plan questions, which no class may answer (AR-D603), so every retro is pointed at a class that cannot work. This ticket makes the digest say so for a plan shape instead of offering a class.

## Goal

Two retros in a row had to argue the plan shape away. A plan class the owner approved would answer nothing and nothing would say so.

Evidence:
- This retro's digest: "`plan: approve / not yet`: 14 asks … Candidate: decided texts differ: one fresh owner answer backs a class". But `packages/orchestration/src/decision-classes.ts:47` never lets a class answer a plan question (`ask.kind === "plan" ? []`, AR-D603), and `decision.md:77` says the same.
- Retro 2026-11-27: the same shape had to be dismissed by hand: "Approving a ticket stays the owner's call (coordinator.md:100)".
- retro.md:20 tells every retro to propose a class for any shape answered the same way 3 or more times, so each retro is pointed at a class that cannot work.

- Kind: chore

## Done means

- `candidate` in `packages/manage/src/repeats.ts` returns `a plan question always goes to the owner (AR-D603): no class answers it` for a shape whose asks are plan questions, before any other answer.
- A test in `packages/manage/test/` gives the digest 3 or more plan asks decided the same way and asserts that line, and no class candidate; it fails on main today and passes after the change. A merge shape of the same size still gets its candidate as before.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/manage/src/repeats.ts`, function `candidate`

Before:
> `function candidate(list: readonly Asked[], covering: readonly (State & { readonly names: number })[], picks: number, project: string): string {`
> `	const covered = covering.find((state) => state.state === "approved" && state.names === list.length);`
> `	if (covered !== undefined) return \`covered by ${covered.id}\`;`
> `	if (picks > 1) return "picks split: a code default";`

After:
> `function candidate(list: readonly Asked[], covering: readonly (State & { readonly names: number })[], picks: number, project: string): string {`
> `	// No class answers a plan question (AR-D603, decision-classes.ts), so none is offered for it.`
> `	if (list[0]?.ask.kind === "plan") return "a plan question always goes to the owner (AR-D603): no class answers it";`
> `	const covered = covering.find((state) => state.state === "approved" && state.names === list.length);`
> `	if (covered !== undefined) return \`covered by ${covered.id}\`;`
> `	if (picks > 1) return "picks split: a code default";`

Out:
- Any other role, procedure or code.

## Decisions

- 2026-12-11: Source: retro spec/retro/2026-12-11.md
- 2026-12-12: Ticket approved by the owner: AR0768, the repeats digest offers no class for plan questions, budget $3.04; the owner: "AR-D773 yes" (AR-D773)
