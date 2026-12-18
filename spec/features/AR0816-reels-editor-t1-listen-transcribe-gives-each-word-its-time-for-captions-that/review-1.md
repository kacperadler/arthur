# AR0816 - Review 1

- Job: 2026-12-18-review-02e091e9
- Branch: arthur/2026-12-18-worker-382be2aa
- Commit reviewed: a19e9c5252239d186e18d6f76dde60d16e15efab
- Verdict: PASS

## Final message

I found no blocking findings. The branch does T1 end to end and matches the AR0815 plan's T1 entry. Both Decisions lines the worker asked for are already in main's ticket: the shape change, and listen's budget going from 262 to 278.

- **Your risk (1), unchanged argv:** `packages/listen/src/transcribe.ts:63-64` adds `-ml 1 -sow` only when `ask.words === true`, and `-l` gets `ask.language ?? options.language`. A call with no second argument, `{}` or `{ words: false }` gets main's argv exactly: `-m <model> -t 4 -l pl -np -f`. The test at `listen.test.ts:253` asserts it. The default `ask: unknown = {}` also covers `arthur transcribe`. Video calls with one argument (`packages/video/src/words.ts:14`), so it is unchanged.
- **Your risk (2), refused before the queue:** `checkAsk` (`listen.ts:15-24`) runs inside the argument list of `transcribe(...)`, so it runs before anything is queued. It refuses, naming the value:
  - a value that is not an object, `null`, or a list;
  - an unknown key;
  - `words` that is not a boolean;
  - a bad `language`, checked by the option's own exported check.

  The test at `listen.test.ts:277` covers each refusal and asserts that neither ffmpeg nor whisper-cli started.
- **Your risk (3), flags and language:** covered by the argv and queue tests. The queue test checks the order, that two runs never overlap, and that each run has its own argv (one with `-sow`, one without).
- **Your risk (4), new tests fail on main:** with main's `packages/listen/src` put back, the three new tests fail (tests 12, 13, 14; 13 of 16 pass). The files were then restored.
- **Your risk (5), docs and budget:**
  - `docs/plugin-api.md` has the updated row and an AR0816 entry under "Changes since entry 51".
  - `packages/listen/docs/listen.md` gives the second argument and every refusal message, word for word as the code writes them.
  - `test/structure.test.ts` sets listen to 278 and passes.
- **One file outside the Scope:** `listen-options.ts` changed only to export the `language` check, so the per-call check reuses it instead of copying it. The worker's message gives that reason.

## Notes
- (minor) packages/listen/src/listen.ts:23: the per-call check and the run can see different values. `checkAsk` returns the caller's own object, and the queued run reads `ask.language` again later. A getter, or a change to the object while the call waits in the queue, can put an unchecked value into whisper-cli's `-l`. The value is still one argv element, and it comes from plugin code in the same process. Returning `{ words, language: spoken }` would close it.

## Checks (all on a19e9c52)
- `node --import @arthur/core/testing --test packages/listen/test/listen.test.ts test/structure.test.ts`: 36 tests, 36 passed, 0 failed.
- The listen test with main's `packages/listen/src` (`git checkout 63c925b2 -- packages/listen/src`, restored afterwards): 16 tests, 13 passed, 3 failed (the new tests 12, 13, 14).
- Hand mutations, each run against `listen.test.ts` and then restored with `git checkout`; every one failed at least one test:
  - `ask.words === true` → `!== undefined` (1 failed)
  - `ask.language ?? options.language` → `options.language` (1)
  - the queue drops `ask` (2)
  - `|| Array.isArray(ask)` removed (1)
  - `ask === null ||` removed (1)
  - `keys.length > 0` → `> 1` (1)
  - `words !== undefined &&` removed (6)
  - `typeof words !== "boolean"` → `false` (1)
  - the language refusal disabled (1)
  - no default `{}` for `ask` (5)
  - `checkAsk` returns `{}` (2)
  - `typeof value === "string"` removed from `language` (2)
- Not run, as you told me: `npm run check`, `npm test` and `npm run mutate`. For those, the worker reports tsc exit 0, 2197 tests with 2131 passed, 0 failed and 66 skipped, and 69 mutants with 68 caught.

PASS