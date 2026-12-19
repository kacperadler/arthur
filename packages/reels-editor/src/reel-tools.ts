import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Requirement } from "@arthur/core/plugin";
import type { ReelOptions } from "./reels-editor.ts";

// What a reel needs on this server (AR0817): ffmpeg and ffprobe on PATH, ffmpeg built with libass (its `ass` filter draws the
// captions), and the captions' font. `arthur doctor` lists them, none critical. docs/reels-editor.md.

const COSTS = "arthur reel cannot check a spec's media or make a reel";

// What the command printed on stdout, or why it did not run to its end: not on PATH, its failure, or its timeout.
async function output(argv: readonly string[]): Promise<{ readonly out: string } | { readonly why: string }> {
	try {
		return { out: (await promisify(execFile)(argv[0] ?? "", argv.slice(1), { encoding: "utf8", timeout: 10_000 })).stdout };
	} catch (error) {
		const { code, stderr = "" } = error as NodeJS.ErrnoException & { readonly stderr?: string };
		return { why: code === "ENOENT" ? `${argv[0]} not found on PATH` : `${argv.join(" ")}: ${stderr.trim().split("\n").at(-1) || `exited with code ${code ?? "on a signal"}`}` };
	}
}

async function ffmpeg(): Promise<string> {
	const [filters, probe] = await Promise.all([output(["ffmpeg", "-hide_banner", "-filters"]), output(["ffprobe", "-version"])]);
	const why = [filters, probe].flatMap((ran) => ("why" in ran ? [ran.why] : []));
	if (why.length > 0) return `missing: ${why.join("; ")}`;
	// A line of `ffmpeg -filters`: its flags, its name, its pads (` ... ass               V->V       Render ASS subtitles ...`).
	return "out" in filters && /^ \S{3} ass +V->V /m.test(filters.out) ? "ok" : "missing: ffmpeg has no ass filter: it was built without libass";
}

async function font(name: string): Promise<string> {
	const listed = await output(["fc-list", ":", "family"]);
	if ("why" in listed) return `missing: ${listed.why}`;
	// One line per font, its family names joined by commas, a dash written `\-`.
	const families = listed.out.split("\n").flatMap((line) => line.replaceAll("\\-", "-").split(",")).map((each) => each.trim().toLowerCase());
	return families.includes(name.toLowerCase()) ? "ok" : `missing: fc-list : family lists no ${name}`;
}

export function requirements(options: ReelOptions): Requirement[] {
	return [
		{ name: "ffmpeg", check: ffmpeg, costs: COSTS, fix: "sudo apt-get install -y ffmpeg", critical: false },
		{
			name: "font",
			check: () => font(options.font),
			costs: "captions and titles are drawn in another font",
			fix: options.font === "Montserrat" ? "sudo apt-get install -y fonts-montserrat" : `install the font family ${options.font}, then fc-cache -f`,
			critical: false,
		},
	];
}
