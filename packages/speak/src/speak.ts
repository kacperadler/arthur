import { join } from "node:path";
import { describe } from "@arthur/core";
import type { Plugin } from "@arthur/core/plugin";
import { sayCommand } from "./say-command.ts";
import { speaker } from "./say.ts";
import { type Engine, checkOptions, type GivenOptions, type Language, speakOptions } from "./speak-options.ts";
import { requirements } from "./speak-tools.ts";

// The speak plugin (AR0553), the listen plugin's reverse: `speak.say` speaks a text on this server with Piper, or Chatterbox
// when asked, into an OGG/Opus voice note in `.arthur/speak/`, which orchestration sends back for a reply to the owner's voice
// note; `arthur say` does the same from the shell, with Piper. docs/speak.md.

// `speak.say`'s second argument, from another plugin: `{ language?, engine? }`, pl or en in place of the text's guessed one
// (AR0826), piper (the default) or chatterbox (AR0838).
function checkAsk(ask: unknown): { readonly language: Language | undefined; readonly engine: Engine | undefined } {
	const refuse = (problem: string) => new Error(`speak.say: ${problem}`);
	if (typeof ask !== "object" || ask === null || Array.isArray(ask)) throw refuse(`expected { language?, engine? } as the second argument, got ${describe(ask)}`);
	const { language, engine, ...rest } = ask as Record<string, unknown>;
	if (Object.keys(rest).length > 0) throw refuse(`unknown key ${Object.keys(rest)[0]} in the second argument; keys: language, engine`);
	if (language !== undefined && language !== "pl" && language !== "en") throw refuse(`language: expected pl or en, got ${describe(language)}`);
	if (engine !== undefined && engine !== "piper" && engine !== "chatterbox") throw refuse(`engine: expected piper or chatterbox, got ${describe(engine)}`);
	return { language, engine };
}

export function speak(options: { readonly enabled?: boolean } & GivenOptions = {}): Plugin {
	return {
		name: "speak",
		module: import.meta.url,
		options,
		check: checkOptions,
		doctor: (given, core) => requirements(speakOptions(given), join(core.home, "speak")),
		setup(host) {
			const say = speaker(host, speakOptions(host.options));
			host.provide("speak.say", async (text: unknown, ask: unknown = {}): Promise<string> => {
				if (typeof text !== "string") throw new Error(`speak.say: expected a text, got ${JSON.stringify(text)}`);
				return say(text, checkAsk(ask));
			});
			host.commands.register(sayCommand(host));
		},
	};
}
