import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { takeLock } from "@arthur/core/lock";
import type { Command, Host } from "@arthur/core/plugin";
import { COPY, given, keepCopy, mapMedia, mediaOf, probe, readSpec, type Spec, specProblems, writeSpec } from "./reel-spec.ts";
import { reelRender, reelSheet } from "./reel-ffmpeg.ts";
import { reelVoice, voicePart } from "./reel-voice.ts";
import type { ReelOptions } from "./reels-editor.ts";

// `arthur reel spec|voice|sheet|render|list|show|drop` (AR0817 to AR0820): each reel a folder `.arthur/reels-editor/<name>/` with
// its `spec.json`, the copies of its media, its voice, its sheet and its film. Registered without `inJob`, so a job never runs it:
// a job's sandbox hides this folder. docs/commands/reel.md.

const USAGE =
	"usage: arthur reel spec <name> <file> | arthur reel voice <name> | arthur reel sheet <name> | arthur reel render <name> --sheet <key> | arthur reel list | arthur reel show <name> | arthur reel drop <name>";
const WORDS: Readonly<Record<string, number>> = { spec: 3, voice: 2, sheet: 2, render: 4, list: 1, show: 2, drop: 2 };
// What `arthur reel voice` made, kept by a new spec only when its voice part is the same.
const VOICE_FILES = ["voice.wav", "words.json"];

type Reels = Pick<Host, "folder" | "jobs" | "collect">;

const refuse = (why: string) => {
	console.error(`refused: ${why}`);
	return 1;
};

function names(folder: string): string[] {
	return (existsSync(folder) ? readdirSync(folder) : []).filter((name) => existsSync(join(folder, name, "spec.json"))).sort();
}

async function writeReel(host: Reels, options: ReelOptions, name: string, file: string): Promise<number> {
	let spec: Spec;
	try {
		spec = JSON.parse(readFileSync(resolve(file), "utf8"));
	} catch (error) {
		return refuse(`${file}: ${(error as Error).message.split("\n")[0]}`);
	}
	const problems = specProblems(spec, options.maxSeconds, given);
	if (problems.length > 0) {
		console.error(problems.map((problem) => `refused: ${file}: ${problem}`).join("\n"));
		return 1;
	}
	const folder = join(host.folder, name);
	const before = existsSync(join(folder, "spec.json"));
	let old: Spec | undefined;
	try {
		old = before ? readSpec(folder, name) : undefined;
	} catch {
		// A broken spec.json is replaced whole, and the voice made from it goes with it.
	}
	mkdirSync(folder, { recursive: true });
	// Every copy is made and checked under a temporary name before the first is kept: a refused spec leaves the reel as it was.
	// ffprobe tells some formats by their extension, so a temporary copy keeps it.
	const media = mediaOf(spec).map((each, index) => ({ ...each, temporary: join(folder, `.copy-${index}.${process.pid}${extname(each.path).toLowerCase()}`) }));
	let why: string | undefined;
	try {
		for (const each of media) {
			copyFileSync(each.path, each.temporary);
			why = await probe(host, each.path, each.temporary, each.need, options.timeoutSeconds);
			if (why !== undefined) break;
		}
	} catch (error) {
		why = (error as Error).message;
	}
	if (why !== undefined) {
		for (const each of media) rmSync(each.temporary, { force: true });
		if (!before) rmSync(folder, { recursive: true, force: true });
		return refuse(why);
	}
	const copies = new Map(media.map((each) => [each.path, keepCopy(folder, each.path, each.temporary)]));
	const kept = mapMedia(spec, (path) => copies.get(path) ?? path);
	const same = voicePart(old, options.engine) === voicePart(kept, options.engine);
	const made = VOICE_FILES.filter((each) => existsSync(join(folder, each)));
	// A voice made from another voice part goes before the new spec.json lands: a crash between never pairs the two.
	if (!same) for (const each of made) rmSync(join(folder, each));
	writeSpec(folder, kept);
	for (const each of readdirSync(folder)) if (COPY.test(each) && ![...copies.values()].includes(each)) rmSync(join(folder, each));
	const voice = made.length === 0 ? "" : same ? `; its voice part is unchanged: ${made.join(" and ")} kept` : `; its voice part changed: ${made.join(" and ")} removed`;
	console.log(`reel ${name} ${before ? "replaced" : "created"}: ${join(folder, "spec.json")}, ${kept.scenes.length} scene${kept.scenes.length === 1 ? "" : "s"}${voice}`);
	return 0;
}

function list(host: Reels): number {
	const all = names(host.folder);
	if (all.length === 0) console.log("no reels; arthur reel spec <name> <file> makes one");
	for (const name of all) {
		try {
			const spec = readSpec(join(host.folder, name), name);
			const seconds = spec.scenes.reduce((sum, scene) => sum + (scene.seconds ?? 0), 0);
			console.log(`${name}: ${spec.scenes.length} scenes, ${seconds} s given, ${spec.language}, voice from ${spec.voice.file === undefined ? "text" : "a file"}`);
		} catch (error) {
			console.log(`${name}: ${(error as Error).message}`);
		}
	}
	return 0;
}

function show(host: Reels, name: string): number {
	const folder = join(host.folder, name);
	const spec = readSpec(folder, name);
	console.log(`reel ${name}: ${folder}`);
	console.log(JSON.stringify(mapMedia(spec, (copy) => join(folder, copy)), null, 2));
	return 0;
}

function drop(host: Reels, name: string): number {
	rmSync(join(host.folder, name), { recursive: true });
	console.log(`reel ${name} dropped: ${join(host.folder, name)} removed`);
	return 0;
}

export function reelCommand(host: Reels, options: ReelOptions): Command {
	return {
		name: "reel",
		doc: new URL("../docs/commands/reel.md", import.meta.url),
		async run({ args }) {
			const [verb = "", name = "", file = ""] = args;
			// `render <name>` without `--sheet <key>` is refused below, with the next step. WORDS holds no inherited number.
			if (args.length !== WORDS[verb] && !(verb === "render" && [2, 3].includes(args.length))) {
				console.error(USAGE);
				return 2;
			}
			if (verb === "list") return list(host);
			if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) return refuse(`reel name ${JSON.stringify(name)}: lowercase letters, digits and single dashes, at most 64, such as launch-teaser`);
			// A folder a crash left without its spec.json is still dropped; `show`, `voice`, `sheet` and `render` name only a reel.
			if (verb === "drop" ? !existsSync(join(host.folder, name)) : verb !== "spec" && !names(host.folder).includes(name)) return refuse(`no reel ${name}; arthur reel list names them`);
			if (verb === "show") {
				try {
					return show(host, name);
				} catch (error) {
					return refuse((error as Error).message);
				}
			}
			// One reel at a time: two commands never write a reel at once, and a reel's ffmpeg steps never share the CPUs.
			const lock = takeLock(join(host.folder, "reel.lock"));
			if ("heldBy" in lock) return refuse(`another arthur reel (pid ${lock.heldBy}) is at work; one reel at a time: run this again once it ends`);
			try {
				if (verb === "drop") return drop(host, name);
				if (verb === "voice") return await reelVoice(host, options, name);
				if (verb === "render") return await reelRender(host, options, name, args[2] === "--sheet" ? args[3] : undefined);
				return verb === "sheet" ? await reelSheet(host, options, name) : await writeReel(host, options, name, file);
			} finally {
				lock.release();
			}
		},
	};
}
