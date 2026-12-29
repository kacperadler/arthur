import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { getPriority } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { loadConfig } from "@arthur/core";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { PROGRAM, textLines } from "../src/chatterbox.ts";
import { speak } from "../src/speak.ts";
import { checkOptions, speakOptions, table } from "../src/speak-options.ts";
import { PROBE } from "../src/speak-tools.ts";

// speak's Chatterbox engine (AR0838) against the fake host, with fakes of `systemd-run`, the venv's `python`, `piper` and
// `ffmpeg`. A word in the text tells the fake python what to do: `chatterbox-fails`, `-silent`, `-hangs`, `-killed` or `slow`.
// PROGRAM and PROBE also run in a real python3 over stub modules; the model never runs. docs/speak.md.

const VERSIONS = "chatterbox-tts 0.1.7, torch 2.6.0+cpu, setuptools 80.10.2";
// The seconds a run that ends by itself may take: a busy machine takes over 1 s to start a fake, not this long (AR0886).
const LIMIT = 60;

// `--scope` execs what follows `--` in its own process, so a kill reaches the python: the shell's exec does the same.
const SYSTEMD_RUN = `#!/bin/sh
printf '%s\\0' "$@" >>"\${0%/*}/scope"
while [ "$1" != "--" ]; do shift; done
shift
exec "$@"
`;

// The venv's python (`-I -c <program> <language> <reference> <wav> <cpu>`, the lines on stdin; the doctor's `-I -c <probe>`
// answers the file `probe` or all found), piper and ffmpeg, as speak.test.ts fakes them.
const fakeOf = (tool: "python" | "piper" | "ffmpeg", dir: string) => `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const dir = ${JSON.stringify(dir)}, tool = ${JSON.stringify(tool)};
const args = process.argv.slice(2), log = (phase, more) => fs.appendFileSync(path.join(dir, "calls.jsonl"), JSON.stringify({ tool, phase, args, ...more }) + "\\n");
const fail = (text, code) => { process.stderr.write(text); process.exit(code); };
if (tool === "python" && args[2].includes("snapshot_download")) {
	const said = fs.existsSync(path.join(dir, "probe")) ? fs.readFileSync(path.join(dir, "probe"), "utf8") : ${JSON.stringify(`ok ${VERSIONS}`)};
	process.stderr.write("UserWarning: pkg_resources is deprecated as an API.\\n");
	if (said === "crash") fail("Traceback (most recent call last):\\nImportError: no huggingface_hub\\n", 1);
	else console.log(said);
} else if (tool === "ffmpeg") {
	log("start");
	const wav = fs.readFileSync(args[args.indexOf("-i") + 1], "utf8");
	if (wav.includes("ffmpeg-fails")) { fs.writeFileSync(args.at(-1), "OggS half"); fail("Unknown encoder 'libopus'\\n", 8); }
	fs.writeFileSync(path.resolve(dir, args.at(-1)), "ogg:" + wav);
	log("end");
} else {
	const text = fs.readFileSync(0, "utf8");
	log("start", { stdin: text });
	// Resolved in the fakes' own folder: a wrong argv (a mutant's) must not write into the checkout.
	const wav = path.resolve(dir, String(tool === "piper" ? args[args.indexOf("--output_file") + 1] : args[5]));
	const said = tool === "piper" ? "piper|" + text : "chatterbox|" + args[3] + "|" + args[4] + "|" + text;
	if (/chatterbox-(fails|raises|silent|hangs|killed)/.test(text)) fs.writeFileSync(wav, "RIFF half");
	// A progress bar as tqdm draws one, with no newline after it.
	if (text.includes("chatterbox-hangs")) { process.stderr.write("Sampling:   5%|5    | 49/1000"); setInterval(() => {}, 1000); }
	else if (text.includes("chatterbox-fails")) fail("Sampling:   5%\\rSampling:   6%\\rRuntimeError: out of tea\\n", 1);
	else if (text.includes("chatterbox-raises")) fail("Traceback (most recent call last):\\nValueError: Unsupported language_id\\n", 1);
	else if (text.includes("chatterbox-silent")) process.exit(3);
	// A killed run whose own lines hold the time limit's words, not last: still killed.
	else if (text.includes("chatterbox-killed")) { process.stderr.write("timed out after ${LIMIT} s\\nSampling:   5%\\n"); process.kill(process.pid, "SIGKILL"); }
	else setTimeout(() => { fs.writeFileSync(wav, said); log("end"); }, text.includes("slow") ? 300 : 0);
}
`;

function executable(path: string, content: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content);
	chmodSync(path, 0o755);
}

// A folder for PATH with the fakes, the venv's python below it, and the reference clip.
function machine() {
	const dir = temporaryFolder();
	const python = join(dir, "venv", "bin", "python");
	const reference = join(dir, "ref-darkman.wav");
	writeFileSync(reference, "a made-up clip");
	executable(python, fakeOf("python", dir));
	for (const tool of ["piper", "ffmpeg"] as const) executable(join(dir, tool), fakeOf(tool, dir));
	executable(join(dir, "systemd-run"), SYSTEMD_RUN);
	const calls = (): { tool: string; phase: string; args: string[]; stdin?: string }[] =>
		existsSync(join(dir, "calls.jsonl")) ? readFileSync(join(dir, "calls.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [];
	const scope = () => (existsSync(join(dir, "scope")) ? readFileSync(join(dir, "scope"), "utf8").split("\0").slice(0, -1) : []);
	return { dir, python, reference, calls, scope };
}

// Runs `fn` with only `dir` on PATH: the fakes start by absolute paths.
async function onPath<T>(dir: string, fn: () => Promise<T>): Promise<T> {
	const PATH = process.env.PATH;
	process.env.PATH = dir;
	try {
		return await fn();
	} finally {
		process.env.PATH = PATH;
	}
}

// The plugin with `chatterbox` set over the machine's python and clip, `more` beside it, and the default Piper voices there.
async function load(chatterbox: Readonly<Record<string, unknown>> = {}, more: Readonly<Record<string, unknown>> = {}) {
	const box = machine();
	const options = { chatterbox: { python: box.python, reference: box.reference, ...chatterbox }, ...more };
	const fake = fakeHost({ name: "speak", options });
	mkdirSync(join(fake.host.folder, "voices"));
	for (const voice of ["pl_PL-gosia-medium", "en_US-lessac-medium"]) for (const file of [`${voice}.onnx`, `${voice}.onnx.json`]) writeFileSync(join(fake.host.folder, "voices", file), "voice");
	await fake.setup(speak(options as never));
	const asked = (text: string, ask: unknown = { engine: "chatterbox" }) => fake.call<Promise<string>>("speak.say", text, ask);
	const say = (text: string, ask?: unknown) => onPath(box.dir, () => asked(text, ask));
	const left = () => readdirSync(fake.host.folder).filter((name) => name !== "voices").sort();
	return { ...box, fake, asked, say, left };
}

test("systemd-run and ffmpeg are found in any folder of PATH", async () => {
	const { dir, asked } = await load();
	assert.ok((await onPath(`${temporaryFolder()}:${dir}`, () => asked("Hello."))).endsWith(".ogg"));
});

test("speak.say with engine chatterbox: the venv's python under systemd's caps, the text on its stdin, then ffmpeg's voice note; the WAV is removed", async () => {
	const { say, scope, calls, python, reference, left } = await load();
	const path = await say("Hello there.");
	const wav = path.replace(/\.ogg$/, ".wav");
	assert.equal(readFileSync(path, "utf8"), `ogg:chatterbox|en|${reference}|Hello there.\n`);
	assert.deepEqual(scope(), ["--user", "--scope", "--quiet", "--collect", "-p", "CPUQuota=400%", "-p", "MemoryMax=8G", "-p", "MemorySwapMax=0", "-p", "RuntimeMaxSec=1860", "--", python, "-I", "-c", PROGRAM, "en", reference, wav, "4"]);
	assert.deepEqual(calls().filter((call) => call.phase === "start").map((call) => call.tool), ["python", "ffmpeg"], "piper never runs");
	assert.deepEqual(left(), [path.split("/").at(-1)]);
	const capped = await load({ cpu: 2, memory: "25%", timeoutSeconds: 9 });
	await capped.say("Hello.");
	assert.deepEqual(capped.scope().slice(4, 12), ["-p", "CPUQuota=200%", "-p", "MemoryMax=25%", "-p", "MemorySwapMax=0", "-p", "RuntimeMaxSec=69"]);
	assert.equal(capped.scope().at(-1), "2");
});

test("the language is the one given, else the guessed one; a language with no Piper voice is still Chatterbox's", async () => {
	const { say, reference } = await load({}, { voices: { en: "en_US-lessac-medium" } });
	const rows: readonly [string, "pl" | "en" | undefined, "pl" | "en"][] = [
		["Cześć, tu Arthur.", undefined, "pl"],
		["Hello.", undefined, "en"],
		["Zobacz to.", "pl", "pl"],
		["Cześć, tu Arthur.", "en", "en"],
	];
	for (const [text, language, spoken] of rows) assert.equal(readFileSync(await say(text, { language, engine: "chatterbox" }), "utf8"), `ogg:chatterbox|${spoken}|${reference}|${text}\n`, `${text} ${language}`);
});

test("textLines: at most 300 characters a line, cut at the last sentence end, else at the last space, else mid-word; white space is one space", () => {
	const [x, y] = ["x".repeat(149), "y".repeat(149)];
	assert.deepEqual(textLines(`${x}. ${y}`), [`${x}. ${y}`], "300 characters are one line");
	assert.deepEqual(textLines(`${x}. ${y}y`), [`${x}.`, `${y}y`], "301 are two, cut at the sentence end");
	for (const end of [".", "!", "?", "…", '."', ".'", ".”", "!’", ".“", "?»", ".)", ".]"]) {
		const first = `${"a".repeat(100)}${end}`;
		assert.deepEqual(textLines(`${first} ${"b ".repeat(150)}end`)[0], first, `the sentence end ${end} over a later space`);
	}
	assert.deepEqual(textLines(`One. Two. ${"c".repeat(300)}`), ["One. Two.", "c".repeat(300)], "the last sentence end that fits");
	assert.deepEqual(textLines(`${"d".repeat(299)}. tail`), [`${"d".repeat(299)}.`, "tail"], "a sentence of 300 characters fits its line");
	assert.deepEqual(textLines(`${"e".repeat(300)} tail`), ["e".repeat(300), "tail"], "a space after 300 characters");
	assert.deepEqual(textLines(`${"f".repeat(200)} v3.5${"g".repeat(200)}`), ["f".repeat(200), `v3.5${"g".repeat(200)}`], "a stop with no space after it ends no sentence");
	assert.deepEqual(textLines("ab ".repeat(150)), ["ab ".repeat(100).trim(), "ab ".repeat(50).trim()]);
	assert.deepEqual(textLines("z".repeat(650)), ["z".repeat(300), "z".repeat(300), "z".repeat(50)]);
	// The 301st character decides: a space there ends a full line, past an earlier one; a 302nd never fits.
	assert.deepEqual(textLines(`a ${"b".repeat(298)} tail`), [`a ${"b".repeat(298)}`, "tail"]);
	assert.deepEqual(textLines(`${"a".repeat(301)} tail`), ["a".repeat(300), "a tail"]);
	assert.deepEqual(textLines(`a ${"b".repeat(300)}`), ["a", "b".repeat(300)], "a space at the second character is a cut too");
	// An emoji is two code units: a mid-word cut never parts them, whether one straddles the 300th or ends on it.
	assert.deepEqual(textLines(`a${"😀".repeat(200)}`), [`a${"😀".repeat(149)}`, "😀".repeat(51)]);
	assert.deepEqual(textLines("😀".repeat(200)), ["😀".repeat(150), "😀".repeat(50)]);
	assert.deepEqual(textLines("  One.\n\nTwo\u2028three.\r\n"), ["One. Two three."]);
});

test("a long text goes to one process, a line per part", async () => {
	const { say, calls } = await load();
	const [one, two] = [`${"Tak ".repeat(50).trim()}.`, `${"Nie ".repeat(40).trim()}.`];
	await say(`${one} ${two}`);
	assert.deepEqual(calls().filter((call) => call.tool === "python" && call.phase === "start").map((call) => call.stdin), [`${one}\n${two}\n`]);
});

test("refused before anything runs, each naming why: another engine, another key, no chatterbox option, no python, no clip, no systemd-run, no ffmpeg", async () => {
	const { say, calls, scope, left, python, reference, dir } = await load({}, { maxChars: 20 });
	const refused = async (ask: unknown, message: string) => assert.rejects(say("Hello.", ask), { message }, message);
	await refused({ engine: "espeak" }, 'speak.say: engine: expected piper or chatterbox, got "espeak"');
	await refused({ engine: null }, "speak.say: engine: expected piper or chatterbox, got null");
	await refused({ engine: "chatterbox", voice: "x" }, "speak.say: unknown key voice in the second argument; keys: language, engine");
	await assert.rejects(say("a".repeat(21)), { message: "the text has 21 characters, over maxChars 20" });
	await assert.rejects(say(" "), { message: "the text is empty" });
	const chatterbox = { engine: "chatterbox" };
	chmodSync(python, 0o644);
	await refused(chatterbox, `no executable python at ${python}; see arthur doctor`);
	rmSync(python);
	mkdirSync(python);
	await refused(chatterbox, `no executable python at ${python}; see arthur doctor`);
	rmSync(python, { recursive: true });
	executable(python, fakeOf("python", dir));
	rmSync(reference);
	await refused(chatterbox, `no file ${reference}; see arthur doctor`);
	mkdirSync(reference);
	await refused(chatterbox, `no file ${reference}; see arthur doctor`);
	rmSync(reference, { recursive: true });
	writeFileSync(reference, "clip");
	// Each tool on PATH must be a file that runs: not one without the right, not a folder of its name.
	for (const [tool, content] of [["systemd-run", SYSTEMD_RUN], ["ffmpeg", fakeOf("ffmpeg", dir)]] as const) {
		const path = join(dir, tool);
		const missing = `${tool} not found on PATH; see arthur doctor`;
		chmodSync(path, 0o644);
		await refused(chatterbox, missing);
		rmSync(path);
		await refused(chatterbox, missing);
		mkdirSync(path);
		await refused(chatterbox, missing);
		rmSync(path, { recursive: true });
		executable(path, content);
	}
	assert.deepEqual([calls(), scope(), left()], [[], [], []]);

	const without = fakeHost({ name: "speak" });
	await without.setup(speak());
	await assert.rejects(onPath(dir, () => without.call<Promise<string>>("speak.say", "Hello.", chatterbox)), { message: "engine chatterbox: speak has no chatterbox option; give it speak({ chatterbox: { python, reference } })" });
	assert.deepEqual(calls(), []);
});

test("chatterbox failing, hanging past its timeoutSeconds or killed rejects with its line, leaves no file, and the queue goes on", async () => {
	const outcome = (asked: Promise<string>) => asked.then((path) => path.endsWith(".ogg"), (error: Error) => error.message);
	const { dir, asked, left } = await load({ timeoutSeconds: LIMIT, memory: "6G" }, { timeoutSeconds: LIMIT });
	const texts = ["chatterbox-fails now", "chatterbox-raises now", "chatterbox-silent now", "chatterbox-killed now", "ffmpeg-fails now", "Fine."];
	const results = await onPath(dir, () => Promise.all(texts.map((text) => outcome(asked(text)))));
	assert.deepEqual(results, ["chatterbox: RuntimeError: out of tea", "chatterbox: ValueError: Unsupported language_id", "chatterbox: exited with code 3", "chatterbox: killed (over memory 6G, or a signal)", "ffmpeg: Unknown encoder 'libopus'", true]);
	assert.equal(left().length, 1, "only the last voice note stays: no WAV, no half OGG");

	// Only the run that hangs gets 1 s, so the text after it is Piper's, which that limit is not for.
	const hung = await load({ timeoutSeconds: 1 }, { timeoutSeconds: LIMIT });
	const after = await onPath(hung.dir, () => Promise.all([outcome(hung.asked("chatterbox-hangs now")), outcome(hung.asked("Fine.", {}))]));
	assert.deepEqual(after, ["chatterbox: timed out after 1 s", true]);
	assert.equal(hung.left().length, 1, "only Piper's voice note stays: no WAV of the hung run");
});

test("no engine named, or piper, is Piper; texts on the two engines are spoken in the order they were asked", async () => {
	const { asked, say, calls, dir, scope } = await load();
	for (const ask of [{}, { engine: "piper" }, { engine: undefined }]) assert.equal(readFileSync(await say("Hi.", ask), "utf8"), "ogg:piper|Hi.\n", JSON.stringify(ask));
	assert.deepEqual(scope(), [], "no systemd-run for Piper");
	const before = calls().length;
	await onPath(dir, () => Promise.all([asked("slow one"), asked("second", {}), asked("third")]));
	assert.deepEqual(
		calls().slice(before).map((call) => `${call.tool} ${call.phase}`),
		["python", "ffmpeg", "piper", "ffmpeg", "python", "ffmpeg"].flatMap((tool) => [`${tool} start`, `${tool} end`]),
	);
});

test("options: chatterbox takes absolute python and reference, caps at their defaults; each wrong one is refused naming it", () => {
	const good = { python: "/v/bin/python", reference: "/v/ref.wav" };
	const paths = (chatterbox: unknown) => checkOptions({ chatterbox }).map((problem) => `${problem.path}: ${problem.problem}`);
	assert.deepEqual(checkOptions({ chatterbox: undefined }), []);
	assert.deepEqual(paths(good), []);
	assert.deepEqual(paths({ ...good, cpu: 1, memory: "25%", timeoutSeconds: 1 }), []);
	assert.deepEqual(speakOptions({ chatterbox: { ...good, cpu: undefined } }).chatterbox, { ...good, cpu: 4, memory: "8G", timeoutSeconds: 1800 });
	assert.deepEqual(speakOptions({ chatterbox: { ...good, cpu: 2, memory: "6G", timeoutSeconds: 9 } }).chatterbox, { ...good, cpu: 2, memory: "6G", timeoutSeconds: 9 });
	assert.equal(speakOptions({}).chatterbox, undefined, "off while left out");
	for (const key of ["python", "reference"]) {
		for (const [value, got] of [["venv/bin/python", '"venv/bin/python"'], ["~/ref.wav", '"~/ref.wav"'], [1, "1"]]) assert.deepEqual(paths({ ...good, [key]: value }), [`chatterbox.${key}: expected an absolute path, got ${got}`]);
		assert.deepEqual(paths({ ...good, [key]: undefined }), [`chatterbox.${key}: expected an absolute path, got nothing`], "both must be given");
	}
	for (const key of ["cpu", "timeoutSeconds"]) for (const value of [0, -1, 1.5]) assert.deepEqual(paths({ ...good, [key]: value }), [`chatterbox.${key}: expected a positive whole number, got ${value}`]);
	for (const [value, got] of [["8GB", '"8GB"'], ["0", '"0"'], [8, "8"]]) assert.deepEqual(paths({ ...good, memory: value }), [`chatterbox.memory: expected systemd MemoryMax syntax such as "8G", "25%" or "infinity", got ${got}`]);
	assert.deepEqual(paths({ ...good, voice: "x" }), ["chatterbox.voice: unknown key; keys: python, reference, cpu, memory, timeoutSeconds"]);
	for (const [value, got] of [[null, "null"], ["on", '"on"'], [[], "a list"]]) assert.deepEqual(paths(value), [`chatterbox: expected an object with python, reference, cpu, memory, timeoutSeconds, got ${got}`]);
});

test("the commented chatterbox block of arthur.config.example.ts, uncommented, gives every option of its table and loads", () => {
	const example = readFileSync(new URL("../../../arthur.config.example.ts", import.meta.url), "utf8");
	const block = /\n\t\t\t\/\/ chatterbox: \{\n[\s\S]*?\n\t\t\t\/\/ \},\n/.exec(example)?.[0];
	assert.ok(block, "a commented chatterbox block");
	const { chatterbox } = Function(`return ({${block.replaceAll("\n\t\t\t// ", "\n")}});`)() as { chatterbox: Record<string, unknown> };
	assert.deepEqual(checkOptions({ chatterbox }), []);
	const entry = table.chatterbox;
	assert.ok(entry !== undefined && "fields" in entry);
	assert.deepEqual(Object.keys(chatterbox), Object.keys(entry.fields));
	assert.deepEqual([chatterbox.cpu, chatterbox.memory, chatterbox.timeoutSeconds], [4, "8G", 1800], "the caps at their defaults");
});

test("arthur doctor's chatterbox line, only with the option: the versions, or the first thing missing with its fix", async () => {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "arthur.config.ts"), "export default {};\n");
	const core = (await loadConfig(join(folder, "arthur.config.ts"))).core;
	const { dir, python, reference } = machine();
	const needs = async (options: Readonly<Record<string, unknown>>) => (await speak().doctor?.(options, core)) ?? [];
	assert.deepEqual((await needs({})).map((need) => need.name), ["piper", "voice pl", "voice en", "ffmpeg"], "none without the option");
	const line = async () => {
		const [need] = (await needs({ chatterbox: { python, reference } })).filter((each) => each.name === "chatterbox");
		assert.ok(need);
		const answer = await onPath(dir, async () => need.check());
		return [answer, answer.startsWith("ok") ? "" : need.fix, need.critical, need.costs];
	};
	const costs = "speak.say with engine chatterbox refuses";
	const missing = async (why: string, fix: string) => assert.deepEqual(await line(), [`missing: ${why}`, fix, false, costs], why);
	const pip = `uv pip install --python '${python}'`;
	const install = `${pip} torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu && ${pip} chatterbox-tts==0.1.7 'setuptools<81'`;
	const clip = `put the clip whose voice Chatterbox speaks with at ${reference}`;
	assert.deepEqual(await line(), [`ok (${VERSIONS})`, "", false, costs]);
	writeFileSync(join(dir, "probe"), `a library's line on stdout\nok ${VERSIONS}`);
	assert.deepEqual(await line(), [`ok (${VERSIONS})`, "", false, costs], "the probe's last line answers");

	rmSync(reference);
	rmSync(join(dir, "systemd-run"));
	// The python's own come first.
	for (const [said, why, fix] of [
		["no-chatterbox", "no chatterbox-tts in the venv", install],
		["no-pkg_resources", "no pkg_resources for the watermarker: setuptools 81 or later", `${pip} 'setuptools<81'`],
		["no-model", "no cached model (about 3.0 GB)", `'${python}' -c "from chatterbox.mtl_tts import ChatterboxMultilingualTTS as M; M.from_pretrained(device='cpu')"`],
		["crash", "python failed: ImportError: no huggingface_hub", install],
	] as const) {
		writeFileSync(join(dir, "probe"), said);
		await missing(why, fix);
	}
	rmSync(join(dir, "probe"));
	await missing(`no file ${reference}`, clip);
	writeFileSync(reference, "clip");
	await missing("systemd-run not found on PATH", "Chatterbox needs Linux with a systemd user manager, which has systemd-run");
	writeFileSync(python, "#!/bin/sh\nexit 127\n");
	await missing("python failed: exited with code 127", install);
	writeFileSync(python, "#!/no/such/interpreter\n");
	const [unstarted] = await line();
	assert.ok(String(unstarted).startsWith("missing: python failed: spawnSync "), String(unstarted));
	// A hung python is killed before the doctor's own 10 s, which a blocked event loop cannot enforce, one ignoring SIGTERM too.
	writeFileSync(python, "#!/bin/sh\ntrap '' TERM\nexec /bin/sleep 20\n");
	const started = Date.now();
	await missing(`python failed: spawnSync ${python} ETIMEDOUT`, `see why it does not answer in 8 s: '${python}' -I -c 'import pkg_resources, huggingface_hub'`);
	assert.ok(Date.now() - started < 10_000, "killed within the doctor's limit");
	const [odd] = (await needs({ chatterbox: { python: join(dir, "it's", "bin", "python"), reference } })).filter((each) => each.name === "chatterbox");
	assert.ok(odd);
	await odd.check();
	assert.ok(odd.fix.startsWith(`uv venv --python 3.11 '${dir}/it'\\''s' && uv pip install --python '${dir}/it'\\''s/bin/python' `), "a quote in a path is quoted for the shell");
	rmSync(python);
	await missing(`no executable python at ${python}`, `uv venv --python 3.11 '${join(dir, "venv")}' && ${install}`);
	const [broken] = (await needs({ chatterbox: null })).filter((each) => each.name === "chatterbox");
	assert.equal(await broken?.check(), "missing: no executable python at undefined", "options the load refuses still give a line");
});

// Stub modules for a real python3 with no site-packages (-S): each answers as the real one's part that PROGRAM or PROBE uses.
function stubs(without: readonly string[] = []): string {
	const dir = temporaryFolder();
	const files: Readonly<Record<string, string>> = {
		"perth.py": "import os\nPerthImplicitWatermarker = None if os.environ.get('NO_MARK') else object\n",
		"torch.py": "threads = []\ndef set_num_threads(n): threads.append(n)\ndef cat(parts, dim): return {'dim': dim, 'parts': parts}\n",
		"torchaudio.py": "import json, os, torch\ndef save(path, audio, rate):\n    json.dump({**audio, 'rate': rate, 'threads': torch.threads, 'nice': os.nice(0)}, open(path, 'w'))\n",
		"chatterbox/__init__.py": "",
		"chatterbox/mtl_tts.py": [
			"import os",
			"offline = os.environ.get('HF_HUB_OFFLINE')",
			"class ChatterboxMultilingualTTS:",
			"    sr = 24000",
			"    @classmethod",
			"    def from_pretrained(cls, device):",
			"        model = cls()",
			"        model.loaded = f'{device} offline={offline}'",
			"        return model",
			"    def prepare_conditionals(self, wav_fpath): self.clip = wav_fpath",
			"    def generate(self, text, language_id): return [self.loaded, self.clip, language_id, text]",
		].join("\n"),
		"chatterbox_tts-0.1.7.dist-info/METADATA": "Metadata-Version: 2.1\nName: chatterbox-tts\nVersion: 0.1.7\n",
		"torch-2.6.0+cpu.dist-info/METADATA": "Metadata-Version: 2.1\nName: torch\nVersion: 2.6.0+cpu\n",
		"setuptools-80.10.2.dist-info/METADATA": "Metadata-Version: 2.1\nName: setuptools\nVersion: 80.10.2\n",
		"pkg_resources.py": "",
		"huggingface_hub.py": [
			"import os",
			"def snapshot_download(repo_id, revision, local_files_only, allow_patterns):",
			"    assert (repo_id, revision, local_files_only) == ('ResembleAI/chatterbox', 'main', True)",
			"    assert allow_patterns == ['ve.pt', 't3_mtl23ls_v2.safetensors', 's3gen.pt', 'grapheme_mtl_merged_expanded_v1.json', 'conds.pt', 'Cangjie5_TC.json']",
			"    if os.environ.get('NO_MODEL'): raise FileNotFoundError('not cached')",
		].join("\n"),
	};
	for (const [path, content] of Object.entries(files)) {
		if (without.includes(path)) continue;
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		writeFileSync(join(dir, path), content);
	}
	return dir;
}
const python3 = (dir: string, argv: readonly string[], env: Readonly<Record<string, string>> = {}, input = "") => spawnSync("python3", ["-S", "-c", ...argv], { encoding: "utf8", input, env: { PATH: process.env.PATH, PYTHONPATH: dir, ...env } });

test("the program: offline and at nice 10, one generate per stdin line in the clip's voice, joined along time; no watermarker, no voice", () => {
	const dir = stubs();
	const wav = join(dir, "out.json");
	const ran = python3(dir, [PROGRAM, "pl", "/v/ref.wav", wav, "3"], {}, "Cześć, tu Arthur.\nPokażę ci\x85trzy rzeczy.\n");
	assert.equal(ran.status, 0, ran.stderr);
	const spoken = (line: string) => ["cpu offline=1", "/v/ref.wav", "pl", line];
	assert.deepEqual(JSON.parse(readFileSync(wav, "utf8")), { dim: 1, parts: [spoken("Cześć, tu Arthur."), spoken("Pokażę ci\x85trzy rzeczy.")], rate: 24000, threads: [3], nice: Math.min(19, getPriority() + 10) });
	rmSync(wav);
	const unmarked = python3(dir, [PROGRAM, "pl", "/v/ref.wav", wav, "3"], { NO_MARK: "1" }, "Tak.\n");
	assert.deepEqual([unmarked.status, unmarked.stderr, existsSync(wav)], [1, "perth has no watermarker (pkg_resources missing: setuptools 81 or later); see arthur doctor\n", false]);
});

test("the doctor's probe: the versions, else chatterbox-tts, pkg_resources or the model's files, in that order", () => {
	const said = (dir: string, env: Readonly<Record<string, string>> = {}) => {
		const ran = python3(dir, [PROBE], env);
		return [ran.status, ran.stdout];
	};
	assert.deepEqual(said(stubs()), [0, `ok ${VERSIONS}\n`]);
	assert.deepEqual(said(stubs(), { NO_MODEL: "1" }), [0, "no-model\n"]);
	assert.deepEqual(said(stubs(["pkg_resources.py"]), { NO_MODEL: "1" }), [0, "no-pkg_resources\n"]);
	assert.deepEqual(said(stubs(["pkg_resources.py", "chatterbox_tts-0.1.7.dist-info/METADATA"])), [0, "no-chatterbox\n"]);
});
