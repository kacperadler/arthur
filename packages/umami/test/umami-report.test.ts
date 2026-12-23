import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { USAGE } from "../src/umami-command.ts";
import { umami } from "../src/umami.ts";
import { fakeUmami, ROWS, type Scripted, STATS, TOKEN } from "./fake-umami.ts";

// `arthur umami report` on the fake host against the fake Umami. docs/commands/umami.md, "report".

const SHOP = "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d";
const BLOG = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const SITES = [{ id: SHOP, name: "Shop", domain: "shop.example" }, { id: BLOG, name: "Blog", domain: "blog.example" }];
const PROJECTS = [{ name: "shop", pieces: umami.project({ website: SHOP }) }, { name: "bare", pieces: {} }, { name: "blog", pieces: umami.project({ website: BLOG }) }];
// The last whole week before Wednesday 2026-12-23 in Warsaw.
const HEADER = "2026-12-14 to 2026-12-20 (Europe/Warsaw), each change against the week before";
// What a line says after its counts when the fake answers its own rows.
const TOPS = "top page / (40), top referrer / (40)";
const SHOP_LINE = `shop: visitors 120 (+20%), pageviews 420 (+5%), ${TOPS}`;
const BLOG_LINE = `blog: visitors 120 (+20%), pageviews 420 (+5%), ${TOPS}`;

// A week of `visitors` after one of `before`, as `websites/<id>/stats` answers it.
const weeks = (visitors: number, before: number): Scripted => ({ status: 200, body: { ...STATS, visitors, comparison: { ...STATS.comparison, visitors: before } } });

// The plugin on a fake host against the fake; `run` runs `arthur umami` and returns its exit code and what it printed, or
// rejects with its refusal.
async function load(t: TestContext, { actor = undefined as string | undefined, projects = PROJECTS as readonly object[], now = "2026-12-23T10:00:00Z" } = {}) {
	const server = await fakeUmami(t, { websites: SITES });
	const plugin = umami({ instances: [{ url: server.url, tokenEnv: "KEY" }] });
	const fake = fakeHost({ name: "umami", options: plugin.options, env: { KEY: TOKEN }, now: new Date(now), timeZone: "Europe/Warsaw" });
	fake.provide("projects", () => projects);
	if (actor !== undefined) fake.provide("actor", () => ({ actor, on: [] }));
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "umami");
	const run = async (args = "report", project?: string) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args: args.split(" "), project });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	return { server, run };
}

test("report prints a line per project with a website: the last whole week against the week before, with its top page and referrer, asked with three GETs each", async (t) => {
	const { server, run } = await load(t);
	assert.deepEqual(await run(), { code: 0, out: [HEADER, SHOP_LINE, BLOG_LINE].join("\n"), err: "" });
	// Monday 00:00 to the last millisecond of Sunday in Warsaw, UTC+1.
	const week = { startAt: String(Date.parse("2026-12-13T23:00:00Z")), endAt: String(Date.parse("2026-12-20T23:00:00Z") - 1), timezone: "Europe/Warsaw" };
	const asked = (id: string) => [
		["GET", `/api/websites/${id}/metrics`, { ...week, type: "path", limit: "1" }],
		["GET", `/api/websites/${id}/metrics`, { ...week, type: "referrer", limit: "1" }],
		["GET", `/api/websites/${id}/stats`, { ...week, compare: "prev" }],
	];
	// The calls run in parallel, so they are compared by path and type, not in the order they arrived.
	const got = server.seen.toSorted((a, b) => `${a.path} ${a.query.type}`.localeCompare(`${b.path} ${b.query.type}`)).map((each) => [each.method, each.path, each.query]);
	assert.deepEqual(got, [...asked(SHOP), ...asked(BLOG)]);
});

test("DROP is a fall of 30% or more from at least 50 visitors; NO DATA a week of none after one of some", async (t) => {
	const { server, run } = await load(t, { projects: PROJECTS.slice(0, 1) });
	const cases: [number, number, string][] = [
		[70, 100, "DROP, visitors 70 (-30%)"],
		[71, 100, "visitors 71 (-29%)"],
		[35, 50, "DROP, visitors 35 (-30%)"],
		[34, 49, "visitors 34 (-31%)"],
		[1, 50, "DROP, visitors 1 (-98%)"],
		// The threshold is on the numbers, not on the rounded percent.
		[704, 1000, "visitors 704 (-30%)"],
		[200, 100, "visitors 200 (+100%)"],
		[0, 1, "NO DATA, visitors 0 (-100%)"],
		[0, 500, "NO DATA, visitors 0 (-100%)"],
		[0, 0, "visitors 0 (n/a)"],
		[9, 0, "visitors 9 (n/a)"],
	];
	for (const [visitors, before, said] of cases) {
		server.scripted.set(`websites/${SHOP}/stats`, weeks(visitors, before));
		assert.equal((await run()).out, `${HEADER}\nshop: ${said}, pageviews 420 (+5%), ${TOPS}`, `${visitors} after ${before}`);
	}
});

test("a week without rows has no top page or referrer; Umami's text is cleaned", async (t) => {
	const { server, run } = await load(t, { projects: PROJECTS.slice(0, 1) });
	const metrics = `websites/${SHOP}/metrics`;
	server.scripted.set(metrics, { status: 200, body: [] });
	assert.equal((await run()).out, `${HEADER}\nshop: visitors 120 (+20%), pageviews 420 (+5%), top page none, top referrer none`);
	server.scripted.set(metrics, { status: 200, body: [{ ...ROWS[0], x: `a\nb ${TOKEN}` }] });
	assert.equal((await run()).out, `${HEADER}\nshop: visitors 120 (+20%), pageviews 420 (+5%), top page ab [token] (40), top referrer ab [token] (40)`);
});

test("a project whose calls fail has its own error line, the others still print, and the code is 1", async (t) => {
	const { server, run } = await load(t);
	for (const route of ["stats", "metrics"]) {
		server.scripted.clear();
		server.scripted.set(`websites/${SHOP}/${route}`, { status: 500, body: { error: { message: "boom", code: "server-error", status: 500 } } });
		const got = await run();
		assert.deepEqual([got.code, got.out], [1, `${HEADER}\n${BLOG_LINE}`], route);
		assert.match(got.err, new RegExp(`^shop: instance \\(unnamed\\): 500 for website ${SHOP}'s [a-z]+( metrics)?: boom$`), route);
	}
});

test("the week is Monday to Sunday of core.timeZone, and ends the day before its Monday", async (t) => {
	const weekAt = async (now: string) => (await (await load(t, { now })).run()).out.split(" (")[0];
	// Sunday 23:30 in Warsaw, then Monday 00:30, still Sunday in UTC.
	assert.equal(await weekAt("2026-12-27T22:30:00Z"), "2026-12-14 to 2026-12-20");
	assert.equal(await weekAt("2026-12-27T23:30:00Z"), "2026-12-21 to 2026-12-27");
});

test("a project's agent sees its own line alone and may name no other; --project picks one for the owner too", async (t) => {
	const agent = await load(t, { actor: "agent:blog/marketing" });
	for (const project of [undefined, "blog"]) assert.deepEqual(await agent.run("report", project), { code: 0, out: `${HEADER}\n${BLOG_LINE}`, err: "" });
	assert.deepEqual([...new Set(agent.server.seen.map((each) => each.path.split("/")[3]))], [BLOG]);
	const before = agent.server.seen.length;
	await assert.rejects(agent.run("report", "shop"), { message: "the agent of project blog may not read shop: a project's agent reads its own project alone" });
	assert.equal(agent.server.seen.length, before);
	const bare = await load(t, { actor: "agent:bare" });
	await assert.rejects(bare.run(), { message: "project bare has no umami.project({ website }) in its file: add it to projects/bare/project.config.ts" });
	assert.deepEqual(bare.server.seen, []);
	const owner = await load(t);
	assert.equal((await owner.run("report", "blog")).out, `${HEADER}\n${BLOG_LINE}`);
	await assert.rejects(owner.run("report", "bare"), /^Error: project bare has no umami\.project/);
});

test("without any website report says so and asks nothing; a word or a flag after it is wrong usage", async (t) => {
	const none = await load(t, { projects: PROJECTS.slice(1, 2) });
	assert.deepEqual(await none.run(), { code: 0, out: "no project has umami.project({ website }) in its file", err: "" });
	const { server, run } = await load(t);
	for (const args of ["report shop", "report --days 7", "report --from 2026-12-01"]) assert.deepEqual(await run(args), { code: 2, out: "", err: USAGE }, args);
	assert.equal(USAGE.split("\n").at(-1), "       arthur umami report [--project <name>]");
	assert.deepEqual([...none.server.seen, ...server.seen], []);
});
