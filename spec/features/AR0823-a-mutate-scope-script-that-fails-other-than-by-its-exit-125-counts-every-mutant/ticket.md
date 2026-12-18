# AR0823 - A mutate scope script that fails other than by its exit 125 counts every mutant as caught

```json
{
  "id": "AR0823",
  "title": "A mutate scope script that fails other than by its exit 125 counts every mutant as caught",
  "date": "2026-12-18"
}
```

## Description

`npm run mutate` starts each mutant's test run through a small Python script that fences the run's signals (AR0821). When that script fails in any way other than its own exit 125 (no `ctypes`, a Python error), every test run fails, so every mutant counts as caught and mutate reports no survivors with exit 0. After this ticket such a failure stops mutate with exit 2, as the exit-125 refusal does, so a check that ran no test never passes.

## Goal

From the AR0821 review (F1, `spec/features/AR0821-ar0810-ticket-2-each-mutate-test-run-in-its-own-nested-landlock-domain-so-a/review-1.md`): `test/mutate.ts:28-37`, the `SCOPE` script exits 125 only when `prctl` or `landlock_restrict_self` fails. The reviewer replaced `import ctypes` with a module that does not exist, and the first scope test's run printed `mutate: 2 mutants, 2 caught, 0 survived` with exit 0, without running a single test. The comment at `test/mutate.ts:27` ("a run never goes on unscoped nor counts as caught") is so only half true. A job's host always has `ctypes` (the core's sandbox needs it), so unsandboxed runs are the ones at risk.

- Kind: fix

## Done means

- Every failure of the scope script before it hands over to node (an import that fails, a Python exception in the ABI read or the ruleset) exits 125, so mutate stops with exit 2, writes the mutated file back and leaves no `arthur-mutate-` folder, as the existing refusal does.
- A new test in `test/mutate.test.ts` runs mutate with a fake `python3` (or a scope that cannot import a module) that raises before `os.execv`, and asserts exit 2, the file restored and no temp folder. It fails on main (mutate exits 0 there with every mutant caught) and passes after.
- A test run whose own tests fail still exits 1 from `node --test` and counts as caught, as today (the existing tests keep passing).
- `npm run check` and `npm test` pass.

## Scope

In:
- `test/mutate.ts`: the `SCOPE` script exits 125 on any failure before `os.execv`; the comment at line 27 says so.
- `test/mutate.test.ts`: the test above.

Out:
- A `python3` missing on Linux (spawn ENOENT, mutate exits 1) and the refusal's pointer to `arthur doctor`: the review's two minor notes, not in this ticket.
- What the domain scopes (signals only, AR0821 F2): as the AR0810 plan decided.

## Decisions

- 2026-12-18: Source: F1 of AR0821
- 2026-12-18: Pre-approved by policy: fix from F1 of AR0821, 3 Scope files, budget $3 of the $3 cap
