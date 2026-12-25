import type { Host } from "@arthur/core/plugin";
import type { Chatterbox, Language } from "./speak-options.ts";

// Chatterbox (AR0838), speak's second engine: the text in lines of at most 300 characters, one `generate` each in one process of the venv's python,
// under systemd's CPU, memory and time caps (time 60 s over the caller's, for a killed caller), into one WAV. Needs: speak-tools.ts. docs/speak.md.

// Offline, at nice 10, never without the watermarker: `<language> <reference> <wav> <cpu>`, one line of text per stdin line.
export const PROGRAM = `import os, sys
os.nice(10)
os.environ["HF_HUB_OFFLINE"] = "1"
language, reference, wav, cpu = sys.argv[1:]
import perth
if perth.PerthImplicitWatermarker is None:
    sys.exit("perth has no watermarker (pkg_resources missing: setuptools 81 or later); see arthur doctor")
import torch, torchaudio
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
torch.set_num_threads(int(cpu))
model = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
model.prepare_conditionals(reference)
lines = sys.stdin.buffer.read().decode("utf-8").split("\\n")
parts = [model.generate(line, language_id=language) for line in lines if line]
torchaudio.save(wav, torch.cat(parts, dim=1), model.sr)
`;

// One `generate` stops at 40 s of audio; 300 characters are about 21 s.
const LINE = 300;
const SENTENCE_END = /[.!?…]["'”’“»)\]]* /g;

// `text` in lines of at most 300 characters, each cut at its last sentence end, else at its last space, else mid-word, between two characters.
export function textLines(text: string): string[] {
	const lines: string[] = [];
	let rest = text.replace(/\s+/g, " ").trim();
	while (rest.length > LINE) {
		// One character more than a line holds: the space a full line is cut at.
		const head = rest.slice(0, LINE + 1);
		const sentence = [...head.matchAll(SENTENCE_END)].at(-1);
		const space = head.lastIndexOf(" ");
		const cut = sentence !== undefined ? sentence.index + sentence[0].length - 1 : space > 0 ? space : rest.codePointAt(LINE - 1)! > 0xffff ? LINE - 1 : LINE;
		lines.push(rest.slice(0, cut));
		rest = rest.slice(cut).trimStart();
	}
	return [...lines, rest];
}

// `text` spoken into `wav`, or a rejection with `chatterbox: <why>`.
export async function chatterboxWav(jobs: Host["jobs"], chatterbox: Chatterbox, language: Language, text: string, wav: string): Promise<void> {
	const { python, reference, cpu, memory, timeoutSeconds } = chatterbox;
	const caps = ["-p", `CPUQuota=${cpu * 100}%`, "-p", `MemoryMax=${memory}`, "-p", "MemorySwapMax=0", "-p", `RuntimeMaxSec=${timeoutSeconds + 60}`];
	const argv = ["systemd-run", "--user", "--scope", "--quiet", "--collect", ...caps, "--", python, "-I", "-c", PROGRAM, language, reference, wav, String(cpu)];
	const done = await jobs.run("local", argv, timeoutSeconds, `${textLines(text).join("\n")}\n`);
	if (done.code === 0) return;
	// No code: a signal ended it, the time limit's own or another's (the kernel's over the memory cap).
	const late = `timed out after ${timeoutSeconds} s`;
	const why =
		done.code !== null
			? done.stderr.trim().split(/[\r\n]+/).at(-1)?.trim() || `exited with code ${done.code}`
			: done.stderr.endsWith(`${late}\n`)
				? late
				: `killed (over memory ${memory}, or a signal)`;
	throw new Error(`chatterbox: ${why}`);
}
