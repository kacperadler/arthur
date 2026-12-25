import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { basename, join } from "node:path";
import { type Box, sessionFor } from "./sessions.ts";
import { ASK } from "./silent-end.ts";

// What `arthur run`'s start (inbox.ts) does with the folders of agents no project file names any more: each one's messages not
// yet answered go to the queue of its project's lead (a role agent's folder is `agents/<project>+<agent>`), else the
// coordinator's, and its replies and notices not yet sent (`.json` files, not its drafts nor `sent/` and `held/`) to that
// session's outbox, its ask with them, so none is lost. A message of its turn that a reply it wrote answers stays, as its own
// restart would take it as answered (inbox-extension.ts).

const list = (dir: string) => (existsSync(dir) ? readdirSync(dir) : []);

export function handOn(removed: readonly string[], sessions: readonly Box[]): void {
	for (const each of removed) {
		const heir = sessionFor(sessions, { project: basename(each).split("+")[0] }).folder;
		const replies = ["outbox", "outbox/sent", "outbox/held"].flatMap((box) => list(join(each, box)).filter((one) => one.endsWith(".json")).map((one) => join(each, box, one)));
		const answered = new Set(replies.flatMap((file) => ((JSON.parse(readFileSync(file, "utf8")) as { answers?: unknown[] }).answers ?? []).map(String)));
		for (const [from, into] of [["inbox/queued", "inbox/queued"], ["inbox/turn", "inbox/queued"], ["outbox", "outbox"]] as const)
			for (const name of list(join(each, from)).filter((one) => (from !== "outbox" || one.endsWith(".json")) && !(from === "inbox/turn" && answered.has(one)))) {
				mkdirSync(join(heir, into), { recursive: true });
				renameSync(join(each, from, name), join(heir, into, name));
			}
		if (existsSync(join(each, ASK)) && !existsSync(join(heir, ASK))) renameSync(join(each, ASK), join(heir, ASK));
	}
}
