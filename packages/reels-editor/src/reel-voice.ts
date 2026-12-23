import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { readSpec, type Spec } from "./reel-spec.ts";
import type { ReelOptions } from "./reels-editor.ts";

// `arthur reel voice <name>` (AR0818, T3 of AR0815's plan): the reel's voice, said by the speak plugin's `speak.say` or the
// spec's recording, set to its speed by ffmpeg's `atempo` into `voice.wav`; its words timed by the listen plugin's
// `listen.transcribe`, the script's own words kept, each with the time of the word heard for it. docs/commands/reel.md.

export type Word = { readonly word: string; readonly start: number; readonly end: number };
export type Heard = { readonly start: number; readonly end: number; readonly text: string };
type Made = { readonly voice: string; readonly seconds: number; readonly words: readonly Word[] };
type Voices = Pick<Host, "folder" | "jobs" | "collect">;

// What makes the voice: what it says or plays, its language, its speed and, for a voice from text, Chatterbox when it says it;
// Piper adds nothing. `words.json` keeps it, so a voice made from another voice part is never taken for the reel's.
export const voicePart = (spec: Spec | undefined, engine: ReelOptions["engine"]) =>
	spec === undefined ? "" : JSON.stringify([spec.voice.text, spec.voice.file, spec.language, spec.speed, ...(engine === "chatterbox" && spec.voice.file === undefined ? [engine] : [])]);

// A word as alignment compares it: lower case, letters and digits only.
const normal = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const ms = (seconds: number) => Math.round(seconds * 1000) / 1000;
const hundredth = (seconds: number) => Math.round(seconds * 100) / 100;

// Character edits from `a` to `b` over the longer one's length: 0 the same word, 1 nothing alike.
export function distance(a: string, b: string): number {
	if (a === b) return 0;
	let row = [0, ...b.split("").map((_, j) => j + 1)];
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) next[j] = Math.min((row[j] as number) + 1, (next[j - 1] as number) + 1, (row[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
		row = next;
	}
	return (row[b.length] as number) / Math.max(a.length, b.length);
}

// Script words and heard words taken together at each step: one for one, two script words heard as one ("upward" for "up
// word"), one heard as two, a script word heard as none, a heard word in no script (a filler). The last two cost 1; a pair
// twice its distance, so words nothing alike cost what a dropped word and a filler do; joining two words 1 more, so it wins
// over dropping one of them only when the joined words are nearer the heard ones than the other word alone.
const MOVES = [[1, 1], [2, 1], [1, 2], [1, 0], [0, 1]] as const;

// The script's words, each timed by the heard word or words the fewest edits away; a script word heard as none shares the time
// between its neighbours evenly, the voice's start and its end `seconds` at the edges.
export function align(script: string, heard: readonly Heard[], seconds: number): Word[] {
	const said = script.split(/\s+/).filter((word) => word !== "");
	const [s, h] = [said.map(normal), heard.map((each) => normal(each.text))];
	// least[i][j]: the least cost of the first i script words against the first j heard ones; by[i][j], the move that got it.
	const least: number[][] = [];
	const by: (readonly [number, number] | undefined)[][] = [];
	for (let i = 0; i <= s.length; i++) {
		const [costs, moves]: [number[], (readonly [number, number] | undefined)[]] = [[], []];
		for (let j = 0; j <= h.length; j++) {
			let best: { readonly cost: number; readonly move?: readonly [number, number] } = { cost: i + j === 0 ? 0 : Infinity };
			for (const [di, dj] of MOVES) {
				if (di > i || dj > j) continue;
				const step = di === 0 || dj === 0 ? 1 : 2 * distance(s.slice(i - di, i).join(""), h.slice(j - dj, j).join("")) + (di + dj > 2 ? 1 : 0);
				const cost = ((di === 0 ? costs : least[i - di])?.[j - dj] as number) + step;
				if (cost < best.cost) best = { cost, move: [di, dj] };
			}
			costs.push(best.cost);
			moves.push(best.move);
		}
		least.push(costs);
		by.push(moves);
	}
	const times: ({ readonly start: number; readonly end: number } | undefined)[] = said.map(() => undefined);
	for (let i = s.length, j = h.length; i + j > 0; ) {
		const [di, dj] = by[i]?.[j] as readonly [number, number];
		// A filler (no script word) is timed by nothing; a dropped word (no heard word) is timed below.
		if (dj > 0) {
			const [start, end] = [(heard[j - dj] as Heard).start, (heard[j - 1] as Heard).end];
			// Script words heard as one word share its time by their letters.
			const letters = s.slice(i - di, i).map((word) => Math.max(1, word.length));
			const total = letters.reduce((sum, each) => sum + each, 0);
			let at = start;
			letters.forEach((each, k) => {
				const until = at + ((end - start) * each) / total;
				times[i - di + k] = { start: at, end: until };
				at = until;
			});
		}
		[i, j] = [i - di, j - dj];
	}
	return said.map((word, i) => {
		const time = times[i];
		if (time !== undefined) return { word, start: ms(time.start), end: ms(time.end) };
		let [first, last] = [i, i];
		while (first > 0 && times[first - 1] === undefined) first--;
		while (last < said.length - 1 && times[last + 1] === undefined) last++;
		const from = times[first - 1]?.end ?? 0;
		const share = (Math.max(from, times[last + 1]?.start ?? seconds) - from) / (last - first + 1);
		return { word, start: ms(from + share * (i - first)), end: ms(from + share * (i - first + 1)) };
	});
}

// What the one plugin providing `name` answers; its refusal named after `name`, none answering is `off`.
async function ask<T>(host: Voices, name: string, off: string, ...args: readonly unknown[]): Promise<T> {
	try {
		const [answer] = host.collect<Promise<T>>(name, ...args);
		if (answer !== undefined) return await answer;
	} catch (error) {
		throw new Error(`${name}: ${(error as Error).message}`);
	}
	throw new Error(off);
}

// `words.json` as `make` wrote it for this voice part, within `maxSeconds`; undefined for anything else, which is made again.
export function current(file: string, part: string, maxSeconds: number): Made | undefined {
	try {
		const made = JSON.parse(readFileSync(file, "utf8"));
		const word = (each: Word | null) => typeof each?.word === "string" && typeof each.start === "number" && typeof each.end === "number";
		if (made?.voice === part && typeof made.seconds === "number" && made.seconds <= maxSeconds && Array.isArray(made.words) && made.words.every(word)) return made;
	} catch {
		// No words.json, or not JSON: made again.
	}
}

async function make(host: Voices, options: ReelOptions, folder: string, spec: Spec): Promise<Made> {
	const [voice, words, temporary] = [join(folder, "voice.wav"), join(folder, "words.json"), join(folder, `.voice.${process.pid}.wav`)];
	// words.json goes first: a voice.wav without it is never the reel's voice, and a failure below removes voice.wav too.
	rmSync(words, { force: true });
	const run = async (about: string, argv: readonly string[]) => {
		const ran = await host.jobs.run("local", ["nice", "-n", "10", ...argv], options.timeoutSeconds);
		const why = ran.stderr.trim().split("\n").at(-1)?.trim() || `exited with code ${ran.code ?? "on a signal"}`;
		if (ran.code !== 0) throw new Error(`${about}: ${argv[0]}: ${why.replaceAll(temporary, voice)}`);
		return ran.stdout;
	};
	try {
		const { text, file } = spec.voice;
		const off = "the speak plugin is not enabled, so nothing says the script; enable it, or give the spec a recording as voice.file";
		const source = file === undefined ? await ask<string>(host, "speak.say", off, text, { language: spec.language, ...(options.engine === "chatterbox" && { engine: options.engine }) }) : join(folder, file);
		await run(source, ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", source, "-vn", "-map", "0:a:0", "-af", `atempo=${spec.speed}`, "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", temporary]);
		const probed: { readonly format?: { readonly duration?: string } } = JSON.parse(await run(voice, ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", temporary]));
		const seconds = Number(probed.format?.duration);
		if (!Number.isFinite(seconds)) throw new Error(`${voice}: ffprobe finds no duration in it`);
		if (seconds > options.maxSeconds) throw new Error(`${voice}: the voice lasts ${hundredth(seconds)} s at speed ${spec.speed}, over maxSeconds ${options.maxSeconds}; shorten the script or raise its speed`);
		renameSync(temporary, voice);
		const listen = "the listen plugin is not enabled, so nothing times the voice's words; enable it";
		const transcript = await ask<{ readonly segments: readonly Heard[] }>(host, "listen.transcribe", listen, voice, { words: true, language: spec.language });
		const heard = transcript.segments.filter((each) => normal(each.text) !== "");
		if (heard.length === 0) throw new Error(`${voice}: listen.transcribe hears no speech in it; listen to it, and check the spec's voice and language`);
		const timed = text === undefined ? heard.map(({ text, start, end }) => ({ word: text, start, end })) : align(text, heard, seconds);
		const made: Made = { voice: voicePart(spec, options.engine), seconds, words: timed };
		writeFileSync(join(folder, `.words.json.${process.pid}`), `${JSON.stringify(made, null, "\t")}\n`);
		renameSync(join(folder, `.words.json.${process.pid}`), words);
		return made;
	} catch (error) {
		rmSync(temporary, { force: true });
		rmSync(voice, { force: true });
		throw error;
	}
}

// The reel's voice and words, made unless the ones made last are for the same voice part; the length and each word's start printed.
export async function reelVoice(host: Voices, options: ReelOptions, name: string): Promise<number> {
	const folder = join(host.folder, name);
	try {
		const spec = readSpec(folder, name);
		const kept = existsSync(join(folder, "voice.wav")) ? current(join(folder, "words.json"), voicePart(spec, options.engine), options.maxSeconds) : undefined;
		const made = kept ?? (await make(host, options, folder, spec));
		const count = `${made.words.length} word${made.words.length === 1 ? "" : "s"}`;
		console.log(`reel ${name} voice ${kept === undefined ? "made" : "kept, its voice part unchanged"}: ${join(folder, "voice.wav")}, ${hundredth(made.seconds)} s, ${count}`);
		console.log(made.words.map((each) => `${each.word}@${hundredth(each.start)}`).join(" "));
		return 0;
	} catch (error) {
		console.error(`refused: ${(error as Error).message}`);
		return 1;
	}
}
