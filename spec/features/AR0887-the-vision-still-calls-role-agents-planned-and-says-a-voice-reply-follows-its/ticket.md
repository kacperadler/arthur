# AR0887 - The vision still calls role agents planned, and says a voice reply follows its language

```json
{
  "id": "AR0887",
  "title": "The vision still calls role agents planned, and says a voice reply follows its language",
  "date": "2026-12-29"
}
```

## Description

Three lines of the vision describe Arthur as it was before the last weeks' work. This ticket puts in the new wording below, which the owner approves with the ticket, and nothing else.

## Goal

Every audit and plan is ranked against the vision. Two workers reported line 66 separately, and neither could change it because the vision is the owner's. Evidence, from the audit of 2026-12-29 at `6d2368c9`:

- `spec/vision.md:66` calls role agents planned, "each waking on the jobs it started, talking to each other directly with a hop limit". All of that is built: AR0792, AR0850 and AR0851, roadmap 116 to 118; `README.md:31` lists it as built.
- `spec/vision.md:135`: "The coordinator's context lists the jobs ..., its wake says the state a run ended in". That wake now goes to the job's owner, which may be a project's agent or a role agent (`packages/orchestration/src/inbox.ts`).
- `spec/vision.md:83`: the reply to a voice note goes back in "a voice per language (Polish, English)". Since AR0842 it is always spoken in English.

- Kind: docs

## Done means

- Line 66, from "Later, built:" to the end of the cell, reads: "Later, built: an agent per project with a `chat`, and the routing of that chat to it (roadmap 85 to 88); role agents beside a project's agent, each in its own chat, each waking on the jobs it started, talking to each other directly with a hop limit (roadmap 116 to 118). Planned: questions between agents with answers, group places and a daily cap (roadmap 119 to 121)."
- Line 83: "a voice per language (Polish, English)" becomes "always spoken in English", and "`speak.say` and `arthur say` speak any text (AR0553)" becomes "`speak.say` and `arthur say` speak any text, in a voice per language, Polish or English (AR0553)".
- Line 135: "its wake says the state a run ended in" becomes "the wake of the job's owner says the state a run ended in".
- `git diff` of the branch shows no other change to `spec/vision.md`, and `npm run check` and `npm test` pass.

## Scope

In:
- `spec/vision.md`: lines 66, 83 and 135, the wording above.

Out:
- The vision's Docker sweep text (AR0703) and the marketing line of the project role (AR0832).

## Decisions

- 2026-12-29: Source: audit spec/quality/2026-12-29.md
- 2026-12-29: Source: F1 of AR0850
- 2026-12-29: Source: F2 of AR0850
- 2026-12-29: Source: F1 of AR0851
- 2026-12-29: Source: F1 of AR0842
- 2026-12-29: Ticket approved by the owner: AR0887, three vision lines updated to what is built, budget $5.21; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D963)
