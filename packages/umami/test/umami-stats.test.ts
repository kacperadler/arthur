import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { USAGE } from "../src/umami-command.ts";
import { umami } from "../src/umami.ts";
import { fakeUmami, STATS, TOKEN } from "./fake-umami.ts";

// `arthur umami stats` on the fake host against the fake Umami: its ranges, its numbers and who may run it.
// docs/commands/umami.md.

const SHOP = "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d";
const BLOG = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const SITES = [{ id: SHOP, name: "Shop", domain: "shop.example" }, { id: BLOG, name: "Blog", domain: "blog.example" }];
// 11:00 on 2026-12-23 in Warsaw, UTC+1.
const NOW = "2026-12-23T10:00:00Z";
// The main project first, one on the named instance, one without a piece.
const PROJECTS = [{ name: "shop", pieces: umami.project({ website: SHOP }) }, { name: "blog", pieces: umami.project({ instance: "client", website: BLOG }) }, { name: "bare", pieces: {} }];

// The plugin on a fake host against two fakes, the unnamed instance's and `client`'s; `run` runs `arthur umami` and
// returns its exit code and what it printed, or rejects with its refusal.
async function load(t: TestContext, { actor = undefined as string | undefined, now = NOW, timeZone = "Europe/Warsaw" } = {}) {
	const [first, second] = [await fakeUmami(t, { websites: SITES }), await fakeUmami(t, { websites: SITES })];
	const plugin = umami({ instances: [{ url: first.url, tokenEnv: "KEY" }, { name: "client", url: second.url, tokenEnv: "KEY" }] });
	const fake = fakeHost({ name: "umami", options: plugin.options, env: { KEY: TOKEN }, now: new Date(now), timeZone });
	fake.provide("projects", () => PROJECTS);
	if (actor !== undefined) fake.provide("actor", () => ({ actor, on: [] }));
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "umami");
	const run = async (args: string, project?: string) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args: args === "" ? [] : args.split(" "), project });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	// The range the last call asked the unnamed instance for, as ISO times.
	const asked = () => [first.seen.at(-1)?.query.startAt, first.seen.at(-1)?.query.endAt].map((at) => new Date(Number(at)).toISOString());
	return { fake, first, second, run, asked };
}

const output = (header: string) =>
	[header, "visitors: 120 (+20%)", "visits: 150 (-6%)", "pageviews: 420 (+5%)", "bounce rate: 40% (-20%)", "average visit length: 1m 35s (-21%)"].join("\n");

test("stats without flags reads the last 7 whole days up to yesterday in core.timeZone, and prints each number with its change", async (t) => {
	const { first, run } = await load(t);
	assert.deepEqual(await run("stats"), { code: 0, out: output("project shop: 2026-12-16 to 2026-12-22 (Europe/Warsaw), each change against the previous period"), err: "" });
	assert.deepEqual(
		first.seen.map((each) => [each.method, each.path, each.query]),
		[["GET", `/api/websites/${SHOP}/stats`, { startAt: String(Date.parse("2026-12-15T23:00:00Z")), endAt: String(Date.parse("2026-12-22T23:00:00Z") - 1), timezone: "Europe/Warsaw", compare: "prev" }]],
	);
});

test("--compare yoy asks Umami for the year before and says so; --compare prev is the default", async (t) => {
	const { first, run } = await load(t);
	assert.equal((await run("stats --compare yoy")).out, output("project shop: 2026-12-16 to 2026-12-22 (Europe/Warsaw), each change against the same period a year before"));
	assert.equal(first.seen.at(-1)?.query.compare, "yoy");
	await run("stats --compare prev");
	assert.equal(first.seen.at(-1)?.query.compare, "prev");
});

test("--days, --from and --to are whole days of core.timeZone; a range to today ends now", async (t) => {
	const { run, asked } = await load(t);
	const rows: [string, string, string, string][] = [
		["--days 1", "2026-12-22 to 2026-12-22", "2026-12-21T23:00:00.000Z", "2026-12-22T22:59:59.999Z"],
		["--days 366", "2025-12-22 to 2026-12-22", "2025-12-21T23:00:00.000Z", "2026-12-22T22:59:59.999Z"],
		["--from 2026-12-01", "2026-12-01 to 2026-12-22", "2026-11-30T23:00:00.000Z", "2026-12-22T22:59:59.999Z"],
		["--from 2026-12-01 --to 2026-12-01", "2026-12-01 to 2026-12-01", "2026-11-30T23:00:00.000Z", "2026-12-01T22:59:59.999Z"],
		["--to 2026-12-23 --from 2026-12-23", "2026-12-23 to 2026-12-23 so far", "2026-12-22T23:00:00.000Z", "2026-12-23T10:00:00.000Z"],
		// 366 days, the most.
		["--from 2025-12-22 --to 2026-12-22", "2025-12-22 to 2026-12-22", "2025-12-21T23:00:00.000Z", "2026-12-22T22:59:59.999Z"],
		["--from 1970-01-01 --to 1970-01-01", "1970-01-01 to 1970-01-01", "1969-12-31T23:00:00.000Z", "1970-01-01T22:59:59.999Z"],
	];
	for (const [args, days, start, end] of rows) {
		assert.equal((await run(`stats ${args}`)).out.split("\n")[0], `project shop: ${days} (Europe/Warsaw), each change against the previous period`, args);
		assert.deepEqual(asked(), [start, end], args);
	}
});

test("a range that cannot be read is refused in one line, before any request", async (t) => {
	const { first, run } = await load(t);
	const days = "--days is a whole number from 1 to 366";
	const date = (flag: string) => `${flag} is a date YYYY-MM-DD, from 1970-01-01 on`;
	const rows: [string, string][] = [
		["--days 0", days],
		["--days 367", days],
		["--days 1.5", days],
		["--days week", days],
		["--from 2026-12-10 --to 2026-12-09", "--from 2026-12-10 is after --to 2026-12-09"],
		["--from 2026-12-23", "a range without --to ends yesterday, before --from 2026-12-23: add --to 2026-12-23 to read today so far"],
		["--from 2026-12-24", "--from is in the future: today is 2026-12-23 in Europe/Warsaw"],
		["--from 2026-12-01 --to 2026-12-24", "--to is in the future: today is 2026-12-23 in Europe/Warsaw"],
		// Today is not in the future, so the message names --to.
		["--from 2026-12-23 --to 2026-12-24", "--to is in the future: today is 2026-12-23 in Europe/Warsaw"],
		["--from 2025-12-21 --to 2026-12-22", "2025-12-21 to 2026-12-22 is over 366 days: give a later --from or an earlier --to"],
		...["2026-2-01", "2026-02-30", "2026-13-01", "yesterday", "2026-12-01T00:00", "12026-12-01", "1969-12-31"].map((word): [string, string] => [`--from ${word}`, date("--from")]),
		["--from 2026-12-01 --to tomorrow", date("--to")],
	];
	for (const [args, message] of rows) await assert.rejects(run(`stats ${args}`), { message }, args);
	assert.deepEqual(first.seen, []);
});

test("a day is local midnight to local midnight, across both DST changes, a skipped midnight and the farthest zones", async (t) => {
	const rows: [string, string, string, string][] = [
		["Europe/Warsaw", "2026-03-29", "2026-03-28T23:00:00.000Z", "2026-03-29T21:59:59.999Z"],
		["Europe/Warsaw", "2026-10-25", "2026-10-24T22:00:00.000Z", "2026-10-25T22:59:59.999Z"],
		// Chile's clock jumps from 00:00 to 01:00 on this day.
		["America/Santiago", "2026-09-06", "2026-09-06T04:00:00.000Z", "2026-09-07T02:59:59.999Z"],
		["Pacific/Kiritimati", "2026-12-01", "2026-11-30T10:00:00.000Z", "2026-12-01T09:59:59.999Z"],
		["Etc/GMT+12", "2026-12-01", "2026-12-01T12:00:00.000Z", "2026-12-02T11:59:59.999Z"],
	];
	for (const [timeZone, day, start, end] of rows) {
		const { run, asked } = await load(t, { timeZone });
		await run(`stats --from ${day} --to ${day}`);
		assert.deepEqual(asked(), [start, end], `${timeZone} ${day}`);
	}
});

test("today is the date core.timeZone shows, not UTC's", async (t) => {
	const { run } = await load(t, { now: "2026-12-22T23:30:00Z" });
	assert.match((await run("stats")).out, /^project shop: 2026-12-16 to 2026-12-22 /);
});

test("no visits divides by nothing; a change from nothing is n/a; no change is 0%", async (t) => {
	const { first, run } = await load(t);
	const none = { pageviews: 0, visitors: 0, visits: 0, bounces: 0, totaltime: 0 };
	const numbers = async (body: unknown) => {
		first.scripted.set(`websites/${SHOP}/stats`, { status: 200, body });
		return (await run("stats")).out.split("\n").slice(1);
	};
	assert.deepEqual(await numbers({ ...none, comparison: STATS.comparison }), ["visitors: 0 (-100%)", "visits: 0 (-100%)", "pageviews: 0 (-100%)", "bounce rate: n/a (n/a)", "average visit length: n/a (n/a)"]);
	assert.deepEqual(await numbers({ ...STATS, comparison: none }), ["visitors: 120 (n/a)", "visits: 150 (n/a)", "pageviews: 420 (n/a)", "bounce rate: 40% (n/a)", "average visit length: 1m 35s (n/a)"]);
	// No bounces before is nothing to divide by either; 999 visitors after 1000 rounds to 0%; under a minute in seconds.
	const flat = { pageviews: 10, visitors: 999, visits: 10, bounces: 0, totaltime: 594 };
	assert.deepEqual(await numbers({ ...flat, comparison: { ...flat, visitors: 1000 } }), ["visitors: 999 (0%)", "visits: 10 (0%)", "pageviews: 10 (0%)", "bounce rate: 0% (n/a)", "average visit length: 59s (0%)"]);
	assert.equal((await numbers({ ...flat, totaltime: 600, comparison: flat }))[4], "average visit length: 1m 0s (+1%)");
	// Every visit a bounce is 100%, two of three round up to 67%; minutes from two on.
	const long = { pageviews: 3, visitors: 1006, visits: 10, bounces: 10, totaltime: 1780 };
	assert.deepEqual(await numbers({ ...long, comparison: { ...long, visitors: 1000 } }), ["visitors: 1006 (+1%)", "visits: 10 (0%)", "pageviews: 3 (0%)", "bounce rate: 100% (0%)", "average visit length: 2m 58s (0%)"]);
	const three = { ...long, visits: 3, bounces: 2, totaltime: 10_797 };
	assert.deepEqual((await numbers({ ...three, comparison: three })).slice(3), ["bounce rate: 67% (0%)", "average visit length: 59m 59s (0%)"]);
});

test("an answer without a number, or an error from Umami, is one line naming the instance, the key never in it", async (t) => {
	const { first, run } = await load(t);
	const path = `websites/${SHOP}/stats`;
	const what = `website ${SHOP}'s stats`;
	const rows: [number, unknown, string][] = [
		[200, null, `the answer for ${what} holds no number visitors`],
		[200, { ...STATS, comparison: undefined }, `the answer for ${what} holds no number visitors`],
		...["visitors", "visits", "pageviews", "bounces", "totaltime"].map((key): [number, unknown, string] => [200, { ...STATS, [key]: TOKEN }, `the answer for ${what} holds no number ${key}`]),
		[500, { error: { message: `no ${TOKEN}`, code: "server-error", status: 500 } }, `500 for ${what}: no [token]`],
	];
	for (const [status, body, message] of rows) {
		first.scripted.set(path, { status, body });
		await assert.rejects(run("stats"), { message: `instance (unnamed): ${message}` });
	}
});

test("the owner and the coordinator read any project, on its own instance; without --project, the main one", async (t) => {
	for (const actor of [undefined, "coordinator"]) {
		const { first, second, run } = await load(t, { actor });
		assert.match((await run("stats", "blog")).out, /^project blog: /, actor);
		assert.deepEqual([first.seen.length, second.seen.map((each) => each.path)], [0, [`/api/websites/${BLOG}/stats`]], actor);
		assert.match((await run("stats")).out, /^project shop: /, actor);
	}
});

test("a project's agent and a role agent read their own project alone, refused before any request", async (t) => {
	for (const actor of ["agent:blog", "agent:blog/marketing"]) {
		const { first, second, run } = await load(t, { actor });
		for (const [project, target] of [["shop", "shop"], [undefined, "shop"], ["bare", "bare"]])
			await assert.rejects(run("stats", project), { message: `the agent of project blog may not read ${target}: a project's agent reads its own project alone` }, actor);
		assert.deepEqual([first.seen, second.seen], [[], []], actor);
		assert.equal((await run("stats", "blog")).code, 0, actor);
	}
});

test("a project without a piece is refused naming its project file", async (t) => {
	const { first, second, run } = await load(t);
	await assert.rejects(run("stats", "bare"), { message: "project bare has no umami.project({ website }) in its file: add it to projects/bare/project.config.ts" });
	assert.deepEqual([first.seen, second.seen], [[], []]);
});

test("wrong usage of stats exits 2, before any request", async (t) => {
	const { first, run } = await load(t);
	const wrong = ["stats shop", "stats --days", "stats --days 1 --days 2", "stats --limit 1", "stats --days -1", "stats --days 1 --from 2026-12-01", "stats --days 1 --to 2026-12-01", "stats --to 2026-12-01", "stats --compare week", "stats --from=2026-12-01"];
	assert.equal(USAGE, "usage: arthur umami sites\n       arthur umami stats [--days <n> | --from <YYYY-MM-DD> [--to <YYYY-MM-DD>]] [--compare prev|yoy] [--project <name>]");
	for (const args of wrong) assert.deepEqual(await run(args), { code: 2, out: "", err: USAGE }, args);
	assert.deepEqual(first.seen, []);
});

test("the context tells the coordinator and each agent of arthur umami, without a call to Umami", async (t) => {
	const { fake, first, second } = await load(t);
	assert.deepEqual(fake.collect("coordinator.context"), ["`arthur umami stats` shows a project's website visitors, visits and pageviews (`arthur umami --help`)."]);
	assert.deepEqual([first.seen, second.seen], [[], []]);
});
