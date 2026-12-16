# AR0795 - Review 1

- Job: 2026-12-16-review-b0db0c52
- Branch: arthur/2026-12-16-worker-a6dc3866
- Commit reviewed: 36ee952d178fb3fa3f6c962f3e456d12abc90757
- Verdict: PASS

## Final message

No finding blocks the merge.

**Risks you asked about**
- **The claim is race-free.** `claim` in `packages/marketing-meta/src/drafts.ts:44-57` creates the parent folder with `recursive: true`. Each number's folder is created without it. `EEXIST` moves on to the next number, and any other error is thrown as is. The `EACCES` test pins the second part. I also mutated it by hand: making the per-number `mkdirSync` recursive makes 3 of 9 tests fail, the two-writer test among them. Restored with `git checkout`; `git status` shows nothing.
- **The claim is bounded.** It walks `Array.from({ length: 100 })`, so no mutant can make the loop endless. `mutate` ran its 32 mutants and every run stopped on its own. The free inode count stayed at 37% through every run: it went from 5,316,632 to 5,283,606 during mutate and back up afterwards, with no fast fall.
- **A folder without `draft.json` is never treated as a draft.**
  - `drafts` and `delete`'s reset (`meta-writes.ts:124`) only see what `numbers()` lists, and it now checks for `draft.json`.
  - `draft show`, `edit` and `drop` (`draft-command.ts:17-18`) and `publish`/`schedule` (`meta-writes.ts:23-24`) all go through `readDraft`, which answers "does not exist" for such a folder. So `drop` never runs `rmSync` on another writer's claimed folder.
  - Tests: `drafts` and `draft show` on folder 2 before and after its `draft.json` appears.
- **The two-writer test leaves nothing behind.** It writes under `temporaryFolder()`, and the test kit's exit hook removes that root. The writers' command lines contain that root, so the exit hook SIGKILLs any writer still running. It runs in about 0.5 s.
- **The `mutate` survivor is truly equivalent.** It is `drafts.ts:87`, `/^\d{1,6}$/` → `/^\d{0,6}$/`. The only extra name the mutant accepts is the empty string, and `readdirSync` never returns an empty name. No test can catch it, so it is not a missing test. `mutate` does exit 1 on it, which goes against the literal "mutate passes" in Done means.
- **The line budget raise is recorded.** The ticket's Decisions on main have the 2026-12-16 line, 1209 → 1231 (+22), which matches `test/structure.test.ts:42`.
- **Every Done means point is met.** The taken-number test got the number after it and left the taken folder as it was. The worker showed by hand that the old write fails it, and my recursive mutation also fails it. The docs (`meta.md`, Drafts section) describe the claim, the 100-try limit and that a folder without `draft.json` is not a draft. The branch has no `findings.md`.

## Notes
- (minor) packages/marketing-meta/src/drafts.ts:87: equivalent mutant `\d{1,6}` → `\d{0,6}`. `mutate` exits 1 on a mutant that cannot change behaviour; Done means' "mutate passes" can only hold if this is accepted as equivalent.
- (minor) packages/marketing-meta/src/drafts.ts:47: past 999999 drafts, `claim` creates `1000000` and answers `draft shop/1000000`, but `numbers()` never lists or shows it. The same happened on the base.
- (minor) packages/marketing-meta/test/draft-command.test.ts:216: the writers wait for `go` in a loop with no time limit. If `until` times out, only the test kit's SIGKILL at exit stops them.

## Checks (all on 36ee952d)
- **`npm run check`:** tsc passed with no output.
- **`npm test`:** 2087 tests, 2022 pass, 0 fail, 0 cancelled, 65 skipped, exit 0. The yellow lines it printed are all for files outside this range.
- **`npm run mutate`:** 32 mutants, 31 caught, 1 survived (`drafts.ts:87`, the equivalent one above), none left unrun; it exits 1.
- **Hand mutation of `claim`** (`mkdirSync(join(parent, n), { recursive: true })`): `draft-command.test.ts` had 9 tests, 6 pass and 3 fail (taken number, 100-try limit, two writers). Restored.
- **`df -i /`** before and after each run: it stayed at 37% throughout.

PASS