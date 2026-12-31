import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { takeLock } from "@arthur/core/lock";
import type { Host } from "@arthur/core/plugin";
import { type ApiError, type Bot, failure, rest } from "./rest.ts";
import { cut, slices } from "./slices.ts";

// The outbox (spec/roadmap.md, entries 48 and 89): every slice to send is first a file of `<folder>/outbox/`, named so that a
// plain sort is the order it goes in, across processes. Each bot sends its own (AR0905), so one that waits holds no other's: one
// process at a time, holding `<folder>/outbox.lock` (a named bot's `outbox-<name>.lock`), sends them oldest first by
// `POST /channels/{id}/messages`, pinging no one, without a notification in quiet hours; a slice leaves the outbox once Discord
// took it. A failed send is tried once more (after 2 s, a 429 after its retry_after); a slice that still fails, or that the bot's
// token is refused for (401), stops the bot's rest, so the order holds, and goes first next time. Any other refused (4xx) slice is
// set aside in `outbox/refused/` and the next goes. A slice's place is a text channel the bot sees, else the main channel; one
// with a place waits until the gateway has named them: packages/discord/docs/discord.md, "Sending".

const MESSAGE = 2000;
const RETRY_MS = 2000;
// How long a slice waits before `messages.stuck` names it.
const STUCK_MS = 300_000;
// Discord's message flag SUPPRESS_NOTIFICATIONS (1 << 12): no push and no desktop notification, only the badge.
const QUIET = 4096;

type Slice = { readonly bot: string | null; readonly text: string; readonly place?: string };

// A place is a channel's id, a snowflake; any other is not Discord's, and the message goes to the main channel.
export const channelId = (place: unknown) => (typeof place === "string" && /^[1-9]\d{0,19}$/.test(place) ? place : undefined);

// Discord will not take the slice, however often it is sent now: a 4xx, but a 429 (too many requests), which only says to wait.
const refused = ({ code }: ApiError) => code >= 400 && code < 500 && code !== 429;

// One sequence for the whole process, so that two plugins in one process never write one name.
let last = 0;
let count = 0;

// `text` in slices of one message, each a file for `bot`, to `place` (a channel) when given. All or none: a write that fails
// (a full disk) removes the slices written before it and throws, so the caller's fallback sends the text whole, once.
export function enqueue(folder: string, bot: Bot, text: string, place: string | undefined): void {
	const outbox = join(folder, "outbox");
	mkdirSync(outbox, { recursive: true });
	const written: string[] = [];
	for (const part of slices(text, MESSAGE)) {
		last = Math.max(Date.now(), last);
		const name = `${String(last).padStart(15, "0")}-${String(process.pid).padStart(10, "0")}-${String(count++).padStart(12, "0")}.json`;
		const slice: Slice = { bot: bot.name ?? null, text: part, ...(place === undefined ? {} : { place }) };
		written.push(name);
		try {
			writeFileSync(join(outbox, `${name}.tmp`), JSON.stringify(slice));
			renameSync(join(outbox, `${name}.tmp`), join(outbox, name));
		} catch (error) {
			for (const each of written) for (const path of [each, `${each}.tmp`]) rmSync(join(outbox, path), { force: true });
			throw error;
		}
	}
}

// `text` to channel `to` at once, slice by slice, as the outbox sends one, with no file written: a text the outbox cannot take,
// an alert. A send under way ends even at a stop, as the outbox's. A failure rejects, naming the bot and the call; no slice after it goes.
export async function direct(host: Host, bot: Bot, text: string, to: string): Promise<void> {
	for (const part of slices(text, MESSAGE)) {
		await rest(bot, "POST", `/channels/${to}/messages`, { content: part, allowed_mentions: { parse: [] }, flags: host.clock.isQuiet() ? QUIET : 0 }, new AbortController().signal);
	}
}

// The sender of one bot: `flush` sends what the outbox holds of it, after the send under way; `idle` is the last one's end;
// `stuck` its `messages.stuck` line, none while no slice waits over 5 minutes. `mine`: whether a slice that names a bot, null for
// the unnamed one, is its to send. `sees`: whether it sees a text channel, undefined until the gateway named them. `signal` cuts
// every wait short, a call under way excepted.
export function outbox(host: Host, bot: Bot, mine: (name: string | null) => boolean, sees: (channel: string) => boolean | undefined, signal: AbortSignal) {
	const folder = join(host.folder, "outbox");
	// `sending` is the last drain, `scheduled` whether one more waits behind it. Discord's last 429 holds every call until
	// `notBefore`; `said` is the failure said last, `told` whether a refusal was told since a slice last went.
	let [sending, scheduled] = [Promise.resolve(), false];
	let [notBefore, said, told] = [0, "", false];
	// The bot's queued files, oldest first; one that is no slice names no bot.
	const queued = () => readdirSync(folder).filter((name) => name.endsWith(".json")).sort().map((name) => ({ name, slice: read(join(folder, name)) })).filter(({ slice }) => mine(slice?.bot ?? null));
	const pause = (ms: number) => (ms <= 0 ? Promise.resolve(true) : sleep(ms, true, { signal }).catch(() => false));

	// One send and one retry; undefined once Discord took it, else the last failure.
	const attempt = async ({ text, place }: Slice): Promise<ApiError | undefined> => {
		const to = place !== undefined && sees(place) === true ? place : bot.channel;
		let error: ApiError | undefined;
		for (let tries = 0; tries < 2; tries++) {
			if (tries === 1 && !(await pause(error?.code === 429 ? 0 : RETRY_MS))) break;
			if (!(await pause(notBefore - Date.now()))) break;
			try {
				// A send under way ends, a stop or not: one Discord took then retried at the next start would come twice.
				await rest(bot, "POST", `/channels/${to}/messages`, { content: text, allowed_mentions: { parse: [] }, flags: host.clock.isQuiet() ? QUIET : 0 }, new AbortController().signal);
				return undefined;
			} catch (thrown) {
				error = thrown as ApiError;
				if (error.code === 429) notBefore = Date.now() + (error.retryAfter > 0 ? error.retryAfter * 1000 : RETRY_MS);
				if (refused(error)) return error;
			}
		}
		return error ?? failure(bot, "POST /channels/{id}/messages", 0, "stopped before the send ended");
	};

	// Moves the slice to `refused/` with one line on stderr; `why` is told in a notice when none was since a slice last went.
	const setAside = (name: string, why: string, text?: string) => {
		const aside = join(folder, "refused", name);
		mkdirSync(join(folder, "refused"), { recursive: true });
		renameSync(join(folder, name), aside);
		console.error(`${why}; the slice is set aside in ${aside}`);
		if (text === undefined || told) return;
		told = true;
		host.events.emit("notice", { text: cut(`${why}; this slice was set aside in ${aside}:\n${text}`, MESSAGE, `\n… cut; whole in ${aside}`) });
	};

	// Whether the slice left the outbox; false when it waits.
	const deliver = async (name: string, slice: Slice | undefined) => {
		if (slice === undefined) {
			setAside(name, `discord: ${join(folder, name)} is not a slice { bot, text, place? }`);
			return true;
		}
		// A slice to a channel waits, silently, until the gateway named the server's channels, so it never goes to the main one by mistake.
		if (slice.place !== undefined && sees(slice.place) === undefined) return false;
		const error = await attempt(slice);
		if (error === undefined) {
			rmSync(join(folder, name));
			[said, told] = ["", false];
		} else if (refused(error) && error.code !== 401) setAside(name, error.message, slice.text);
		else {
			if (said !== error.message && !signal.aborted) console.error(`${error.message}; the slice waits in ${folder} and goes first next time`);
			said = error.message;
			return false;
		}
		return true;
	};

	// Under the lock, in order until one waits; a live holder in another process sends ours too, since it lists the outbox again before it lets go.
	const drain = async () => {
		while (queued().length > 0) {
			const lock = takeLock(`${folder}${bot.name === undefined ? "" : `-${bot.name}`}.lock`);
			if (!("release" in lock)) return;
			try {
				for (const { name, slice } of queued()) if (!(await deliver(name, slice))) return;
			} finally {
				lock.release();
			}
		}
	};

	return {
		flush() {
			if (scheduled) return;
			scheduled = true;
			sending = sending
				.then(() => {
					scheduled = false;
					mkdirSync(folder, { recursive: true });
					return drain();
				})
				.catch((error: Error) => console.error(`discord: the outbox ${folder}: ${error.message}`));
		},
		idle: () => sending,
		stuck() {
			const waiting = existsSync(folder) ? queued() : [];
			const since = Number(waiting[0]?.name.split("-")[0]);
			if (waiting.length === 0 || host.clock.now().getTime() - since <= STUCK_MS) return [];
			const cause = said === "" ? "" : `, cause: ${said}`;
			return [`${waiting.length} Discord ${waiting.length === 1 ? "message" : "messages"} not sent since ${host.clock.local(new Date(since)).time}${cause}`];
		},
	};
}

// A slice as `enqueue` wrote it, else undefined: a file that does not parse, or was edited into another shape.
function read(path: string): Slice | undefined {
	try {
		const { bot = null, text, place } = JSON.parse(readFileSync(path, "utf8")) as Readonly<Record<string, unknown>>;
		if ((bot === null || typeof bot === "string") && typeof text === "string" && text.trim() !== "" && (place === undefined || channelId(place) !== undefined)) return { bot, text, ...(place === undefined ? {} : { place: String(place) }) };
	} catch {}
	return undefined;
}
