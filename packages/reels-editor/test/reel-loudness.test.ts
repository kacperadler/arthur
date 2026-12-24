import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { voicePart } from "../src/reel-voice.ts";
import { reelsEditor } from "../src/reels-editor.ts";

// AR0829: `arthur reel render` by the real ffmpeg brings the film's sound to -14 LUFS with a true peak of at most -1.5 dB,
// whatever its voice. ebur128 reads the rendered reel.mp4; a 6 s voice over one plain clip keeps the render short.
const ffmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
// Like speech: syllables of a quarter second, each of sharp pulses at 120 Hz (a voice's glottal pulses), in phrases of 1.8 s
// with a pause of 1.2 s after each. Its peaks stand 17 dB over its loudness, where one loudnorm pass gave up 4 dB of it.
const SPEECH = "0.9*pow(sin(PI*120*t)\\,200)*sin(PI*mod(t\\,0.25)/0.25)*lt(mod(t\\,3)\\,1.8)";
const STEADY = "0.1*sin(2*PI*220*t)";

async function render(t: TestContext, voice: string): Promise<{ readonly lufs: number; readonly peak: number }> {
	const fake = fakeHost({ name: "reels-editor", options: {} });
	await fake.setup(reelsEditor({} as never));
	const command = fake.commands.find((each) => each.name === "reel");
	const reel = async (...args: string[]) => {
		t.mock.method(console, "log", () => {});
		const errors: string[] = [];
		t.mock.method(console, "error", (text: string) => errors.push(text));
		const code = (await command?.run({ args, project: undefined })) ?? 0;
		t.mock.restoreAll();
		assert.equal(code, 0, errors.join("\n"));
	};
	const [media, folder] = [temporaryFolder(), join(fake.host.folder, "loud")];
	const make = (file: string, ...argv: string[]) => {
		const ran = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...argv, join(media, file)]);
		assert.equal(ran.status, 0, ran.stderr.toString());
	};
	make("clip.mp4", "-f", "lavfi", "-i", "color=c=gray:s=108x192:r=30:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p");
	make("voice.wav", "-f", "lavfi", "-i", `aevalsrc=${voice}:s=22050:d=6`, "-af", "highpass=f=80");
	writeFileSync(join(media, "spec.json"), JSON.stringify({ voice: { text: "Cześć." }, language: "pl", speed: 1, scenes: [{ clip: join(media, "clip.mp4") }], captions: "fill", accent: "#FFCC00" }));
	await reel("spec", "loud", join(media, "spec.json"));
	writeFileSync(join(folder, "voice.wav"), readFileSync(join(media, "voice.wav")));
	writeFileSync(join(folder, "words.json"), JSON.stringify({ voice: voicePart(JSON.parse(readFileSync(join(folder, "spec.json"), "utf8")), "piper"), seconds: 6, words: [] }));
	const logged: string[] = [];
	t.mock.method(console, "log", (text: string) => logged.push(text));
	await command?.run({ args: ["sheet", "loud"], project: undefined });
	t.mock.restoreAll();
	const key = /^key: ([0-9a-f]{12})$/m.exec(logged.join("\n"))?.[1] ?? "";
	await reel("render", "loud", "--sheet", key);
	const read = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-i", join(folder, "reel.mp4"), "-map", "0:a", "-af", "ebur128=framelog=quiet:peak=true", "-f", "null", "-"]);
	const summary = read.stderr.toString();
	return { lufs: Number(/\bI:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]), peak: Number(/True peak:\s+Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1]) };
}

for (const [what, voice] of [
	["a voice like speech, its phrases apart", SPEECH],
	["a steady voice", STEADY],
] as const) {
	test(`${what} renders at -14 LUFS within 0.5, its true peak at most -1.5 dB`, { skip: !ffmpeg && "no ffmpeg on PATH" }, async (t) => {
		const { lufs, peak } = await render(t, voice);
		t.diagnostic(`${lufs} LUFS, true peak ${peak} dB`);
		assert.ok(Math.abs(lufs + 14) <= 0.5, `${lufs} LUFS`);
		assert.ok(peak <= -1.5, `true peak ${peak} dB`);
	});
}
