import { join, resolve } from "node:path";
import { describe } from "@arthur/core";
import type { Claim, Part } from "@arthur/core/parts";
import type { Plugin } from "@arthur/core/plugin";
import { type Ask, type Transcript, transcriber } from "./transcribe.ts";
import { transcribeCommand } from "./transcribe-command.ts";
import { checkOptions, language, type ListenOptions, listenOptions } from "./listen-options.ts";
import { requirements } from "./listen-tools.ts";

// The listen plugin (spec/roadmap.md, entry 81; AR0550, renamed from voice in AR0554): every `voice` and `audio` part from
// any channel reaches the coordinator as its text, transcribed on this server by whisper.cpp; `listen.transcribe` and
// `arthur transcribe` do the same for any file, through the same queue. docs/listen.md.

// `listen.transcribe`'s second argument, from another plugin, as asked; refused naming what is wrong with it (AR0816).
function checkAsk(ask: unknown): Ask {
	const refuse = (problem: string) => new Error(`listen.transcribe: ${problem}`);
	if (typeof ask !== "object" || ask === null || Array.isArray(ask)) throw refuse(`expected { words?, language? } as the second argument, got ${describe(ask)}`);
	const { words, language: spoken, ...rest } = ask as Record<string, unknown>;
	if (Object.keys(rest).length > 0) throw refuse(`unknown key ${Object.keys(rest)[0]} in the second argument; keys: words, language`);
	if (words !== undefined && typeof words !== "boolean") throw refuse(`words: expected true or false, got ${describe(words)}`);
	const expected = spoken === undefined ? undefined : language(spoken);
	if (expected !== undefined) throw refuse(`language: expected ${expected}, got ${describe(spoken)}`);
	return ask;
}

export function listen(options: { readonly enabled?: boolean } & Partial<ListenOptions> = {}): Plugin {
	return {
		name: "listen",
		module: import.meta.url,
		options,
		check: checkOptions,
		doctor: (given, core) => requirements(listenOptions(given), join(core.home, "listen")),
		setup(host) {
			const loaded = listenOptions(host.options);
			const transcribe = transcriber(host, loaded);
			host.provide("message.part", (part: Part): Promise<Claim> | undefined => {
				if ((part.kind !== "voice" && part.kind !== "audio") || part.path === undefined) return undefined;
				const { kind, path } = part;
				return transcribe(path, part.seconds).then((done): Claim => {
					if ("text" in done) return { text: done.text === "" ? `[${kind}: no speech] (${path})` : `[${kind} ${done.seconds} s] ${done.text} (${path})` };
					const text = `[${kind}${done.seconds === undefined ? "" : ` ${done.seconds} s`}: not transcribed: ${done.why}] (${path})`;
					return done.over ? { text, reply: `${kind === "voice" ? "voice note" : "audio"} of ${done.seconds} s is over maxSeconds ${loaded.maxSeconds}; not transcribed` } : { text };
				});
			});
			// Any file by its path, for the coordinator and other plugins: its transcript, or an error saying why there is none.
			host.provide("listen.transcribe", async (path: unknown, ask: unknown = {}): Promise<Transcript> => {
				if (typeof path !== "string" || path.trim() === "") throw new Error(`listen.transcribe: expected a file's path, got ${JSON.stringify(path)}`);
				const done = await transcribe(resolve(path), undefined, checkAsk(ask));
				if ("text" in done) return done;
				throw new Error(done.over ? `${path}: audio of ${done.seconds} s is over maxSeconds ${loaded.maxSeconds}; not transcribed` : `${path}: not transcribed: ${done.why}`);
			});
			host.commands.register(transcribeCommand(host));
		},
	};
}
