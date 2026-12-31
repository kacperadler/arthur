import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "@arthur/core/testing";
import type { Bot } from "../src/rest.ts";
import { after, seenMarks } from "../src/seen.ts";

// The heard marks alone (AR0905): one record of a process's bots, in seen.json by bot.

const bot = (name?: string): Bot => ({ ...(name === undefined ? {} : { name }), label: name ?? "(unnamed)", token: "a.b.c", tokenEnv: "T", guild: "1", user: "9", channel: "10", apiUrl: "http://127.0.0.1:1" });
const [main, lead] = [bot(), bot("lead")];

test("what one bot took or heard no bot takes again, in this process and the next; never back to an older message", () => {
	const folder = temporaryFolder();
	const seen = seenMarks(folder);
	assert.equal(seen.last("10"), "0");
	assert.deepEqual([seen.take("10", "7"), seen.take("10", "7"), seen.take("10", "8"), seen.last("10")], [true, false, true, "0"], "taken, not heard yet");
	seen.keep(main, "10", "8");
	seen.keep(lead, "10", "7");
	assert.deepEqual([seen.last("10"), seen.last("11")], ["8", "0"]);
	assert.deepEqual([seen.take("10", "8"), seen.take("10", "6"), seen.take("10", "9"), seen.take("11", "6")], [false, false, true, true]);
	seen.keep(lead, "10", "9");
	seen.keep(lead, "11", "6");
	assert.deepEqual(JSON.parse(readFileSync(join(folder, "seen.json"), "utf8")), { "": { 10: "8" }, lead: { 10: "9", 11: "6" } });
	assert.equal(existsSync(join(folder, "seen.json.tmp")), false);
	const next = seenMarks(folder);
	assert.deepEqual([next.last("10"), next.last("11"), next.take("10", "9"), next.take("10", "10")], ["9", "6", false, true]);
});

test("a broken file, or one edited into another shape, counts for nothing it does not hold; the next message writes it whole", () => {
	for (const [text, last] of [["{ broken", "0"], ["7", "0"], ["null", "0"], ['{"":null,"lead":{"10":"x","11":5},"old":{"10":"5"}}', "5"]] as const) {
		const folder = temporaryFolder();
		writeFileSync(join(folder, "seen.json"), text);
		const seen = seenMarks(folder);
		assert.deepEqual([seen.last("10"), seen.last("11")], [last, "0"], text);
		seen.keep(main, "10", "6");
		assert.equal(JSON.parse(readFileSync(join(folder, "seen.json"), "utf8"))[""]["10"], "6", text);
	}
});

test("a mark that cannot be written is one line, and still counts in this process", (t) => {
	const folder = temporaryFolder();
	const errors: string[] = [];
	t.mock.method(console, "error", (text: string) => void errors.push(text));
	mkdirSync(join(folder, "seen.json.tmp"));
	const seen = seenMarks(folder);
	seen.keep(lead, "10", "7");
	assert.equal(errors.length, 1);
	assert.match(errors[0] ?? "", /^discord bot lead: message 7 is not kept as heard in .*seen\.json: EISDIR.*; a restart may read it again$/);
	assert.equal(seen.last("10"), "7");
	rmSync(join(folder, "seen.json.tmp"), { recursive: true });
});

test("an id is digits alone, up to 20, compared as a number", () => {
	const twenty = "1".repeat(20);
	assert.deepEqual([after("10", "9"), after("9", "9"), after("8", "9"), after(10, "9"), after("1x", "0"), after("x1", "0"), after("", "0"), after(twenty, "0"), after(`${twenty}1`, "0")], [true, false, false, false, false, false, false, true, false]);
});
