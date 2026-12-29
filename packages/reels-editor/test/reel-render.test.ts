import assert from "node:assert/strict";
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { takeLock } from "@arthur/core/lock";
import type { Host } from "@arthur/core/plugin";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { voicePart } from "../src/reel-voice.ts";
import { DEFAULTS, reelsEditor } from "../src/reels-editor.ts";

// `arthur reel render` against the fake host, with a fake `nice`, `ffprobe` and `ffmpeg` alone on PATH. A media file is JSON that
// tells the fake ffprobe its streams; any other file it reads as the rendered reel, answering what `probe` in its folder holds,
// else a 1080x1920 film of 3.5 s, in ffprobe's own JSON. The fake ffmpeg writes each output with its argv in it, the reel padded
// to the bytes `size` holds; each ebur128 call prints its summary as ffmpeg does, the one that measures the sound before the
// encode the loudness `lufs` holds, else -23.4 LUFS. `mode` names the step that fails (`measure`, `encode`, `cover`, `watch`,
// `loudness`), `unmeasured` or `quiet` (no loudness printed by the measure or the last read) or `hang`. docs/commands/reel.md, "The render".

// `nice` becomes the tool, as the real one does, so the kill at timeoutSeconds reaches a tool that hangs; execve warns that it is experimental.
const NICE = `#!${process.execPath} --no-warnings
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "nice", args }) + "\\n");
if (args[0] !== "-n" || args[1] !== "10") { process.stderr.write("fake nice: expected -n 10\\n"); process.exit(125); }
process.execve(path.join(__dirname, args[2]), args.slice(2));
`;
const FFPROBE = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const input = process.argv.at(-1), probe = path.join(__dirname, "probe");
let media;
try { media = JSON.parse(fs.readFileSync(input, "utf8")).streams.map((codec_type) => ({ codec_type })); } catch {}
const film = { programs: [], streams: [{ width: 1080, height: 1920 }], format: { duration: "3.500000" } };
process.stdout.write((media ? JSON.stringify({ programs: [], streams: media }, null, 4) : fs.existsSync(probe) ? fs.readFileSync(probe, "utf8") : JSON.stringify(film, null, 4)) + "\\n");
`;
const SUMMARY = [
	"[Parsed_ebur128_0 @ 0x5d6771472e80] Summary:",
	"",
	"  Integrated loudness:",
	"    I:         -14.1 LUFS",
	"    Threshold: -24.1 LUFS",
	"",
	"  Loudness range:",
	"    LRA:         3.2 LU",
	"    Threshold: -34.2 LUFS",
	"    LRA low:   -16.0 LUFS",
	"    LRA high:  -12.8 LUFS",
].join("\\n");
const FFMPEG = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), output = args.at(-1), at = (name) => path.join(__dirname, name);
fs.appendFileSync(at("calls.jsonl"), JSON.stringify({ tool: "ffmpeg", args }) + "\\n");
// An output that is not an absolute path (a mutant's argv) is refused, never written into the folder the test runs in.
if (output !== "-" && !path.isAbsolute(output)) { process.stderr.write("fake ffmpeg: no output path\\n"); process.exit(1); }
const mode = fs.existsSync(at("mode")) ? fs.readFileSync(at("mode"), "utf8") : "";
const step = output !== "-" ? (args.includes("[sound]") ? "encode" : args.includes("[sheet]") ? "sheet" : output.endsWith("cover.jpg") ? "cover" : "watch") : args.includes("-filter_complex") ? "measure" : "loudness";
if (mode === step || (mode === "hang" && step === "encode")) {
	if (output !== "-") fs.writeFileSync(output, "half a " + step);
	if (mode === "hang") setTimeout(() => {}, 30000);
	else { process.stderr.write("[libx264 @ 0x55d0] broken\\n" + output + ": No space left on device\\n"); process.exit(1); }
} else if (step === "measure") process.stderr.write(mode === "unmeasured" ? "size=N/A time=00:00:03.50\\n" : "${SUMMARY}\\n".replace("-14.1", fs.existsSync(at("lufs")) ? fs.readFileSync(at("lufs"), "utf8") : "-23.4"));
else if (step === "loudness") process.stderr.write(mode === "quiet" ? "size=N/A time=00:00:03.50\\n" : "${SUMMARY}\\n");
else {
	fs.writeFileSync(output, step + " of " + JSON.stringify(args));
	if (step === "encode") fs.truncateSync(output, Number(fs.existsSync(at("size")) ? fs.readFileSync(at("size"), "utf8") : 1000));
}
`;

type Out = { readonly code: number; readonly out: string; readonly err: string };

async function load(t: TestContext, options: Readonly<Record<string, unknown>> = {}) {
	const fake = fakeHost({ name: "reels-editor", options });
	const plugin = reelsEditor(options as never);
	// Every run must ask for timeoutSeconds; only the one that hangs on purpose gets it, as a busy machine takes over 1 s to start a
	// fake that ends by itself: that one gets the default (AR0889).
	const limited = (run: Host["jobs"]["run"]): Host["jobs"]["run"] => (machine, argv, asked, input) => {
		assert.equal(asked, options.timeoutSeconds ?? DEFAULTS.timeoutSeconds, `${argv[3]} is run with timeoutSeconds`);
		const hangs = argv.includes("[sound]") && existsSync(join(bin, "mode")) && readFileSync(join(bin, "mode"), "utf8") === "hang";
		return run(machine, argv, hangs ? asked : DEFAULTS.timeoutSeconds, input);
	};
	await fake.setup({ setup: (host) => plugin.setup({ ...host, jobs: { ...host.jobs, run: limited(host.jobs.run) } }) });
	const command = fake.commands.find((each) => each.name === "reel");
	const [bin, media] = [temporaryFolder(), temporaryFolder()];
	for (const [name, text] of [["nice", NICE], ["ffprobe", FFPROBE], ["ffmpeg", FFMPEG]] as const) {
		writeFileSync(join(bin, name), text);
		chmodSync(join(bin, name), 0o755);
	}
	const [picture, clip, recording, music] = [join(media, "board.jpg"), join(media, "terminal.mp4"), join(media, "voice.ogg"), join(media, "bed.mp3")];
	for (const [file, streams] of [[picture, ["video"]], [clip, ["video", "audio"]], [recording, ["audio"]], [music, ["audio"]]] as const) writeFileSync(file, JSON.stringify({ streams }));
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
	// The reel `launch` from `given` over the base spec, a voice of 3.5 s made for it and its sheet; the sheet's key.
	const make = async (given: Readonly<Record<string, unknown>> = {}): Promise<string> => {
		writeFileSync(join(media, "spec.json"), JSON.stringify({ ...spec, ...given }));
		assert.equal((await reel("spec", "launch", join(media, "spec.json"))).code, 0);
		writeFileSync(join(folder, "voice.wav"), "a voice");
		const part = voicePart(JSON.parse(readFileSync(join(folder, "spec.json"), "utf8")), options.engine === "chatterbox" ? "chatterbox" : "piper");
		writeFileSync(join(folder, "words.json"), JSON.stringify({ voice: part, seconds: 3.5, words }));
		const sheet = await reel("sheet", "launch");
		assert.equal(sheet.code, 0, sheet.err);
		return /^key: ([0-9a-f]{12})$/m.exec(sheet.out)?.[1] ?? "";
	};
	const calls = (tool: string): { args: string[] }[] =>
		existsSync(join(bin, "calls.jsonl")) ? readFileSync(join(bin, "calls.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter((call) => call.tool === tool) : [];
	const set = (file: "mode" | "size" | "probe" | "lufs", what: string | undefined) => (what === undefined ? rmSync(join(bin, file), { force: true }) : writeFileSync(join(bin, file), what));
	const left = () => readdirSync(folder).filter((name) => !/^[0-9a-f]{12}\./.test(name)).sort();
	const copy = (key: "music" | "picture") => {
		const kept = JSON.parse(readFileSync(join(folder, "spec.json"), "utf8"));
		return join(folder, key === "music" ? kept.music : kept.scenes[0].picture);
	};
	return { reel, make, calls, set, left, copy, folder, media: { picture, clip, recording, music }, lockFile: join(fake.host.folder, "reel.lock") };
}

const refused = (line: string): Out => ({ code: 1, out: "", err: `refused: ${line}` });
const MIB = 1024 * 1024;
const FILES = ["captions.ass", "cover.jpg", "reel.mp4", "sheet.jpg", "spec.json", "voice.wav", "words.json"];

test("render: the sound measured, reel.mp4 encoded from the sheet's film and the voice, checked, its cover, under nice; the reel and the meta line printed", async (t) => {
	const { reel, make, calls, set, left, folder } = await load(t, { timeoutSeconds: 7 });
	const key = await make();
	const sheetGraph = calls("ffmpeg")[0]?.args.find((arg) => arg.includes("[sheet]")) ?? "";
	const before = calls("ffmpeg").length;
	const result = await reel("render", "launch", "--sheet", key);
	const [video, cover] = [join(folder, "reel.mp4"), join(folder, "cover.jpg")];
	assert.deepEqual(result, {
		code: 0,
		out: [
			`reel launch rendered: ${video}, 1080x1920, 3.5 s, 0.0 MiB, -14.1 LUFS`,
			`cover: ${cover}`,
			`arthur meta draft new --kind reel --networks <nets> --video ${video} --cover ${cover} --ai --text-file <caption> --project <p>`,
		].join("\n"),
		err: "",
	});
	const [measure, encode, still, loudness, ...more] = calls("ffmpeg").slice(before).map((call) => call.args);
	assert.deepEqual(more, [], "four ffmpeg calls: no watch copy for a small reel");
	const part = encode?.at(-1) ?? "";
	assert.match(part, new RegExp(`^${folder}/\\.\\d+\\.reel\\.mp4$`), "encoded under a temporary name");
	const graph = encode?.[(encode?.indexOf("-filter_complex") ?? 0) + 1] ?? "";
	const level = "volume=9.4dB,alimiter=limit=0.631:level=false:attack=0.1:release=1,loudnorm=I=-14:TP=-2";
	assert.equal(graph, `${sheetGraph.split(";").slice(0, -1).join(";")};[2:a]aformat=channel_layouts=stereo,${level},apad[sound]`, "the sheet's film, the voice in stereo raised 9.4 dB from -23.4 LUFS");
	assert.deepEqual(encode?.slice(encode.indexOf("-filter_complex") - 2, encode.indexOf("-filter_complex")), ["-i", join(folder, "voice.wav")]);
	const sound = encode?.slice(5, encode.indexOf("-filter_complex")) ?? [];
	const measuring = ["-filter_complex", "[2:a]aformat=channel_layouts=stereo,ebur128=framelog=quiet", "-t", "3.5", "-f", "null", "-"];
	assert.deepEqual(measure, ["-nostdin", "-hide_banner", "-nostats", ...sound, ...measuring], "the sound as the encode mixes it, measured over the film's length");
	const output = ["-map", "[film]", "-map", "[sound]", "-t", "3.5", "-r", "30", "-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
	assert.deepEqual(encode?.slice(encode.indexOf("-filter_complex") + 2), [...output, "-crf", "16", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", part]);
	assert.deepEqual(still?.slice(4), ["-y", "-ss", "1", "-i", part, "-frames:v", "1", "-q:v", "2", still?.at(-1)], "the cover at the first key frame, 1 s");
	assert.match(still?.at(-1) ?? "", new RegExp(`^${folder}/\\.\\d+\\.cover\\.jpg$`));
	assert.deepEqual(loudness, ["-nostdin", "-hide_banner", "-nostats", "-i", part, "-map", "0:a", "-af", "ebur128=framelog=quiet", "-f", "null", "-"]);
	const probes = calls("nice").slice(-5).map((call) => call.args.slice(0, 4));
	const ffmpeg = ["-n", "10", "ffmpeg", "-nostdin"];
	assert.deepEqual(probes, [ffmpeg, ffmpeg, ["-n", "10", "ffprobe", "-v"], ffmpeg, ffmpeg], "each under nice");
	assert.equal(readFileSync(cover, "utf8"), `cover of ${JSON.stringify(still)}`);
	assert.match(readFileSync(video, "utf8"), /^encode of /);
	assert.deepEqual(left(), FILES, "no temporary file left, no watch copy");
	rmSync(join(folder, "captions.ass"));
	assert.equal((await reel("render", "launch", "--sheet", key)).code, 0, "captions.ass made again from the inputs the key pins");
	assert.match(readFileSync(join(folder, "captions.ass"), "utf8"), /^Dialogue: 0,0:00:00\.20,0:00:01\.50,Caption,,0,0,0,,\{\\k50\}Cześć,/m);
	for (const [measured, gain] of [["-8.7", "-5.3"], ["-14.0", "0.0"], ["-70.0", "56.0"]]) {
		set("lufs", measured);
		assert.equal((await reel("render", "launch", "--sheet", key)).code, 0, measured);
		const turned = calls("ffmpeg").findLast((call) => call.args.includes("[sound]"))?.args.find((arg) => arg.includes("apad[sound]")) ?? "";
		assert.ok(turned.endsWith(`[2:a]aformat=channel_layouts=stereo,${level.replace("9.4dB", `${gain}dB`)},apad[sound]`), `${measured} LUFS: ${turned}`);
	}
});

test("music: looped under the voice and ducked while it speaks, then the mix measured and brought to -14 LUFS", async (t) => {
	const { reel, make, calls, copy, folder, media } = await load(t);
	const key = await make({ music: media.music });
	assert.equal((await reel("render", "launch", "--sheet", key)).code, 0);
	const encode = calls("ffmpeg").find((call) => call.args.includes("[sound]"))?.args ?? [];
	const at = encode.indexOf("-filter_complex");
	assert.deepEqual(encode.slice(at - 6, at), ["-i", join(folder, "voice.wav"), "-stream_loop", "-1", "-i", copy("music")]);
	const mix = "[2:a]asplit[voice][duck];[3:a]volume=0.3[music];[music][duck]sidechaincompress=threshold=0.02:ratio=8:release=400[bed];[voice][bed]amix=inputs=2:duration=first:normalize=0,aformat=channel_layouts=stereo";
	assert.ok(encode[at + 1]?.endsWith(`;${mix},volume=9.4dB,alimiter=limit=0.631:level=false:attack=0.1:release=1,loudnorm=I=-14:TP=-2,apad[sound]`), encode[at + 1]);
	const measure = calls("ffmpeg").find((call) => call.args.includes(`${mix},ebur128=framelog=quiet`))?.args ?? [];
	assert.deepEqual(measure.slice(measure.indexOf("-filter_complex") - 6, measure.indexOf("-filter_complex")), encode.slice(at - 6, at), "the music measured with the voice");
});

test("a voice past scenes that all give their seconds: the render prints the sheet's line; none when the voice ends with them or a scene has no seconds", async (t) => {
	const { reel, make, set, media } = await load(t);
	const render = async (first: number, second?: number) => {
		const key = await make({ scenes: [{ picture: media.picture, seconds: first }, { clip: media.clip, ...(second === undefined ? {} : { seconds: second }) }] });
		const result = await reel("render", "launch", "--sheet", key);
		assert.equal(result.code, 0, result.err);
		return result.out.split("\n");
	};
	// make's voice lasts 3.5 s, its words ending at 0.6, 0.9 and 1.5 s.
	set("probe", JSON.stringify({ programs: [], streams: [{ width: 1080, height: 1920 }], format: { duration: "1.000000" } }, null, 4));
	const long = await render(0.5, 0.5);
	assert.equal(long[1], `reel launch: the voice runs 2.5 s past the film's end at 1 s, cut from "Arthur." on; give the scenes more seconds, or leave one scene without its own seconds`);
	assert.deepEqual([long.length, long.at(-1)?.startsWith("arthur meta draft new ")], [4, true], "one line more, the meta line still last");
	set("probe", undefined);
	assert.equal((await render(1.75, 1.75)).length, 3, "ends with the scenes");
	assert.equal((await render(2)).length, 3, "a scene without its own seconds");
});

test("watch.mp4, 720x1280 at CRF 28, made only for a reel over 20 MiB: not at exactly 20 MiB, at 20 MiB and 1 byte; a later small reel removes it", async (t) => {
	const { reel, make, calls, set, left, folder } = await load(t);
	const key = await make();
	set("size", String(20 * MIB));
	const exactly = await reel("render", "launch", "--sheet", key);
	assert.equal(exactly.out.split("\n")[0], `reel launch rendered: ${join(folder, "reel.mp4")}, 1080x1920, 3.5 s, 20.0 MiB, -14.1 LUFS`);
	assert.deepEqual([exactly.out.includes("watch:"), left()], [false, FILES], "exactly 20 MiB");
	set("size", String(20 * MIB + 1));
	const before = calls("ffmpeg").length;
	const over = await reel("render", "launch", "--sheet", key);
	const watch = join(folder, "watch.mp4");
	assert.equal(over.out.split("\n")[2], `watch: ${watch}, 720x1280, since reel.mp4 is over 20 MiB`);
	assert.deepEqual(left(), [...FILES, "watch.mp4"].sort());
	const made = calls("ffmpeg").slice(before).find((call) => call.args.includes("scale=720:1280"))?.args ?? [];
	const part = calls("ffmpeg").at(-1)?.args[4];
	const options = ["-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-crf", "28", "-c:a", "copy"];
	assert.deepEqual(made.slice(4), ["-y", "-i", part, "-vf", "scale=720:1280", ...options, made.at(-1)]);
	assert.equal(readFileSync(watch, "utf8"), `watch of ${JSON.stringify(made)}`);
	set("size", undefined);
	assert.equal((await reel("render", "launch", "--sheet", key)).code, 0);
	assert.deepEqual(left(), FILES, "the watch copy of the larger reel before goes");
});

test("--ai only for a voice the speak plugin said, by either engine: none for a recording, with its script or without", async (t) => {
	for (const engine of ["piper", "chatterbox"]) {
		const { reel, make, media } = await load(t, { engine });
		const line = async (voice: Readonly<Record<string, string>>) => (await reel("render", "launch", "--sheet", await make({ voice }))).out.split("\n").at(-1) ?? "";
		assert.match(await line({ text: "Cześć, tu Arthur." }), / --ai --text-file <caption> --project <p>$/, engine);
		assert.match(await line({ file: media.recording, text: "Cześć, tu Arthur." }), /\.jpg --text-file <caption> --project <p>$/, engine);
		assert.match(await line({ file: media.recording }), /\.jpg --text-file <caption> --project <p>$/, engine);
	}
});

test("refused before any ffmpeg call: no key, or a key the inputs no longer match; another reel at work; nothing written", async (t) => {
	const { reel, make, calls, left, copy, folder, lockFile } = await load(t);
	assert.deepEqual(await reel("render", "launch", "--sheet", "000000000000"), refused("no reel launch; arthur reel list names them"));
	const key = await make();
	const before = calls("ffmpeg").length;
	const none = refused("no key: arthur reel render launch --sheet <key>, the key arthur reel sheet launch printed for the sheet the owner saw");
	for (const args of [["render", "launch"], ["render", "launch", "--sheet"], ["render", "launch", "--key", key], ["render", "launch", key]]) assert.deepEqual(await reel(...args), none, args.join(" "));
	const changed = (what: string) => refused(`the reel changed since sheet ${what}; make a new sheet`);
	assert.deepEqual(await reel("render", "launch", "--sheet", "0123456789ab"), changed("0123456789ab"), "another key");
	assert.deepEqual(await reel("render", "launch", "--sheet", key.toUpperCase()), changed(key.toUpperCase()), "the key in capitals");
	const words = readFileSync(join(folder, "words.json"), "utf8");
	const changes: readonly [string, () => void][] = [
		["voice.wav", () => writeFileSync(join(folder, "voice.wav"), "another voice")],
		["voice.wav gone", () => rmSync(join(folder, "voice.wav"))],
		["words.json", () => writeFileSync(join(folder, "words.json"), words.replace('"start":0.7', '"start":0.71'))],
		["words.json gone", () => rmSync(join(folder, "words.json"))],
		["a media copy edited in place", () => writeFileSync(copy("picture"), JSON.stringify({ streams: ["video"], edited: true }))],
	];
	for (const [what, change] of changes) {
		change();
		assert.deepEqual(await reel("render", "launch", "--sheet", key), changed(key), what);
		await make();
	}
	const spec = JSON.parse(readFileSync(join(folder, "spec.json"), "utf8"));
	writeFileSync(join(folder, "spec.json"), JSON.stringify({ ...spec, accent: "#000000" }, null, "\t"));
	assert.deepEqual(await reel("render", "launch", "--sheet", key), changed(key), "spec.json edited");
	writeFileSync(join(folder, "spec.json"), JSON.stringify({ ...spec, speed: 7 }));
	assert.match((await reel("render", "launch", "--sheet", key)).err, /^refused: reel launch is broken: /);
	const lock = takeLock(lockFile);
	t.after(() => "release" in lock && lock.release());
	assert.deepEqual(await reel("render", "launch", "--sheet", key), refused(`another arthur reel (pid ${process.pid}) is at work; one reel at a time: run this again once it ends`));
	assert.deepEqual(calls("ffmpeg").filter((call) => call.args.includes("[sound]")), [], "no render ran");
	assert.equal(calls("ffmpeg").length - before, 5, "only the 5 sheets made again");
	assert.ok(!existsSync(join(folder, "reel.mp4")) && !existsSync(join(folder, "cover.jpg")), left().join(", "));
});

test("a failed render leaves the reel.mp4 and cover.jpg before whole and no temporary file: each step's failure, a timeout, a wrong film", async (t) => {
	const { reel, make, set, left, folder } = await load(t, { timeoutSeconds: 1 });
	const key = await make();
	assert.equal((await reel("render", "launch", "--sheet", key)).code, 0);
	const [video, cover, watch] = [join(folder, "reel.mp4"), join(folder, "cover.jpg"), join(folder, "watch.mp4")];
	const whole = () => [readFileSync(video, "utf8"), readFileSync(cover, "utf8")];
	const before = whole();
	const film = (streams: readonly Readonly<Record<string, unknown>>[], duration?: string) =>
		JSON.stringify({ programs: [], streams, ...(duration === undefined ? {} : { format: { duration } }) }, null, 4);
	const [square, wide, tall] = [[{ width: 1080, height: 1080 }], [{ width: 1920, height: 1920 }], [{ width: 1080, height: 1920 }]];
	const rows: readonly [string, string, string | undefined, string | undefined, string][] = [
		["measuring fails", "measure", undefined, undefined, `${video}: ffmpeg: -: No space left on device`],
		["no loudness measured", "unmeasured", undefined, undefined, `${video}: ffmpeg's ebur128 prints no loudness for it`],
		["encode fails", "encode", undefined, undefined, `${video}: ffmpeg: ${video}: No space left on device`],
		["ffprobe: a square film", "", film(square, "3.500000"), undefined, `${video}: ffprobe finds 1080x1080, 3.500000 s in it, not 1080x1920, 3.5 s`],
		["ffprobe: a film too wide", "", film(wide, "3.5"), undefined, `${video}: ffprobe finds 1920x1920, 3.5 s in it, not 1080x1920, 3.5 s`],
		["ffprobe: no video", "", film([], "3.5"), undefined, `${video}: ffprobe finds no video, 3.5 s in it, not 1080x1920, 3.5 s`],
		["ffprobe: no duration", "", film(tall), undefined, `${video}: ffprobe finds 1080x1920, no s in it, not 1080x1920, 3.5 s`],
		["ffprobe: too long", "", film(tall, "3.76"), undefined, `${video}: ffprobe finds 1080x1920, 3.76 s in it, not 1080x1920, 3.5 s`],
		["ffprobe: too short", "", film(tall, "3.24"), undefined, `${video}: ffprobe finds 1080x1920, 3.24 s in it, not 1080x1920, 3.5 s`],
		["cover fails", "cover", undefined, undefined, `${cover}: ffmpeg: ${cover}: No space left on device`],
		["watch fails", "watch", undefined, String(20 * MIB + 1), `${watch}: ffmpeg: ${watch}: No space left on device`],
		["loudness fails", "loudness", undefined, undefined, `${video}: ffmpeg: -: No space left on device`],
		["no loudness printed", "quiet", undefined, undefined, `${video}: ffmpeg's ebur128 prints no loudness for it`],
		["encode hangs", "hang", undefined, undefined, `${video}: ffmpeg: timed out after 1 s`],
	];
	for (const [what, mode, probe, size, line] of rows) {
		set("mode", mode);
		set("probe", probe);
		set("size", size);
		assert.deepEqual(await reel("render", "launch", "--sheet", key), refused(line), what);
		assert.deepEqual([whole(), left()], [before, FILES], what);
	}
	set("mode", "");
	set("size", undefined);
	for (const duration of ["3.75", "3.25"]) {
		set("probe", film(tall, duration));
		assert.equal((await reel("render", "launch", "--sheet", key)).out.split("\n")[0], `reel launch rendered: ${video}, 1080x1920, ${duration} s, 0.0 MiB, -14.1 LUFS`, "a quarter second either way");
	}
});
