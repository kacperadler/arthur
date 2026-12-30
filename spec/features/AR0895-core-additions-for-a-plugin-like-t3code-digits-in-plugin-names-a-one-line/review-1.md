# AR0895 - Review 1

- Job: 2026-12-30-review-233f34ca
- Branch: arthur/2026-12-30-worker-406a553f
- Commit reviewed: 9ac7546760c6f83ba49e0b67325958bb42ac7d0c
- Verdict: PASS

## Final message

No blocking findings. All four additions do what the ticket and T1 of the plan ask. Each has tests that fail without it, and the docs, roadmap and vision match.

The changes outside the ticket's Scope are explained in the worker's final message. They are the digit rule in `arthur plugin new` and `schedule.register`, the eval stub, the doc pages and one eval scenario. All of them follow from the change.

## Notes

- (minor) packages/develop/docs/commands/plugin.md:22: shortened quote. It still quotes the message as `arthur: unknown command plugin`, without `; arthur help lists the commands`. The statement stays true, but the other pages now quote the full line.
- (minor) packages/core/src/core-commands.ts:132: more than one line when the config does not load. The reason follows on extra stderr lines, as before the change. `help.md` says so, and the worker says the owner confirmed it, but the ticket's Decisions on main do not record that.
- (minor) packages/core/src/host.ts:100: an async `command.refuse` provider lets every command run, because a promise is not a text. `docs/plugin-api.md` documents this; T2's provider must answer synchronously.
- (minor) packages/core/test/cli.test.ts:149: the order against the in-job refusal has no test. `help.md` says `command.refuse` is asked after it. I found this by reading and did not mutate it; the command is refused in either order.

## Checks, on `9ac75467`

- **`npm run check && npm test`**: exit 0.
  - 2584 tests: 2518 passed, 0 failed, 66 skipped. The skip reasons are no systemd user manager or no Unix sockets in this sandbox.
  - `job-records.ts` is at 208 lines, yellow, as the worker reported. No red file was printed.
- **`npm run mutate`**: 91 mutants, 88 caught, 3 survived, 0 not run. It took five calls on the same commit until no `not run (time)` was left.
  - The survivors are the worker's three: `host-jobs.ts:39`, `host-jobs.ts:40` and `cli.ts:64`.
  - They touch only a comment and types, which Node strips, so none is a missing test.
  - I made no mutations by hand.
- **Real CLI in a temporary folder**, with a plugin named `t3code` that provides `command.refuse`:
  - The plugin loaded.
  - `mcp`, `help mcp` and `mcp --help` each printed the one line on stderr, nothing on stdout, and exited 2.
  - `spawn x` and `ticket new Lost` were refused with the plugin's text and exit 1. `ticket new` created no `spec/` folder.
  - `spawn --help`, `jobs` and `help` ran.
  - `host.jobs.log` refused a job it did not find. My hand-made record was not recognised as a job, so its last-lines answer is covered by the tests only.
  - An earlier try overlapped with `npm run mutate`, which edits the same checkout. I discarded it and reran on the clean tip.
- **Stale lines**: I searched for `unknown command`, `letters and dashes`, `prints the list`, `7800` and the old name pattern. Only the `plugin.md:22` quote above turned up. T3 Code is not newly named in any package's code.
- **Working tree**: clean after the mutation runs, at the reviewed commit.

PASS