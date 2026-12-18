import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { received } from "@arthur/core/parts";
import type { Event, Host } from "@arthur/core/plugin";
import { seen } from "./inbox.ts";
import type { Box } from "./sessions.ts";
import { heldSince, replies, silentState } from "./silent-end.ts";

// The watchdog of `arthur run` (AR0799): once a minute, outside the coordinator's session, it asks every plugin's
// `messages.stuck` lines, its own included, and tells the owner over `channel.alert` when one says his messages or Arthur's
// replies are stuck: at the first, then at most once an hour while they stay, and once when all is clear. Its own lines read the
// event log itself, so a stuck event stream hides nothing: docs/commands/coordinator.md, "The watchdog".

export const STUCK_MS = 300_000;
const [EVERY_MS, HOUR_MS, DAY_MS] = [60_000, 3_600_000, 86_400_000];

// Orchestration's `messages.stuck`: the owner's messages of the last day, logged over 5 minutes ago, that no session's inbox
// queued, handed over or answered, each taken again when `retry` (the watchdog's tick), with the cause of the last failure;
// and each session's replies waiting in its `outbox/` over 5 minutes.
export function stuckLines(host: Host, sessions: readonly Box[], inbox: { take(event: Event): void; failure(): string }) {
	let cause = "";
	return ({ retry }: { readonly retry?: unknown } = {}): string[] => {
		const now = host.clock.now().getTime();
		const at = (ms: number) => host.clock.local(new Date(ms)).time;
		const messages = host.events.read(1).filter((event) => {
			const age = now - Date.parse(event.time);
			return event.name === "message-received" && age > STUCK_MS && age <= DAY_MS && typeof received(event.data) !== "string" && !seen(host.folder, `${event.seq}-${Date.parse(event.time)}`, ["queued", "turn", "answered"]);
		});
		if (retry === true) {
			cause = "";
			for (const event of messages)
				try {
					inbox.take(event);
				} catch (error) {
					cause = (error as Error).message;
				}
		}
		const why = cause || inbox.failure();
		const lines = messages.length === 0 ? [] : [`${messages.length} ${messages.length === 1 ? "message" : "messages"} from you not delivered since ${at(Date.parse(messages[0]?.time ?? ""))}${why === "" ? "" : `, cause: ${why}`}`];
		for (const { name, folder } of sessions) {
			const outbox = join(folder, "outbox");
			const old = (existsSync(outbox) ? readdirSync(outbox) : []).filter((file) => file.endsWith(".json") && now - Number(file.split("-")[0]) > STUCK_MS).sort();
			if (old.length > 0) lines.push(`${old.length} ${old.length === 1 ? "reply" : "replies"} of ${name} not sent since ${at(Number(old[0]?.split("-")[0]))}`);
		}
		return lines;
	};
}

// Each channel's `channel.alert`, awaited: true once one took it, or none provides it, so a failed one is tried at the next tick.
async function alert(host: Host, text: string): Promise<boolean> {
	console.error(`orchestration: watchdog: ${text}`);
	const took = await Promise.all(
		host.collectEach("channel.alert", text).map(async (answer) => {
			try {
				if ("error" in answer) throw answer.error;
				await answer.value;
				return true;
			} catch (error) {
				console.error(`orchestration: watchdog: ${answer.plugin}'s channel.alert failed: ${(error as Error).message}`);
				return false;
			}
		}),
	);
	return took.length === 0 || took.includes(true);
}

export function watchdog(host: Host, sessions: readonly Box[]): { start(): void; stop(): void } {
	// `since`: when the lines began, 0 while clear; `told`: when the owner was last told, 0 for not since then.
	let [since, told, busy] = [0, 0, false];
	let timer: NodeJS.Timeout | undefined;
	const tick = async () => {
		const answers = host.collectEach<unknown>("messages.stuck", { retry: true });
		const lines = answers.flatMap((answer) => ("error" in answer ? [`${answer.plugin}: messages.stuck failed: ${answer.error.message}`] : Array.isArray(answer.value) ? answer.value.filter((line) => typeof line === "string") : []));
		const now = host.clock.now().getTime();
		if (lines.length === 0) {
			if (told !== 0 && !(await alert(host, `Arthur works again: nothing is stuck any more (stuck since ${host.clock.local(new Date(since)).time})`))) return;
			[since, told] = [0, 0];
			return;
		}
		if (since === 0) since = now;
		if (told !== 0 && now - told < HOUR_MS) return;
		const state = silentState(host.folder);
		const silent = typeof state === "object" ? `; silent mode is on: ${replies(heldSince(sessions, state.since))}` : "";
		if (await alert(host, `Arthur is stuck: ${lines.join("; ")}${silent}`)) told = now;
	};
	return {
		start() {
			timer = setInterval(() => {
				if (busy) return;
				busy = true;
				tick()
					.catch((error: Error) => console.error(`orchestration: watchdog: ${error.message}`))
					.finally(() => (busy = false));
			}, EVERY_MS);
		},
		stop: () => clearInterval(timer),
	};
}
