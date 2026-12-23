import { execFile } from "node:child_process";
import { text } from "./graph-api.ts";

// The project's own sign-ups (spec/roadmap.md, entry 127): the piece's `outcomes` command, no shell, in the project's
// checkout, its environment PATH and HOME alone, `--since <day> --until <day>` added. It prints one JSON object,
// { "<utm_content>": <whole number>, ... }; anything else makes the sign-ups unavailable, never a guess.

const SECONDS = 60;

// The counts by utm_content, or why there are none: what went wrong and the first line the command printed.
export type Signups = ReadonlyMap<string, number> | string;

export function signups(command: readonly string[], checkout: string, since: string, until: string): Promise<Signups> {
	const [program = "", ...words] = command;
	const { promise, resolve } = Promise.withResolvers<Signups>();
	let late = false;
	const child = execFile(program, [...words, "--since", since, "--until", until], { cwd: checkout, env: { PATH: process.env.PATH, HOME: process.env.HOME }, encoding: "utf8" }, (error, stdout, stderr) => {
		clearTimeout(timer);
		const said = (why: string, ...streams: readonly string[]) => {
			const first = streams.flatMap((stream) => stream.split("\n")).map((line) => text(line).trim()).find((line) => line !== "");
			resolve(first === undefined ? why : `${why}: ${first.slice(0, 200)}`);
		};
		if (late) return said(`no answer in ${SECONDS} s`, stderr, stdout);
		if (error !== null) return said(error.code === "ENOENT" ? `${program} not found` : typeof error.code === "number" ? `exit code ${error.code}` : (error.signal ?? error.message), stderr, stdout);
		const counts = parsed(stdout);
		if (counts === undefined) return said("not one JSON object of whole numbers", stdout, stderr);
		resolve(counts);
	});
	// The pipes are closed too: a process the command left behind would otherwise hold the answer open.
	const timer = setTimeout(() => {
		late = true;
		child.kill("SIGKILL");
		child.stdout?.destroy();
		child.stderr?.destroy();
	}, SECONDS * 1000);
	return promise;
}

function parsed(stdout: string): ReadonlyMap<string, number> | undefined {
	let value: unknown;
	try {
		value = JSON.parse(stdout);
	} catch {
		return undefined;
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
	// A Map, so an ad named `constructor` reads no property of every object.
	const counts = Object.entries(value as Readonly<Record<string, unknown>>);
	return counts.every(([, count]) => Number.isSafeInteger(count) && (count as number) >= 0) ? new Map(counts as [string, number][]) : undefined;
}
