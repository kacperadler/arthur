# AR0804 - mutate clears its scratch folder before it writes the mutated file back, so a kill during the clear leaves the mutant in the tree

```json
{
  "id": "AR0804",
  "title": "mutate clears its scratch folder before it writes the mutated file back, so a kill during the clear leaves the mutant in the tree",
  "date": "2026-12-17"
}
```

## Description

When `npm run mutate` exits (its end, a signal), its `exit` handler first removes the scratch folder of the mutant's test run and only then writes the mutated source file back to what it was. A scratch folder of many files takes long to remove; a SIGKILL in that time leaves the mutated file in the working tree, where the next check or commit picks it up. After this change the file is written back first, so the tree is whole as soon as the handler starts.

## Goal

The rest of finding F2 of AR0798, after AR0799 fixed only its throw path. `test/mutate.ts:34-38` on main: `process.on("exit", () => { stopGroup(running); clear(scratch); if (kept !== undefined) writeFileSync(kept.path, kept.bytes); })`. AR0799's review (review-2.md, lines 29 and 34): "The order is unchanged (`mutate.ts:34-38`), so only the throw path is fixed ... a SIGKILL during a long `clear(scratch)` still leaves the mutant's file in the tree ... which no test distinguishes." The AR0799 worker made the one-line reorder and took it out again, since a test telling the two orders apart was outside its round.

- Kind: fix

## Done means

- In the `exit` handler of `test/mutate.ts`, the kept file is written back before `clear(scratch)` runs.
- A test in `test/mutate.test.ts` tells the two orders apart: while a mutant's test run is going, it makes the clear of the scratch folder hang (for example a scratch entry whose removal blocks, or a fake on `PATH` as the worker proposed), sends mutate SIGTERM, checks the mutated file already holds its original bytes, then sends SIGKILL and checks the file is still whole. The test fails with the old order and passes with the new one.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `test/mutate.ts`: the order in the `exit` handler.
- `test/mutate.test.ts`: the test above.

Out:
- Killing the test jobs a cut run left behind: AR0742, which this ticket waits for, since both change `test/mutate.ts`.

## Decisions

- 2026-12-17: Source: F2 of AR0798; its rest named by AR0799's review-2 and its worker; filed by the coordinator.
- 2026-12-17: AR0804 approved: mutate writes the kept file back before clearing its scratch folder, with a test of the order; after AR0742; budget $10.48; the owner: "AR-D859 1" (AR-D859)
