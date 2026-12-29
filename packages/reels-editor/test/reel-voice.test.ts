import assert from "node:assert/strict";
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import type { Host } from "@arthur/core/plugin";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { reelSheet } from "../src/reel-ffmpeg.ts";
import { align, distance, reelVoice } from "../src/reel-voice.ts";
import { DEFAULTS, reelsEditor } from "../src/reels-editor.ts";

// `arthur reel voice` against the fake host, with a fake `nice`, `ffprobe` and `ffmpeg` alone on PATH, and the test as the speak
// plugin (`speak.say`) and the listen plugin (`listen.transcribe`). A sound file is JSON that tells the fakes what it holds: its
// streams, its seconds and its words as `[start, end, text]`, which the fake ffmpeg's `atempo` scales and listen hears.
// docs/commands/reel.md, "The voice".

// `nice -n 10 <argv>` becomes argv, as the real one does, so the kill at timeoutSeconds reaches a tool that hangs; execve warns that it is
// experimental. ffprobe answers `stream=codec_type` and `format=duration` as ffmpeg 6.1 prints them; a file it cannot read gets
// `<file>: <why>` on stderr and code 1. Each logs its call to calls.jsonl.
const NICE = `#!${process.execPath} --no-warnings
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "nice", args }) + "\\n");
if (args[0] !== "-n" || args[1] !== "10") { process.stderr.write("fake nice: expected -n 10\\n"); process.exit(125); }
process.execve(path.join(__dirname, args[2]), args.slice(2));
`;
const FFPROBE = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), input = args.at(-1), asked = args.slice(0, -1).join(" ");
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "ffprobe", args }) + "\\n");
const fail = (why) => { process.stderr.write(input + ": " + why + "\\n"); process.exit(1); };
let media;
try { media = JSON.parse(fs.readFileSync(input, "utf8")); } catch { fail("Invalid data found when processing input"); }
if (asked === "-v error -show_entries stream=codec_type -of json") process.stdout.write(JSON.stringify({ programs: [], streams: media.streams.map((codec_type) => ({ codec_type })) }, null, 4) + "\\n");
else if (asked === "-v error -show_entries format=duration -of json") process.stdout.write(JSON.stringify({ format: typeof media.seconds === "number" ? { duration: media.seconds.toFixed(6) } : {} }, null, 4) + "\\n");
else { process.stderr.write("Unrecognized option\\n"); process.exit(8); }
`;
// ffmpeg `-i <input> ... -af atempo=<speed> ... <output>`: the input's seconds and word times over the speed, written to output.
const FFMPEG = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), input = args[args.indexOf("-i") + 1];
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "ffmpeg", args }) + "\\n");
let media;
try { media = JSON.parse(fs.readFileSync(input, "utf8")); } catch { process.stderr.write(input + ": Invalid data found when processing input\\n"); process.exit(1); }
// A hang is real: timeoutSeconds kills it through the host's own runner, which a fake clock does not drive.
if (media.hang) setTimeout(() => {}, 30000);
else if (media.exit) process.exit(media.exit);
else {
	const tempo = Number(args[args.indexOf("-af") + 1].replace("atempo=", ""));
	fs.writeFileSync(args.at(-1), JSON.stringify({ streams: ["audio"], seconds: media.seconds / tempo, words: media.words.map(([start, end, text]) => [start / tempo, end / tempo, text]) }));
}
`;

type Out = { readonly code: number; readonly out: string; readonly err: string };
type Sound = { readonly seconds?: number; readonly words: readonly (readonly [number, number, string])[]; readonly hang?: boolean; readonly exit?: number };

// The plugin set up with `options`; the test as speak and listen unless `off` names them; `spoken` is what speak says next.
async function load(t: TestContext, options: Readonly<Record<string, unknown>> = {}, off: readonly ("speak" | "listen")[] = []) {
	const fake = fakeHost({ name: "reels-editor", options });
	const plugin = reelsEditor(options as never);
	// Every run must ask for timeoutSeconds; only the one that hangs on purpose gets it, as a busy machine takes over 1 s to start a
	// fake that ends by itself: that one gets the default (AR0889).
	const limited = (run: Host["jobs"]["run"]): Host["jobs"]["run"] => (machine, argv, asked, input) => {
		assert.equal(asked, options.timeoutSeconds ?? DEFAULTS.timeoutSeconds, `${argv[3]} is run with timeoutSeconds`);
		const hangs = argv[3] === "ffmpeg" && readFileSync(argv[argv.indexOf("-i") + 1] ?? "", "utf8").includes('"hang":true');
		return run(machine, argv, hangs ? asked : DEFAULTS.timeoutSeconds, input);
	};
	await fake.setup({ setup: (host) => plugin.setup({ ...host, jobs: { ...host.jobs, run: limited(host.jobs.run) } }) });
	const command = fake.commands.find((each) => each.name === "reel");
	const [bin, media, speakFolder] = [temporaryFolder(), temporaryFolder(), temporaryFolder()];
	for (const [name, text] of [["nice", NICE], ["ffprobe", FFPROBE], ["ffmpeg", FFMPEG]] as const) {
		writeFileSync(join(bin, name), text);
		chmodSync(join(bin, name), 0o755);
	}
	const state: { spoken: Sound | string; speak?: Error; listen?: Error } = { spoken: { seconds: 1.5, words: [[0.21, 0.46, "Cześć,"], [0.5, 0.7, "tu"], [0.75, 1.2, "Arthur."]] } };
	const [said, heard]: [[string, unknown][], { path: string; ask: unknown; there: boolean }[]] = [[], []];
	if (!off.includes("speak"))
		fake.provide("speak.say", async (text: string, ask: unknown) => {
			said.push([text, ask]);
			if (state.speak !== undefined) throw state.speak;
			const path = join(speakFolder, `${said.length}.ogg`);
			writeFileSync(path, typeof state.spoken === "string" ? state.spoken : JSON.stringify(state.spoken));
			return path;
		});
	if (!off.includes("listen"))
		fake.provide("listen.transcribe", async (path: string, ask: unknown) => {
			heard.push({ path, ask, there: existsSync(path) });
			if (state.listen !== undefined) throw state.listen;
			const sound: Sound = JSON.parse(readFileSync(path, "utf8"));
			const segments = sound.words.map(([start, end, text]) => ({ start, end, text }));
			return { seconds: sound.seconds, text: segments.map((each) => each.text).join(" "), segments };
		});
	let count = 0;
	const file = (extension: string, content: unknown) => {
		const path = join(media, `media-${++count}${extension}`);
		writeFileSync(path, JSON.stringify(content));
		return path;
	};
	const picture = file(".jpg", { streams: ["video"] });
	const spec = { voice: { text: "Cześć, tu Arthur." }, language: "pl", speed: 1, scenes: [{ picture, seconds: 4 }], captions: "fill", accent: "#FFCC00" };
	// What `run` returns and prints, run with only the fakes on PATH.
	const ran = async (run: () => Promise<number | void>): Promise<Out> => {
		const [out, err] = [[] as string[], [] as string[]];
		t.mock.method(console, "log", (text: string) => out.push(text));
		t.mock.method(console, "error", (text: string) => err.push(text));
		const PATH = process.env.PATH;
		process.env.PATH = bin;
		try {
			return { code: (await run()) ?? 0, out: out.join("\n"), err: err.join("\n") };
		} finally {
			process.env.PATH = PATH;
			t.mock.restoreAll();
		}
	};
	const reel = (...args: string[]) => ran(async () => command?.run({ args, project: undefined }));
	// The reel `launch` from `given` over the base spec.
	const make = async (given: Readonly<Record<string, unknown>> = {}) => assert.equal((await reel("spec", "launch", file(".json", { ...spec, ...given }))).code, 0);
	const calls = (tool: string): { args: string[] }[] =>
		existsSync(join(bin, "calls.jsonl")) ? readFileSync(join(bin, "calls.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter((call) => call.tool === tool) : [];
	const folder = join(fake.host.folder, "launch");
	const left = () => readdirSync(folder).filter((name) => !/^[0-9a-f]{12}\./.test(name)).sort();
	const words = () => JSON.parse(readFileSync(join(folder, "words.json"), "utf8"));
	return { fake, ran, reel, make, file, calls, folder, left, words, state, said, heard, speakFolder };
}

const refused = (line: string): Out => ({ code: 1, out: "", err: `refused: ${line}` });

test("distance: letter edits over the longer word's length", () => {
	const rows: readonly [string, string, number][] = [["abc", "abc", 0], ["", "abc", 1], ["abc", "ab", 1 / 3], ["ab", "ac", 0.5], ["ab", "ba", 1], ["kitten", "sitting", 3 / 7], ["upword", "upward", 1 / 6]];
	for (const [a, b, expected] of rows) assert.equal(distance(a, b), expected, `${a} ${b}`);
});

test("align keeps the script's words, each timed by the heard word the fewest edits away; one heard for none shares its neighbours' gap", () => {
	const rows: readonly [string, string, readonly [number, number, string][], number, readonly [string, number, number][]][] = [
		["identical words", "light up word", [[0.2, 0.4, "light"], [0.4, 0.6, "up"], [0.6, 1, "word"]], 2, [["light", 0.2, 0.4], ["up", 0.4, 0.6], ["word", 0.6, 1]]],
		["case and punctuation do not count", "Cześć, ARTHUR!", [[0, 0.5, "cześć"], [0.5, 1, "Arthur."]], 1, [["Cześć,", 0, 0.5], ["ARTHUR!", 0.5, 1]]],
		["the measured mishearing: two words heard as one share it by their letters", "light up word", [[0.21, 0.46, "lie"], [0.5, 1.1, "upward"]], 2, [["light", 0.21, 0.46], ["up", 0.5, 0.7], ["word", 0.7, 1.1]]],
		["one word heard as two takes both", "upward now", [[0, 0.3, "up"], [0.3, 0.8, "word"], [0.9, 1.2, "now"]], 2, [["upward", 0, 0.8], ["now", 0.9, 1.2]]],
		["a dropped word: the gap between its neighbours", "one two three", [[0, 0.4, "one"], [1, 1.4, "three"]], 2, [["one", 0, 0.4], ["two", 0.4, 1], ["three", 1, 1.4]]],
		["two dropped words share the gap evenly", "one two three four", [[0, 0.4, "one"], [1, 1.4, "four"]], 2, [["one", 0, 0.4], ["two", 0.4, 0.7], ["three", 0.7, 1], ["four", 1, 1.4]]],
		["a dropped first word: from the voice's start", "one two", [[0.6, 1, "two"]], 2, [["one", 0, 0.6], ["two", 0.6, 1]]],
		["a dropped last word: to the voice's end", "one two", [[0, 0.4, "one"]], 2, [["one", 0, 0.4], ["two", 0.4, 2]]],
		["two dropped first words share the time from the start", "one two three", [[0.6, 1, "three"]], 2, [["one", 0, 0.3], ["two", 0.3, 0.6], ["three", 0.6, 1]]],
		["two dropped last words share the time to the end", "one two three", [[0, 0.4, "one"]], 1, [["one", 0, 0.4], ["two", 0.4, 0.7], ["three", 0.7, 1]]],
		["neighbours that overlap leave no time", "one two three", [[0, 0.6, "one"], [0.5, 1, "three"]], 2, [["one", 0, 0.6], ["two", 0.6, 0.6], ["three", 0.5, 1]]],
		["an added filler is skipped", "one two", [[0, 0.4, "one"], [0.4, 0.9, "yyy"], [0.9, 1.3, "two"]], 2, [["one", 0, 0.4], ["two", 0.9, 1.3]]],
		["a dash beside a word shares it, with a letter's weight", "one - two", [[0, 0.4, "one"], [0.5, 0.9, "two"]], 2, [["one", 0, 0.3], ["-", 0.3, 0.4], ["two", 0.5, 0.9]]],
		["a word misheard entirely keeps the heard word's time", "one cat two", [[0, 0.4, "one"], [0.4, 0.8, "dog"], [0.8, 1.2, "two"]], 2, [["one", 0, 0.4], ["cat", 0.4, 0.8], ["two", 0.8, 1.2]]],
	];
	for (const [about, script, heard, seconds, expected] of rows)
		assert.deepEqual(
			align(script, heard.map(([start, end, text]) => ({ start, end, text })), seconds),
			expected.map(([word, start, end]) => ({ word, start, end })),
			about,
		);
});

test("voice from text: speak says it, ffmpeg sets its speed under nice into voice.wav, listen times its words; words.json and the words printed", async (t) => {
	const { reel, make, calls, folder, left, words, said, heard, speakFolder } = await load(t);
	await make();
	assert.deepEqual(await reel("voice", "launch"), { code: 0, out: `reel launch voice made: ${join(folder, "voice.wav")}, 1.5 s, 3 words\nCześć,@0.21 tu@0.5 Arthur.@0.75`, err: "" });
	assert.deepEqual(said, [["Cześć, tu Arthur.", { language: "pl" }]]);
	const [ffmpeg] = calls("ffmpeg");
	const temporary = ffmpeg?.args.at(-1) ?? "";
	assert.match(temporary, new RegExp(`^${folder}/\\.voice\\.\\d+\\.wav$`), "made under a temporary name in the reel's folder");
	const ogg = join(speakFolder, "1.ogg");
	assert.deepEqual(ffmpeg?.args.slice(0, -1), ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", ogg, "-vn", "-map", "0:a:0", "-af", "atempo=1", "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le"], "ffmpeg reads speak's voice note where speak left it");
	assert.deepEqual(calls("ffprobe").at(-1)?.args, ["-v", "error", "-show_entries", "format=duration", "-of", "json", temporary]);
	assert.deepEqual(calls("nice").slice(-2).map((call) => call.args.slice(0, 3)), [["-n", "10", "ffmpeg"], ["-n", "10", "ffprobe"]]);
	assert.deepEqual(heard, [{ path: join(folder, "voice.wav"), ask: { words: true, language: "pl" }, there: true }]);
	assert.deepEqual(words(), {
		voice: JSON.stringify(["Cześć, tu Arthur.", null, "pl", 1]),
		seconds: 1.5,
		words: [{ word: "Cześć,", start: 0.21, end: 0.46 }, { word: "tu", start: 0.5, end: 0.7 }, { word: "Arthur.", start: 0.75, end: 1.2 }],
	});
	assert.deepEqual(left(), ["spec.json", "voice.wav", "words.json"], "no temporary file left");
});

test("the spec's language picks speak's voice, also for a Polish script without a Polish letter or word", async (t) => {
	const { reel, make, said } = await load(t);
	for (const [text, language] of [["Zobacz to, Arthur pokazuje trzy rzeczy.", "pl"], ["Cześć, tu Arthur.", "en"]]) {
		await make({ voice: { text }, language });
		assert.equal((await reel("voice", "launch")).code, 0);
	}
	assert.deepEqual(said, [["Zobacz to, Arthur pokazuje trzy rzeczy.", { language: "pl" }], ["Cześć, tu Arthur.", { language: "en" }]]);
});

test("speak is asked for chatterbox only when the engine option says so", async (t) => {
	for (const [engine, ask] of [["piper", { language: "pl" }], ["chatterbox", { language: "pl", engine: "chatterbox" }]] as const) {
		const { reel, make, said, words } = await load(t, { engine });
		await make();
		assert.equal((await reel("voice", "launch")).code, 0);
		assert.deepEqual(said, [["Cześć, tu Arthur.", ask]], engine);
		assert.equal(words().voice, JSON.stringify(["Cześć, tu Arthur.", null, "pl", 1, ...(engine === "chatterbox" ? [engine] : [])]), engine);
	}
});

test("a changed engine makes a voice from text again, and no sheet takes the other engine's voice; a recording's voice stays", async (t) => {
	const { fake, ran, reel, make, file, folder, said, calls } = await load(t);
	const at = (engine: "piper" | "chatterbox") => ran(() => reelVoice(fake.host, { ...DEFAULTS, engine }, "launch"));
	const sheet = (engine: "piper" | "chatterbox") => ran(() => reelSheet(fake.host, { ...DEFAULTS, engine }, "launch"));
	const stale = refused("reel launch has no voice made for its spec; run arthur reel voice launch first");
	await make();
	await reel("voice", "launch");
	assert.deepEqual(await sheet("chatterbox"), stale, "a voice Piper made is not chatterbox's");
	assert.match((await at("piper")).out, /^reel launch voice kept, /, "a words.json made by Piper is kept under piper");
	assert.match((await at("chatterbox")).out, /^reel launch voice made: /, "and made again under chatterbox");
	assert.deepEqual(await sheet("piper"), stale, "a voice chatterbox made is not Piper's");
	assert.match((await at("chatterbox")).out, /^reel launch voice kept, /);
	assert.match((await at("piper")).out, /^reel launch voice made: /);
	assert.deepEqual(said.map(([, ask]) => ask), [{ language: "pl" }, { language: "pl", engine: "chatterbox" }, { language: "pl" }]);
	const recording = file(".mp3", { streams: ["audio"], seconds: 1, words: [[0, 0.5, "Hej"]] });
	for (const voice of [{ file: recording }, { file: recording, text: "Hej." }]) {
		await make({ voice });
		assert.match((await at("piper")).out, /^reel launch voice made: /);
		const before = calls("ffmpeg").length;
		assert.match((await at("chatterbox")).out, /^reel launch voice kept, /, "a recording ignores the engine");
		assert.equal(calls("ffmpeg").length, before);
	}
	assert.equal(said.length, 3, "speak never asked for a recording");
	assert.deepEqual(readdirSync(folder).filter((name) => name.startsWith("sheet") || name.startsWith("captions")), [], "a refused sheet writes nothing");
});

test("a recording: without text its heard words are the words, with text the script's are aligned to them; speak never asked", async (t) => {
	const { reel, make, file, folder, words, said, heard } = await load(t);
	const recording = file(".mp3", { streams: ["audio"], seconds: 2, words: [[0.2, 0.6, "Hello"], [0.7, 1.1, "upward"], [1.1, 1.3, "."], [1.3, 1.6, "2"]] });
	await make({ voice: { file: recording }, language: "en" });
	assert.deepEqual(await reel("voice", "launch"), { code: 0, out: `reel launch voice made: ${join(folder, "voice.wav")}, 2 s, 3 words\nHello@0.2 upward@0.7 2@1.3`, err: "" });
	assert.deepEqual(heard[0]?.ask, { words: true, language: "en" });
	const digits = { word: "2", start: 1.3, end: 1.6 };
	assert.deepEqual(words().words, [{ word: "Hello", start: 0.2, end: 0.6 }, { word: "upward", start: 0.7, end: 1.1 }, digits], "a heard word of punctuation only is no word; one of digits is");
	await make({ voice: { file: recording, text: "Hello up word." }, language: "en" });
	assert.equal((await reel("voice", "launch")).out.split("\n")[1], "Hello@0.2 up@0.7 word.@0.83");
	await make({ voice: { file: file(".wav", { streams: ["audio"], seconds: 1, words: [[0, 0.5, "Hej"]] }) } });
	assert.equal((await reel("voice", "launch")).out, `reel launch voice made: ${join(folder, "voice.wav")}, 1 s, 1 word\nHej@0`);
	assert.deepEqual(said, []);
});

test("speed scales the voice and its times; a voice over maxSeconds at its speed is refused before listen, leaving nothing", async (t) => {
	const { reel, make, calls, folder, left, words, state, heard } = await load(t, { maxSeconds: 5 });
	state.spoken = { seconds: 8, words: [[0.4, 0.8, "Cześć,"], [1.2, 2, "tu"], [2.4, 4, "Arthur."]] };
	await make({ speed: 2 });
	assert.equal((await reel("voice", "launch")).out, `reel launch voice made: ${join(folder, "voice.wav")}, 4 s, 3 words\nCześć,@0.2 tu@0.6 Arthur.@1.2`);
	const tempo = calls("ffmpeg").at(-1)?.args ?? [];
	assert.equal(tempo[tempo.indexOf("-af") + 1], "atempo=2");
	assert.deepEqual(words().words.at(-1), { word: "Arthur.", start: 1.2, end: 2 });
	await make({ speed: 1.6 });
	assert.equal((await reel("voice", "launch")).code, 0, "exactly maxSeconds is made");
	assert.equal(words().seconds, 5);
	await make({ speed: 1.5 });
	const asked = heard.length;
	assert.deepEqual(await reel("voice", "launch"), refused(`${join(folder, "voice.wav")}: the voice lasts 5.33 s at speed 1.5, over maxSeconds 5; shorten the script or raise its speed`));
	assert.equal(heard.length, asked, "listen not asked");
	assert.deepEqual(left(), ["spec.json"]);
});

test("speak's and listen's refusals and their plugins not enabled are passed through; a failed voice leaves nothing", async (t) => {
	const { reel, make, folder, left, state, speakFolder } = await load(t);
	await make();
	const voice = join(folder, "voice.wav");
	state.speak = new Error("piper not found on PATH; see arthur doctor");
	assert.deepEqual(await reel("voice", "launch"), refused("speak.say: piper not found on PATH; see arthur doctor"));
	state.speak = undefined;
	state.listen = new Error(`${voice}: not transcribed: whisper-cli missing; see arthur doctor`);
	assert.deepEqual(await reel("voice", "launch"), refused(`listen.transcribe: ${voice}: not transcribed: whisper-cli missing; see arthur doctor`));
	state.listen = undefined;
	for (const spoken of [{ seconds: 1, words: [] }, { seconds: 1, words: [[0, 0.5, "..."]] }] as const) {
		state.spoken = spoken;
		assert.deepEqual(await reel("voice", "launch"), refused(`${voice}: listen.transcribe hears no speech in it; listen to it, and check the spec's voice and language`), "no speech");
	}
	state.spoken = "not a sound";
	const ogg = join(speakFolder, "5.ogg");
	assert.deepEqual(await reel("voice", "launch"), refused(`${ogg}: ffmpeg: ${ogg}: Invalid data found when processing input`));
	state.spoken = { words: [], exit: 3 };
	assert.deepEqual(await reel("voice", "launch"), refused(`${join(speakFolder, "6.ogg")}: ffmpeg: exited with code 3`), "nothing on stderr: its exit code");
	state.spoken = { words: [] };
	assert.deepEqual(await reel("voice", "launch"), refused(`${voice}: ffprobe finds no duration in it`));
	assert.deepEqual(left(), ["spec.json"]);
	const off = await load(t, {}, ["speak", "listen"]);
	await off.make();
	const offSpeak = "the speak plugin is not enabled, so nothing says the script; enable it, or give the spec a recording as voice.file";
	assert.deepEqual(await off.reel("voice", "launch"), refused(offSpeak));
	await off.make({ voice: { file: off.file(".wav", { streams: ["audio"], seconds: 1, words: [[0, 1, "Hej"]] }) } });
	assert.deepEqual(await off.reel("voice", "launch"), refused("the listen plugin is not enabled, so nothing times the voice's words; enable it"));
	assert.deepEqual(off.left(), ["spec.json"]);
});

test("ffmpeg is killed after timeoutSeconds: refused naming the source, nothing left", async (t) => {
	const { reel, make, file, left, folder } = await load(t, { timeoutSeconds: 1 });
	const stuck = file(".wav", { streams: ["audio"], seconds: 1, words: [], hang: true });
	await make({ voice: { file: stuck } });
	const copy = join(folder, JSON.parse(readFileSync(join(folder, "spec.json"), "utf8")).voice.file);
	assert.deepEqual(await reel("voice", "launch"), refused(`${copy}: ffmpeg: timed out after 1 s`));
	assert.deepEqual(left(), ["spec.json"]);
});

test("an unchanged voice is kept: speak never asked again; a changed voice part, a hand edit or a broken words.json makes it again", async (t) => {
	const { fake, ran, reel, make, file, folder, said, calls, left } = await load(t);
	await make();
	await reel("voice", "launch");
	const kept = `reel launch voice kept, its voice part unchanged: ${join(folder, "voice.wav")}, 1.5 s, 3 words\nCześć,@0.21 tu@0.5 Arthur.@0.75`;
	assert.deepEqual(await reel("voice", "launch"), { code: 0, out: kept, err: "" });
	await make({ scenes: [{ picture: file(".png", { streams: ["video"] }) }] });
	assert.equal((await reel("voice", "launch")).out, kept, "a new spec with the same voice part keeps it");
	assert.deepEqual([said.length, calls("ffmpeg").length], [1, 1]);
	const spec = JSON.parse(readFileSync(join(folder, "spec.json"), "utf8"));
	writeFileSync(join(folder, "spec.json"), JSON.stringify({ ...spec, voice: { text: "Cześć, tu Artur." } }));
	assert.match((await reel("voice", "launch")).out, /^reel launch voice made: .+\nCześć,@0\.21 tu@0\.5 Artur\.@0\.75$/, "a spec.json edited by hand: its voice part is not the one words.json was made for");
	const made = JSON.parse(readFileSync(join(folder, "words.json"), "utf8"));
	const wrong = { word: 0, start: "0", end: null };
	const good = made.words[0];
	const words = (...each: unknown[]) => ({ ...made, words: [good, ...each] });
	const broken = ["{", "null", { ...made, seconds: "1.5" }, { ...made, words: {} }, ...Object.entries(wrong).map(([key, value]) => words({ ...good, [key]: value })), words(null)];
	for (const each of broken) {
		writeFileSync(join(folder, "words.json"), typeof each === "string" ? each : JSON.stringify(each));
		assert.match((await reel("voice", "launch")).out, /^reel launch voice made: /, `a broken words.json: ${JSON.stringify(each)}`);
	}
	rmSync(join(folder, "voice.wav"));
	assert.match((await reel("voice", "launch")).out, /^reel launch voice made: /, "voice.wav gone");
	assert.equal(said.length, 3 + broken.length);
	const at = (maxSeconds: number) => ran(() => reelVoice(fake.host, { ...DEFAULTS, maxSeconds }, "launch"));
	assert.match((await at(1.5)).out, /^reel launch voice kept, its voice part unchanged: /, "a voice of exactly maxSeconds is kept");
	assert.deepEqual(await at(1), refused(`${join(folder, "voice.wav")}: the voice lasts 1.5 s at speed 1, over maxSeconds 1; shorten the script or raise its speed`), "a kept voice over a lower maxSeconds is made again, and refused");
	assert.equal(said.length, 4 + broken.length);
	assert.deepEqual(left(), ["spec.json"], "the old voice.wav and words.json are gone");
});

test("voice of a reel that does not exist, or whose spec.json is broken, is refused before anything runs", async (t) => {
	const { reel, make, folder, said } = await load(t);
	assert.deepEqual(await reel("voice", "launch"), refused("no reel launch; arthur reel list names them"));
	await make();
	writeFileSync(join(folder, "spec.json"), "{");
	const why = "Expected property name or '}' in JSON at position 1 (line 1 column 2)";
	assert.deepEqual(await reel("voice", "launch"), refused(`reel launch is broken: ${join(folder, "spec.json")} is not what arthur reel spec wrote (${why}); run arthur reel spec launch <file> again, or arthur reel drop launch`));
	assert.deepEqual(said, []);
});
