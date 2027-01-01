# AR0929 - A site that is down is told in the chat of its project, also while the silent mode is on

```json
{
  "id": "AR0929",
  "title": "A site that is down is told in the chat of its project, also while the silent mode is on",
  "date": "2027-01-01"
}
```

## Description

The uptime plugin tells the owner in his main channel that a site is down. A project with its own agent has its own chat, and he reads about that project there: the down and up notices of its sites go there. An outage is also told while the silent mode is on.

## Goal

The owner learns of an outage within minutes, in the chat where he works on that project. He asked for this in a project's chat on 2027-01-01, after an API was down for hours and was noticed only by that morning's report.

- Kind: feat

Evidence:
- `packages/uptime/src/uptime.ts:59`: `notice` emits `{ text }` alone, with no `channel` and no `place`, so every channel sends it to its main place.
- `packages/session/src/sessions.ts`, `sessionList` and `noticeAt`: how another plugin learns a project agent's chat, through `collect("orchestration.sessions")`, and addresses a notice to it.
- `packages/orchestration/src/silent-end.ts`, `holds`: while the silent mode is on, every notice without `blocked` or `decision` is held.

## Done means

- The down and the up notice of a site whose project has its own agent go to that agent's chat alone, by its bot when the chat names one; the notices of a project without an agent go to the main place, as today. A test for each, and one for a chat on a named bot.
- A role agent's chat never gets them: the project's lead does.
- Both notices are sent while the silent mode is on, in both cases above; every other notice stays held as today. A test with the real orchestration and uptime plugins together, so the key that lets a notice through and the one uptime sets cannot drift apart.
- The time of day changes nothing: in quiet hours the notices go out without a sound, as today.
- The texts of the notices, the events `uptime-down` and `uptime-up`, and the message with the runbook are unchanged.
- `packages/uptime/docs/uptime.md`, `packages/orchestration/docs/commands/silent.md` and the `notice` row of `docs/plugin-api.md` say where the notices go and what the silent mode lets through.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/uptime/src/uptime.ts`, its doc page and tests.
- `packages/orchestration/src/silent-end.ts`: the one more kind of notice that is not held; `packages/orchestration/docs/commands/silent.md`, and tests.
- `docs/plugin-api.md`; a test of both plugins in `test/`.
- `test/structure.test.ts`: a line budget raise of `uptime`, if it is needed.

Out:
- A sound in quiet hours: the channels decide it, and it is a ticket of its own if the owner wants it.
- The boilerplate runbook, and the sites and runbooks of the owner's projects, which are his config.

## Decisions

- 2027-01-01: The owner asked for this in a project's chat; that project's agent passed it on.
- 2027-01-01: Ticket approved by the owner: AR0929, alerts that a site is down go to the chat of its project, also in silent mode, budget $16.65; and the check of the API he asked for is switched on; the owner: "AR-D1042 1, AR-D1043 1, AR-D1044 1" (AR-D1042)
- 2027-01-01: An alert that a site is down comes without a sound at night, as every message does; the owner: "AR-D1042 1, AR-D1043 1, AR-D1044 1" (AR-D1043)
