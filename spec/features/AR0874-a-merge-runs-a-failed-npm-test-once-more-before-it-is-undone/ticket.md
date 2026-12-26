# AR0874 - A merge runs a failed `npm test` once more before it is undone

```json
{
  "id": "AR0874",
  "title": "A merge runs a failed `npm test` once more before it is undone",
  "date": "2026-12-25",
  "budget": 3
}
```

## Description

After a merge Arthur runs all tests on main, and one failure undoes the merge, also when the failing test has nothing to do with it. After this ticket a failed `npm test` is run once more first, and the merge stays when the second run passes; the ticket's outcome names both runs.

## Goal

each undone merge cost a repeat merge, and usually a ticket and an approval. The styleguide already says to wait for the state a test asserts, and it still happens. Risk: a branch that adds its own unstable test can get in on the second run, so the outcome names both runs. A run killed at its time limit is not repeated.

Evidence:
- AR0777 (ticket): AR0775's merge changed only the roadmap and was undone by a session test. That test passed when run alone.
- AR0868 (ticket): AR0854's merge changed only diagrams and docs and was undone by a Discord test. GitHub's checks had passed the same branch.
- AR0861 (ticket): AR0838's merge stood 43 minutes in an unrelated core test until the coordinator killed that process. The same merge then passed in 4 minutes.
- AR0869 (ticket) and AR0853 findings.md, F2: a money watch test failed in the review of a reels-only branch, and again under `mutate`.
- AR0808 F1, AR0816 F1 and AR0865 F1: two more tests failed once in a full run and passed on a rerun.

- Kind: chore

## Done means

- A merge whose first `npm test` fails with its counts and whose second passes goes in, and the outcome names both results. A test fails before the change.
- Two failures undo the merge as today; a run killed at its limit, or one without counts, is not repeated; `npm ci` and `npm run check` are never repeated. A test each.
- `packages/delivery/docs/commands/merge.md` says it, with its risk: a branch that adds its own unstable test can go in on the second run.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

`packages/delivery/src/merge-checks.ts`, the last statement of `mainChecks`
Before:
> `	return [...steps, ...checks.map((command) => step(run, command, env, log))];`

After:
> `	return [...steps, ...checks.map((command) => {`
> `		const first = step(run, command, env, log);`
> `		// A test that fails now and then undid merges it had nothing to do with (AR0777, AR0868): a test run that ended with its`
> `		// counts is run once more, and the outcome names both. One killed at its limit, or without counts, is not.`
> `		if (command !== "npm test" || !/^failed, \d+\/\d+ passed\.$/.test(first.result)) return first;`
> `		log("npm test: failed; run once more before main is reset");`
> `		const again = step(run, command, env, log);`
> `		return failed(again) ? again : { command, result: `${again.result.slice(0, -1)} on the second run; the first ${first.result}` };`
> `	})];`

## Decisions

- 2026-12-25: Source: retro spec/retro/2026-12-25.md
- 2026-12-26: Ticket approved by the owner: AR0874, a merge runs a failed npm test once more before it is undone, budget $2.78; the owner: "AR-D940 yes" (AR-D940)
- 2026-12-27: Line budget of `delivery` raised from 2658 to 2666 lines (`test/structure.test.ts`): the second run of a failed `npm test` on main.
