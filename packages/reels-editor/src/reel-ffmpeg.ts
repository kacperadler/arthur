import { existsSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { captions } from "./reel-captions.ts";
import { readSpec, reelKey, type Scene } from "./reel-spec.ts";
import { current, voicePart } from "./reel-voice.ts";
import type { ReelOptions } from "./reels-editor.ts";

// `arthur reel sheet <name>` (AR0819, T4 of AR0815's plan): the reel's film as one ffmpeg graph, its scenes cut to the voice's
// length with the captions drawn on them, and its key frames tiled into `sheet.jpg`, which the owner sees before any render;
// the key pins the render to the inputs he saw. docs/commands/reel.md, "The sheet".

export const FPS = 30;
// The sheet: at most 12 key frames, each 324x576 (a tenth of the film's pixels), 6 in a row.
const MOST = 12;
const ROW = 6;
// Fills 1080x1920, cropping what spills over, whatever the media's shape.
const COVER = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920";

export type Cut = { readonly first: number; readonly frames: number; readonly scene: Scene };

// A value as one option of a filter inside a graph: escaped for the option, then for the graph (ffmpeg-filters, "Notes on
// filtergraph escaping"), so that a path holding ' : , [ ] ; or \ reaches the filter as it is.
export const quote = (value: string) => value.replace(/[\\':]/g, "\\$&").replace(/[\\'[\],;]/g, "\\$&");

// Each scene's first frame and its count of frames: its own seconds, or an even share of the voice's time they leave.
export function cuts(scenes: readonly Scene[], seconds: number): Cut[] {
	const own = (scene: Scene) => (scene.seconds === undefined ? 0 : Math.max(1, Math.round(scene.seconds * FPS)));
	const rest = scenes.filter((scene) => scene.seconds === undefined).length;
	const left = Math.round(seconds * FPS) - scenes.reduce((sum, scene) => sum + own(scene), 0);
	const share = rest === 0 ? 0 : Math.floor(left / rest);
	if (rest > 0 && share < 1) throw new Error(`the scenes' own seconds leave none of the voice's ${seconds} s to the ${rest} without; give those seconds, or shorten the others`);
	let first = 0;
	return scenes.map((scene) => {
		const frames = scene.seconds === undefined ? share : own(scene);
		first += frames;
		return { first: first - frames, frames, scene };
	});
}

// The frames the sheet shows: each scene's middle and each cut, spread evenly over the film when there are more than 12.
export function keyFrames(timed: readonly Cut[]): number[] {
	const all = [...new Set(timed.flatMap(({ first, frames }, index) => [...(index === 0 ? [] : [first]), first + Math.floor(frames / 2)]))];
	return all.length <= MOST ? all : Array.from({ length: MOST }, (_, k) => all[Math.round((k * (all.length - 1)) / (MOST - 1))] ?? 0);
}

// The film: each picture cover-scaled with a slow zoom to 110 % over its scene; each clip from its start, cover-scaled, at 30
// fps, its last frame held when it is shorter than its scene, its sound never mapped; all cut together, the captions drawn.
export function film(folder: string, timed: readonly Cut[], ass: string): { readonly inputs: string[]; readonly graph: string } {
	const inputs = timed.flatMap(({ scene }) => (scene.picture === undefined ? ["-i", join(folder, scene.clip ?? "")] : ["-loop", "1", "-framerate", `${FPS}`, "-i", join(folder, scene.picture)]));
	const parts = timed.map(({ scene, frames }, i) => {
		const zoom = `zoompan=z='1+0.1*in/${frames}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps=${FPS}`;
		const shape = scene.picture === undefined ? `setpts=PTS-STARTPTS,${COVER},fps=${FPS},tpad=stop=-1:stop_mode=clone` : `${COVER},${zoom}`;
		return `[${i}:v]${shape},trim=end_frame=${frames},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`;
	});
	return { inputs, graph: [...parts, `${timed.map((_, i) => `[v${i}]`).join("")}concat=n=${timed.length}:v=1:a=0,ass=filename=${quote(ass)}[film]`].join(";") };
}

// The reel's captions and its sheet, made from its spec and the voice made for it; the paths and the key printed.
export async function reelSheet(host: Pick<Host, "folder" | "jobs">, options: ReelOptions, name: string): Promise<number> {
	const folder = join(host.folder, name);
	const [sheet, ass, voice, temporary] = [join(folder, "sheet.jpg"), join(folder, "captions.ass"), join(folder, "voice.wav"), join(folder, `.sheet.${process.pid}.jpg`)];
	try {
		const spec = readSpec(folder, name);
		const made = existsSync(voice) ? current(join(folder, "words.json"), voicePart(spec), options.maxSeconds) : undefined;
		if (made === undefined) throw new Error(`reel ${name} has no voice made for its spec; run arthur reel voice ${name} first`);
		const timed = cuts(spec.scenes, made.seconds);
		// The sheet of the inputs before goes first: a failure below leaves no sheet, never one the key printed now does not pin.
		rmSync(sheet, { force: true });
		const titles = timed.map(({ first, frames, scene }) => ({ start: first / FPS, end: (first + frames) / FPS, title: scene.title }));
		writeFileSync(`${ass}.${process.pid}`, captions(made.words, titles, spec.accent, options.font, spec.captions === "fill"));
		renameSync(`${ass}.${process.pid}`, ass);
		const { inputs, graph } = film(folder, timed, ass);
		const frames = keyFrames(timed);
		const label = `drawtext=font=${quote(options.font)}:text=${quote("%{pts:hms}")}:x=12:y=12:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6`;
		const pick = `[film]select=${quote(frames.map((frame) => `eq(n,${frame})`).join("+"))},scale=324:576,${label},tile=${Math.min(ROW, frames.length)}x${Math.ceil(frames.length / ROW)}[sheet]`;
		const argv = ["nice", "-n", "10", "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex", `${graph};${pick}`, "-map", "[sheet]", "-frames:v", "1", "-q:v", "3", temporary];
		const ran = await host.jobs.run("local", argv, options.timeoutSeconds);
		if (ran.code !== 0) throw new Error(`${sheet}: ffmpeg: ${(ran.stderr.trim().split("\n").at(-1)?.trim() || `exited with code ${ran.code ?? "on a signal"}`).replaceAll(temporary, sheet)}`);
		renameSync(temporary, sheet);
		const times = frames.map((frame) => `${Math.round((frame / FPS) * 100) / 100} s`).join(", ");
		console.log(`reel ${name} sheet made: ${sheet}, ${frames.length} key frame${frames.length === 1 ? "" : "s"} at ${times}`);
		console.log(`captions: ${ass}\nvoice: ${voice}\nkey: ${reelKey(folder, spec)}`);
		return 0;
	} catch (error) {
		rmSync(temporary, { force: true });
		console.error(`refused: ${(error as Error).message}`);
		return 1;
	}
}
