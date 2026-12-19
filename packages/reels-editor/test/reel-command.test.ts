import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { type TestContext, test } from "node:test";
import { takeLock } from "@arthur/core/lock";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { reelsEditor } from "../src/reels-editor.ts";

// `arthur reel spec|list|show|drop` against the fake host, with a fake `nice` and `ffprobe` alone on PATH. A media file is JSON
// that tells the fake ffprobe what it holds: its streams; a file that is not JSON is one ffprobe cannot read. docs/commands/reel.md.

// ffprobe `-v error -show_entries stream=codec_type -of json <file>`: its JSON as ffmpeg 6.1 prints it; a file it cannot read
// gets `{}` on stdout, `<file>: <why>` on stderr and code 1. `nice -n 10 <argv>` runs argv. Each logs its call to calls.jsonl.
const NICE = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path"), { spawnSync } = require("node:child_process");
const args = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "nice", args }) + "\\n");
if (args[0] !== "-n" || args[1] !== "10") { process.stderr.write("fake nice: expected -n 10\\n"); process.exit(125); }
const ran = spawnSync(args[2], args.slice(3), { stdio: "inherit" });
if (ran.error) { process.stderr.write("nice: '" + args[2] + "': No such file or directory\\n"); process.exit(127); }
process.exit(ran.status ?? 1);
`;
const FFPROBE = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), input = args.at(-1);
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify({ tool: "ffprobe", args, pid: process.pid, bytes: fs.existsSync(input) ? fs.readFileSync(input, "utf8") : null }) + "\\n");
const fail = (why) => { process.stdout.write("{\\n\\n}\\n"); process.stderr.write(input + ": " + why + "\\n"); process.exit(1); };
if (args.slice(0, -1).join(" ") !== "-v error -show_entries stream=codec_type -of json") { process.stderr.write("Unrecognized option\\n"); process.exit(8); }
if (!fs.existsSync(input)) fail("No such file or directory");
let media;
try { media = JSON.parse(fs.readFileSync(input, "utf8")); } catch { fail("Invalid data found when processing input"); }
// A hang is real: timeoutSeconds kills it through the host's own runner, which a fake clock does not drive; the test kills its orphan.
if (media.hang) setTimeout(() => {}, 30000);
else process.stdout.write(JSON.stringify({ programs: [], streams: media.streams.map((codec_type) => ({ codec_type })) }, null, 4) + "\\n");
`;

type Out = { readonly code: number; readonly out: string; readonly err: string };

async function load(t: TestContext, options: Readonly<Record<string, unknown>> = {}) {
	const fake = fakeHost({ name: "reels-editor", options });
	await fake.setup(reelsEditor(options as never));
	const command = fake.commands.find((each) => each.name === "reel");
	const bin = temporaryFolder();
	for (const [name, text] of [["nice", NICE], ["ffprobe", FFPROBE]] as const) {
		writeFileSync(join(bin, name), text);
		chmodSync(join(bin, name), 0o755);
	}
	const media = temporaryFolder();
	let count = 0;
	// A media file holding `streams`, or bytes ffprobe cannot read.
	const file = (extension: string, streams: readonly string[] | string) => {
		const path = join(media, `media-${++count}${extension}`);
		writeFileSync(path, typeof streams === "string" ? streams : JSON.stringify({ streams }));
		return path;
	};
	const [picture, clip, voice] = [file(".jpg", ["video"]), file(".mp4", ["video", "audio"]), file(".wav", ["audio"])];
	const write = (spec: unknown) => {
		const path = join(media, `spec-${++count}.json`);
		writeFileSync(path, typeof spec === "string" ? spec : JSON.stringify(spec));
		return path;
	};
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
	const calls = (): { tool: string; args: string[]; pid?: number; bytes: string | null }[] =>
		existsSync(join(bin, "calls.jsonl")) ? readFileSync(join(bin, "calls.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [];
	// Every file of the plugin's folder with its content, the lock left out.
	const files = () => Object.fromEntries(readdirSync(fake.host.folder, { recursive: true, encoding: "utf8" }).filter((path) => path.includes(".") && path !== "reel.lock").sort().map((path) => [path, readFileSync(join(fake.host.folder, path), "utf8")]));
	const spec = { voice: { text: "Cześć, tu Arthur." }, language: "pl", speed: 1, scenes: [{ picture, seconds: 4, title: "Arthur" }, { clip }], captions: "fill", accent: "#FFCC00" };
	return { fake, reel, write, file, calls, files, spec, media: { picture, clip, voice }, folder: fake.host.folder };
}

const refused = (...lines: string[]): Out => ({ code: 1, out: "", err: lines.map((line) => `refused: ${line}`).join("\n") });

test("spec creates a reel: each media file copied under a temporary name, checked there by ffprobe under nice, kept under its hash", async (t) => {
	const { reel, write, spec, file, calls, files, folder, media } = await load(t);
	const music = file(".ac9", ["audio"]);
	const given = { ...spec, voice: { file: media.voice, text: "Cześć." }, music };
	const result = await reel("spec", "launch", write(given));
	assert.deepEqual(result, { code: 0, out: `reel launch created: ${join(folder, "launch", "spec.json")}, 2 scenes`, err: "" });
	const kept = JSON.parse(readFileSync(join(folder, "launch", "spec.json"), "utf8"));
	const copies = [kept.voice.file, kept.scenes[0].picture, kept.scenes[1].clip, kept.music];
	for (const copy of copies) assert.match(copy, /^[0-9a-f]{12}\.(wav|jpg|mp4|ac9)$/);
	assert.deepEqual(kept, { ...given, voice: { file: copies[0], text: "Cześć." }, scenes: [{ ...spec.scenes[0], picture: copies[1] }, { clip: copies[2] }], music: copies[3] });
	assert.deepEqual(copies.map((copy) => readFileSync(join(folder, "launch", copy), "utf8")), [media.voice, media.picture, media.clip, music].map((path) => readFileSync(path, "utf8")));
	const probed = calls().filter((call) => call.tool === "ffprobe");
	assert.deepEqual(calls().filter((call) => call.tool === "nice").map((call) => call.args.slice(0, 3)), probed.map(() => ["-n", "10", "ffprobe"]));
	assert.deepEqual(probed.map((call) => [dirname(call.args.at(-1) ?? ""), /^\.copy-\d\.\d+\.(wav|jpg|mp4|ac9)$/.test(basename(call.args.at(-1) ?? ""))]), probed.map(() => [join(folder, "launch"), true]), "the copy is checked, not the original");
	assert.deepEqual(Object.keys(files()), ["launch/spec.json", ...copies.map((copy) => `launch/${copy}`)].sort(), "no temporary file left");
	await reel("spec", "launch", write(given));
	assert.deepEqual(Object.keys(files()).length, 5, "the same media again: the same copies");
	assert.equal((await reel("show", "launch")).code, 0, "a copy's extension with any digit reads back");
});

test("every refusal of the spec is a line naming the key, the spec checked whole before ffprobe runs or a file is written", async (t) => {
	const { reel, write, spec, calls, files, media } = await load(t, { maxSeconds: 90 });
	const [picture] = spec.scenes;
	const scene = (extra: Readonly<Record<string, unknown>>) => ({ ...spec, scenes: [{ ...picture, ...extra }] });
	const rows: readonly [unknown, string][] = [
		[{ ...spec, colour: "red" }, "colour: unknown key; keys: voice, language, speed, scenes, captions, accent, music"],
		[{ ...spec, voice: { text: "Hej", lang: "pl" } }, "voice.lang: unknown key; keys: text, file"],
		[scene({ zoom: 2 }), "scenes[0].zoom: unknown key; keys: picture, clip, seconds, title"],
		[{ ...spec, voice: undefined }, "voice: expected { text } or { file, text? }, got nothing"],
		[{ ...spec, voice: "Hej" }, 'voice: expected { text } or { file, text? }, got "Hej"'],
		[{ ...spec, voice: {} }, "voice: no text and no file: { text } is spoken by the speak plugin, { file } is a recording"],
		[{ ...spec, voice: { text: " \n " } }, 'voice.text: expected a text that is not blank, got " \\n "'],
		[{ ...spec, voice: { file: media.voice, text: "" } }, 'voice.text: expected a text that is not blank, got ""'],
		[{ ...spec, voice: { file: "voice.wav" } }, 'voice.file: "voice.wav" is not an absolute path'],
		[{ ...spec, voice: { file: 7 } }, "voice.file: expected an absolute path, got 7"],
		[scene({ picture: "pictures/a.jpg" }), 'scenes[0].picture: "pictures/a.jpg" is not an absolute path'],
		[scene({ picture: "/nowhere/a.jpg" }), "scenes[0].picture: no file /nowhere/a.jpg"],
		[scene({ picture: dirname(media.picture) }), `scenes[0].picture: no file ${dirname(media.picture)}`],
		[{ ...spec, music: "music.mp3" }, 'music: "music.mp3" is not an absolute path'],
		[{ ...spec, scenes: [] }, "scenes: expected a list of 1 to 20 scenes, got 0"],
		[{ ...spec, scenes: Array.from({ length: 21 }, () => ({ picture: media.picture })) }, "scenes: expected a list of 1 to 20 scenes, got 21"],
		[{ ...spec, scenes: { picture: media.picture } }, "scenes: expected a list of 1 to 20 scenes, got an object"],
		[{ ...spec, scenes: [media.picture] }, `scenes[0]: expected { picture | clip, seconds?, title? }, got "${media.picture}"`],
		[scene({ clip: media.clip }), "scenes[0]: expected one of picture or clip, got both"],
		[{ ...spec, scenes: [{ seconds: 3 }] }, "scenes[0]: expected one of picture or clip, got neither"],
		[scene({ seconds: 0 }), "scenes[0].seconds: expected seconds over 0, got 0"],
		[scene({ seconds: -1 }), "scenes[0].seconds: expected seconds over 0, got -1"],
		[scene({ seconds: "4" }), 'scenes[0].seconds: expected seconds over 0, got "4"'],
		[{ ...spec, scenes: [{ ...picture, seconds: 45 }, { clip: media.clip, seconds: 45.5 }] }, "scenes: their seconds add up to 90.5, over maxSeconds 90"],
		[scene({ title: " " }), 'scenes[0].title: expected one line of text, got " "'],
		[scene({ title: "One\nTwo" }), 'scenes[0].title: expected one line of text, got "One\\nTwo"'],
		[scene({ title: "One\u0085Two" }), 'scenes[0].title: expected one line of text, got "One\u0085Two"'],
		[{ ...spec, accent: "#FFCC0" }, 'accent: expected a colour #RRGGBB, got "#FFCC0"'],
		[{ ...spec, accent: "FFCC00" }, 'accent: expected a colour #RRGGBB, got "FFCC00"'],
		[{ ...spec, accent: "#GGCC00" }, 'accent: expected a colour #RRGGBB, got "#GGCC00"'],
		[{ ...spec, accent: "#FFCC00 " }, 'accent: expected a colour #RRGGBB, got "#FFCC00 "'],
		[{ ...spec, speed: 0.49 }, "speed: expected a number from 0.5 to 2, got 0.49"],
		[{ ...spec, speed: 2.01 }, "speed: expected a number from 0.5 to 2, got 2.01"],
		[{ ...spec, speed: "1" }, 'speed: expected a number from 0.5 to 2, got "1"'],
		[{ ...spec, language: "de" }, 'language: expected pl or en, got "de"'],
		[{ ...spec, language: "PL" }, 'language: expected pl or en, got "PL"'],
		[{ ...spec, captions: "karaoke" }, 'captions: expected fill or none, got "karaoke"'],
		[[spec], "expected an object { voice, language, speed, scenes, captions, accent, music? }, got a list"],
	];
	for (const [given, line] of rows) {
		const path = write(given);
		assert.deepEqual(await reel("spec", "launch", path), refused(`${path}: ${line}`), line);
	}
	const many = write({ ...spec, language: "de", speed: 3, nope: 1 });
	assert.deepEqual(await reel("spec", "launch", many), refused(`${many}: language: expected pl or en, got "de"`, `${many}: speed: expected a number from 0.5 to 2, got 3`, `${many}: nope: unknown key; keys: voice, language, speed, scenes, captions, accent, music`), "every problem, not the first alone");
	const broken = write("{ voice");
	assert.match((await reel("spec", "launch", broken)).err, new RegExp(`^refused: ${broken}: .*JSON`));
	assert.deepEqual(await reel("spec", "launch", "/nowhere/spec.json"), refused("/nowhere/spec.json: ENOENT: no such file or directory, open '/nowhere/spec.json'"));
	assert.deepEqual([calls(), files()], [[], {}], "no ffprobe ran, nothing was written");
});

test("the limits hold at their edges: 1 and 20 scenes, seconds just over 0 and adding up to maxSeconds, speed 0.5 and 2, accent in lower case", async (t) => {
	const { reel, write, spec, media } = await load(t, { maxSeconds: 90 });
	const accepted = [
		{ ...spec, scenes: [{ clip: media.clip }] },
		{ ...spec, scenes: Array.from({ length: 20 }, () => ({ picture: media.picture, seconds: 4.5 })) },
		{ ...spec, scenes: [{ picture: media.picture, seconds: 45 }, { clip: media.clip }, { picture: media.picture, seconds: 45 }] },
		{ ...spec, scenes: [{ picture: media.picture, seconds: 0.001 }] },
		{ ...spec, speed: 0.5, accent: "#ffcc00", language: "en", captions: "none" },
		{ ...spec, speed: 2 },
		{ ...spec, voice: { file: media.voice } },
		{ ...spec, voice: { file: media.voice, text: "Cześć, tu Arthur." } },
	];
	for (const given of accepted) assert.equal((await reel("spec", "edge", write(given))).code, 0, JSON.stringify(given));
});

test("a file ffprobe cannot read, or without the stream its place needs, is refused naming it; a new reel leaves no folder", async (t) => {
	const { reel, write, spec, file, files, folder, media } = await load(t);
	const text = file(".jpg", "not a picture");
	const sound = file(".mp3", ["audio"]);
	const rows: readonly [unknown, string][] = [
		[{ ...spec, scenes: [{ picture: text }] }, `${text}: ffprobe: ${text}: Invalid data found when processing input`],
		[{ ...spec, scenes: [{ picture: sound }] }, `${sound}: ffprobe finds no video stream in it`],
		[{ ...spec, voice: { file: media.picture } }, `${media.picture}: ffprobe finds no audio stream in it`],
		[{ ...spec, music: media.picture }, `${media.picture}: ffprobe finds no audio stream in it`],
		[{ ...spec, scenes: [...spec.scenes, { clip: sound }] }, `${sound}: ffprobe finds no video stream in it`],
	];
	for (const [given, line] of rows) assert.deepEqual(await reel("spec", "launch", write(given)), refused(line), line);
	assert.deepEqual([files(), existsSync(join(folder, "launch"))], [{}, false], "no folder, no copy, no temporary file");
});

test("ffprobe is killed after timeoutSeconds: the spec is refused naming the file, and a new reel leaves no folder", async (t) => {
	const { reel, write, spec, file, files, folder, calls } = await load(t, { timeoutSeconds: 1 });
	const stuck = file(".jpg", JSON.stringify({ hang: true }));
	t.after(() => calls().forEach(({ pid }) => pid !== undefined && process.kill(pid)));
	assert.deepEqual(await reel("spec", "launch", write({ ...spec, scenes: [{ picture: stuck }] })), refused(`${stuck}: ffprobe: timed out after 1 s`));
	assert.deepEqual([files(), existsSync(join(folder, "launch"))], [{}, false]);
});

test("replacing a reel keeps the voice only when its part is unchanged; a refused one leaves the reel as it was", async (t) => {
	const { reel, write, spec, file, files, folder, media } = await load(t);
	await reel("spec", "launch", write(spec));
	const made = () => ["voice.wav", "words.json"].forEach((name) => writeFileSync(join(folder, "launch", name), name));
	made();
	const other = file(".png", ["video"]);
	const scenes = { ...spec, scenes: [{ picture: other, seconds: 5 }], captions: "none", accent: "#000000" };
	const spec2 = join(folder, "launch", "spec.json");
	assert.deepEqual(await reel("spec", "launch", write(scenes)), { code: 0, out: `reel launch replaced: ${spec2}, 1 scene; its voice part is unchanged: voice.wav and words.json kept`, err: "" });
	assert.deepEqual(Object.keys(files()).filter((name) => !name.endsWith(".png")), ["launch/spec.json", "launch/voice.wav", "launch/words.json"], "the copies the old spec named and the new one does not are removed");
	const before = files();
	assert.equal((await reel("spec", "launch", write({ ...scenes, scenes: [{ picture: file(".jpg", "broken") }] }))).code, 1);
	assert.deepEqual(files(), before, "a refused replacement changes nothing");
	let current: Readonly<Record<string, unknown>> = scenes;
	// One change at a time, each from the spec just written.
	for (const [change, name] of [[{ speed: 1.1 }, "speed"], [{ language: "en" }, "language"], [{ voice: { text: "Inny tekst." } }, "text"], [{ voice: { file: media.voice } }, "file"]] as const) {
		made();
		current = { ...current, ...change };
		const result = await reel("spec", "launch", write(current));
		assert.equal(result.out, `reel launch replaced: ${spec2}, 1 scene; its voice part changed: voice.wav and words.json removed`, name);
		assert.deepEqual(["voice.wav", "words.json"].map((each) => existsSync(join(folder, "launch", each))), [false, false], name);
	}
	assert.equal((await reel("spec", "launch", write({ ...scenes, voice: { file: media.voice } }))).out, `reel launch replaced: ${spec2}, 1 scene`, "nothing made, nothing to say");
	writeFileSync(spec2, "{");
	made();
	assert.match((await reel("spec", "launch", write({ ...scenes, voice: { file: media.voice } }))).out, /its voice part changed: voice\.wav and words\.json removed$/, "a broken spec.json is replaced, the voice with it");
});

test("list, show and drop; a hand-broken spec.json is one line naming it; a name with /, .. or a capital is refused", async (t) => {
	const { reel, write, spec, folder, media } = await load(t);
	assert.deepEqual(await reel("list"), { code: 0, out: "no reels; arthur reel spec <name> <file> makes one", err: "" });
	await reel("spec", "teaser", write({ ...spec, voice: { file: media.voice } }));
	await reel("spec", "launch", write(spec));
	assert.deepEqual(await reel("list"), { code: 0, out: "launch: 2 scenes, 4 s given, pl, voice from text\nteaser: 2 scenes, 4 s given, pl, voice from a file", err: "" });
	const shown = await reel("show", "launch");
	const [head = "", ...json] = shown.out.split("\n");
	assert.equal(head, `reel launch: ${join(folder, "launch")}`);
	const kept = JSON.parse(json.join("\n"));
	assert.deepEqual([kept.scenes[0].picture.startsWith(join(folder, "launch", "")), readFileSync(kept.scenes[1].clip, "utf8")], [true, readFileSync(media.clip, "utf8")], "the copies' paths");
	const file = join(folder, "launch", "spec.json");
	const good = readFileSync(file, "utf8");
	const broken = (why: string) => `reel launch is broken: ${file} is not what arthur reel spec wrote (${why}); run arthur reel spec launch <file> again, or arthur reel drop launch`;
	const copy = JSON.parse(good).scenes[0].picture;
	const edits: readonly [string, string][] = [
		["{", "Expected property name or '}' in JSON at position 1 (line 1 column 2)"],
		[good.replace('"speed": 1', '"speed": 7'), "speed: expected a number from 0.5 to 2, got 7"],
		[good.replace(copy, "../../../../etc/passwd"), 'scenes[0].picture: "../../../../etc/passwd" is not a copy in the reel\'s folder'],
		[good.replace(copy, "voice.wav"), 'scenes[0].picture: "voice.wav" is not a copy in the reel\'s folder'],
		[good.replace(copy, "0123456789ab.jpg"), 'scenes[0].picture: "0123456789ab.jpg" is not a copy in the reel\'s folder'],
		[good.replace(copy, relative(join(folder, "launch"), media.picture)), `scenes[0].picture: "${relative(join(folder, "launch"), media.picture)}" is not a copy in the reel's folder`],
		[good.replace(copy, "spec.json"), 'scenes[0].picture: "spec.json" is not a copy in the reel\'s folder'],
	];
	for (const [text, why] of edits) {
		writeFileSync(file, text);
		assert.deepEqual(await reel("show", "launch"), refused(broken(why)), why);
		assert.deepEqual((await reel("list")).out, `launch: ${broken(why)}\nteaser: 2 scenes, 4 s given, pl, voice from a file`, why);
	}
	writeFileSync(file, good);
	assert.deepEqual(await reel("drop", "launch"), { code: 0, out: `reel launch dropped: ${join(folder, "launch")} removed`, err: "" });
	assert.deepEqual([existsSync(join(folder, "launch")), existsSync(media.picture)], [false, true], "the reel's folder goes, the media it was copied from stays");
	assert.deepEqual(await reel("drop", "launch"), refused("no reel launch; arthur reel list names them"));
	assert.deepEqual(await reel("show", "launch"), refused("no reel launch; arthur reel list names them"));
	mkdirSync(join(folder, "half"));
	assert.deepEqual(await reel("show", "half"), refused("no reel half; arthur reel list names them"), "a folder without spec.json is no reel");
	assert.deepEqual(await reel("drop", "half"), { code: 0, out: `reel half dropped: ${join(folder, "half")} removed`, err: "" }, "but a crash's leftover is dropped");
	const name = (given: string) => refused(`reel name ${JSON.stringify(given)}: lowercase letters, digits and single dashes, at most 64, such as launch-teaser`);
	for (const bad of ["a/b", "..", "../teaser", "Launch", "-a", "a-", "a--b", "a b", "x".repeat(65)]) {
		for (const verb of ["show", "drop"]) assert.deepEqual(await reel(verb, bad), name(bad), `${verb} ${bad}`);
		assert.deepEqual(await reel("spec", bad, write(spec)), name(bad), `spec ${bad}`);
	}
	assert.deepEqual(await reel("spec", "x".repeat(64), write(spec)).then((result) => result.code), 0, "64 characters");
	assert.deepEqual(await reel("spec", "2026-q1", write(spec)).then((result) => result.code), 0, "a digit first");
	assert.deepEqual(readdirSync(folder).sort(), ["2026-q1", "half", "reel.lock", "teaser", "x".repeat(64)].filter((name) => existsSync(join(folder, name))), "nothing written outside a reel's own folder");
	assert.deepEqual(readdirSync(dirname(folder)).filter((name) => name.includes("teaser") || name === "b"), [], "a name that climbs out wrote nothing beside the plugin's folder");
});

test("usage: a verb it does not know, or the wrong count of words, is exit 2 with the usage line", async (t) => {
	const { reel } = await load(t);
	const usage = {
		code: 2,
		out: "",
		err: "usage: arthur reel spec <name> <file> | arthur reel voice <name> | arthur reel sheet <name> | arthur reel render <name> --sheet <key> | arthur reel list | arthur reel show <name> | arthur reel drop <name>",
	};
	const rows = [[], ["publish", "a"], ["toString"], ["list", "a"], ["show"], ["drop", "a", "b"], ["spec", "a"], ["spec", "a", "b", "c"], ["voice"], ["voice", "a", "b"], ["sheet"], ["sheet", "a", "b"], ["render"], ["render", "a", "--sheet", "k", "x"]];
	for (const args of rows) assert.deepEqual(await reel(...args), usage, args.join(" "));
});

test("one reel at a time: while another holds the lock, spec, voice and drop are refused and change nothing; list and show still read", async (t) => {
	const { reel, write, spec, folder, files } = await load(t);
	await reel("spec", "launch", write(spec));
	const before = files();
	const lock = takeLock(join(folder, "reel.lock"));
	t.after(() => "release" in lock && lock.release());
	const busy = refused(`another arthur reel (pid ${process.pid}) is at work; one reel at a time: run this again once it ends`);
	assert.deepEqual(await reel("spec", "teaser", write(spec)), busy);
	assert.deepEqual(await reel("drop", "launch"), busy);
	assert.deepEqual(await reel("voice", "launch"), busy);
	assert.equal((await reel("show", "launch")).code, 0);
	assert.deepEqual(files(), before);
	if ("release" in lock) lock.release();
	assert.equal((await reel("drop", "launch")).code, 0, "free again once released");
});
