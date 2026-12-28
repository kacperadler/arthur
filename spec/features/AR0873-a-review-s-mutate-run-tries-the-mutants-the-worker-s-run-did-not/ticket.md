# AR0873 - A review's mutate run tries the mutants the worker's run did not

```json
{
  "id": "AR0873",
  "title": "A review's mutate run tries the mutants the worker's run did not",
  "date": "2026-12-25",
  "budget": 3
}
```

## Description

`npm run mutate` changes the code in small ways and checks that a test notices each change; it tries at most 100 a run. Today a review tries the same 100 as the worker did. After this ticket a review tries the next 100, so the two jobs together cover twice as much.

## Goal

a review waits up to four 25-minute calls for a result the worker already has. The same time would test 100 new mutants. AR0729 (planning) orders by newest commit, but both jobs would still run the same set.

Evidence:
- All jobs: `mutate` orders its mutants the same way for everyone and stops at 100, so a reviewer repeats the worker's 100. 28 reviews of merged tickets stopped at that cap.
- AR0856 review-1.md, review-2.md, review-3.md: each took four calls and got "100 caught, 246 not run". Review 3's F2 (`--parts` accepted on `stop`) was found by hand. I replayed `mutate`'s order on that commit, and that mutant is number 127 of 346.
- AR0834 review-1.md, F1 and F3: the default run matched the worker's 100 of 100. A second run with `--max 233` found them. They are numbers 127 and 122.
- AR0858 review-2.md, F1: `rest > 1` is number 187 of 226. The reviewer needed a throwaway copy of `mutate` to reach it.
- AR0778 review-1.md and AR0838 review-1.md: "the same 8 the worker listed" and "the same counts as the worker's", with 659 and 205 mutants not run.
- Limit: this would not have reached AR0834 F2 (numbers 213 and 229) or most of AR0846's findings (numbers 272 to 696).

- Kind: chore

## Done means

- In a job whose id is a review's, `npm run mutate` starts after the first `--max` mutants, or takes the last `--max` where fewer are left, and prints which ones it runs; in a worker's job and outside a job it runs as today. A test for each, and for a range with at most `--max` mutants, fails before the change.
- The saved progress of a run cut at the time limit still resumes in a review.
- Every page, role and criteria line that says what a review's `mutate` runs says it: the worker's survivors are read from its final message.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

`test/mutate.ts`, the line that takes the run's mutants
Before:
> `const run = mutants.slice(0, max);`

After:
> `// The order is the same in every job, so a review's first --max would only repeat the worker's: it takes the next --max, or the`
> `// last --max where fewer are left. The worker's final message names the survivors of the first.`
> `const from = /-review-[0-9a-f]+$/.test(process.env.ARTHUR_JOB ?? "") ? Math.max(0, Math.min(max, mutants.length - max)) : 0;`
> `const run = mutants.slice(from, from + max);`
> `if (from > 0) console.log(`mutate: a review's run, mutants ${from + 1} to ${from + run.length} of ${mutants.length}`);`

## Decisions

- 2026-12-25: Source: retro spec/retro/2026-12-25.md
- 2026-12-26: Ticket approved by the owner: AR0873, a review tries the next 100 mutants, not the 100 the worker tried, budget $2.78, after AR0729; the owner: "AR-D939 yes" (AR-D939)
- 2026-12-28: Merge AR0873 (a review tries the next 100 mutants, not the ones the worker tried) into main; the owner: "AR-D958 yes" (AR-D958)
