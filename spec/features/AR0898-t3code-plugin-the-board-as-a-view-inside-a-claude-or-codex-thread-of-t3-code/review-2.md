# AR0898 - Review 2

- Job: 2026-12-31-review-1cdca22b
- Branch: arthur/2026-12-31-worker-ca2c1dc8
- Commit reviewed: dfb24194925552961a1e94c00c48bd6c04c31675
- Verdict: PASS

## Final message

## Findings

None that block the merge.

**Review 1's finding is fixed.** The full screen sentence is gone from step 7 of `packages/t3code/docs/t3code.md`. The page declares only `inline`, and `packages/t3code/test/board-view.test.ts:50` pins that. In T3 Code v0.1.18's `McpAppFrame.tsx`, only the app's own request can open full screen, and this page never sends one.

**The rewritten advice at `packages/t3code/docs/t3code.md:73` matches T3 Code's `docs/user/tools.md` at v0.1.18.** After 15 minutes, the next session that uses the server renews the tool list in the background. A list over four hours old is renewed by the next session starting the server. The Claude Code 2.1.301 minimum matches `docs/user/html-renders.md`.

**The ticket's Done means:**
- **Resource:** `ui://arthur/board` is served as `text/html;profile=mcp-app`. It is one static page whose policy is `default-src 'none'`.
- **HTML in a title:** it shows as plain characters, in the tests and in a real browser.
- **Clients without views:** the `board` answer is still the same text alone.
- **Docs:** steps 4 to 8 tell the owner how to see the view in a Claude thread.
- **Scope and plan:** the changes stay within T4 of the approved plan. The small edits outside the named files are a header comment in `t3code.ts` and the ticket's `findings.md`.

F1 in `findings.md` is accurate: `+ 1 dropped: the full board is /board all` appeared under the table in my trial.

## Notes

- (minor) packages/t3code/src/mcp-server.ts:67: the view is named to every client without checking its capabilities. Review 1 already noted this and the worker disclosed it; a client without support still gets the text.
- (minor) README.md:60: the t3code line does not mention the board view. Nothing it says is false.

## Checks

All on `dfb24194`. The checkout is clean again, and the trial's temporary folder is removed.

| Check | Result |
| --- | --- |
| `npm run check && npm test` | no type errors; 2726 tests: 2660 passed, 0 failed, 66 skipped (the skip lines name no systemd user manager, or Unix sockets refused here) |
| `npm run mutate` | 82 mutants, 82 caught, 0 survived; the worker's run had no survivors either |
| 28 mutations by hand in `board-view.ts`, `mcp-server.ts` and `read-tools.ts` | all caught by `board-view.test.ts` and `mcp-server.test.ts`; they include `textContent` to `innerHTML`, the sender check removed, the page's policy loosened, `fullscreen` declared again, the MIME type and the error code |

- **Real command:** `arthur mcp --project acme` in a temporary folder with its own config home exited 0 with an empty stderr. Only `board` names a view, and an unknown resource gets -32002.
- **Real browser:** I showed the served page in headless Chromium, in a sandboxed frame with a stand-in host.
  - A title holding `</td></script><img src=x onerror=alert(1)> <b>Bold</b> &amp; more` appeared as those characters.
  - A long title wrapped inside its cell, and the dark theme was applied.
  - The reported height grew from 44 to 120 when the board arrived.
- **Stale lines:** I searched the package, `docs`, the README, the roadmap, the vision and the example config for the changed names and for full screen wording. No line there still says what the branch changed.
- **Not tried:** a real thread inside T3 Code. The ticket leaves that look to the owner after the merge.

PASS