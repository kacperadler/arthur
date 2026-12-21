# AR0833 - umami T1: the umami plugin, its options, a GET-only client, its doctor lines and arthur umami sites

```json
{
  "id": "AR0833",
  "title": "umami T1: the umami plugin, its options, a GET-only client, its doctor lines and arthur umami sites",
  "date": "2026-12-20",
  "machine": "local"
}
```

## Description

T1 of the umami plugin's plan (AR0831): A new plugin package `packages/umami/`, made by `arthur plugin new umami --budget 650 --root <its worktree>`, which needs the local machine: its options (`instances` with `url` and `tokenEnv`, `timeoutSeconds`, the url check copied from dokploy), the project piece `umami.project({ instance?, website })`, a client that sends only GET with the API key as a bearer header and follows no redirect, the doctor lines and `arthur umami sites`. The first line budget, 650, was approved with the plan.

## Goal

T1 of the plan the owner approved, `spec/features/AR0831-plan-an-umami-plugin-that-reads-the-owner-self-hosted-umami-analytics-and-gives/plan.md` at ca44c84b (AR-D888): its "Tickets, in order" entry T1, its Approach and its Risks are this ticket's. The plan's recommendations hold: a view-only Umami user's API key, named instances, Monday-only report, DROP at -30% with 50 visitors, never in jobs, first line budget 650.

- Kind: feat

## Done means

- Options refused at load without printing a value: an http url on a public host, a url with a user, query or fragment, a key that is empty, lacks the `umami_` prefix or holds a space or a non-ASCII character, a second unnamed or duplicate instance; the piece refused when the website is not a UUID, names an unknown instance or has an extra key.
- The client sends only GET to `<url>/api/...`; a 401, 403, 404 or 500, a redirect, a timeout and an answer that is not JSON each give one line naming the instance; the key never appears in output, only `[token]`.
- Doctor lines, none critical: `umami (<label>)` (heartbeat, then `GET /api/me`, naming the user and its role, and saying when the key is an admin's) and `umami site (<project>)`.
- `arthur umami sites` lists own and team websites without duplicates, says `and N more` past 100, handles none, and is refused for a project agent; every `arthur umami` command refused inside a job.
- Tests against the fake host and a fake Umami (`node:http`, a port the OS picks) answering every field of the documented shapes, held by a drift test like dokploy's `fake-shapes.test.ts`.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/umami/` as `arthur plugin new` makes it (no dependencies), `test/structure.test.ts` (`umami: 650`), `package-lock.json`; new `src/umami-options.ts`, `src/umami-api.ts`, `src/umami-doctor.ts`, `src/umami-command.ts`, `docs/commands/umami.md`, `test/fake-umami.ts`, `test/umami-shapes.json`, `test/fake-shapes.test.ts`; `docs/plugin-api.md` rows.

Out:
- The other parts of the plan: each is its own ticket, in order.
- Any write to Umami.

## Decisions

- 2026-12-20: Source: T1 of the AR0831 plan (plan.md at ca44c84b), approved by the owner (AR-D888).
- 2026-12-20: Ticket approved by the owner: AR0833, umami T1 of the AR0831 plan, budget $16.60; the owner: "AR-D889 yes" (AR-D889)
- 2026-12-21: Merge AR0833 (umami T1); the owner: "AR-D893 merge" (AR-D893)
