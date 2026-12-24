import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";

// The project's own sign-ups (spec/roadmap.md, entry 127): the piece's `outcomes` command, no shell, in the project's
// checkout, its environment PATH and HOME alone, `--since <day> --until <day>` added. It prints one JSON object,
// { "<utm_content>": <whole number>, ... }; anything else makes the sign-ups unavailable, never a guess. What it printed
// is never repeated: a failing script's line may hold a database URL with its password (AR0858).

const SECONDS = 60;

// The counts by utm_content, or why there are none.
export type Signups = ReadonlyMap<string, number> | string;

export function signups(command: readonly string[], checkout: string, since: string, until: string): Promise<Signups> {
	const [program = "", ...words] = command;
	const { promise, resolve } = Promise.withResolvers<Signups>();
	let late = false;
	// One more PATH entry, of no folder, naming this run: whatever inherits the environment is found by it at the limit.
	const mark = `/nonexistent/arthur-outcomes-${randomUUID()}`;
	const env = { PATH: `${process.env.PATH ?? "/usr/bin:/bin"}:${mark}`, HOME: process.env.HOME };
	const child = execFile(program, [...words, "--since", since, "--until", until], { cwd: checkout, env, encoding: "utf8" }, (error, stdout) => {
		clearTimeout(timer);
		const failed = (why: string) => resolve(`${why}; for the command's output, run the piece's outcomes command by hand in the project's checkout with --since ${since} --until ${until}`);
		if (late) return failed(`no answer in ${SECONDS} s`);
		if (error !== null) return failed(error.code === "ENOENT" ? `${program} not found` : typeof error.code === "number" ? `exit code ${error.code}` : (error.signal ?? String(error.code)));
		const counts = parsed(stdout);
		if (counts === undefined) return failed("not one JSON object of whole numbers");
		resolve(counts);
	});
	const timer = setTimeout(() => {
		late = true;
		// Its pid is its own only while it is not reaped.
		endAll(mark, child.exitCode === null && child.signalCode === null ? child.pid : undefined);
		child.kill("SIGKILL");
		// The pipes are closed too: a process that got away would otherwise hold the answer open.
		child.stdout?.destroy();
		child.stderr?.destroy();
	}, SECONDS * 1000);
	return promise;
}

// SIGKILL to the command, still running as `running`, to each process with `mark` in its environment and to all those
// started, wherever they went: a wrapper's children, one in a session of its own, one its parent left behind. It reads
// /proc, so only Linux has it.
function endAll(mark: string, running: number | undefined): void {
	// Again until a pass finds none: what was started during a pass is found by the next.
	for (let pass = 0; pass < 5; pass++) {
		const all = (existsSync("/proc") ? readdirSync("/proc") : []).filter((name) => /^\d+$/.test(name)).map(Number);
		const ours = new Set(all.filter((pid) => (pass === 0 && pid === running) || read(`/proc/${pid}/environ`).includes(mark)));
		if (ours.size === 0) return;
		// One given an environment of its own is found by its parent.
		for (let size = 0; size !== ours.size; ) {
			size = ours.size;
			for (const pid of all) if (ours.has(parentOf(pid))) ours.add(pid);
		}
		for (const pid of ours) {
			try {
				process.kill(pid, "SIGKILL");
			} catch {
				// Gone already.
			}
		}
	}
}

// A /proc file; empty for a process gone or another user's.
function read(path: string): string {
	try {
		return readFileSync(path, "utf8");
	} catch {
		return "";
	}
}

// The fourth field of /proc/<pid>/stat, after the name in brackets, which may hold spaces.
function parentOf(pid: number): number {
	const stat = read(`/proc/${pid}/stat`);
	return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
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
