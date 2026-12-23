import { describe } from "@arthur/core";
import type { Check, OptionTable, Tool } from "@arthur/core/option-table";
import type { OptionProblem, Options, Plugin } from "@arthur/core/plugin";
import { reelCommand } from "./reel-command.ts";
import { requirements } from "./reel-tools.ts";

// The reels-editor plugin (AR0815's plan; AR0817 to AR0820 its T2 to T5): short vertical videos from a script, made on this
// server with ffmpeg. `arthur reel` keeps each reel's spec, checked whole, with copies of its media in `.arthur/reels-editor/<name>/`,
// makes its voice, its key-frame sheet and, for the sheet's key, its film; `arthur doctor` checks its tools. docs/reels-editor.md.

export type ReelOptions = { readonly font: string; readonly maxSeconds: number; readonly timeoutSeconds: number; readonly engine: "piper" | "chatterbox" };

// Its options file too (`./options`), which `arthur setup` reads: what it is in one line, the tools it runs, its options.
export const summary = "short vertical videos from a script, made on this server with ffmpeg; arthur reel keeps each reel's spec and media";

export const tools: readonly Tool[] = [{ name: "ffmpeg", version: ["ffmpeg", "-version"] }];

export const DEFAULTS: ReelOptions = { font: "Montserrat", maxSeconds: 90, timeoutSeconds: 600, engine: "piper" };

const whole: Check = (value) => (Number.isInteger(value) && (value as number) >= 1 ? undefined : "a positive whole number");
// A family name as `fc-list : family` prints it, with nothing a subtitle style or a shell could read as syntax.
const family: Check = (value) => (typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(value) ? undefined : "a font family of letters, digits, spaces and dashes, such as Montserrat");
const engine: Check = (value) => (value === "piper" || value === "chatterbox" ? undefined : "piper or chatterbox");

export const table: OptionTable = {
	font: { about: "The font family of the captions and titles, as fc-list : family names it", default: DEFAULTS.font, check: family },
	maxSeconds: { about: "The longest reel, in seconds: the scenes' given seconds may not add up to more, nor its voice at its speed last longer", default: String(DEFAULTS.maxSeconds), check: whole },
	timeoutSeconds: { about: "Seconds ffprobe or ffmpeg may run on one step of a reel before it is killed", default: String(DEFAULTS.timeoutSeconds), check: whole },
	engine: { about: "Who says a reel's voice from text: piper, or chatterbox, speak's second engine, about 10 times slower than real time", default: DEFAULTS.engine, check: engine },
};

export function checkOptions(options: Options): OptionProblem[] {
	return Object.entries(options).flatMap(([key, value]) => {
		const option = Object.hasOwn(table, key) ? table[key] : undefined;
		if (option === undefined || !("check" in option)) return [{ path: key, problem: `unknown option; options: ${Object.keys(table).join(", ")}` }];
		const expected = value === undefined ? undefined : option.check(value);
		return expected === undefined ? [] : [{ path: key, problem: `expected ${expected}, got ${describe(value)}` }];
	});
}

// The options as given, each one left out at its default; only after `checkOptions` found no problem.
export const reelOptions = (options: Options): ReelOptions => ({ ...DEFAULTS, ...Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) });

export function reelsEditor(options: { readonly enabled?: boolean } & Partial<ReelOptions> = {}): Plugin {
	return {
		name: "reels-editor",
		module: import.meta.url,
		options,
		check: checkOptions,
		doctor: (given) => requirements(reelOptions(given)),
		setup(host) {
			host.commands.register(reelCommand(host, reelOptions(host.options)));
		},
	};
}
