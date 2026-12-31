import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "@arthur/core/testing";
import { inT3Thread } from "../src/t3-thread.ts";

// Whether a process is T3 Code's, asked of this test's own process, whose parents are real; T3 Code's folder is a temporary one.

// `server-runtime.json` as T3 Code 0.1.18 writes it.
function t3Home(server: unknown, home = temporaryFolder()): string {
	mkdirSync(join(home, "userdata"), { recursive: true });
	writeFileSync(join(home, "userdata", "server-runtime.json"), typeof server === "string" ? server : JSON.stringify(server));
	return home;
}
const server = (pid: number, startedAt: string) => ({ version: 1, pid, host: "127.0.0.1", port: 3773, origin: "http://127.0.0.1:3773", startedAt, serviceManaged: true, serverVersion: "0.1.18", ownerId: "f52ebf37-5c34-4431-8fec-df0e33216ac5" });
const NOW = new Date().toISOString();

test("a process with T3 Code's variable is a thread's; an empty one is none", () => {
	const home = temporaryFolder();
	assert.equal(inT3Thread({ T3CODE_HOME: home, T3CODE_THREAD_ID: "8e37eafb" }), true);
	assert.equal(inT3Thread({ T3CODE_HOME: home, T3CODE_THREAD_ID: "" }), false);
	assert.equal(inT3Thread({ T3CODE_HOME: home }), false);
});

test("without the variable, a process under T3 Code's server is a thread's, its parent or one further up", () => {
	const above = Number(execFileSync("ps", ["-o", "ppid=", "-p", String(process.ppid)], { encoding: "utf8" }));
	for (const pid of [process.ppid, above]) assert.equal(inT3Thread({ T3CODE_HOME: t3Home(server(pid, NOW)) }), true, String(pid));
	t3Home(server(process.ppid, NOW), join(homedir(), ".t3"));
	assert.equal(inT3Thread({}), true, "in ~/.t3 without T3CODE_HOME");
	assert.equal(inT3Thread({ T3CODE_HOME: temporaryFolder() }), false);
});

test("a process that is no parent, one that took the server's pid after it ended, and a file T3 Code did not write are none", () => {
	assert.equal(inT3Thread({ T3CODE_HOME: t3Home(server(process.pid, NOW)) }), false, "this process itself");
	assert.equal(inT3Thread({ T3CODE_HOME: t3Home(server(process.ppid, "2026-01-01T00:00:00.000Z")) }), false, "a file from before that process started");
	for (const text of ["", "{", "null", "[]", JSON.stringify({ pid: process.ppid }), JSON.stringify({ pid: String(process.ppid), startedAt: NOW })]) assert.equal(inT3Thread({ T3CODE_HOME: t3Home(text) }), false, text);
});

test("the parents are read from ps as it prints them in C and UTC; a process as old as the file to the second is the server, one started later is not", (t) => {
	const folder = temporaryFolder();
	const path = process.env.PATH;
	t.after(() => void (process.env.PATH = path));
	// pid 1 is its own parent here, as pid 0 is on some systems.
	const rows = ["    1     1 Wed Dec 30 10:54:30 2026", `${process.ppid} 77 Wed Dec 30 10:54:39 2026`, "77 1 Wed Dec 30 10:54:35 2026"];
	writeFileSync(join(folder, "ps"), `#!/bin/sh\n[ "$1 $LC_ALL $TZ" = "-A C UTC" ] && printf '%s\\n' ${rows.map((row) => `'${row}'`).join(" ")}\n`, { mode: 0o755 });
	process.env.PATH = folder;
	const under = (pid: number, startedAt: string) => inT3Thread({ T3CODE_HOME: t3Home(server(pid, startedAt)) });
	assert.deepEqual(["2026-12-30T10:54:39.143Z", "2026-12-30T10:54:39.000Z", "2026-12-30T10:54:38.999Z"].map((at) => under(process.ppid, at)), [true, true, false]);
	assert.deepEqual([77, 1, 78].map((pid) => under(pid, "2026-12-30T10:54:39.143Z")), [true, true, false]);
	process.env.PATH = temporaryFolder();
	assert.equal(under(process.ppid, NOW), false, "without ps none is found");
});
