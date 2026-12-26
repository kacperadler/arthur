import { existsSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { captions } from "./reel-captions.ts";
import { readSpec, reelKey, type Scene, type Spec } from "./reel-spec.ts";
import { current, voicePart, type Word } from "./reel-voice.ts";
import type { ReelOptions } from "./reels-editor.ts";

// `arthur reel sheet <name>` (AR0819, T4 of AR0815's plan): the reel's film as one ffmpeg graph, its scenes cut to the voice's
// length with the captions drawn on them, and its key frames tiled into `sheet.jpg`, which the owner sees before any render;
// the key pins the render to the inputs he saw. `arthur reel render <name> --sheet <key>` (AR0820, T5): that film encoded with
// its sound, only while the key still matches. docs/commands/reel.md, "The sheet" and "The render".

export const FPS = 30;
// The sheet: at most 12 key frames, each 324x576 (a tenth of the film's pixels), 6 in a row.
const MOST = 12;
const ROW = 6;
// Fills 1080x1920, cropping what spills over, whatever the media's shape.
const COVER = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920";
const MIB = 1024 * 1024;
// Discord's per-file cap (packages/discord/docs/discord.md): a larger reel also gets a copy small enough for a chat.
const WATCH = 20 * MIB;
const hundredth = (seconds: number) => Math.round(seconds * 100) / 100;

export type Cut = { readonly first: number; readonly frames: number; readonly scene: Scene };

// A value as one option of a filter inside a graph: escaped for the option, then for the graph (ffmpeg-filters, "Notes on
// filtergraph escaping"), so that a path holding ' : , [ ] ; or \ reaches the filter as it is.
export const quote = (value: string) => value.replace(/[\\':]/g, "\\$&").replace(/[\\'[\],;]/g, "\\$&");

// Each scene's first frame and its count of frames: its own seconds, or an even share of the voice's time they leave.
export function cuts(scenes: readonly Scene[], seconds: number): Cut[] {
	const own = (scene: Scene) => (scene.seconds === undefined ? 0 : Math.max(1, Math.round(scene.seconds * FPS)));
	const rest = scenes.filter((scene) => scene.seconds === undefined).length;
	const left = Math.round(seconds * FPS) - scenes.reduce((sum, scene) => sum + own(scene), 0);
	const share = Math.floor(left / rest);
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

// The film: each picture cover-scaled, zoomed to 110 % over its scene by perspective, its corners sent to a 256th of a pixel (zoompan's whole pixels shook it,
// AR0828); each clip from its start, cover-scaled, at 30 fps, its last frame held when shorter than its scene, its sound never mapped; all joined, captioned.
export function film(folder: string, timed: readonly Cut[], ass: string): { readonly inputs: string[]; readonly graph: string } {
	const inputs = timed.flatMap(({ scene }) => (scene.picture === undefined ? ["-i", join(folder, scene.clip ?? "")] : ["-loop", "1", "-framerate", `${FPS}`, "-i", join(folder, scene.picture)]));
	const parts = timed.map(({ scene, frames }, i) => {
		const zoom = "perspective=-W*Z:-H*Z:W+W*Z:-H*Z:-W*Z:H+H*Z:W+W*Z:H+H*Z:interpolation=cubic:sense=destination:eval=frame".replaceAll("Z", `in/${frames * 20}`);
		const shape = scene.picture === undefined ? `setpts=PTS-STARTPTS,${COVER},fps=${FPS},tpad=stop=-1:stop_mode=clone` : `${COVER},${zoom}`;
		return `[${i}:v]${shape},trim=end_frame=${frames},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`;
	});
	return { inputs, graph: [...parts, `${timed.map((_, i) => `[v${i}]`).join("")}concat=n=${timed.length}:v=1:a=0,ass=filename=${quote(ass)}[film]`].join(";") };
}

// One ffmpeg or ffprobe call under nice, killed after timeoutSeconds; a failure names `file`, which its `temporary` output becomes.
async function tool(host: Pick<Host, "jobs">, options: ReelOptions, file: string, temporary: string, argv: readonly string[]) {
	const ran = await host.jobs.run("local", ["nice", "-n", "10", ...argv], options.timeoutSeconds);
	if (ran.code !== 0) throw new Error(`${file}: ${argv[0]}: ${(ran.stderr.trim().split("\n").at(-1)?.trim() || `exited with code ${ran.code ?? "on a signal"}`).replaceAll(temporary, file)}`);
	return ran;
}

// The voice made for the reel's spec as it is now, and its scenes timed to it: where the sheet and the render both start.
function timing(folder: string, name: string, spec: Spec, options: ReelOptions) {
	const made = existsSync(join(folder, "voice.wav")) ? current(join(folder, "words.json"), voicePart(spec, options.engine), options.maxSeconds) : undefined;
	if (made === undefined) throw new Error(`reel ${name} has no voice made for its spec; run arthur reel voice ${name} first`);
	const timed = cuts(spec.scenes, made.seconds);
	return { made, timed, past: overrun(name, timed, made.seconds, made.words) };
}

// The line for a voice longer, by a frame as cuts counts it, than scenes that all give their seconds: the film ends first (AR0852).
function overrun(name: string, timed: readonly Cut[], seconds: number, words: readonly Word[]): string | undefined {
	const frames = timed.reduce((sum, each) => sum + each.frames, 0);
	if (timed.some(({ scene }) => scene.seconds === undefined) || Math.round(seconds * FPS) <= frames) return undefined;
	const end = frames / FPS;
	const lost = words.find((word) => word.end > end);
	const cut = lost === undefined ? "cutting no word" : `cut from "${lost.word}" on`;
	return `reel ${name}: the voice runs ${hundredth(seconds - end)} s past the film's end at ${hundredth(end)} s, ${cut}; give the scenes more seconds, or leave one scene without its own seconds`;
}

// `captions.ass` for the timed scenes, written under a temporary name and renamed; its path.
function writeCaptions(folder: string, spec: Spec, words: readonly Word[], timed: readonly Cut[], font: string): string {
	const ass = join(folder, "captions.ass");
	const titles = timed.map(({ first, frames, scene }) => ({ start: first / FPS, end: (first + frames) / FPS, title: scene.title }));
	writeFileSync(`${ass}.${process.pid}`, captions(words, titles, spec.accent, font, spec.captions === "fill"));
	renameSync(`${ass}.${process.pid}`, ass);
	return ass;
}

// The reel's captions and its sheet, made from its spec and the voice made for it; the paths and the key printed.
export async function reelSheet(host: Pick<Host, "folder" | "jobs">, options: ReelOptions, name: string): Promise<number> {
	const folder = join(host.folder, name);
	const [sheet, voice, temporary] = [join(folder, "sheet.jpg"), join(folder, "voice.wav"), join(folder, `.sheet.${process.pid}.jpg`)];
	try {
		const spec = readSpec(folder, name);
		const { made, timed, past } = timing(folder, name, spec, options);
		// The sheet of the inputs before goes first: a failure below leaves no sheet, never one the key printed now does not pin.
		rmSync(sheet, { force: true });
		const ass = writeCaptions(folder, spec, made.words, timed, options.font);
		const { inputs, graph } = film(folder, timed, ass);
		const frames = keyFrames(timed);
		const label = `drawtext=font=${quote(options.font)}:text=${quote("%{pts:hms}")}:x=12:y=12:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6`;
		const pick = `[film]select=${quote(frames.map((frame) => `eq(n,${frame})`).join("+"))},scale=324:576,${label},tile=${Math.min(ROW, frames.length)}x${Math.ceil(frames.length / ROW)}[sheet]`;
		const argv = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex", `${graph};${pick}`, "-map", "[sheet]", "-frames:v", "1", "-q:v", "3", temporary];
		await tool(host, options, sheet, temporary, argv);
		renameSync(temporary, sheet);
		const times = frames.map((frame) => `${hundredth(frame / FPS)} s`).join(", ");
		console.log(`reel ${name} sheet made: ${sheet}, ${frames.length} key frame${frames.length === 1 ? "" : "s"} at ${times}`);
		if (past !== undefined) console.log(past);
		console.log(`captions: ${ass}\nvoice: ${voice}\nkey: ${reelKey(folder, spec)}`);
		return 0;
	} catch (error) {
		rmSync(temporary, { force: true });
		console.error(`refused: ${(error as Error).message}`);
		return 1;
	}
}

// The film of the sheet whose key is `key`, with the voice and the music, as `reel.mp4`; its cover, and a copy to watch in a chat
// when it is large. Each made under a temporary name and renamed once ffprobe and ebur128 read it: a failure leaves the reel before.
export async function reelRender(host: Pick<Host, "folder" | "jobs">, options: ReelOptions, name: string, key: string | undefined): Promise<number> {
	const folder = join(host.folder, name);
	const pair = (file: string) => [join(folder, file), join(folder, `.${process.pid}.${file}`)] as const;
	const [reel, cover, watch] = [pair("reel.mp4"), pair("cover.jpg"), pair("watch.mp4")];
	try {
		if (key === undefined) throw new Error(`no key: arthur reel render ${name} --sheet <key>, the key arthur reel sheet ${name} printed for the sheet the owner saw`);
		const spec = readSpec(folder, name);
		const voiced = existsSync(join(folder, "voice.wav")) && existsSync(join(folder, "words.json"));
		if (!voiced || reelKey(folder, spec) !== key) throw new Error(`the reel changed since sheet ${key}; make a new sheet`);
		const { made, timed, past } = timing(folder, name, spec, options);
		const { inputs, graph } = film(folder, timed, writeCaptions(folder, spec, made.words, timed, options.font));
		const [seconds, voice] = [timed.reduce((sum, { frames }) => sum + frames, 0) / FPS, timed.length];
		// The music looped under the voice, ducked while it speaks; in stereo, as the film holds it, so its true peak is the film's.
		const mix = `${spec.music === undefined ? `[${voice}:a]` : `[${voice}:a]asplit[voice][duck];[${voice + 1}:a]volume=0.3[music];[music][duck]sidechaincompress=threshold=0.02:ratio=8:release=400[bed];[voice][bed]amix=inputs=2:duration=first:normalize=0,`}aformat=channel_layouts=stereo`;
		const sound = [...inputs, "-i", join(folder, "voice.wav"), ...(spec.music === undefined ? [] : ["-stream_loop", "-1", "-i", join(folder, spec.music)])];
		const ffmpeg = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y"];
		// The integrated loudness ebur128 prints for the sound `argv` names; a summary without it is refused.
		const lufs = async (...argv: string[]) => {
			const { stderr } = await tool(host, options, ...reel, [...ffmpeg.slice(0, 3), "-nostats", ...argv, "-f", "null", "-"]);
			const found = /\bI:\s+(-?\d+(?:\.\d+)?) LUFS/.exec(stderr)?.[1];
			if (found === undefined) throw new Error(`${reel[0]}: ffmpeg's ebur128 prints no loudness for it`);
			return found;
		};
		// AR0829: its own gain to -14 LUFS, peaks over -4 dBFS limited, so loudnorm (true peak -2 dB, room for AAC's) lands -14 on a peaky voice too; then silence.
		const gain = -14 - Number(await lufs(...sound, "-filter_complex", `${mix},ebur128=framelog=quiet`, "-t", `${seconds}`));
		const level = `volume=${gain.toFixed(1)}dB,alimiter=limit=0.631:level=false:attack=0.1:release=1,loudnorm=I=-14:TP=-2`;
		const video = ["-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
		const encode = ["-filter_complex", `${graph};${mix},${level},apad[sound]`, "-map", "[film]", "-map", "[sound]", "-t", `${seconds}`, "-r", `${FPS}`, ...video, "-crf", "16"];
		await tool(host, options, ...reel, [...ffmpeg, ...sound, ...encode, "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", reel[1]]);
		const probe = ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", reel[1]];
		const { streams, format }: { streams?: { width?: number; height?: number }[]; format?: { duration?: string } } = JSON.parse((await tool(host, options, ...reel, probe)).stdout);
		const [shown, length] = [streams?.[0], Number(format?.duration)];
		// A quarter of a second either way: AAC's last frame may end the sound a little past the film's last frame.
		if (shown?.width !== 1080 || shown.height !== 1920 || !(Math.abs(length - seconds) <= 0.25))
			throw new Error(`${reel[0]}: ffprobe finds ${shown ? `${shown.width}x${shown.height}` : "no video"}, ${format?.duration ?? "no"} s in it, not 1080x1920, ${hundredth(seconds)} s`);
		await tool(host, options, ...cover, [...ffmpeg, "-ss", `${(keyFrames(timed)[0] ?? 0) / FPS}`, "-i", reel[1], "-frames:v", "1", "-q:v", "2", cover[1]]);
		const size = statSync(reel[1]).size;
		const watched = size > WATCH;
		if (watched) await tool(host, options, ...watch, [...ffmpeg, "-i", reel[1], "-vf", "scale=720:1280", ...video, "-crf", "28", "-c:a", "copy", watch[1]]);
		const loudness = await lufs("-i", reel[1], "-map", "0:a", "-af", "ebur128=framelog=quiet");
		// The copy to watch of a reel before goes once this one needs none; reel.mp4 lands last.
		if (!watched) rmSync(watch[0], { force: true });
		for (const [file, temporary] of watched ? [cover, watch, reel] : [cover, reel]) renameSync(temporary, file);
		console.log(`reel ${name} rendered: ${reel[0]}, 1080x1920, ${hundredth(length)} s, ${(size / MIB).toFixed(1)} MiB, ${loudness} LUFS`);
		if (past !== undefined) console.log(past);
		console.log(`cover: ${cover[0]}${watched ? `\nwatch: ${watch[0]}, 720x1280, since reel.mp4 is over 20 MiB` : ""}`);
		console.log(`arthur meta draft new --kind reel --networks <nets> --video ${reel[0]} --cover ${cover[0]}${spec.voice.file ? "" : " --ai"} --text-file <caption> --project <p>`);
		return 0;
	} catch (error) {
		for (const [, temporary] of [reel, cover, watch]) rmSync(temporary, { force: true });
		console.error(`refused: ${(error as Error).message}`);
		return 1;
	}
}
