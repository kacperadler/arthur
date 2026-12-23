import { totalmem } from "node:os";
import { describe, memoryBytes } from "@arthur/core";
import type { Check, OptionTable, Tool, ValueOption } from "@arthur/core/option-table";
import type { OptionProblem, Options } from "@arthur/core/plugin";

// The speak plugin's options file (AR0553), checked before any setup by walking `table`: docs/speak.md.

// `voices` by language: the languages `languageOf` tells apart.
export type Language = "pl" | "en";
export type Engine = "piper" | "chatterbox";
// Chatterbox (AR0838), off while left out: its venv's python, the clip whose voice it speaks, and the caps on one text.
export type Chatterbox = { readonly python: string; readonly reference: string; readonly cpu: number; readonly memory: string; readonly timeoutSeconds: number };
export type SpeakOptions = { readonly voices: Readonly<Partial<Record<Language, string>>>; readonly maxChars: number; readonly timeoutSeconds: number; readonly chatterbox?: Chatterbox };
// The options as the config gives them.
export type GivenOptions = Partial<Omit<SpeakOptions, "chatterbox">> & { readonly chatterbox?: Pick<Chatterbox, "python" | "reference"> & Partial<Chatterbox> };

export const summary = "the coordinator's reply to a voice note spoken on this server by Piper into a voice note, and any text by Chatterbox when asked, never in the cloud";

// piper prints no version of its own; the doctor checks it is on PATH.
export const tools: readonly Tool[] = [{ name: "ffmpeg", version: ["ffmpeg", "-version"] }];

export const DEFAULTS: SpeakOptions = { voices: { pl: "pl_PL-gosia-medium", en: "en_US-lessac-medium" }, maxChars: 1500, timeoutSeconds: 120 };
const CHATTERBOX_DEFAULTS = { cpu: 4, memory: "8G", timeoutSeconds: 1800 };

const whole: Check = (value) => (Number.isInteger(value) && (value as number) >= 1 ? undefined : "a positive whole number");
const voices: Check = (value) => {
	const entries = typeof value === "object" && value !== null && !Array.isArray(value) ? Object.entries(value) : [];
	const named = ([language, name]: [string, unknown]) =>
		(language === "pl" || language === "en") && typeof name === "string" && (/^\/.*\.onnx$/.test(name) || (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) && !name.endsWith(".onnx")));
	return entries.length > 0 && entries.every(named) ? undefined : "a record of pl, en or both, each a Piper voice name such as pl_PL-gosia-medium or the absolute path of a .onnx file";
};
const absolute: Check = (value) => (typeof value === "string" && value.startsWith("/") ? undefined : "an absolute path");
const memory: Check = (value) => (typeof value === "string" && memoryBytes(value, totalmem()) !== undefined ? undefined : 'systemd MemoryMax syntax such as "8G", "25%" or "infinity"');

// An option of `chatterbox` without a default must be given.
const CHATTERBOX: Readonly<Record<keyof Chatterbox, ValueOption>> = {
	python: { about: "The absolute path of the python of the venv Chatterbox is installed in", check: absolute },
	reference: { about: "The absolute path of the clip whose voice Chatterbox speaks with", check: absolute },
	cpu: { about: "The cores Chatterbox may use on one text", default: String(CHATTERBOX_DEFAULTS.cpu), check: whole },
	memory: { about: "The memory Chatterbox may use on one text, as systemd's MemoryMax, without swap", default: `"${CHATTERBOX_DEFAULTS.memory}"`, check: memory },
	timeoutSeconds: { about: "Seconds Chatterbox may run on one text before it is killed", default: String(CHATTERBOX_DEFAULTS.timeoutSeconds), check: whole },
};

export const table: OptionTable = {
	voices: { about: "The Piper voice of each language, pl and en: a name, the file .arthur/speak/voices/<name>.onnx, or the absolute path of a .onnx file", default: `{ pl: "${DEFAULTS.voices.pl}", en: "${DEFAULTS.voices.en}" }`, check: voices },
	maxChars: { about: "The longest reply spoken, in characters; a longer one goes as text alone", default: String(DEFAULTS.maxChars), check: whole },
	timeoutSeconds: { about: "Seconds piper or ffmpeg may run on one text before it is killed and the text goes alone", default: String(DEFAULTS.timeoutSeconds), check: whole },
	chatterbox: { about: "Chatterbox, a second engine a caller picks per call, installed by hand", default: "off", fields: CHATTERBOX },
};

const checked = (value: unknown, option: ValueOption, path: string): OptionProblem[] => {
	const expected = option.check(value);
	return expected === undefined ? [] : [{ path, problem: `expected ${expected}, got ${describe(value)}` }];
};

function chatterboxProblems(value: unknown): OptionProblem[] {
	const keys = Object.keys(CHATTERBOX).join(", ");
	if (typeof value !== "object" || value === null || Array.isArray(value)) return [{ path: "chatterbox", problem: `expected an object with ${keys}, got ${describe(value)}` }];
	const options = value as Readonly<Record<string, unknown>>;
	const unknown = Object.keys(options)
		.filter((key) => !Object.hasOwn(CHATTERBOX, key))
		.map((key) => ({ path: `chatterbox.${key}`, problem: `unknown key; keys: ${keys}` }));
	const wrong = Object.entries(CHATTERBOX).flatMap(([key, option]) => (options[key] === undefined && option.default !== undefined ? [] : checked(options[key], option, `chatterbox.${key}`)));
	return [...unknown, ...wrong];
}

export function checkOptions(options: Options): OptionProblem[] {
	return Object.entries(options).flatMap(([key, value]) => {
		const option = Object.hasOwn(table, key) ? table[key] : undefined;
		if (option === undefined) return [{ path: key, problem: `unknown option; options: ${Object.keys(table).join(", ")}` }];
		if (value === undefined) return [];
		return "fields" in option ? chatterboxProblems(value) : checked(value, option, key);
	});
}

const given = (options: object) => Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));

// The options as given, each one left out at its default (`voices` given replaces the default whole); only after `checkOptions` found no problem.
export function speakOptions(options: Options): SpeakOptions {
	const merged = { ...DEFAULTS, ...given(options) } as SpeakOptions;
	// `?? {}`: `arthur doctor` reads even options the load refuses, a `chatterbox: null` too.
	return merged.chatterbox === undefined ? merged : { ...merged, chatterbox: { ...CHATTERBOX_DEFAULTS, ...given(merged.chatterbox ?? {}) } as Chatterbox };
}
