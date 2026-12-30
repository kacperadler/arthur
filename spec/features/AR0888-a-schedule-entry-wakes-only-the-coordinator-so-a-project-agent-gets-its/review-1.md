# AR0888 - Review 1

- Job: 2026-12-29-review-0d8ec6d7
- Branch: arthur/2026-12-29-worker-e13bbebd
- Commit reviewed: 5df1ff0dc117fec480feb7eb4dfd1cbf2e238318
- Verdict: PASS

## Final message

No findings. The branch does what AR0888's Done means points 1 to 7 ask, and I found nothing that blocks the merge.

- **Entry keys:** `action.project` and `action.agent` are checked the same way for the config, the file and plugin-registered entries. `agent` without `project` is refused.
- **Routing:** the job's owner comes first, then the named role agent, then the project's lead, then the coordinator. A removed role agent's message goes to its lead, and a removed project's goes to the coordinator, as `arthur agent tell` does.
- **Refusals at `add`:** each comes before the file is written and names what exists.
- **Failed job start:** the message carries the entry's project.
- **Extra refusal:** the worker disclosed that `add --message` also refuses a known project with no agent. The ticket doesn't name this case. It is consistent with Done means 3, is documented and tested, and tells the user to leave `--project` out.
- **Stale vision line:** `spec/vision.md:71` still names only the coordinator. The worker recorded it as F2, which is what `packages/core/roles/worker.md:15` asks for a line of the vision. My search found no other line in the docs, roles, diagrams or comments that this change made false.
- **Size:** `packages/schedule/src/` counts 648 lines by the width rule, within the 650 its budget holds. The changed source files are all under 200 lines.

## Notes

- (minor) packages/schedule/src/schedule-command.ts:129: `add` checks the sessions of the config as it reads now. A role agent added since `arthur run` started is accepted, but by the code its messages go to the lead until `arthur run` restarts. The doc page does not say so.

## Checks

All ran on `5df1ff0dc117fec480feb7eb4dfd1cbf2e238318`; the checkout was clean afterwards.

- **`npm run check && npm test`:** `tsc` gave no errors. Of 2571 tests, 2505 passed, 0 failed and 66 were skipped. The skips printed give the job sandbox as their reason: no systemd user manager, or no Unix socket.
- **`npm run mutate`:** 99 mutants, 99 caught, 0 survived.
- **Mutations by hand:** seven, each failing at least one test of its package:
  - the failed-job message without its project
  - the sweep without `agent`
  - the inbox without `agent`
  - `ownerOf` matching a role agent of any project
  - `add` without the session check
  - the options accepting `agent` without `project`
  - `list` without the agent
- **Real CLI in a temporary folder:** I used the real schedule and orchestration plugins with a stand-in for the projects plugin, which refuses to load there inside a job.
  - `schedule list` showed `message:`, `message to shop:` and `message to shop/marketing:`.
  - `schedule --help` shows the new flags.
  - `add ... --project nope` printed `unknown project nope; projects: shop, docs`, exit 1, with the file unchanged.
  - `ARTHUR_PROJECT=shop arthur schedule list` exited 2, as F1 says.
- **Not run:** a successful `arthur schedule add` through the real CLI, and `arthur run`. `add` is refused inside a job. The package tests cover `add`, the sweep and the routing on the fake host.

PASS