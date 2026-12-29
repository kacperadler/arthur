# AR0886 - A Chatterbox test gives fakes that fail by themselves only 1 s, so it fails on a busy machine

```json
{
  "id": "AR0886",
  "title": "A Chatterbox test gives fakes that fail by themselves only 1 s, so it fails on a busy machine",
  "date": "2026-12-29"
}
```

## Description

One test of the Chatterbox voice fails now and then when the machine is busy, because every fake program in it gets only 1 second. After this ticket only the fake that is meant to hang has that limit.

## Goal

One such failure costs a merge a second full test run, about 12 minutes, or stops a worker's mutate run for a reason unrelated to its change. Evidence, from the audit of 2026-12-29 at `6d2368c9`:

- `packages/speak/test/chatterbox.test.ts:215`: `timeoutSeconds: 1` applies to all seven cases, though only `chatterbox-hangs` needs it.
- Reproduced: 24 runs of this test at once on a 2-core machine gave 3 failures, each `chatterbox: timed out after 1 s` where `chatterbox: RuntimeError: out of tea` was expected.
- `test/mutate.ts:293`: a test that fails without a mutant makes `npm run mutate` refuse the whole run.

- Kind: test

## Done means

- The test "chatterbox failing, hanging past its timeoutSeconds or killed ..." run 24 times at once in a worker's 2 CPUs fails some runs before the change and none after it; the worker's final message gives both counts.
- The cases that end by themselves have a limit a busy machine does not reach; only the case that hangs keeps 1 s, and it is still refused with `chatterbox: timed out after 1 s`.
- Each failure's line, the queue going on after every failure, and no WAV or half OGG left over are still asserted.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/speak/test/chatterbox.test.ts`: the limits of that one test.

Out:
- The plugin's source, which behaves correctly.

## Decisions

- 2026-12-29: Source: audit spec/quality/2026-12-29.md
- 2026-12-29: Source: F2 of AR0842
- 2026-12-29: Pre-approved by policy: test from audit spec/quality/2026-12-29.md, 1 Scope file, budget $3 of the $3 cap
