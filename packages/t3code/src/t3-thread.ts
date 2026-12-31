import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Whether this process was started from T3 Code: a thread's agent, or its terminal. docs/t3code.md, "In a T3 thread".

// T3 Code's own folder for what it keeps: there once T3 Code ran.
export const userdata = (env: NodeJS.ProcessEnv = process.env): string => join(env.T3CODE_HOME || join(homedir(), ".t3"), "userdata");

// By the variable T3 Code gives a thread's agent, else by T3 Code's server among this process's parents.
export function inT3Thread(env: NodeJS.ProcessEnv = process.env): boolean {
	if (env.T3CODE_THREAD_ID) return true;
	const server = runningServer(join(userdata(env), "server-runtime.json"));
	// The file outlives a crash or a reboot, after which its pid may be anyone's, systemd's own too: only a process that already
	// ran when the server wrote the file is the server.
	return server !== undefined && parents().some(({ pid, since }) => pid === server.pid && since <= server.startedAt);
}

// The server T3 Code's own file names; none without the file, or with one that cannot be read as T3 Code writes it.
function runningServer(file: string): { readonly pid: number; readonly startedAt: number } | undefined {
	try {
		const { pid, startedAt } = JSON.parse(readFileSync(file, "utf8"));
		return { pid, startedAt: Date.parse(startedAt) };
	} catch {}
}

// This process's parents, the nearest first, each with when it started; none where `ps` does not run.
function parents(): { readonly pid: number; readonly since: number }[] {
	const rows = spawnSync("ps", ["-A", "-o", "pid=,ppid=,lstart="], { encoding: "utf8", env: { ...process.env, LC_ALL: "C", TZ: "UTC" } }).stdout ?? "";
	const table = new Map([...rows.matchAll(/^ *(\d+) +(\d+) +(.*\S)/gm)].map(([, pid, parent, since]) => [Number(pid), { parent: Number(parent), since: Date.parse(`${since} UTC`) }]));
	const found: { pid: number; since: number }[] = [];
	for (let pid = process.ppid, each = table.get(pid); each !== undefined; pid = each.parent, each = table.get(pid)) {
		found.push({ pid, since: each.since });
		// A process seen is dropped: some systems list pid 0 as its own parent.
		table.delete(pid);
	}
	return found;
}
