import { createHash } from "node:crypto";
import { closeSync, constants, copyFileSync, existsSync, fstatSync, openSync, readSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { type Network, where } from "./drafts.ts";

// A reel draft's video (spec/roadmap.md, entry 133): checked for an MP4/MOV `ftyp` box and its size alone, kept as
// `video.mp4` or `video.mov`, and always read a chunk at a time, never whole into memory. Length, aspect, frame rate and
// codec are Meta's checks.

const MB = 1024 * 1024;
const NAMES = ["video.mp4", "video.mov"] as const;

// An open video: `size` in bytes; the caller closes `fd`.
export type Video = { readonly fd: number; readonly size: number };

export function videoOf(folder: string, project: string, n: string): string | undefined {
	return NAMES.map((name) => join(where(folder, project, n), name)).find((path) => existsSync(path));
}

// The first 12 bytes: the size of the first box, its type `ftyp` and its major brand.
function head(path: string): string {
	const fd = openSync(path, "r");
	try {
		const bytes = Buffer.alloc(12);
		readSync(fd, bytes, 0, bytes.length, 0);
		return bytes.toString("latin1");
	} finally {
		closeSync(fd);
	}
}

// Why the video may not be kept: it cannot be read, it is no MP4 or MOV, or it is over the cap of its networks (300 MB
// for an Instagram Reel; Facebook states none).
export function badVideo(path: string, networks: readonly Network[]): string | undefined {
	let size: number;
	let start: string;
	try {
		size = statSync(path).size;
		start = head(path);
	} catch (error) {
		return `--video ${path}: cannot read it (${(error as NodeJS.ErrnoException).code ?? "unreadable"})`;
	}
	if (start.slice(4, 8) !== "ftyp") return "the video is not an MP4 or MOV (no ftyp box at its start)";
	return networks.includes("instagram") && size > 300 * MB ? `the video is ${(size / MB).toFixed(1)} MB; at most 300 MB for an Instagram Reel` : undefined;
}

// The checked video copied into the draft, `video.mov` for QuickTime's brand, the other name's file removed.
export function writeVideo(folder: string, project: string, n: string, source: string): void {
	const [mp4, mov] = NAMES;
	const [name, other] = head(source).slice(8) === "qt  " ? [mov, mp4] : [mp4, mov];
	const temporary = join(where(folder, project, n), `.${name}.${process.pid}`);
	try {
		copyFileSync(source, temporary);
		renameSync(temporary, join(where(folder, project, n), name));
	} finally {
		rmSync(temporary, { force: true });
	}
	rmSync(join(where(folder, project, n), other), { force: true });
}

// The file from `from` to its end, a chunk at a time.
export function* chunksOf(fd: number, from = 0): Generator<Buffer> {
	for (let at = from, read = 1; read > 0; at += read) {
		const chunk = Buffer.allocUnsafe(MB);
		read = readSync(fd, chunk, 0, chunk.length, at);
		if (read > 0) yield chunk.subarray(0, read);
	}
}

export function digestOf(fd: number): string {
	const hash = createHash("sha256");
	for (const chunk of chunksOf(fd)) hash.update(chunk);
	return hash.digest("hex");
}

// The kept video's sha256, as `draft show` puts it in the key; `-` when the draft holds none.
export function keptDigest(folder: string, project: string, n: string): string {
	const path = videoOf(folder, project, n);
	if (path === undefined) return "-";
	const fd = openSync(path, "r");
	try {
		return digestOf(fd);
	} finally {
		closeSync(fd);
	}
}

// The draft's video as it is now, copied aside, opened and unlinked: what a write's key hashes is what goes up, whatever
// changes the draft's file meanwhile. Undefined when the draft holds none.
export function snapshotVideo(folder: string, project: string, n: string): Video | undefined {
	const path = videoOf(folder, project, n);
	if (path === undefined) return undefined;
	const copy = join(where(folder, project, n), `.upload.${process.pid}`);
	try {
		copyFileSync(path, copy, constants.COPYFILE_FICLONE);
		const fd = openSync(copy, "r");
		return { fd, size: fstatSync(fd).size };
	} finally {
		rmSync(copy, { force: true });
	}
}
