import assert from "node:assert/strict";
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { takeLock } from "@arthur/core/lock";
import type { Host } from "@arthur/core/plugin";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { type Cut, cuts, film, keyFrames, quote } from "../src/reel-ffmpeg.ts";
import { voicePart } from "../src/reel-voice.ts";
import { DEFAULTS, reelsEditor } from "../src/reels-editor.ts";

// `arthur reel sheet` against the fake host, with a fake `nice`, `ffprobe` and `ffmpeg` alone on PATH. A media file is JSON that
// tells the fake ffprobe its streams; the fake ffmpeg writes its filter graph as the sheet, or what `mode` in its folder says:
// `fail`, half a sheet and an error; `silent`, half a sheet and exit 187; `hang`, half a sheet and no end. docs/commands/reel.md.

// `nice` becomes the tool, as the real one does, so the kill at timeoutSeconds reaches a tool that hangs; execve warns that it is experimental.
const NICE = `#!${process.execPath} --no-warnings
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "nice", args }) + "\\n");
if (args[0] !== "-n" || args[1] !== "10") { process.stderr.write("fake nice: expected -n 10\\n"); process.exit(125); }
process.execve(path.join(__dirname, args[2]), args.slice(2));
`;
const FFPROBE = `#!${process.execPath}
const fs = require("node:fs");
const input = process.argv.at(-1);
process.stdout.write(JSON.stringify({ programs: [], streams: JSON.parse(fs.readFileSync(input, "utf8")).streams.map((codec_type) => ({ codec_type })) }, null, 4) + "\\n");
`;
const FFMPEG = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), output = args.at(-1), at = path.join(__dirname, "mode");
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "ffmpeg", args }) + "\\n");
// An output that is not an absolute path (a mutant's argv) is refused, never written into the folder the test runs in.
if (!path.isAbsolute(output)) { process.stderr.write("fake ffmpeg: no output path\\n"); process.exit(1); }
const mode = fs.existsSync(at) ? fs.readFileSync(at, "utf8") : "";
fs.writeFileSync(output, mode === "" ? "a sheet of " + args[args.indexOf("-filter_complex") + 1] : "half a sheet");
// A hang is real: timeoutSeconds kills it through the host's own runner, which a fake clock does not drive.
if (mode === "hang") setTimeout(() => {}, 30000);
if (mode === "fail") { process.stderr.write("[Parsed_ass_4 @ 0x55d0] fontselect: failed\\n" + output + ": No space left on device\\n"); process.exit(1); }
if (mode === "silent") process.exit(187);
`;

type Out = { readonly code: number; readonly out: string; readonly err: string };
type Spoken = { readonly seconds: number; readonly words?: readonly { readonly word: string; readonly start: number; readonly end: number }[] };

async function load(t: TestContext, options: Readonly<Record<string, unknown>> = {}) {
	const fake = fakeHost({ name: "reels-editor", options });
	const plugin = reelsEditor(options as never);
	// Every run must ask for timeoutSeconds; only the one that hangs on purpose gets it, as a busy machine takes over 1 s to start a
	// fake that ends by itself: that one gets the default (AR0889).
	const limited = (run: Host["jobs"]["run"]): Host["jobs"]["run"] => (machine, argv, asked, input) => {
		assert.equal(asked, options.timeoutSeconds ?? DEFAULTS.timeoutSeconds, `${argv[3]} is run with timeoutSeconds`);
		const hangs = argv[3] === "ffmpeg" && existsSync(join(bin, "mode")) && readFileSync(join(bin, "mode"), "utf8") === "hang";
		return run(machine, argv, hangs ? asked : DEFAULTS.timeoutSeconds, input);
	};
	await fake.setup({ setup: (host) => plugin.setup({ ...host, jobs: { ...host.jobs, run: limited(host.jobs.run) } }) });
	const command = fake.commands.find((each) => each.name === "reel");
	const [bin, media] = [temporaryFolder(), temporaryFolder()];
	for (const [name, text] of [["nice", NICE], ["ffprobe", FFPROBE], ["ffmpeg", FFMPEG]] as const) {
		writeFileSync(join(bin, name), text);
		chmodSync(join(bin, name), 0o755);
	}
	const [picture, clip] = [join(media, "board.jpg"), join(media, "terminal.mp4")];
	writeFileSync(picture, JSON.stringify({ streams: ["video"] }));
	writeFileSync(clip, JSON.stringify({ streams: ["video", "audio"] }));
	const reel = async (...args: string[]): Promise<Out> => {
		const [out, err] = [[] as string[], [] as string[]];
		t.mock.method(console, "log", (text: string) => out.push(text));
		t.mock.method(console, "error", (text: string) => err.push(text));
		const PATH = process.env.PATH;
		process.env.PATH = bin;
		try {
			return { code: (await command?.run({ args, project: undefined })) ?? 0, out: out.join("\n"), err: err.join("\n") };
		} finally {
			process.env.PATH = PATH;
			t.mock.restoreAll();
		}
	};
	const folder = join(fake.host.folder, "launch");
	const spec = { voice: { text: "Cześć, tu Arthur." }, language: "pl", speed: 1, scenes: [{ picture, seconds: 2, title: "Arthur" }, { clip }], captions: "fill", accent: "#FFCC00" };
	const words = [{ word: "Cześć,", start: 0.2, end: 0.6 }, { word: "tu", start: 0.7, end: 0.9 }, { word: "Arthur.", start: 1, end: 1.5 }];
	// The reel `launch` from `given` over the base spec, and a voice made for it that lasts `spoken.seconds`.
	const make = async (given: Readonly<Record<string, unknown>> = {}, spoken: Spoken = { seconds: 3.5 }) => {
		writeFileSync(join(media, "spec.json"), JSON.stringify({ ...spec, ...given }));
		assert.equal((await reel("spec", "launch", join(media, "spec.json"))).code, 0);
		writeFileSync(join(folder, "voice.wav"), "a voice");
		const part = voicePart(JSON.parse(readFileSync(join(folder, "spec.json"), "utf8")), "piper");
		writeFileSync(join(folder, "words.json"), JSON.stringify({ voice: part, seconds: spoken.seconds, words: spoken.words ?? words }));
	};
	const calls = (tool: string): { args: string[] }[] =>
		existsSync(join(bin, "calls.jsonl")) ? readFileSync(join(bin, "calls.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter((call) => call.tool === tool) : [];
	const mode = (what: string) => writeFileSync(join(bin, "mode"), what);
	const left = () => readdirSync(folder).filter((name) => !/^[0-9a-f]{12}\./.test(name)).sort();
	const copies = () => JSON.parse(readFileSync(join(folder, "spec.json"), "utf8")).scenes.map((scene: { picture?: string; clip?: string }) => scene.picture ?? scene.clip);
	return { reel, make, calls, mode, left, copies, folder, spec, words, media: { picture, clip }, lockFile: join(fake.host.folder, "reel.lock") };
}

const refused = (line: string): Out => ({ code: 1, out: "", err: `refused: ${line}` });
const scene = (seconds?: number) => (seconds === undefined ? { picture: "a.jpg" } : { picture: "a.jpg", seconds });
const at = (...spans: [number, number][]) => spans.map(([first, frames]) => ({ first, frames }));

// What ffmpeg's av_get_token reads from `text` up to the first of `terms` outside quotes: a backslash keeps the next character,
// quotes keep what they hold, leading spaces go. ffmpeg reads a filter's options from the graph with it, then each option's value.
function token(text: string, terms: string): { readonly value: string; readonly rest: string } {
	let [value, i] = ["", text.length - text.trimStart().length];
	for (; i < text.length && !terms.includes(text[i] ?? ""); i++) {
		const c = text[i] ?? "";
		if (c === "\\" && i + 1 < text.length) value += text[++i];
		else if (c === "'") for (i++; i < text.length && text[i] !== "'"; i++) value += text[i];
		else value += c;
	}
	return { value, rest: text.slice(i) };
}

test("a path in the graph reaches the filter as it is: a home holding ', :, , and a space, and [ ] ; \\ too", () => {
	for (const path of ["/home/o'brien: a, b/.arthur/reels-editor/launch/captions.ass", "/home/x[1];y\\z/captions.ass", "/home/plain/captions.ass"]) {
		const graph = token(`filename=${quote(path)}[film];[film]null`, "[],;");
		assert.equal(graph.rest, "[film];[film]null", `${path}: the graph's filter ends where it should`);
		const option = token(graph.value.slice("filename=".length), ":");
		assert.deepEqual(option, { value: path, rest: "" }, path);
	}
	assert.equal(quote("/home/o'brien: a, b/c.ass"), "/home/o\\\\\\'brien\\\\: a\\, b/c.ass");
});

test("scenes take their own seconds in frames at 30 fps, and the rest share the voice's time left evenly", () => {
	const frames = (timed: readonly Cut[]) => timed.map(({ first, frames }) => ({ first, frames }));
	assert.deepEqual(frames(cuts([scene(2), scene(), scene(1.5), scene()], 6)), at([0, 60], [60, 37], [97, 45], [142, 37]));
	assert.deepEqual(frames(cuts([scene(), scene(), scene()], 1)), at([0, 10], [10, 10], [20, 10]), "an even share");
	assert.deepEqual(frames(cuts([scene(), scene()], 1.1)), at([0, 16], [16, 16]), "a share's odd frame dropped");
	assert.deepEqual(frames(cuts([scene(0.001), scene(4)], 1)), at([0, 1], [1, 120]), "a scene of less than a frame gets one; given seconds over the voice stay");
	assert.deepEqual(frames(cuts([scene(3), scene()], 3.04)), at([0, 90], [90, 1]), "one frame left: one frame");
	const none = "the scenes' own seconds leave none of the voice's 3.01 s to the 1 without; give those seconds, or shorten the others";
	assert.throws(() => cuts([scene(3), scene()], 3.01), { message: none }, "less than a frame left");
	assert.throws(() => cuts([scene(3), scene(), scene()], 3.04), /leave none of the voice's 3\.04 s to the 2 without/, "a frame for two scenes");
});

test("key frames: each scene's middle and each cut, a cut that is a middle once, at most 12 spread over the film", () => {
	const timed = (...frames: number[]) => cuts(frames.map((each) => scene(each / 30)), 0);
	assert.deepEqual(keyFrames(timed(60)), [30]);
	assert.deepEqual(keyFrames(timed(60, 45, 31)), [30, 60, 82, 105, 120]);
	assert.deepEqual(keyFrames(timed(60, 1, 30)), [30, 60, 61, 76], "a one-frame scene's cut is its middle");
	assert.deepEqual(keyFrames(timed(10, 10, 10, 10, 10, 10)), [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], "11 frames: all");
	assert.deepEqual(keyFrames(timed(10, 10, 10, 10, 10, 10, 10)), [5, 10, 15, 20, 25, 30, 40, 45, 50, 55, 60, 65], "13 frames: 12, the first and the last kept");
	const twenty = keyFrames(timed(...Array.from({ length: 20 }, () => 10)));
	assert.deepEqual(twenty, [5, 20, 40, 55, 75, 90, 110, 125, 145, 160, 180, 195]);
});

test("the graph: pictures cover-scaled with a slow zoom, clips cover-scaled at 30 fps and held, each trimmed, their sound unused; concat; ass", () => {
	const timed = cuts([{ picture: "aaaaaaaaaaaa.jpg", seconds: 2 }, { clip: "bbbbbbbbbbbb.mp4" }], 3.5);
	const { inputs, graph } = film("/r/launch", timed, "/r/launch/captions.ass");
	assert.deepEqual(inputs, ["-loop", "1", "-framerate", "30", "-i", "/r/launch/aaaaaaaaaaaa.jpg", "-i", "/r/launch/bbbbbbbbbbbb.mp4"]);
	const cover = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920";
	const zoom = "perspective=-W*in/1200:-H*in/1200:W+W*in/1200:-H*in/1200:-W*in/1200:H+H*in/1200:W+W*in/1200:H+H*in/1200:interpolation=cubic:sense=destination:eval=frame";
	assert.deepEqual(graph.split(";"), [
		`[0:v]${cover},${zoom},trim=end_frame=60,setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v0]`,
		`[1:v]setpts=PTS-STARTPTS,${cover},fps=30,tpad=stop=-1:stop_mode=clone,trim=end_frame=45,setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v1]`,
		"[v0][v1]concat=n=2:v=1:a=0,ass=filename=/r/launch/captions.ass[film]",
	]);
});

test("sheet: captions.ass and sheet.jpg made under nice, the key frames labelled and tiled; the paths and the key printed", async (t) => {
	const { reel, make, calls, left, copies, folder } = await load(t);
	await make();
	const result = await reel("sheet", "launch");
	const [sheet, ass] = [join(folder, "sheet.jpg"), join(folder, "captions.ass")];
	const lines = [`reel launch sheet made: ${sheet}, 3 key frames at 1 s, 2 s, 2.73 s`, `captions: ${ass}`, `voice: ${join(folder, "voice.wav")}`];
	assert.deepEqual({ ...result, out: result.out.split("\n").slice(0, 3) }, { code: 0, out: lines, err: "" });
	assert.match(result.out.split("\n")[3] ?? "", /^key: [0-9a-f]{12}$/);
	const [picture, clip] = copies();
	const [ffmpeg] = calls("ffmpeg");
	const args = ffmpeg?.args ?? [];
	const graph = args[args.indexOf("-filter_complex") + 1] ?? "";
	const label = "drawtext=font=Montserrat:text=%{pts\\\\:hms}:x=12:y=12:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6";
	assert.equal(graph.split(";").at(-1), `[film]select=eq(n\\,30)+eq(n\\,60)+eq(n\\,82),scale=324:576,${label},tile=3x1[sheet]`);
	assert.equal(graph.split(";").slice(0, -1).join(";"), film(folder, cuts(JSON.parse(readFileSync(join(folder, "spec.json"), "utf8")).scenes, 3.5), ass).graph);
	assert.deepEqual(args.slice(0, 5), ["-nostdin", "-hide_banner", "-loglevel", "error", "-y"]);
	assert.deepEqual(args.slice(5, 13), ["-loop", "1", "-framerate", "30", "-i", join(folder, picture), "-i", join(folder, clip)]);
	assert.deepEqual(args.slice(15, -1), ["-map", "[sheet]", "-frames:v", "1", "-q:v", "3"]);
	assert.match(args.at(-1) ?? "", new RegExp(`^${folder}/\\.sheet\\.\\d+\\.jpg$`), "made under a temporary name");
	assert.equal(readFileSync(sheet, "utf8"), `a sheet of ${graph}`);
	const events = readFileSync(ass, "utf8").split("\n").filter((line) => line.startsWith("Dialogue:"));
	assert.deepEqual(events, ["Dialogue: 0,0:00:00.20,0:00:01.50,Caption,,0,0,0,,{\\k50}Cześć, {\\k30}tu {\\k50}Arthur.", "Dialogue: 0,0:00:00.00,0:00:02.00,Title,,0,0,0,,Arthur"]);
	assert.match(readFileSync(ass, "utf8"), /^Style: Caption,Montserrat,76,&H0000CCFF,/m, "the option's font, the spec's accent");
	assert.deepEqual(left(), ["captions.ass", "sheet.jpg", "spec.json", "voice.wav", "words.json"], "no temporary file left");
	await make({ captions: "none" });
	await reel("sheet", "launch");
	assert.deepEqual(readFileSync(ass, "utf8").split("\n").filter((line) => line.startsWith("Dialogue:")), ["Dialogue: 0,0:00:00.00,0:00:02.00,Title,,0,0,0,,Arthur"], "captions none: titles alone");
});

test("the sheet tiles 6 frames to a row: 1 frame, 6, 7 and 20 scenes' 12", async (t) => {
	const { reel, make, calls, media } = await load(t);
	const rows: readonly [readonly Readonly<Record<string, unknown>>[], string, number][] = [
		[[{ picture: media.picture }], "tile=1x1", 1],
		[[{ picture: media.picture }, { clip: media.clip, seconds: 0.01 }, { picture: media.picture, seconds: 1 }, { clip: media.clip, seconds: 1 }], "tile=6x1", 6],
		[[{ picture: media.picture }, { clip: media.clip }, { picture: media.picture }, { clip: media.clip }], "tile=6x2", 7],
		[Array.from({ length: 20 }, () => ({ picture: media.picture, seconds: 1 })), "tile=6x2", 12],
	];
	for (const [scenes, tile, count] of rows) {
		await make({ scenes }, { seconds: 20 });
		const result = await reel("sheet", "launch");
		const graph = calls("ffmpeg").at(-1)?.args.find((arg) => arg.includes("[sheet]")) ?? "";
		assert.deepEqual([graph.endsWith(`,${tile}[sheet]`), graph.match(/eq\(n/g)?.length], [true, count], tile);
		assert.match(result.out, new RegExp(`sheet made: .+, ${count} key frames? at `), tile);
	}
	assert.match((await reel("sheet", "launch")).out, /, 12 key frames at 0\.5 s, 2 s, /);
	await make({ scenes: [{ picture: media.picture }] });
	assert.match((await reel("sheet", "launch")).out, /, 1 key frame at 1\.73 s\n/);
});

test("refused without a voice made for the spec as it is, or with no time left for a scene, before ffmpeg runs or a file is written", async (t) => {
	const { reel, make, calls, left, folder, media } = await load(t);
	assert.deepEqual(await reel("sheet", "launch"), refused("no reel launch; arthur reel list names them"));
	await make();
	const none = refused("reel launch has no voice made for its spec; run arthur reel voice launch first");
	const words = readFileSync(join(folder, "words.json"), "utf8");
	writeFileSync(join(folder, "words.json"), words.replace("Cześć, tu Arthur.", "Inny tekst."));
	assert.deepEqual(await reel("sheet", "launch"), none, "words.json made for another voice part");
	writeFileSync(join(folder, "words.json"), "{");
	assert.deepEqual(await reel("sheet", "launch"), none, "a broken words.json");
	writeFileSync(join(folder, "words.json"), words);
	writeFileSync(join(folder, "words.json"), JSON.stringify({ ...JSON.parse(words), seconds: 91 }));
	assert.deepEqual(await reel("sheet", "launch"), none, "a voice over maxSeconds");
	await make({}, { seconds: 3.5 });
	const spec = readFileSync(join(folder, "spec.json"), "utf8");
	writeFileSync(join(folder, "spec.json"), spec.replace('"speed": 1', '"speed": 1.5'));
	assert.deepEqual(await reel("sheet", "launch"), none, "spec.json edited by hand after the voice");
	writeFileSync(join(folder, "spec.json"), spec.replace('"speed": 1', '"speed": 7'));
	assert.match((await reel("sheet", "launch")).err, /^refused: reel launch is broken: /);
	await make();
	rmSync(join(folder, "voice.wav"));
	assert.deepEqual(await reel("sheet", "launch"), none, "no voice.wav");
	await make({ scenes: [{ picture: media.picture, seconds: 3.5 }, { clip: media.clip }] });
	assert.deepEqual(await reel("sheet", "launch"), refused("the scenes' own seconds leave none of the voice's 3.5 s to the 1 without; give those seconds, or shorten the others"));
	assert.deepEqual([calls("ffmpeg"), left()], [[], ["spec.json", "voice.wav", "words.json"]]);
});

test("sheet: a voice past scenes that all give their seconds is named: by how much, from which word, what to do", async (t) => {
	const { reel, make, media } = await load(t);
	const given = [{ picture: media.picture, seconds: 4 }, { clip: media.clip, seconds: 4 }];
	const words = [{ word: "Cześć,", start: 0.2, end: 0.6 }, { word: "tu", start: 7.5, end: 8 }, { word: "Arthur.", start: 7.9, end: 8.4 }, { word: "Pa.", start: 9, end: 9.5 }];
	const next = "give the scenes more seconds, or leave one scene without its own seconds";
	const lines = async (scenes: readonly object[], seconds: number) => {
		await make({ scenes }, { seconds, words });
		const result = await reel("sheet", "launch");
		assert.equal(result.code, 0, result.err);
		return result.out.split("\n");
	};
	const long = await lines(given, 11.5);
	assert.equal(long[1], `reel launch: the voice runs 3.5 s past the film's end at 8 s, cut from "Arthur." on; ${next}`, "a word ending at the film's end is kept");
	assert.equal(long.length, 5, "one line more");
	assert.match(long[4] ?? "", /^key: [0-9a-f]{12}$/, "the key stays last");
	// Half a frame past the 240 rounds up to one more; less does not.
	assert.equal((await lines(given, 8.017))[1], `reel launch: the voice runs 0.02 s past the film's end at 8 s, cut from "Arthur." on; ${next}`);
	words.splice(2);
	assert.equal((await lines(given, 8.5))[1], `reel launch: the voice runs 0.5 s past the film's end at 8 s, cutting no word; ${next}`);
	const silent: readonly [string, readonly object[], number][] = [
		["ends with the scenes", given, 8],
		["less than half a frame past", given, 8.016],
		["ends before the scenes", given, 7],
		["a scene without its own seconds", [given[0] ?? {}, { clip: media.clip }], 11.5],
		// Two without share 241 - 120 = 121 frames as 60 each, a frame short of the voice.
		["a share's odd frame dropped", [given[0] ?? {}, { clip: media.clip }, { picture: media.picture }], 8.034],
	];
	for (const [what, scenes, seconds] of silent) assert.equal((await lines(scenes, seconds)).length, 4, what);
});

test("an ffmpeg failure or timeout leaves no sheet, half-written or the one before; captions.ass stays whole", async (t) => {
	const { reel, make, mode, left, folder } = await load(t, { timeoutSeconds: 1 });
	await make();
	assert.equal((await reel("sheet", "launch")).code, 0);
	const sheet = join(folder, "sheet.jpg");
	const rows: readonly [string, string][] = [
		["fail", `${sheet}: ffmpeg: ${sheet}: No space left on device`],
		["silent", `${sheet}: ffmpeg: exited with code 187`],
		["hang", `${sheet}: ffmpeg: timed out after 1 s`],
	];
	for (const [what, line] of rows) {
		mode(what);
		assert.deepEqual(await reel("sheet", "launch"), refused(line), what);
		assert.deepEqual(left(), ["captions.ass", "spec.json", "voice.wav", "words.json"], what);
		assert.match(readFileSync(join(folder, "captions.ass"), "utf8"), /^\[Script Info\][^]*\n$/, what);
	}
});

test("the key: the same on a repeat, another for any change of the spec, a media copy, the voice or the words", async (t) => {
	const { reel, make, copies, folder, lockFile } = await load(t);
	await make();
	const key = async () => (await reel("sheet", "launch")).out.split("\n").at(-1) ?? "";
	const keys = [await key()];
	assert.equal(await key(), keys[0], "a repeat");
	const changes: readonly [string, () => Promise<void> | void][] = [
		["spec", () => make({ accent: "#000000" })],
		["a media copy edited in place", () => writeFileSync(join(folder, copies()[0]), JSON.stringify({ streams: ["video"], edited: true }))],
		["voice.wav", () => writeFileSync(join(folder, "voice.wav"), "another voice")],
		["words.json", () => writeFileSync(join(folder, "words.json"), readFileSync(join(folder, "words.json"), "utf8").replace('"start":0.7', '"start":0.71'))],
	];
	for (const [what, change] of changes) {
		await change();
		const now = await key();
		assert.match(now, /^key: [0-9a-f]{12}$/, what);
		assert.ok(!keys.includes(now), `${what}: ${now} is new`);
		keys.push(now);
	}
	const lock = takeLock(lockFile);
	t.after(() => "release" in lock && lock.release());
	assert.deepEqual(await reel("sheet", "launch"), refused(`another arthur reel (pid ${process.pid}) is at work; one reel at a time: run this again once it ends`));
});
