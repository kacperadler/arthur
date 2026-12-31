import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Bot, record } from "./rest.ts";

// The last message heard in each channel, by bot, in `<folder>/seen.json`, shared by the bots of a process (AR0905): what one bot
// heard no other hears again, across a restart too. `last` is the newest id heard in a channel, "0" for none; `take` whether the
// caller may hear a message: not heard yet, nor in a bot's hands (a download, a wait for the event log); `keep` marks it as heard.
export type Seen = { last(channel: string): string; take(channel: string, id: string): boolean; keep(bot: Bot, channel: string, id: string): void };

export const after = (id: unknown, than: string) => typeof id === "string" && /^\d{1,20}$/.test(id) && BigInt(id) > BigInt(than);

export function seenMarks(folder: string): Seen {
	const file = join(folder, "seen.json");
	// A broken or hand-edited file counts as empty, and is written whole again at the next message.
	let marks: Readonly<Record<string, unknown>> = {};
	try {
		marks = record(JSON.parse(readFileSync(file, "utf8")));
	} catch {}
	const taken = new Set<string>();
	const last = (channel: string) => Object.values(marks).map((each) => record(each)[channel]).reduce<string>((newest, id) => (after(id, newest) ? (id as string) : newest), "0");
	return {
		last,
		take: (channel, id) => !taken.has(id) && after(id, last(channel)) && taken.add(id).has(id),
		// Never back: a message the log took late must not unmark a later one, which a restart would then hear again. A write that
		// fails is one line; the message still counts as heard in this process.
		keep(bot, channel, id) {
			taken.delete(id);
			if (!after(id, last(channel))) return;
			marks = { ...marks, [bot.name ?? ""]: { ...record(marks[bot.name ?? ""]), [channel]: id } };
			try {
				writeFileSync(`${file}.tmp`, JSON.stringify(marks));
				renameSync(`${file}.tmp`, file);
			} catch (error) {
				console.error(`discord bot ${bot.label}: message ${id} is not kept as heard in ${file}: ${(error as Error).message}; a restart may read it again`);
			}
		},
	};
}
