# AR0928 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A heading that only looks like a section's name passes ticket_new

- Kind: security
- Found by: 2027-01-01-worker-a207ed92 (worker), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts`, `letters`
- What: `isSection` compares the letters a to z of a heading with the section names. `### Decisions` with a Cyrillic "е" as its second letter, or a bold line `**Decisions**` that is no heading, passes, so a handed-over text can still show a false "Decisions" with a false approval line under it. Nothing is hidden: the worker and the owner read the same words, the plugin's real `## Decisions` with its Source line stands last, and the ticket waits in planning. Read in the code; the ticket asks for headings whose words are a section name.
- Suggestion: refuse in any text a line that reads `Ticket approved by the owner`, `Plan approved by the owner` or `Pre-approved by policy` with a date before it. Out: a list of look-alike letters.
- Status: deferred (client summary)

## F2. The search for underlined headings slows down sharply on many underline lines

- Kind: fix
- Found by: 2027-01-01-review-5aa2b6e6 (review), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:106`
- What: For each `-` or `=` line it walks back over the paragraph and rebuilds its words. `a\n-\n` repeated took 0.2 s at 1,200 characters, 1.0 s at 2,400 and 6.9 s at 4,800, and the limit is 20,000. Such a call would block that thread's MCP server; nothing is written meanwhile.
- Status: deferred (client summary)

## F3. A long run of spaces inside a closed fence passes

- Kind: fix
- Found by: 2027-01-01-review-5aa2b6e6 (review), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:93`
- What: I tried `x`, 400 spaces, then `hidden`. A viewer that scrolls code sideways would show the last word only after scrolling; I tried no viewer.
- Status: deferred (client summary)

## F4. Some ordinary language names after a fence are refused

- Kind: fix
- Found by: 2027-01-01-review-5aa2b6e6 (review), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:141`
- What: `objective-c` and `shell-session` fail on the hyphen, and `typescriptreact` on its length. For `objective-c` (11 characters) the message about "at most 12 characters" misleads.
- Status: deferred (client summary)
