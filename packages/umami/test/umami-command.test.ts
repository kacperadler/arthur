import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { USAGE } from "../src/umami-command.ts";
import { umami } from "../src/umami.ts";
import { type FakeSite, type FakeTeam, fakeUmami, TOKEN } from "./fake-umami.ts";

// `arthur umami sites` on the fake host against the fake Umami. docs/commands/umami.md.

const ENV = { ARTHUR_UMAMI_TOKEN: TOKEN };
const SHOP = "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d";
const BLOG = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const DOCS = "0e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b";
const OWNED = { id: "1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a", name: "Owned", role: "team-owner" } as const;
const VIEWED = { id: "2e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b", name: "Viewed", role: "team-view-only" } as const;
// A website id as `n` makes it, a UUID that sorts by `n`.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// The plugin set up on a fake host against the fakes at `urls`; `run` runs `arthur umami` and returns its exit code and
// what it printed, or rejects with its refusal.
async function load(urls: readonly string[], { actor = undefined as unknown, projects = [] as readonly unknown[] } = {}) {
	const instances = urls.map((url, index) => ({ ...(index > 0 ? { name: `client${index}` } : {}), url, tokenEnv: "ARTHUR_UMAMI_TOKEN" }));
	const plugin = umami({ instances });
	const fake = fakeHost({ name: "umami", options: plugin.options, env: ENV });
	fake.provide("projects", () => projects);
	if (actor !== undefined) fake.provide("actor", () => actor);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "umami");
	const run = async (t: TestContext, ...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args, project: undefined });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	return Object.assign(run, { command });
}

const site = (n: number, more: Partial<FakeSite> = {}): FakeSite => ({ id: id(n), name: `Site ${String(n).padStart(3, "0")}`, domain: `s${n}.example`, ...more });

test("sites lists own and team websites once each, by name, with the project that names it; only GET, the key as a Bearer header", async (t) => {
	const websites = [{ id: SHOP, name: "Shop", domain: "shop.example" }, { id: BLOG, name: "Blog", domain: "blog.example", teamId: OWNED.id }, { id: DOCS, name: "Docs\u001b[2J", domain: "docs.example", teamId: VIEWED.id }];
	const umamiServer = await fakeUmami(t, { websites, teams: [OWNED, VIEWED] });
	const projects = [{ name: "shop", pieces: umami.project({ website: SHOP.toUpperCase() }) }, { name: "shop-eu", pieces: umami.project({ website: SHOP }) }, { name: "blog", pieces: {} }];
	const run = await load([umamiServer.url], { projects });
	assert.deepEqual(await run(t, "sites"), {
		code: 0,
		out: ["instance (unnamed)", `${BLOG} Blog (blog.example): no project`, `${DOCS} Docs[2J (docs.example): no project`, `${SHOP} Shop (shop.example): project shop, shop-eu`].join("\n"),
		err: "",
	});
	assert.deepEqual(
		umamiServer.seen.map((each) => [each.method, each.path, new URLSearchParams(each.query).toString(), each.authorization]),
		[
			["GET", "/api/websites", "includeTeams=1&pageSize=100", `Bearer ${TOKEN}`],
			["GET", "/api/me/teams", "pageSize=100", `Bearer ${TOKEN}`],
			["GET", `/api/teams/${OWNED.id}/websites`, "pageSize=100", `Bearer ${TOKEN}`],
			["GET", `/api/teams/${VIEWED.id}/websites`, "pageSize=100", `Bearer ${TOKEN}`],
		],
	);
});

test("sites prints at most 100 websites, then how many more Umami counted; none says so", async (t) => {
	const cases: [readonly FakeSite[], readonly FakeTeam[], number, string | undefined][] = [
		[Array.from({ length: 100 }, (_, n) => site(n)), [], 100, undefined],
		[Array.from({ length: 101 }, (_, n) => site(n)), [], 100, "and 1 more"],
		[Array.from({ length: 150 }, (_, n) => site(n)), [], 100, "and 50 more"],
		// 60 own and 60 of a team only viewed: 120 found, 100 printed.
		[Array.from({ length: 120 }, (_, n) => site(n, n < 60 ? {} : { teamId: VIEWED.id })), [VIEWED], 100, "and 20 more"],
		[[], [], 0, undefined],
	];
	for (const [websites, teams, shown, more] of cases) {
		const umamiServer = await fakeUmami(t, { websites, teams });
		const { out } = await (await load([umamiServer.url]))(t, "sites");
		const lines = out.split("\n").slice(1);
		if (shown === 0) assert.deepEqual(lines, ["no websites"]);
		else assert.deepEqual(lines, [...Array.from({ length: shown }, (_, n) => `${id(n)} Site ${String(n).padStart(3, "0")} (s${n}.example): no project`), ...(more === undefined ? [] : [more])], `${websites.length} websites`);
	}
});

test("a team id that is no UUID is not put into a path; a value over 120 characters is cut", async (t) => {
	const umamiServer = await fakeUmami(t, { websites: [{ id: SHOP, name: "x".repeat(130), domain: "shop.example" }] });
	umamiServer.scripted.set("me/teams", { status: 200, body: { count: 1, data: [{ id: "../websites", name: "Odd" }], isCapped: false, orderBy: "name", page: 1, pageSize: 100, search: null, sortDescending: false } });
	const { out } = await (await load([umamiServer.url]))(t, "sites");
	assert.equal(out, `instance (unnamed)\n${SHOP} ${"x".repeat(120)} (shop.example): no project`);
	assert.deepEqual(umamiServer.seen.map((each) => each.path), ["/api/websites", "/api/me/teams"]);
});

test("sites writes the key [token] wherever Umami's text holds it: whole, split by a control or direction character, or across the cut at 120", async (t) => {
	const inside = (mark: string) => `${TOKEN.slice(0, 10)}${mark}${TOKEN.slice(10)}`;
	const websites = [
		{ id: SHOP, name: `A ${TOKEN}`, domain: inside("\u0001") },
		{ id: BLOG, name: `B ${inside("\u202e")}`, domain: inside("\u2066\u2069") },
		{ id: DOCS, name: `C ${"x".repeat(100)}${TOKEN}`, domain: `docs.example\u2028${inside("\u009b")}` },
	];
	const umamiServer = await fakeUmami(t, { websites });
	const { out } = await (await load([umamiServer.url]))(t, "sites");
	assert.deepEqual(out.split("\n"), [
		"instance (unnamed)",
		`${SHOP} A [token] ([token]): no project`,
		`${BLOG} B [token] ([token]): no project`,
		`${DOCS} C ${"x".repeat(100)}[token] (docs.example[token]): no project`,
	]);
	for (const part of [TOKEN.slice(0, 12), TOKEN.slice(-12)]) assert.ok(!out.includes(part), part);
});

test("each instance under its heading, a project matched on its own instance only; one that fails prints its line on stderr and exits 1, the others still print", async (t) => {
	const shop = [{ id: SHOP, name: "Shop", domain: "shop.example" }];
	const [first, second] = [await fakeUmami(t, { websites: shop }), await fakeUmami(t, { websites: shop })];
	const projects = [{ name: "shop", pieces: umami.project({ instance: "client1", website: SHOP }) }];
	const run = await load([first.url, second.url], { projects });
	assert.deepEqual(await run(t, "sites"), { code: 0, out: `instance (unnamed)\n${SHOP} Shop (shop.example): no project\n\ninstance client1\n${SHOP} Shop (shop.example): project shop`, err: "" });
	first.scripted.set("me/teams", { status: 500, body: { error: { message: "Server error", code: "server-error", status: 500 } } });
	second.scripted.set("websites", { status: 200, body: { count: 0, data: [], orderBy: "name", page: 1, pageSize: 100, search: null } });
	assert.deepEqual(await run(t, "sites"), { code: 1, out: "instance (unnamed)\n\ninstance client1\nno websites", err: "instance (unnamed): 500 for the key's teams: Server error" });
});

test("sites is refused for a project's agent and a role agent, before any request; the coordinator and the owner's shell run it; wrong usage exits 2", async (t) => {
	const umamiServer = await fakeUmami(t);
	for (const actor of ["agent:shop", "agent:shop/marketing"]) {
		const run = await load([umamiServer.url], { actor: { actor, on: [] } });
		await assert.rejects(run(t, "sites"), { message: "arthur umami sites lists every website; the agent of project shop may not run it: a project's agent reads its own project alone" });
	}
	assert.deepEqual(umamiServer.seen, [], "a refused call asks Umami nothing");
	for (const actor of [{ actor: "coordinator", on: [] }, undefined]) assert.equal((await (await load([umamiServer.url], { actor }))(t, "sites")).code, 0, JSON.stringify(actor));
	const run = await load([umamiServer.url]);
	const seen = umamiServer.seen.length;
	for (const args of [[], ["sites", "extra"], ["site"], ["stats", "shop"]]) assert.deepEqual(await run(t, ...args), { code: 2, out: "", err: USAGE }, args.join(" "));
	assert.equal(umamiServer.seen.length, seen, "wrong usage asks Umami nothing");
	// A job never gets here: the CLI refuses a command registered without `inJob: true` before it runs (core's cli.ts).
	assert.equal(run.command?.inJob, undefined);
});
