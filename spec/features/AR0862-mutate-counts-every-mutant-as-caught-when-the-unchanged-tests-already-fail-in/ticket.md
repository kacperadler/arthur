# AR0862 - Mutate counts every mutant as caught when the unchanged tests already fail in its sandbox

```json
{
  "id": "AR0862",
  "title": "Mutate counts every mutant as caught when the unchanged tests already fail in its sandbox",
  "date": "2026-12-24"
}
```

## Description

`npm run mutate` first runs the unchanged tests the way it runs a mutant's, and refuses to give a verdict when they fail there. Today one test that cannot pass under mutate makes every mutant count as caught, so a worker and a reviewer read "0 survived" on code with missing tests.

## Goal

A mutate run proves that tests catch a change only if the same tests pass without the change. `test/mutate.ts` never checks that.

Evidence:
- AR0846 review-2.md, finding 2: inside a job, two unchanged files put through a throwaway copy of mutate were both reported caught, each with 1 failing test, `packages/marketing-meta/test/meta-ads-campaign.test.ts:273`, whose `linkSync` into another folder is refused with `EXDEV`. The worker had reported 522 of 522 caught; against the report test alone the same mutants gave 464 caught and 58 survived.
- The file passes in a normal `npm test` in the same job (review-2.md, checks).
- The coordinator, 2026-12-24, on the main host outside a job: a hard link into another folder under mutate's own `SCOPE` works. So the refusal needs mutate's domain inside the job's sandbox. The likely cause is Landlock's rule on links between folders in a nested domain; not confirmed.
- That test came with AR0784 (2026-12-15) and `SCOPE` with AR0821 (2026-12-18), so mutate results of marketing-meta since then may be worth nothing.

- Kind: test

## Done means

- Before it counts a mutant as caught, mutate has run that mutant's tests on the unchanged tree, in the same scope and with the same kind of TMPDIR. When they fail there it exits 2, names the test files that failed, and prints no count of caught mutants.
- The unchanged run is made at most once per test file and call, and its time counts toward the 1500 s deadline.
- A test in `test/mutate.test.ts` gives mutate a test that fails without any mutant and asserts the refusal; it fails before the change, where every mutant is reported caught.
- The hard link of `meta-ads-campaign.test.ts` works under mutate inside a job, or the final message names the cause and why `SCOPE` cannot allow it, and the test makes its link in a way that works there and still proves the refusal of a hard link.
- `npm run check && npm test` pass.

## Scope

In:
- `test/mutate.ts`: the unchanged run, and `SCOPE` if the cause is there.
- `test/mutate.test.ts`: the test above.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts`: the hard link, only if `SCOPE` cannot allow it.

Out:
- The order of the mutants: AR0729. Which survivors may stay: AR0730.
- New tests for code already merged in marketing-meta.

## Decisions

- 2026-12-24: Source: AR0846 review-2.md, finding 2 and its risk note.
- 2026-12-24: Ticket approved by the owner: AR0862, mutate refuses a verdict when the unchanged tests already fail, budget $5.29; the owner: "AR-D927 yes" (AR-D927)
