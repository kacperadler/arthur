import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { USAGE } from "../src/umami-command.ts";
import { umami } from "../src/umami.ts";
import { fakeUmami, PAGEVIEWS, TOKEN } from "./fake-umami.ts";

// `arthur umami metrics` and `pageviews` on the fake host against the fake Umami. docs/commands/umami.md.

const SHOP = "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d";
const BLOG = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const SITES = [{ id: SHOP, name: "Shop", domain: "shop.example" }, { id: BLOG, name: "Blog", domain: "blog.example" }];
const PROJECTS = [{ name: "shop", pieces: umami.project({ website: SHOP }) }, { name: "blog", pieces: umami.project({ website: BLOG }) }, { name: "bare", pieces: {} }];
const METRICS = `websites/${SHOP}/metrics`;
const VIEWS = `websites/${SHOP}/pageviews`;
const WEEK = "2026-12-16 to 2026-12-22 (Europe/Warsaw)";
// The default week's range as the query sends it: Warsaw is UTC+1.
const ASKED = { startAt: String(Date.parse("2026-12-15T23:00:00Z")), endAt: String(Date.parse("2026-12-22T23:00:00Z") - 1), timezone: "Europe/Warsaw" };

// The plugin on a fake host against the fake, at 11:00 on 2026-12-23 in Warsaw; `run` runs `arthur umami` and returns its
// exit code and what it printed, or rejects with its refusal.
async function load(t: TestContext, { actor = undefined as string | undefined } = {}) {
	const server = await fakeUmami(t, { websites: SITES });
	const plugin = umami({ instances: [{ url: server.url, tokenEnv: "KEY" }] });
	const fake = fakeHost({ name: "umami", options: plugin.options, env: { KEY: TOKEN }, now: new Date("2026-12-23T10:00:00Z"), timeZone: "Europe/Warsaw" });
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
	return { server, run };
}

test("metrics prints the top 10 rows of the last 7 days, asked with one GET, visitors each", async (t) => {
	const { server, run } = await load(t);
	assert.deepEqual(await run("metrics path"), { code: 0, out: `project shop: top 10 path, ${WEEK}, visitors each\n/: 40\n/pricing: 12`, err: "" });
	assert.deepEqual(server.seen.map((each) => [each.method, each.path, each.query]), [["GET", `/api/${METRICS}`, { ...ASKED, type: "path", limit: "10" }]]);
});

test("metrics takes every type the plan lists; an event counts events, a city comes with its country", async (t) => {
	const { server, run } = await load(t);
	const types = "path entry exit title referrer domain channel event tag hostname country region city browser os device screen language utmSource utmMedium utmCampaign utmContent utmTerm".split(" ");
	for (const type of types) {
		const rows = type === "city" ? "Warsaw (PL): 9\nWarsaw (US): 2" : "/: 40\n/pricing: 12";
		assert.equal((await run(`metrics ${type}`)).out, `project shop: top 10 ${type}, ${WEEK}, ${type === "event" ? "events" : "visitors"} each\n${rows}`, type);
		assert.equal(server.seen.at(-1)?.query.type, type);
	}
	// Only a city's row names its country, and only when Umami gives one.
	server.scripted.set(METRICS, { status: 200, body: [{ x: "PL-14", y: 3, country: "PL" }] });
	assert.match((await run("metrics region")).out, /\nPL-14: 3$/);
	server.scripted.set(METRICS, { status: 200, body: [{ x: "Warsaw", y: 3, country: "" }, { x: "Berlin", y: 1, country: null }] });
	assert.match((await run("metrics city")).out, /\nWarsaw: 3\nBerlin: 1$/);
});

test("distinctId, query and an unknown type are refused before any request", async (t) => {
	const { server, run } = await load(t);
	for (const type of ["distinctId", "query", "sessions", "Path", "fullPath", "toString"])
		await assert.rejects(run(`metrics ${type}`), { message: "metrics takes one of these types: path, entry, exit, title, referrer, domain, channel, event, tag, hostname, country, region, city, browser, os, device, screen, language, utmSource, utmMedium, utmCampaign, utmContent, utmTerm; distinctId and query are never read" }, type);
	assert.deepEqual(server.seen, []);
});

test("--limit is 1 to 50, 10 without it; rows past it are cut even when Umami answers them", async (t) => {
	const { server, run } = await load(t);
	for (const limit of ["0", "51", "1.5", "ten", "1e1"]) await assert.rejects(run(`metrics path --limit ${limit}`), { message: "--limit is a whole number from 1 to 50" }, limit);
	assert.equal(server.seen.length, 0);
	// v3.4.1 ranks every channel whatever the limit.
	server.scripted.set(METRICS, { status: 200, body: Array.from({ length: 60 }, (_, index) => ({ x: `c${index}`, y: 60 - index })) });
	const rows = async (args: string) => (await run(`metrics channel${args}`)).out.split("\n").slice(1);
	assert.deepEqual(await rows(" --limit 1"), ["c0: 60"]);
	assert.equal(server.seen.at(-1)?.query.limit, "1");
	assert.equal((await rows("")).length, 10);
	assert.equal(server.seen.at(-1)?.query.limit, "10");
	const fifty = await rows(" --limit 50");
	assert.deepEqual([fifty.length, fifty.at(-1), server.seen.at(-1)?.query.limit], [50, "c49: 11", "50"]);
	assert.match((await run("metrics channel --limit 007")).out, /^project shop: top 7 channel, /);
});

test("metrics takes the ranges of stats; a range to today is so far", async (t) => {
	const { server, run } = await load(t);
	assert.match((await run("metrics path --from 2026-12-23 --to 2026-12-23")).out, /^project shop: top 10 path, 2026-12-23 to 2026-12-23 so far \(Europe\/Warsaw\), /);
	assert.equal(server.seen.at(-1)?.query.endAt, String(Date.parse("2026-12-23T10:00:00Z")));
	await run("metrics path --days 1");
	assert.equal(server.seen.at(-1)?.query.startAt, String(Date.parse("2026-12-21T23:00:00Z")));
	const before = server.seen.length;
	await assert.rejects(run("metrics path --days 0"), { message: "--days is a whole number from 1 to 366" });
	assert.equal(server.seen.length, before);
});

test("Umami's text is data: control characters are removed, each value is cut at 120 characters and the key hidden", async (t) => {
	const { server, run } = await load(t);
	server.scripted.set(METRICS, { status: 200, body: [{ x: "/a\n\u001b[31mb\u202ec", y: 3 }, { x: "x".repeat(121), y: 2 }, { x: `/?k=${TOKEN}`, y: 1 }, { y: 1 }] });
	assert.deepEqual((await run("metrics path")).out.split("\n").slice(1), ["/a[31mbc: 3", `${"x".repeat(120)}: 2`, "/?k=[token]: 1", "unknown: 1"]);
	server.scripted.set(METRICS, { status: 200, body: [{ x: TOKEN, y: 1, country: `P\u0007L ${TOKEN} ${"y".repeat(200)}` }] });
	assert.equal((await run("metrics city")).out.split("\n")[1], `[token] (${`PL [token] ${"y".repeat(200)}`.slice(0, 120)}): 1`);
});

test("metrics without rows says so; an answer that is no list, a row without a number or Umami's error is one line", async (t) => {
	const { server, run } = await load(t);
	server.scripted.set(METRICS, { status: 200, body: [] });
	assert.equal((await run("metrics path")).out, `project shop: top 10 path, ${WEEK}, visitors each\nno rows`);
	const what = `website ${SHOP}'s path metrics`;
	const rows: [number, unknown, string][] = [
		[200, { data: [] }, `the answer for ${what} is not a list`],
		[200, [{ x: "/", y: TOKEN }], `the answer for ${what} holds a row without a number y`],
		[500, { error: { message: `no ${TOKEN}`, code: "server-error", status: 500 } }, `500 for ${what}: no [token]`],
	];
	for (const [status, body, message] of rows) {
		server.scripted.set(METRICS, { status, body });
		await assert.rejects(run("metrics path"), { message: `instance (unnamed): ${message}` });
	}
});

test("pageviews prints a line per day of the range, 0 where Umami gives none", async (t) => {
	const { server, run } = await load(t);
	const out = [
		`project shop: pageviews and sessions by day, ${WEEK}`,
		"2026-12-16: 40 pageviews, 12 sessions",
		"2026-12-17: 0 pageviews, 0 sessions",
		"2026-12-18: 0 pageviews, 0 sessions",
		"2026-12-19: 7 pageviews, 0 sessions",
		"2026-12-20: 0 pageviews, 0 sessions",
		"2026-12-21: 0 pageviews, 0 sessions",
		"2026-12-22: 0 pageviews, 0 sessions",
	].join("\n");
	assert.deepEqual(await run("pageviews"), { code: 0, out, err: "" });
	assert.deepEqual(server.seen.map((each) => [each.method, each.path, each.query]), [["GET", `/api/${VIEWS}`, { ...ASKED, unit: "day" }]]);
	// A server that answers every day, the empty ones with 0, prints the same.
	const every = (key: "pageviews" | "sessions") => Array.from({ length: 7 }, (_, index) => `2026-12-${16 + index}T00:00:00Z`).map((x) => ({ x, y: PAGEVIEWS[key].find((row) => row.x === x)?.y ?? 0 }));
	server.scripted.set(VIEWS, { status: 200, body: { pageviews: every("pageviews"), sessions: every("sessions") } });
	assert.equal((await run("pageviews --unit day")).out, out);
});

test("--unit month prints a line per month, the partial ones too", async (t) => {
	const { server, run } = await load(t);
	server.scripted.set(VIEWS, { status: 200, body: { pageviews: [{ x: "2026-10-01T00:00:00Z", y: 5 }], sessions: [{ x: "2026-12-01T00:00:00Z", y: 2 }] } });
	assert.deepEqual((await run("pageviews --from 2026-10-31 --to 2026-12-01 --unit month")).out.split("\n"), [
		"project shop: pageviews and sessions by month, 2026-10-31 to 2026-12-01 (Europe/Warsaw)",
		"2026-10: 5 pageviews, 0 sessions",
		"2026-11: 0 pageviews, 0 sessions",
		"2026-12: 0 pageviews, 2 sessions",
	]);
	assert.equal(server.seen.at(-1)?.query.unit, "month");
	server.scripted.delete(VIEWS);
	assert.equal((await run("pageviews --days 366 --unit month")).out.split("\n").length, 14);
});

test("pageviews prints at most 62 days; a longer range is refused asking for --unit month, before any request", async (t) => {
	const { server, run } = await load(t);
	server.scripted.set(VIEWS, { status: 200, body: { pageviews: [], sessions: [] } });
	const lines = (await run("pageviews --days 62")).out.split("\n");
	assert.deepEqual([lines.length, lines[1], lines.at(-1)], [63, "2026-10-22: 0 pageviews, 0 sessions", "2026-12-22: 0 pageviews, 0 sessions"]);
	const before = server.seen.length;
	await assert.rejects(run("pageviews --days 63"), { message: "2026-10-21 to 2026-12-22 is 63 days, over the 62 lines pageviews prints: add --unit month" });
	assert.equal(server.seen.length, before);
});

test("an answer pageviews cannot read is refused, never printed as zeros", async (t) => {
	const { server, run } = await load(t);
	const what = `website ${SHOP}'s pageviews`;
	const row = (key: string) => `the answer for ${what} holds a ${key} row that is not a number for a day of the range`;
	const rows: [unknown, string][] = [
		[null, `the answer for ${what} holds no list pageviews`],
		[{ pageviews: [] }, `the answer for ${what} holds no list sessions`],
		[{ pageviews: [{ x: "2026-12-23T00:00:00Z", y: 1 }], sessions: [] }, row("pageviews")],
		[{ pageviews: [], sessions: [{ x: 1_765_843_200_000, y: 1 }] }, row("sessions")],
		[{ pageviews: [{ x: "2026-12-16T00:00:00Z", y: TOKEN }], sessions: [] }, row("pageviews")],
	];
	for (const [body, message] of rows) {
		server.scripted.set(VIEWS, { status: 200, body });
		await assert.rejects(run("pageviews"), { message: `instance (unnamed): ${message}` });
	}
});

test("a project's agent reads its own project's metrics and pageviews alone; a project without a piece is refused", async (t) => {
	const { server, run } = await load(t, { actor: "agent:blog/marketing" });
	for (const args of ["metrics path", "pageviews"]) await assert.rejects(run(args), { message: "the agent of project blog may not read shop: a project's agent reads its own project alone" }, args);
	assert.equal(server.seen.length, 0);
	for (const args of ["metrics path", "pageviews"]) assert.match((await run(args, "blog")).out, /^project blog: /, args);
	assert.deepEqual(server.seen.map((each) => each.path), [`/api/websites/${BLOG}/metrics`, `/api/websites/${BLOG}/pageviews`]);
	const owner = await load(t);
	for (const args of ["metrics path", "pageviews"]) await assert.rejects(owner.run(args, "bare"), { message: "project bare has no umami.project({ website }) in its file: add it to projects/bare/project.config.ts" }, args);
	assert.deepEqual(owner.server.seen, []);
});

test("wrong usage of metrics and pageviews exits 2, before any request", async (t) => {
	const { server, run } = await load(t);
	const wrong = [
		"metrics",
		"metrics --days",
		"metrics --limit 5",
		"metrics path city",
		"metrics path --limit",
		"metrics path --limit -1",
		"metrics path --limit 1 --limit 2",
		"metrics path --unit day",
		"metrics path --compare prev",
		"metrics path --to 2026-12-01",
		"pageviews path",
		"pageviews --unit",
		"pageviews --unit hour",
		"pageviews --unit year",
		"pageviews --limit 5",
		"pageviews --days 1 --from 2026-12-01",
	];
	for (const args of wrong) assert.deepEqual(await run(args), { code: 2, out: "", err: USAGE }, args);
	assert.deepEqual(USAGE.split("\n").slice(2, 4), [
		"       arthur umami metrics <type> [--days <n> | --from <YYYY-MM-DD> [--to <YYYY-MM-DD>]] [--limit <n>] [--project <name>]",
		"       arthur umami pageviews [--days <n> | --from <YYYY-MM-DD> [--to <YYYY-MM-DD>]] [--unit day|month] [--project <name>]",
	]);
	assert.deepEqual(server.seen, []);
});
