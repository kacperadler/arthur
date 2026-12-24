import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { checkOptions, DEFAULTS, reelOptions, reelsEditor, table } from "../src/reels-editor.ts";

// The reels-editor plugin against the fake host: its options, its doctor lines with a fake `ffmpeg`, `ffprobe` and `fc-list`
// alone on PATH, and `arthur reel` refused inside a job by the CLI itself. docs/reels-editor.md.

test("options: the defaults hold with none given, 1 is the least; each other value is refused at load, naming it", async () => {
	const check = (options: Readonly<Record<string, unknown>>) => checkOptions(options).map((problem) => `${problem.path}: ${problem.problem}`);
	assert.deepEqual(reelOptions({}), { font: "Montserrat", maxSeconds: 90, timeoutSeconds: 600, engine: "piper" }, "the defaults docs/reels-editor.md gives");
	assert.deepEqual(check({ font: "9Dumb", maxSeconds: 1, timeoutSeconds: 1 }), []);
	assert.deepEqual(check({ font: "Open Sans-Condensed 9" }), []);
	for (const key of ["maxSeconds", "timeoutSeconds"])
		for (const value of [0, -1, 1.5, "5", null]) assert.deepEqual(check({ [key]: value }), [`${key}: expected a positive whole number, got ${typeof value === "string" ? `"${value}"` : value}`]);
	for (const value of ["", " Montserrat", "Mont,serrat", "Mont\\serrat", "Mont{serrat}", "Montserrat\n", 7])
		assert.deepEqual(check({ font: value }), [`font: expected a font family of letters, digits, spaces and dashes, such as Montserrat, got ${JSON.stringify(value)}`], String(value));
	for (const engine of ["piper", "chatterbox"]) assert.deepEqual(check({ engine }), []);
	for (const value of ["", "Chatterbox", "say", 1, null]) assert.deepEqual(check({ engine: value }), [`engine: expected piper or chatterbox, got ${JSON.stringify(value)}`], String(value));
	assert.deepEqual(check({ nope: 1 }), ["nope: unknown option; options: font, maxSeconds, timeoutSeconds, engine"]);
	assert.deepEqual(check({ maxSeconds: undefined }), [], "an option left undefined is left out");
	const fake = fakeHost({ name: "reels-editor" });
	await fake.setup(reelsEditor());
	assert.deepEqual([fake.commands.map((command) => command.name), fake.commands[0]?.inJob], [["reel"], undefined]);
});

test("arthur.config.example.ts gives reelsEditor every option of its table, each at its default", () => {
	const example = readFileSync(new URL("../../../arthur.config.example.ts", import.meta.url), "utf8");
	const call = /\n\t\treelsEditor\((\{[\s\S]*?\n\t\t\})\),\n/.exec(example);
	assert.ok(call, "the example calls reelsEditor({ ... })");
	const options = Function(`return (${call[1]});`)() as Record<string, unknown>;
	assert.deepEqual(checkOptions(options), []);
	assert.deepEqual(Object.keys(options), Object.keys(table));
	assert.deepEqual(options, DEFAULTS);
});

// `ffmpeg -hide_banner -filters` as ffmpeg 6.1 prints it, the `ass` line only when built with libass.
const FILTERS = (ass: boolean) =>
	[
		"Filters:",
		"  T.. = Timeline support",
		"  .S. = Slice threading",
		"  ..C = Command support",
		"  A = Audio input/output",
		"  V = Video input/output",
		"  N = Dynamic number and/or type of input/output",
		"  | = Source or sink filter",
		" ... asetrate          A->A       Change the sample rate without altering the data.",
		...(ass ? [" ... ass               V->V       Render ASS subtitles onto input video using the libass library."] : []),
		" T.C subtitles         V->V       Render text subtitles onto input video using the libass library.",
		"",
	].join("\n");
// `fc-list : family` as fontconfig prints it: one line per font, its families joined by commas, a dash written `\-`.
const FAMILIES = ["DejaVu Sans Mono", "Unifont\\-JP", "IPAGothic,IPAゴシック", "Montserrat,Montserrat Black", ""].join("\n");
// The arguments each fake answers; any others, it refuses as the tool would refuse an option it does not know.
const ARGS: Readonly<Record<string, string>> = { ffmpeg: "-hide_banner -filters", ffprobe: "-version", "fc-list": ": family" };

// A folder for PATH with the fakes named, each printing `out` and exiting with `code`.
function tools(fakes: Readonly<Record<string, { readonly out: string; readonly code?: number; readonly err?: string }>>): string {
	const dir = temporaryFolder();
	for (const [name, { out, code = 0, err = "" }] of Object.entries(fakes)) {
		const refuse = `if (process.argv.slice(2).join(" ") !== ${JSON.stringify(ARGS[name])}) { process.stderr.write("Unrecognized option\\n"); process.exit(8); }`;
		writeFileSync(join(dir, name), `#!${process.execPath}\n${refuse}\nprocess.stdout.write(${JSON.stringify(out)});\nprocess.stderr.write(${JSON.stringify(err)});\nprocess.exitCode = ${code};\n`);
		chmodSync(join(dir, name), 0o755);
	}
	return dir;
}

async function doctor(dir: string, options: Readonly<Record<string, unknown>> = {}) {
	const PATH = process.env.PATH;
	process.env.PATH = dir;
	try {
		const lines = await reelsEditor().doctor?.(options, undefined as never);
		return await Promise.all((lines ?? []).map(async (line) => [line.name, await line.check(), line.fix, line.critical] as const));
	} finally {
		process.env.PATH = PATH;
	}
}

test("doctor: ffmpeg (ffmpeg, ffprobe and the ass filter) and font (fc-list : family), none critical, each missing named", async () => {
	const ok = { ffmpeg: { out: FILTERS(true) }, ffprobe: { out: "ffprobe version 6.1.1-3ubuntu5\n" }, "fc-list": { out: FAMILIES } };
	const ffmpeg = (check: string) => ["ffmpeg", check, "sudo apt-get install -y ffmpeg", false] as const;
	const font = (check: string, fix = "sudo apt-get install -y fonts-montserrat") => ["font", check, fix, false] as const;
	assert.deepEqual(await doctor(tools(ok)), [ffmpeg("ok"), font("ok")]);
	assert.deepEqual(await doctor(tools({ ...ok, ffmpeg: { out: FILTERS(false) } })), [ffmpeg("missing: ffmpeg has no ass filter: it was built without libass"), font("ok")]);
	assert.deepEqual((await doctor(tools({ ffmpeg: ok.ffmpeg, "fc-list": ok["fc-list"] })))[0], ffmpeg("missing: ffprobe not found on PATH"));
	assert.deepEqual((await doctor(tools({})))[0], ffmpeg("missing: ffmpeg not found on PATH; ffprobe not found on PATH"));
	assert.deepEqual((await doctor(tools({ ...ok, ffmpeg: { out: "", code: 1, err: "ffmpeg version 6.1.1\nffmpeg: error while loading shared libraries: libass.so.9\n" } })))[0], ffmpeg("missing: ffmpeg -hide_banner -filters: ffmpeg: error while loading shared libraries: libass.so.9"), "the last line it printed");
	assert.deepEqual((await doctor(tools({ ...ok, ffprobe: { out: "", code: 3 } })))[0], ffmpeg("missing: ffprobe -version: exited with code 3"), "a failure that prints nothing");
	assert.deepEqual((await doctor(tools({ ...ok, "fc-list": { out: FAMILIES.replace("Montserrat,", "Montserrat Alternates,") } })))[1], font("missing: fc-list : family lists no Montserrat"), "a family is matched whole");
	assert.deepEqual((await doctor(tools({ ...ok, "fc-list": { out: "" } })))[1], font("missing: fc-list : family lists no Montserrat"));
	assert.deepEqual((await doctor(tools({ ffmpeg: ok.ffmpeg, ffprobe: ok.ffprobe })))[1], font("missing: fc-list not found on PATH"));
	const other = (name: string) => doctor(tools(ok), { font: name }).then((lines) => lines[1]);
	assert.deepEqual(await other("montserrat black"), font("ok", "install the font family montserrat black, then fc-cache -f"), "case is not a difference");
	assert.deepEqual(await other("Unifont-JP"), font("ok", "install the font family Unifont-JP, then fc-cache -f"), "a dash fc-list escapes");
	assert.deepEqual(await other("IPAGothic"), font("ok", "install the font family IPAGothic, then fc-cache -f"), "the first of a font's families");
	assert.deepEqual(await other("Inter"), font("missing: fc-list : family lists no Inter", "install the font family Inter, then fc-cache -f"));
});

test("inside a job the CLI refuses every arthur reel command before it runs, and writes nothing; outside one it runs with the config's options", () => {
	const folder = temporaryFolder();
	const plugin = new URL("../src/reels-editor.ts", import.meta.url).href;
	writeFileSync(join(folder, "arthur.config.ts"), `import { reelsEditor } from ${JSON.stringify(plugin)};\nexport default { plugins: [{ name: "orchestration", setup() {} }, reelsEditor({ maxSeconds: 3 })] };\n`);
	const spec = { voice: { text: "Hej." }, language: "pl", speed: 1, scenes: [{ picture: "/nowhere/a.jpg", seconds: 4 }], captions: "none", accent: "#000000" };
	writeFileSync(join(folder, "spec.json"), JSON.stringify(spec));
	const cli = fileURLToPath(import.meta.resolve("@arthur/core/cli"));
	const arthur = (job: string | undefined, ...args: string[]) => {
		const env = { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ...(job === undefined ? {} : { ARTHUR_JOB: job }) };
		const ran = spawnSync(process.execPath, [cli, "reel", ...args], { cwd: folder, encoding: "utf8", env });
		return [ran.status, ran.stdout, ran.stderr] as const;
	};
	const refusal = "arthur reel: refused inside a job 2026-12-18-worker-0a1b2c3d: a job runs only the commands its role needs; put what the coordinator should do in your final message\n";
	for (const args of [["spec", "launch", "spec.json"], ["voice", "launch"], ["list"], ["show", "launch"], ["drop", "launch"]])
		assert.deepEqual(arthur("/home/arthur/.arthur/jobs/2026-12-18-worker-0a1b2c3d", ...args), [1, "", refusal], args.join(" "));
	assert.deepEqual(existsSync(join(folder, ".arthur", "reels-editor")) ? readdirSync(join(folder, ".arthur", "reels-editor")) : [], [], "nothing written");
	assert.deepEqual(arthur(undefined, "list"), [0, "no reels; arthur reel spec <name> <file> makes one\n", ""]);
	assert.deepEqual(arthur(undefined, "spec", "launch", "spec.json"), [1, "", "refused: spec.json: scenes[0].picture: no file /nowhere/a.jpg\nrefused: spec.json: scenes: their seconds add up to 4, over maxSeconds 3\n"]);
});
