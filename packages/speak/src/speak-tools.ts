import { spawnSync } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import type { Requirement } from "@arthur/core/plugin";
import { type Chatterbox, DEFAULTS, type Language, type SpeakOptions } from "./speak-options.ts";

// What speaking needs on this server (AR0553): `piper` and `ffmpeg` on PATH and each voice's model with its config beside it.
// Chatterbox (AR0838), when its option is given: the venv's python with its packages and the cached model, the reference clip
// and `systemd-run`. `arthur doctor` lists them, none critical; a text is spoken only when none it needs is missing. docs/speak.md.

const COSTS = "a reply to a voice note goes as text alone, and arthur say refuses";
// A voice name as rhasspy/piper-voices names it: `<language>_<REGION>-<speaker>-<quality>`, its folder on Hugging Face.
const PUBLISHED = /^(([a-z]{2,3})_[A-Z]{2})-([a-z0-9_]+)-(x_low|low|medium|high)$/;

// The voice's model: a path as given, a name in `folder`, the plugin's own (`<home>/speak/`).
export const voiceFile = (voice: string, folder: string): string => (voice.startsWith("/") ? voice : join(folder, "voices", `${voice}.onnx`));

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

const executable = (path: string): boolean => {
	try {
		accessSync(path, constants.X_OK);
		return isFile(path);
	} catch {
		return false;
	}
};

// Whether an executable file `name` is in a folder of PATH, as the shell finds it.
const onPath = (name: string) => (process.env.PATH ?? "").split(delimiter).some((dir) => executable(join(dir || ".", name)));
const ffmpeg = { name: "ffmpeg", absent: () => (onPath("ffmpeg") ? undefined : "ffmpeg not found on PATH"), fix: "sudo apt-get install -y ffmpeg" };

// Each requirement for `languages`: `absent` says why it is missing, undefined when it is there.
function needs(options: SpeakOptions, folder: string, languages: readonly Language[]) {
	const voices = languages.flatMap((language) => {
		const voice = options.voices[language];
		// Every reply's voice note is English (AR0842), so `voices` without `en` is missing too, not only unlisted.
		if (voice === undefined) return language === "en" ? [{ name: "voice en", absent: () => "no voice for en in voices", fix: `give speak's voices an en, such as en: "${DEFAULTS.voices.en}"` }] : [];
		const file = voiceFile(voice, folder);
		const [, region = "", code = "", speaker = "", quality = ""] = PUBLISHED.exec(voice) ?? [];
		const url = `https://huggingface.co/rhasspy/piper-voices/resolve/main/${code}/${region}/${speaker}/${quality}/${voice}.onnx`;
		const fix = code === "" || voice.startsWith("/") ? `put the voice at ${file} and its config at ${file}.json (https://huggingface.co/rhasspy/piper-voices)` : `curl -fL --create-dirs -o ${file} ${url} && curl -fL -o ${file}.json ${url}.json`;
		const absent = () => [file, `${file}.json`].filter((each) => !isFile(each)).map((each) => `no file ${each}`)[0];
		return [{ name: `voice ${language}`, absent, fix }];
	});
	return [
		{ name: "piper", absent: () => (onPath("piper") ? undefined : "piper not found on PATH"), fix: "pipx install piper-tts (https://github.com/OHF-Voice/piper1-gpl), which puts piper on PATH" },
		...voices,
		ffmpeg,
	];
}

// The reason of the first of `checks` that is missing, as a refusal says it.
function first(checks: readonly { readonly absent: () => string | undefined }[]): string | undefined {
	for (const check of checks) {
		const why = check.absent();
		if (why !== undefined) return `${why}; see arthur doctor`;
	}
	return undefined;
}

// Why `language` cannot be spoken by piper, the first thing missing (`<why>; see arthur doctor`), or undefined.
export const missing = (options: SpeakOptions, folder: string, language: Language): string | undefined => first(needs(options, folder, [language]));

const noPython = (python: string) => (executable(python) ? undefined : `no executable python at ${python}`);
// Chatterbox's needs outside its python: the clip and systemd, which caps it.
const around = ({ reference }: Chatterbox) => [
	{ absent: () => (isFile(reference) ? undefined : `no file ${reference}`), fix: `put the clip whose voice Chatterbox speaks with at ${reference}` },
	{ absent: () => (onPath("systemd-run") ? undefined : "systemd-run not found on PATH"), fix: "Chatterbox needs Linux with a systemd user manager, which has systemd-run" },
];

// Why Chatterbox cannot speak, without starting its python, or undefined.
export const missingChatterbox = (chatterbox: Chatterbox): string | undefined => first([{ absent: () => noPython(chatterbox.python) }, ...around(chatterbox), ffmpeg]);

// The doctor's look inside the venv, one line: `ok <versions>`, or what is missing. The files are those `from_pretrained` of
// chatterbox-tts 0.1.7 loads: a cache without one of them is no model.
export const PROBE = `import sys
from importlib import metadata
def missing(what):
    print(what)
    sys.exit()
try:
    chatterbox = metadata.version("chatterbox-tts")
except metadata.PackageNotFoundError:
    missing("no-chatterbox")
try:
    import pkg_resources
except ImportError:
    missing("no-pkg_resources")
from huggingface_hub import snapshot_download
try:
    snapshot_download("ResembleAI/chatterbox", revision="main", local_files_only=True, allow_patterns=["ve.pt", "t3_mtl23ls_v2.safetensors", "s3gen.pt", "grapheme_mtl_merged_expanded_v1.json", "conds.pt", "Cangjie5_TC.json"])
except Exception:
    missing("no-model")
print(f"ok chatterbox-tts {chatterbox}, torch {metadata.version('torch')}, setuptools {metadata.version('setuptools')}")
`;

const quoted = (text: string) => `'${String(text).replaceAll("'", "'\\''")}'`;

// What the doctor finds first: `ok (<versions>)`, or why it is missing and the fix.
function look(chatterbox: Chatterbox): { readonly answer: string; readonly fix?: string } {
	const { python } = chatterbox;
	const missed = (why: string, fix: string) => ({ answer: `missing: ${why}`, fix });
	const pip = `uv pip install --python ${quoted(python)}`;
	const install = `${pip} torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu && ${pip} chatterbox-tts==0.1.7 'setuptools<81'`;
	const noExecutable = noPython(python);
	if (noExecutable !== undefined) return missed(noExecutable, `uv venv --python 3.11 ${quoted(dirname(dirname(String(python))))} && ${install}`);
	const ran = spawnSync(python, ["-I", "-c", PROBE], { encoding: "utf8", timeout: 8000, killSignal: "SIGKILL" });
	const said = ran.stdout?.trim().split("\n").at(-1) ?? "";
	if (said === "no-chatterbox") return missed("no chatterbox-tts in the venv", install);
	if (said === "no-pkg_resources") return missed("no pkg_resources for the watermarker: setuptools 81 or later", `${pip} 'setuptools<81'`);
	if (said === "no-model") return missed("no cached model (about 3.0 GB)", `${quoted(python)} -c "from chatterbox.mtl_tts import ChatterboxMultilingualTTS as M; M.from_pretrained(device='cpu')"`);
	if (!said.startsWith("ok ")) return missed(`python failed: ${ran.error?.message ?? (ran.stderr?.trim().split("\n").at(-1) || `exited with code ${ran.status}`)}`, ran.signal ? `see why it does not answer in 8 s: ${quoted(python)} -I -c 'import pkg_resources, huggingface_hub'` : install);
	for (const need of around(chatterbox)) {
		const why = need.absent();
		if (why !== undefined) return missed(why, need.fix);
	}
	return { answer: `ok (${said.slice("ok ".length)})` };
}

function chatterboxRequirement(chatterbox: Chatterbox): Requirement {
	let fix = "";
	return {
		name: "chatterbox",
		check: () => {
			const found = look(chatterbox);
			fix = found.fix ?? "";
			return found.answer;
		},
		costs: "speak.say with engine chatterbox refuses",
		// The fix of what this run's check found.
		get fix() {
			return fix;
		},
		critical: false,
	};
}

export function requirements(options: SpeakOptions, folder: string): Requirement[] {
	const piper = needs(options, folder, ["pl", "en"]).map(({ name, absent, fix }) => ({
		name,
		check: () => {
			const why = absent();
			return why === undefined ? "ok" : `missing: ${why}`;
		},
		// A reply's voice note is always English (AR0842), so without the Polish voice it still goes.
		costs: name === "voice pl" ? "arthur say and a reel voiced by Piper refuse a Polish text" : COSTS,
		fix,
		critical: false,
	}));
	return options.chatterbox === undefined ? piper : [...piper, chatterboxRequirement(options.chatterbox)];
}
