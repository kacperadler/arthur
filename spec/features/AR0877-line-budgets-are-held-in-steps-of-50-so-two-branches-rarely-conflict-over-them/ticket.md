# AR0877 - Line budgets are held in steps of 50, so two branches rarely conflict over them

```json
{
  "id": "AR0877",
  "title": "Line budgets are held in steps of 50, so two branches rarely conflict over them",
  "date": "2026-12-25",
  "budget": 3
}
```

## Description

Each package has a limit on its lines of code, held to the exact line, so two branches that each add a few lines conflict over that number. After this ticket a limit holds up to the next 50, and most of those conflicts disappear; a package may be up to 49 lines over its written number.

## Goal

a two-line difference makes a finished branch merge main, rerun its checks and often be reviewed again. The cost is up to 49 lines of slack per package.

Evidence:
- AR0788 review-3.md, F1 and AR0792 review-3.md, F1: the budget line was among the conflicts that failed each branch.
- Corrections: at least seven steers tell a worker that its branch conflicts with main in `test/structure.test.ts`.
- Merges of the period: I replayed all 114. Nine conflicted on a budget line, and in five of those it was the only conflicting file. With budgets held to the next 50, seven of the nine disappear, four of those five included.
- Typical case: AR0796 had core at 7695 while main had 7697, both raised from 7692. In steps of 50 neither needs an edit.

- Kind: chore

## Done means

- A package at the next multiple of 50 above its budget passes, and one line more fails, naming the limit that holds. A test for each fails before the change.
- The styleguide's lines on budgets, and every page and role that says how a budget is raised, say it.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

`test/structure.test.ts`, the test "the repository keeps every rule"
Before:
> `test("the repository keeps every rule", (t) => {`
> `	const { problems, zones } = checkStructure(join(import.meta.dirname, ".."), BUDGETS, FIXED_WAITS, RED_FILES);`
> `	for (const line of zones) t.diagnostic(line);`
> `	assert.deepEqual(problems, []);`
> `	assert.deepEqual(Object.keys(BUDGETS), Object.keys(BUDGETS).toSorted(), "BUDGETS in name order, as arthur plugin new inserts");`
> `	assert.deepEqual(RED_FILES, RED_FILES.toSorted(), "RED_FILES in name order");`
> `});`

After:
> `test("the repository keeps every rule", (t) => {`
> `	// Each budget holds up to the next 50, so two branches that add a few lines to one package edit no line here and do not conflict;`
> `	// a raise is written as a multiple of 50.`
> `	const held = Object.fromEntries(Object.entries(BUDGETS).map(([name, budget]) => [name, Math.ceil(budget / 50) * 50]));`
> `	const { problems, zones } = checkStructure(join(import.meta.dirname, ".."), held, FIXED_WAITS, RED_FILES);`
> `	for (const line of zones) t.diagnostic(line);`
> `	assert.deepEqual(problems, []);`
> `	assert.deepEqual(Object.keys(BUDGETS), Object.keys(BUDGETS).toSorted(), "BUDGETS in name order, as arthur plugin new inserts");`
> `	assert.deepEqual(RED_FILES, RED_FILES.toSorted(), "RED_FILES in name order");`
> `});`

## Decisions

- 2026-12-25: Source: retro spec/retro/2026-12-25.md
- 2026-12-26: Ticket approved by the owner: AR0877, line budgets are held in steps of 50, budget $2.78; the owner: "AR-D943 yes" (AR-D943)
- 2026-12-28: Merge AR0877 (line limits hold in steps of 50) into main; the owner: "AR-D949 yes" (AR-D949)
