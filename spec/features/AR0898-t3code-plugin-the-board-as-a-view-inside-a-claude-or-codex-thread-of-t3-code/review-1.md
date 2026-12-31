# AR0898 - Review 1

- Job: 2026-12-31-review-966fdb38
- Branch: arthur/2026-12-31-worker-ca2c1dc8
- Commit reviewed: 9d33939b8f8dc7c3a943643a963be6e8fd081ce3
- Verdict: FAIL

## Final message

## Findings

1. **`packages/t3code/docs/t3code.md:70`: step 7 tells the owner about a full screen he cannot reach.** The new line says "T3 Code can show it full screen; Esc goes back."
   - **What T3 Code v0.1.18 does:** full screen starts only when the app itself sends `ui/request-display-mode` after a click inside its frame. In `apps/web/src/components/chat/McpAppFrame.tsx`, `requestDisplayMode` (line 376, `setDisplayMode(mode)` at 390) is the only path that can set it. Every other `setDisplayMode` call there sets `"inline"`, and T3 Code draws only an exit button. In `apps/mobile` and `apps/mobile-nitro` I also found only that request opening it.
   - **What this page does:** it never sends that request and has no control to click. `packages/t3code/src/board-view.ts:68` still declares `fullscreen`, which nothing can use, and `packages/t3code/test/board-view.test.ts:50` pins it.
   - **Why it fails:** the ticket's Done means asks the worker to document how the owner sees the view, and he follows these steps right after the merge. This one is false, so he would look for a control that isn't there. The review criteria excuse wording "unless it misleads", and this does. T3 Code's user doc (`docs/user/html-renders.md`, "Expand an app full screen") is probably where it came from.
   - **Smallest fix:** delete that sentence, and take `"fullscreen"` out of `availableDisplayModes` and the test. A full screen button would go beyond the ticket.

I found nothing else that blocks. The other Done means points hold:
- **Resource:** it is served with the right type.
- **Network:** the page loads nothing.
- **HTML in a title:** it shows as text.
- **Text answer:** it is unchanged.

## Notes

- (minor) packages/t3code/src/mcp-server.ts:67: the view is named to every client. The MCP Apps specification says servers SHOULD check the client's capabilities first; the worker disclosed this, and a host without support falls back to text.

F1 in `findings.md` is accurate: my trial showed `+ 1 dropped: the full board is /board all` under the table.

## Checks

All on `9d33939b`. The checkout is clean again after the mutations.

| Check | Result |
| --- | --- |
| `npm run check && npm test` | no type errors; 2726 tests: 2660 passed, 0 failed, 66 skipped (no systemd user manager, or Unix sockets refused here) |
| `npm run mutate` | 82 mutants, 82 caught, 0 survived; the worker's run had no survivors either |
| 28 mutations by hand in `board-view.ts`, `mcp-server.ts` and `read-tools.ts` | all caught by `board-view.test.ts` and `mcp-server.test.ts`; they included `textContent` to `innerHTML`, the sender check removed, the page's policy loosened, the MIME type and the error code |

- **Real command:** `arthur mcp` in a temporary folder exited 0 with an empty stderr. Only `board` names a view, and an unknown resource gets -32002.
- **Real browser:** I showed the served page in headless Chromium, in a sandboxed frame with a stand-in host.
  - A title holding `</td></script><img src=x onerror=...> <b>Bold</b>` appeared as those characters.
  - The page reported a new height when the board arrived (44, then 126).
- **Specification and T3 Code source:** the page's messages match the MCP Apps specification of 2026-01-26. T3 Code v0.1.18's code for storing and showing a view accepts this resource's type, policy and handshake, as far as I read it.
- **Not tried:** a real thread inside T3 Code.

FAIL