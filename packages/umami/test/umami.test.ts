import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { type TestContext, test } from "node:test";
import type { Requirement } from "@arthur/core/plugin";
import { fakeHost } from "@arthur/core/testing";
import { get, server } from "../src/umami-api.ts";
import { checkOptions } from "../src/umami-options.ts";
import { type UmamiOptions, umami } from "../src/umami.ts";
import { fakeUmami, TOKEN } from "./fake-umami.ts";

// The umami plugin on the fake host against the fake Umami: its options, its load, the GET-only client and its doctor
// lines. docs/umami.md, docs/commands/umami.md.

const ENV = { ARTHUR_UMAMI_TOKEN: TOKEN, ARTHUR_UMAMI_CLIENT_TOKEN: `${TOKEN}x` };
const SHOP = "4f9c2c55-6a1e-4b8a-9d3c-2e7f1a0b5c6d";
const BLOG = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const URL_PROBLEM = "expected an https url, or an http one on loopback, a private or a Tailscale address (localhost, 10.0.0.1, 100.64.0.1, *.ts.net), without a user, query or fragment; the url given is not shown";

// The plugin set up on a fake host; its doctor lines as `name: answer`.
async function load(options: UmamiOptions, { projects = [] as readonly unknown[], env = ENV as Readonly<Record<string, string>> } = {}) {
	const plugin = umami(options);
	const fake = fakeHost({ name: "umami", options: plugin.options, env });
	fake.provide("projects", () => projects);
	await fake.setup(plugin);
	const doctor = async () => Promise.all((fake.collect<Requirement[]>("doctor")[0] ?? []).map(async (each) => `${each.name}${each.critical === true ? " (critical)" : ""}: ${await each.check()}`));
	return { fake, doctor };
}

// A refusal: one line, never the key.
async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	for (const part of [TOKEN, TOKEN.slice(0, 12), TOKEN.slice(-12)]) assert.ok(!error.message.includes(part), `the key appears in: ${error.message}`);
	return error.message;
}

// The key with `mark` inside it, after its first 10 characters.
const inside = (mark: string) => `${TOKEN.slice(0, 10)}${mark}${TOKEN.slice(10)}`;

test("a url: https anywhere, under a path too; http only on loopback, a private or a Tailscale address; refused otherwise, never shown", () => {
	const at = (url: unknown) => checkOptions({ instances: [{ url, tokenEnv: "ARTHUR_UMAMI_TOKEN" }] });
	for (const url of ["https://analytics.example.com", "https://host.example/umami/", "http://127.0.0.1:3000", "http://localhost:3000", "http://10.0.0.5", "http://192.168.1.10", "http://100.64.1.2", "http://100.127.255.255", "http://umami.tail1234.ts.net", "http://[::1]:3000"])
		assert.deepEqual(at(url), [], url);
	for (const url of ["http://analytics.example.com", "http://203.0.113.5:3000", "http://100.63.255.255", "http://100.128.0.1", "http://100.100.100.200", "https://me:s3cr3t@analytics.example.com", "https://me@analytics.example.com", "https://analytics.example.com/?token=s3cr3t", "https://analytics.example.com/#s3cr3t", "ftp://analytics.example.com", ""]) {
		assert.deepEqual(at(url), [{ path: "instances[0].url", problem: URL_PROBLEM }], url);
		assert.ok(!JSON.stringify(at(url)).includes("s3cr3t"), url);
	}
	assert.deepEqual(at(3000), [{ path: "instances[0].url", problem: URL_PROBLEM.replace("; the url given is not shown", ", got 3000") }]);
});

test("instances: at least one, at most one without a name, each name once, no other key; timeoutSeconds above 0 and at most 600; no other option", () => {
	const unnamed = { url: "https://a.example", tokenEnv: "ARTHUR_UMAMI_TOKEN" };
	const client = { name: "client", url: "https://b.example", tokenEnv: "ARTHUR_UMAMI_CLIENT_TOKEN" };
	assert.deepEqual(checkOptions({ instances: [unnamed, client], timeoutSeconds: 600 }), []);
	assert.deepEqual(checkOptions({ instances: [unnamed], timeoutSeconds: 0.5 }), []);
	assert.deepEqual(checkOptions({ instances: [unnamed, { ...unnamed }] }), [{ path: "instances[1]", problem: "instances[0] has no name either; at most one instance is unnamed" }]);
	assert.deepEqual(checkOptions({ instances: [client, unnamed, { ...client }] }), [{ path: "instances[2].name", problem: "client is the name of instances[0] too" }]);
	assert.deepEqual(checkOptions({ instances: [{ ...client, name: "Client" }] }), [{ path: "instances[0].name", problem: 'expected lowercase letters, digits and single dashes, from a letter, got "Client"' }]);
	assert.deepEqual(checkOptions({ instances: [{ ...unnamed, token: "umami_x" }] }), [{ path: "instances[0].token", problem: "unknown key; keys: name, url, tokenEnv" }]);
	assert.deepEqual(checkOptions({ instances: [{ url: unnamed.url }] }), [{ path: "instances[0].tokenEnv", problem: "expected the name of an env variable, got nothing" }]);
	assert.deepEqual(checkOptions({ instances: ["https://a.example"] }), [{ path: "instances[0]", problem: 'expected an instance { name?, url, tokenEnv }, got "https://a.example"' }]);
	assert.deepEqual(checkOptions({ instances: [] }), [{ path: "instances", problem: "expected a list of at least one instance, got an empty list" }]);
	assert.deepEqual(checkOptions({}), [{ path: "instances", problem: "expected a list of at least one instance, got nothing" }]);
	for (const timeoutSeconds of [0, 601, "30"])
		assert.deepEqual(checkOptions({ instances: [unnamed], timeoutSeconds }), [{ path: "timeoutSeconds", problem: `expected a number of seconds above 0, at most 600, got ${JSON.stringify(timeoutSeconds)}` }], String(timeoutSeconds));
	assert.deepEqual(checkOptions({ instances: [unnamed], url: unnamed.url }), [{ path: "url", problem: "unknown option; options: instances, timeoutSeconds" }]);
});

test("refused at load, naming the option and the variable but never its value: a key that is empty, lacks umami_, or holds a space or a character outside ASCII", async () => {
	const instances = [{ url: "https://a.example", tokenEnv: "ARTHUR_UMAMI_TOKEN" }, { name: "client", url: "https://b.example", tokenEnv: "ARTHUR_UMAMI_CLIENT_TOKEN" }];
	const refused = (index: number, variable: string) => `instances[${index}].tokenEnv: ${variable} does not hold an Umami API key (umami_...): it is empty, lacks the umami_ prefix, or holds a space or a character outside ASCII`;
	for (const token of ["", "umami_", TOKEN.replace("umami_", ""), TOKEN.replace("umami_", "Umami_"), `x${TOKEN}`, `${TOKEN} `, `umami_ ${TOKEN.slice(6)}`, `${TOKEN}\n`, `${TOKEN}é`])
		assert.equal(await refusal(load({ instances }, { env: { ...ENV, ARTHUR_UMAMI_TOKEN: token } })), refused(0, "ARTHUR_UMAMI_TOKEN"), JSON.stringify(token));
	assert.equal(await refusal(load({ instances }, { env: { ARTHUR_UMAMI_TOKEN: TOKEN } })), refused(1, "ARTHUR_UMAMI_CLIENT_TOKEN"), "a variable not set");
	await load({ instances }, { env: { ...ENV, ARTHUR_UMAMI_TOKEN: "umami_a" } });
});

test("a project's piece: a website UUID on an instance umami has, nothing else; each refusal names the project, never the value", async () => {
	const instances = [{ name: "client", url: "https://b.example", tokenEnv: "ARTHUR_UMAMI_CLIENT_TOKEN" }];
	const loadWith = (piece: unknown, options: UmamiOptions = { instances }) => load(options, { projects: [{ name: "shop", pieces: { umami: piece } }] });
	await loadWith({ instance: "client", website: SHOP });
	await loadWith({ instance: "client", website: SHOP.toUpperCase() });
	await loadWith({ instance: "client", website: "00000000-0000-4000-8000-000000000000" });
	const refused = (problem: string) => `project shop: umami.project(...): ${problem}`;
	for (const piece of [SHOP, null, undefined, 5, [], { website: 1 }, { instance: 2, website: SHOP }, { instance: "client", website: SHOP, url: "https://x" }])
		assert.equal(await refusal(loadWith(piece)), refused("expected { instance?, website }, each a string"), JSON.stringify(piece));
	for (const website of ["shop", "", `${SHOP}0`, SHOP.slice(1), SHOP.replaceAll("-", ""), `${SHOP.slice(0, -1)}g`, `../${SHOP}`])
		assert.equal(await refusal(loadWith({ instance: "client", website })), refused("website is not an Umami website id: a UUID, as arthur umami sites prints it"), website);
	assert.equal(await refusal(loadWith({ instance: "acme", website: SHOP })), refused("its instance is not an instance of umami; umami's instances: client"));
	assert.equal(await refusal(loadWith({ website: SHOP })), refused("it names no instance and umami has no unnamed one; umami's instances: client"));
	assert.deepEqual(umami.project({ website: SHOP }), { umami: { website: SHOP } });
});

test("the client sends only GET to <url>/api/..., the key as a Bearer header; each failure is one line naming the instance, the key never in it", async (t: TestContext) => {
	const fake = await fakeUmami(t);
	const elsewhere = await fakeUmami(t);
	const instance = server(ENV, { name: "client", url: `${fake.url}/`, tokenEnv: "ARTHUR_UMAMI_TOKEN" }, 0, 0.5);
	assert.deepEqual(await get(instance, "heartbeat", { at: "1" }, "the heartbeat"), { ok: true });
	assert.deepEqual(fake.seen, [{ method: "GET", path: "/api/heartbeat", query: { at: "1" }, authorization: `Bearer ${TOKEN}` }]);
	const fails = async (path: string, script: Parameters<typeof fake.scripted.set>[1] | undefined, expected: string, on = instance) => {
		if (script !== undefined) fake.scripted.set(path, script);
		assert.equal(await refusal(get(on, path, {}, "the key's user")), expected, path);
	};
	const wrong = server({ ARTHUR_UMAMI_TOKEN: "umami_wrong" }, { url: fake.url, tokenEnv: "ARTHUR_UMAMI_TOKEN" }, 0, 5);
	await fails("me", undefined, "instance (unnamed): 401 for the key's user: the key in ARTHUR_UMAMI_TOKEN was refused, or its user may not read it: Unauthorized", wrong);
	await fails("me", { status: 403, body: { error: { message: "Forbidden", code: "forbidden", status: 403 } } }, "instance client: 403: the key's user may not read the key's user: Forbidden");
	await fails("me", { status: 404, body: { error: { message: "Not found", code: "not-found", status: 404 } } }, "instance client: 404: the key's user not found");
	await fails("me", { status: 500, body: { error: { message: `Server error\nfor ${TOKEN}`, code: "server-error", status: 500 } } }, "instance client: 500 for the key's user: Server error for [token]");
	// A control or direction character inside the key, dropped as the line is cleaned, must not rebuild it.
	for (const mark of ["\u0001", "\u007f", "\u009b", "\u202e", "\u2066"])
		await fails("me", { status: 500, body: { error: { message: `echo ${inside(mark)}`, code: "server-error", status: 500 } } }, "instance client: 500 for the key's user: echo [token]");
	const said = "500 for the key's user: ";
	await fails("me", { status: 500, body: { error: { message: "y".repeat(400), code: "server-error", status: 500 } } }, `instance client: ${said}${"y".repeat(300 - said.length)}`);
	// The key across the cut at 300 is hidden first, so no part of it is left.
	await fails("me", { status: 500, body: { error: { message: `${"y".repeat(290 - said.length)}${TOKEN}`, code: "server-error", status: 500 } } }, `instance client: ${said}${"y".repeat(290 - said.length)}[token]`);
	await fails("me", { status: 502, body: "" }, "instance client: 502 for the key's user: Bad Gateway");
	await fails("me", "not-json", "instance client: the answer for the key's user is not JSON");
	await fails("me", { redirect: `${elsewhere.url}/api/me` }, `instance client: ${fake.url} answered the key's user with a redirect, which is not followed: the key goes only to the configured url`);
	assert.deepEqual(elsewhere.seen, [], "the redirect is not followed");
	await fails("me", "hang", `instance client: no answer in 0.5 s from ${fake.url} for the key's user`);
	const closed = createServer().listen(0, "127.0.0.1");
	await once(closed, "listening");
	const gone = `http://127.0.0.1:${(closed.address() as AddressInfo).port}`;
	closed.close();
	await once(closed, "close");
	await fails("me", undefined, `instance (unnamed): cannot reach ${gone} for the key's user (ECONNREFUSED)`, server(ENV, { url: gone, tokenEnv: "ARTHUR_UMAMI_TOKEN" }, 0, 5));
	assert.deepEqual([...new Set(fake.seen.map((each) => `${each.method} ${each.path} ${each.authorization === `Bearer ${TOKEN}` || each.authorization === "Bearer umami_wrong"}`))], ["GET /api/heartbeat true", "GET /api/me true"]);
});

test("doctor: per instance the heartbeat and the key's user with its role, an admin's key named; per project its website; none critical", async (t) => {
	const viewer = await fakeUmami(t, { websites: [{ id: SHOP, name: "Shop", domain: `shop.example ${inside("\u2069")}` }] });
	const admin = await fakeUmami(t, { user: { username: `owner\u001b[2J\u202e ${inside("\u0007")}`, role: "admin" } });
	const instances = [{ url: viewer.url, tokenEnv: "ARTHUR_UMAMI_TOKEN" }, { name: "client", url: admin.url, tokenEnv: "ARTHUR_UMAMI_TOKEN" }];
	const projects = [
		{ name: "shop", pieces: umami.project({ website: SHOP }) },
		{ name: "lost", pieces: umami.project({ website: BLOG }) },
		{ name: "gone", pieces: umami.project({ instance: "client", website: BLOG }) },
		{ name: "blog", pieces: {} },
	];
	const { fake, doctor } = await load({ instances }, { projects });
	const fix = "follow the setup steps of packages/umami/docs/umami.md, then run arthur doctor";
	assert.deepEqual(
		(fake.collect<Requirement[]>("doctor")[0] ?? []).map(({ name, costs, fix }) => [name, costs, fix]).slice(1, 3),
		[
			["umami (client)", "arthur umami cannot read this instance's websites", fix],
			["umami site (shop)", "arthur umami cannot read shop's website", fix],
		],
	);
	const lines = await doctor();
	assert.deepEqual(lines, [
		"umami ((unnamed)): ok (user arthur, view-only)",
		"umami (client): ok (user owner[2J [token], admin: this key may also change Umami; a view-only user is recommended)",
		"umami site (shop): ok (Shop, shop.example [token])",
		"umami site (lost): missing: instance (unnamed): 401 for website 7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d: the key in ARTHUR_UMAMI_TOKEN was refused, or its user may not read it: Unauthorized",
		"umami site (gone): missing: instance client has no website 7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d",
	]);
	assert.ok(!lines.join("\n").includes(TOKEN), "/api/me echoes the key, which no line shows");
	assert.deepEqual(viewer.seen.map((each) => `${each.method} ${each.path}`).toSorted(), ["GET /api/heartbeat", "GET /api/me", `GET /api/websites/${SHOP}`, `GET /api/websites/${BLOG}`].toSorted());
	viewer.scripted.set("heartbeat", { status: 503, body: { error: { message: "Service unavailable", code: "service-unavailable", status: 503 } } });
	admin.scripted.set("me", { status: 200, body: { token: TOKEN, authType: "api-key" } });
	assert.deepEqual((await doctor()).slice(0, 2), [
		"umami ((unnamed)): missing: instance (unnamed): 503 for the heartbeat: Service unavailable",
		"umami (client): missing: instance client: the answer for the key's user names no user",
	]);
});
