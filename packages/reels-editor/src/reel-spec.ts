import { createHash } from "node:crypto";
import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { extname, isAbsolute, join } from "node:path";
import { describe } from "@arthur/core";
import type { Host } from "@arthur/core/plugin";

// A reel's spec (AR0817; AR0815's plan, "The spec"): JSON an agent writes, so a trust boundary, checked whole before anything
// runs. Kept as `spec.json` in the reel's folder, its media paths replaced by the names of their copies beside it.

export type Scene = { readonly picture?: string; readonly clip?: string; readonly seconds?: number; readonly title?: string };
export type Spec = {
	readonly voice: { readonly text?: string; readonly file?: string };
	readonly language: "pl" | "en";
	readonly speed: number;
	readonly scenes: readonly Scene[];
	readonly captions: "fill" | "none";
	readonly accent: string;
	readonly music?: string;
};
// A media path's problem, undefined when it is fine.
export type Where = (path: string) => string | undefined;

const KEYS = ["voice", "language", "speed", "scenes", "captions", "accent", "music"];
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;
// A copy's name: 12 hex characters of sha256 over its bytes, and the extension of the file it was copied from.
export const COPY = /^[0-9a-f]{12}(\.[a-z0-9]{1,10})?$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const unknownKeys = (at: string, value: Record<string, unknown>, keys: readonly string[]) =>
	Object.keys(value).filter((key) => !keys.includes(key)).map((key) => `${at}${key}: unknown key; keys: ${keys.join(", ")}`);
const text = (at: string, value: unknown, oneLine: boolean) =>
	typeof value === "string" && value.trim() !== "" && !(oneLine && CONTROL.test(value)) ? [] : [`${at}: expected ${oneLine ? "one line of text" : "a text that is not blank"}, got ${describe(value)}`];
const path = (at: string, value: unknown, where: Where) => {
	const why = typeof value === "string" ? where(value) : `expected an absolute path, got ${describe(value)}`;
	return why === undefined ? [] : [`${at}: ${why}`];
};
const oneOf = (at: string, value: unknown, allowed: readonly unknown[], expected: string) => (allowed.includes(value) ? [] : [`${at}: expected ${expected}, got ${describe(value)}`]);

export const isFile = (file: string): boolean => {
	try {
		return statSync(file).isFile();
	} catch {
		return false;
	}
};

// A path the spec names: absolute, and a file there.
export const given: Where = (file) => (!isAbsolute(file) ? `${JSON.stringify(file)} is not an absolute path` : isFile(file) ? undefined : `no file ${file}`);

function voiceProblems(voice: unknown, where: Where): string[] {
	if (!isRecord(voice)) return [`voice: expected { text } or { file, text? }, got ${describe(voice)}`];
	if (voice.text === undefined && voice.file === undefined) return ["voice: no text and no file: { text } is spoken by the speak plugin, { file } is a recording"];
	return [
		...unknownKeys("voice.", voice, ["text", "file"]),
		...(voice.text === undefined ? [] : text("voice.text", voice.text, false)),
		...(voice.file === undefined ? [] : path("voice.file", voice.file, where)),
	];
}

function sceneProblems(scene: unknown, at: string, where: Where): string[] {
	if (!isRecord(scene)) return [`${at}: expected { picture | clip, seconds?, title? }, got ${describe(scene)}`];
	const shown = ["picture", "clip"].filter((key) => scene[key] !== undefined);
	return [
		...unknownKeys(`${at}.`, scene, ["picture", "clip", "seconds", "title"]),
		...(shown.length === 1 ? path(`${at}.${shown[0]}`, scene[shown[0] ?? ""], where) : [`${at}: expected one of picture or clip, got ${shown.length === 0 ? "neither" : "both"}`]),
		...(scene.seconds === undefined || (typeof scene.seconds === "number" && Number.isFinite(scene.seconds) && scene.seconds > 0) ? [] : [`${at}.seconds: expected seconds over 0, got ${describe(scene.seconds)}`]),
		...(scene.title === undefined ? [] : text(`${at}.title`, scene.title, true)),
	];
}

// Every problem of the spec, each `<key path>: <why>`; none when it is a Spec whose given seconds add up to `maxSeconds` at most.
export function specProblems(spec: unknown, maxSeconds: number, where: Where): string[] {
	if (!isRecord(spec)) return [`expected an object { voice, language, speed, scenes, captions, accent, music? }, got ${describe(spec)}`];
	const { voice, language, speed, scenes, captions, accent, music } = spec;
	const counted = Array.isArray(scenes) && scenes.length >= 1 && scenes.length <= 20;
	const seconds = counted ? scenes.reduce((sum: number, scene) => sum + (isRecord(scene) && typeof scene.seconds === "number" ? scene.seconds : 0), 0) : 0;
	return [
		...voiceProblems(voice, where),
		...oneOf("language", language, ["pl", "en"], "pl or en"),
		...(typeof speed === "number" && speed >= 0.5 && speed <= 2 ? [] : [`speed: expected a number from 0.5 to 2, got ${describe(speed)}`]),
		...(counted ? scenes.flatMap((scene, index) => sceneProblems(scene, `scenes[${index}]`, where)) : [`scenes: expected a list of 1 to 20 scenes, got ${Array.isArray(scenes) ? `${scenes.length}` : describe(scenes)}`]),
		...(seconds > maxSeconds ? [`scenes: their seconds add up to ${seconds}, over maxSeconds ${maxSeconds}`] : []),
		...oneOf("captions", captions, ["fill", "none"], "fill or none"),
		...(typeof accent === "string" && /^#[0-9A-Fa-f]{6}$/.test(accent) ? [] : [`accent: expected a colour #RRGGBB, got ${describe(accent)}`]),
		...(music === undefined ? [] : path("music", music, where)),
		...unknownKeys("", spec, KEYS),
	];
}

// Each media path of the spec with the stream ffprobe must find in it.
export function mediaOf(spec: Spec): { readonly path: string; readonly need: "audio" | "video" }[] {
	const scenes = spec.scenes.map((scene) => ({ path: scene.picture ?? scene.clip ?? "", need: "video" as const }));
	return [...(spec.voice.file === undefined ? [] : [{ path: spec.voice.file, need: "audio" as const }]), ...scenes, ...(spec.music === undefined ? [] : [{ path: spec.music, need: "audio" as const }])];
}

// The spec with each media path replaced by `to` of it.
export function mapMedia(spec: Spec, to: (path: string) => string): Spec {
	const scenes = spec.scenes.map((scene) => (scene.picture !== undefined ? { ...scene, picture: to(scene.picture) } : { ...scene, clip: to(scene.clip ?? "") }));
	const voice = spec.voice.file === undefined ? spec.voice : { ...spec.voice, file: to(spec.voice.file) };
	return { ...spec, voice, scenes, ...(spec.music === undefined ? {} : { music: to(spec.music) }) };
}

// Why ffprobe refuses the copy `temporary` of `path`, made for it, or undefined when it holds a `need` stream.
export async function probe(host: Pick<Host, "jobs">, path: string, temporary: string, need: "audio" | "video", limit: number): Promise<string | undefined> {
	const ran = await host.jobs.run("local", ["nice", "-n", "10", "ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "json", temporary], limit);
	if (ran.code !== 0) return `${path}: ffprobe: ${(ran.stderr.trim().split("\n").at(-1)?.trim() || `exited with code ${ran.code ?? "on a signal"}`).replaceAll(temporary, path)}`;
	// ffprobe's JSON as it prints it for `-show_entries stream=codec_type`; anything it fails to parse throws, refusing the spec.
	const probed: { readonly streams?: readonly { readonly codec_type?: string }[] } = JSON.parse(ran.stdout);
	return probed.streams?.some((stream) => stream.codec_type === need) ? undefined : `${path}: ffprobe finds no ${need} stream in it`;
}

// The checked copy `temporary` renamed to its own name (COPY) in `folder`; the name is returned.
export function keepCopy(folder: string, path: string, temporary: string): string {
	const extension = extname(path).toLowerCase();
	const name = `${createHash("sha256").update(readFileSync(temporary)).digest("hex").slice(0, 12)}${/^\.[a-z0-9]{1,10}$/.test(extension) ? extension : ""}`;
	renameSync(temporary, join(folder, name));
	return name;
}

// The key a sheet prints and a render takes: 12 hex characters of sha256 over the sha256 of each file the film is made from, in
// order: spec.json, each media copy (spec.json names it by its hash, but a copy edited in place is caught too), voice.wav, words.json.
export function reelKey(folder: string, spec: Spec): string {
	const key = createHash("sha256");
	for (const file of ["spec.json", ...mediaOf(spec).map((each) => each.path), "voice.wav", "words.json"]) key.update(createHash("sha256").update(readFileSync(join(folder, file))).digest());
	return key.digest("hex").slice(0, 12);
}

export function writeSpec(folder: string, spec: Spec): void {
	const temporary = join(folder, `.spec.json.${process.pid}`);
	writeFileSync(temporary, `${JSON.stringify(spec, null, "\t")}\n`);
	renameSync(temporary, join(folder, "spec.json"));
}

// The reel's spec as `arthur reel spec` wrote it; anything else (a hand edit, a copy gone) is one line naming the file.
export function readSpec(folder: string, name: string): Spec {
	const file = join(folder, "spec.json");
	let problems: string[];
	let spec: unknown;
	try {
		spec = JSON.parse(readFileSync(file, "utf8"));
		problems = specProblems(spec, Infinity, (copy) => (COPY.test(copy) && isFile(join(folder, copy)) ? undefined : `${JSON.stringify(copy)} is not a copy in the reel's folder`));
	} catch (error) {
		problems = [(error as Error).message.split("\n")[0] ?? ""];
	}
	if (problems.length > 0) throw new Error(`reel ${name} is broken: ${file} is not what arthur reel spec wrote (${problems[0]}); run arthur reel spec ${name} <file> again, or arthur reel drop ${name}`);
	return spec as Spec;
}
