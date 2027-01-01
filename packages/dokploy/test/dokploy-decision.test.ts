import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { dokploy } from "../src/dokploy.ts";
import { type FakeApp, fakeDokploy, TOKEN } from "./fake-dokploy.ts";

// The owner's decision before a write (AR0922): from an agent's session each write asks `decision.owner` with the key that
// names it before any request to Dokploy, and the owner's own terminal needs none. docs/commands/dokploy.md.

const NOTHING = "nothing was asked of Dokploy";
const WEB: FakeApp = { id: "kXx3web07", name: "Web", status: "done", project: "Shop", environment: "production", sourceType: "drop", env: "PORT=3000" };
const DB = { id: "pgKept02", name: "db", project: "Shop", environment: "staging", appName: "shop-db-x1y2z3", status: "done" } as const;
const GITHUB = { id: "gh-acme01", name: "acme", repositories: [{ owner: "acme", name: "web-shop", branches: ["main"] }] };
const SECRET = "s3cr3tValue";

// The plugin on two fake instances, `client` and the unnamed one, in the session of `actor`, none for a terminal. `gate.why` is
// what `decision.owner` answers, "" to let the write through; `asked` what it was asked.
async function load(t: TestContext, actor: string | undefined, why = "") {
	const servers = { main: await fakeDokploy(t, { apps: [WEB], databases: [DB], destinations: ["s3-main"], githubs: [GITHUB] }), client: await fakeDokploy(t, { apps: [WEB] }) };
	const plugin = dokploy({ instances: [{ url: servers.main.url, tokenEnv: "ARTHUR_DOKPLOY_TOKEN" }, { name: "client", url: servers.client.url, tokenEnv: "ARTHUR_DOKPLOY_TOKEN" }] });
	const fake = fakeHost({ name: "dokploy", options: plugin.options, env: { ARTHUR_DOKPLOY_TOKEN: TOKEN } });
	fake.provide("projects", () => [{ name: "shop", pieces: dokploy.project({ app: WEB.id }) }]);
	fake.provide("actor", () => (actor === undefined ? undefined : { actor, on: [] }));
	const [asked, gate] = [[] as { readonly id: string; readonly what: string }[], { why }];
	fake.provide("decision.owner", (use: { readonly id: string; readonly what: string }) => {
		assert.deepEqual([servers.main.seen, servers.client.seen], [[], []], "asked before any request");
		asked.push(use);
		return gate.why;
	});
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "dokploy");
	// `arthur dokploy <args>` for the project `shop`, SECRET on its standard input: its exit code, or its refusal.
	const run = async (...args: string[]) => {
		const real = Object.getOwnPropertyDescriptor(process, "stdin") as PropertyDescriptor;
		const mocks = [t.mock.method(console, "log", () => {}), t.mock.method(console, "error", () => {})];
		Object.defineProperty(process, "stdin", { configurable: true, value: Readable.from([Buffer.from(SECRET)]) });
		try {
			return await command?.run({ args, project: "shop" });
		} catch (error) {
			return (error as Error).message;
		} finally {
			Object.defineProperty(process, "stdin", real);
			for (const mock of mocks) mock.mock.restore();
		}
	};
	const requests = () => [...servers.main.seen, ...servers.client.seen];
	return { run, asked, gate, requests };
}

// A folder `dist` holding one file.
function dist() {
	const folder = join(temporaryFolder(), "dist");
	mkdirSync(folder);
	writeFileSync(join(folder, "index.html"), "<h1>Shop</h1>");
	return folder;
}

// Each write, its words and the key the owner is asked with, every flag in it.
const WRITES: readonly (readonly [readonly string[], string])[] = [
	[["deploy", WEB.id, "--instance", "client"], `dokploy deploy ${WEB.id} on instance client`],
	[["create", "Admin", "--dokploy-project", "Shop", "--environment", "production", "--instance", "client"], "dokploy create Admin --dokploy-project Shop --environment production on instance client"],
	[["setup", WEB.id, "--port", "3000", "--domain", "shop.example", "--volume", "data:/data", "--context", ".", "--dockerfile", "Dockerfile"], `dokploy setup ${WEB.id} --dockerfile Dockerfile --context . --domain shop.example --port 3000 --volume data:/data on instance (unnamed)`],
	[["env", WEB.id, "set", "API_KEY"], `dokploy env ${WEB.id} set API_KEY on instance (unnamed)`],
	[["source", WEB.id, "--repo", "acme/web-shop", "--branch", "main", "--replace-source", "--github", "acme", "--build-path", "/apps"], `dokploy source ${WEB.id} --replace-source --repo acme/web-shop --branch main --build-path /apps --github acme on instance (unnamed)`],
	[["postgres", "create", WEB.id, "cache", "--version", "17", "--env", "CACHE_URL"], `dokploy postgres create ${WEB.id} cache --version 17 --env CACHE_URL on instance (unnamed)`],
	[["postgres", "backup", DB.id, "--destination", "s3-main", "--schedule", "0 3 * * *", "--keep", "7"], `dokploy postgres backup ${DB.id} --destination s3-main --schedule "0 3 * * *" --keep 7 on instance (unnamed)`],
];

test("from an agent's session each write without --decision is refused before any request, asked with the key that names it", async (t) => {
	for (const actor of ["coordinator", "agent:shop", "agent:shop/marketing", "t3code"]) {
		const { run, asked, requests } = await load(t, actor, "it needs the owner's decision");
		for (const [args, what] of WRITES) {
			assert.equal(await run(...args), `it needs the owner's decision; ${NOTHING}`, what);
			assert.deepEqual(asked.splice(0), [{ id: "", what, kind: "outside", use: what, project: "shop" }]);
		}
		assert.equal(await run("upload", dist()), `it needs the owner's decision; ${NOTHING}`, "upload");
		assert.match(asked[0]?.what ?? "", new RegExp(`^dokploy upload ${WEB.id} /\\S+/dist sha256:[0-9a-f]{12} on instance \\(unnamed\\)$`));
		assert.deepEqual(requests(), [], actor);
	}
});

test("with the owner's decision each write goes out, the decision asked once for all its requests", async (t) => {
	const folder = dist();
	for (const args of [...WRITES.map(([args]) => args), ["upload", folder]]) {
		const { run, asked, gate, requests } = await load(t, "coordinator", "SH-D1 is open, not answered by the owner");
		assert.equal(await run(...args, "--decision", "SH-D1"), `SH-D1 is open, not answered by the owner; ${NOTHING}`);
		assert.deepEqual(requests(), [], "a decision that does not count");
		gate.why = "";
		assert.equal(await run("--decision", "SH-D1", ...args), 0, args.join(" "));
		assert.deepEqual(asked.map(({ id }) => id), ["SH-D1", "SH-D1"], args.join(" "));
		const key = WRITES.find(([each]) => each === args)?.[1];
		if (key !== undefined) assert.deepEqual(asked.map(({ what }) => what), [key, key], "the key he was asked with, without the decision's id");
		assert.ok(requests().some(({ method }) => method === "POST"), args.join(" "));
	}
});

test("a read asks for no decision and takes no --decision; the owner's terminal needs none, and one he gives is checked", async (t) => {
	const reads = [["apps"], ["app"], ["status"], ["env", WEB.id, "names"], ["postgres", "status", DB.id]];
	const agent = await load(t, "coordinator", "refused");
	for (const args of reads) {
		assert.equal(await agent.run(...args), 0, args.join(" "));
		assert.equal(await agent.run(...args, "--decision", "SH-D1"), 2, args.join(" "));
	}
	assert.deepEqual(agent.asked, []);
	for (const args of [...WRITES.map(([args]) => args), ["upload", dist()]]) {
		const terminal = await load(t, undefined, "refused");
		assert.equal(await terminal.run(...args), 0, args.join(" "));
		assert.deepEqual(terminal.asked, [], args.join(" "));
	}
	const given = await load(t, undefined, "SH-D1 was used already");
	assert.equal(await given.run("deploy", "--decision", "SH-D1"), `SH-D1 was used already; ${NOTHING}`);
	assert.deepEqual(given.requests(), []);
});

test("a call refused for its own words, or wrong usage, uses no decision", async (t) => {
	const { run, asked, requests } = await load(t, "coordinator");
	const wrong = [
		["setup", WEB.id, "--port", "0", "--domain", "shop.example"],
		["upload", join(temporaryFolder(), "gone")],
		["env", WEB.id, "set", "API_KEY", SECRET],
		["env", WEB.id, "set", "A-B"],
		["source", WEB.id, "--repo", "acme", "--branch", "main"],
		["postgres", "create", WEB.id, "cache", "--version", "100"],
		["postgres", "backup", DB.id, "--destination", "s3-main", "--schedule", "daily"],
	];
	for (const args of wrong) assert.match(String(await run(...args, "--decision", "SH-D1")), new RegExp(`${NOTHING}$`), args.join(" "));
	// --decision is no flag of setup's own, needs its id, and is given once.
	for (const args of [["setup", WEB.id, "--decision", "SH-D1"], ["deploy", "--decision"], ["deploy", "--decision", ""], ["deploy", "--decision", "SH-D1", "--decision", "SH-D2"]]) assert.equal(await run(...args), 2, args.join(" "));
	assert.deepEqual([asked, requests()], [[], []]);
});

test("the key tells two writes apart: the project's app by its id, the uploaded bytes, a word with a blank, a quote or a control character; never an env value", async (t) => {
	const { run, asked } = await load(t, "coordinator", "refused");
	const key = async (...args: string[]) => {
		await run(...args);
		return asked.pop()?.what;
	};
	assert.equal(await key("deploy"), `dokploy deploy ${WEB.id} on instance (unnamed)`);
	assert.equal(await key("deploy", WEB.id, "--instance", "client"), `dokploy deploy ${WEB.id} on instance client`);
	assert.equal(await key("create", "it's \u001bWeb", "--dokploy-project", "Shop"), 'dokploy create "it\\u0027s \\u001bWeb" --dokploy-project Shop on instance (unnamed)');
	assert.notEqual(await key("create", "Web --environment x", "--dokploy-project", "Shop"), await key("create", "Web", "--environment", "x", "--dokploy-project", "Shop"));
	// An app's id that reads as a read's word is still a write's.
	assert.equal(await key("deploy", "status"), "dokploy deploy status on instance (unnamed)");
	assert.equal(await key("postgres", "create", "names", "db"), "dokploy postgres create names db on instance (unnamed)");
	assert.ok(!(await key("env", WEB.id, "set", "API_KEY"))?.includes(SECRET));
	const folder = dist();
	const zip = join(folder, "site.zip");
	writeFileSync(zip, "PK\u0003\u0004one");
	const hash = createHash("sha256").update("PK\u0003\u0004one").digest("hex").slice(0, 12);
	assert.equal(await key("upload", WEB.id, zip, "--replace-source"), `dokploy upload ${WEB.id} ${zip} sha256:${hash} --replace-source on instance (unnamed)`);
	const before = await key("upload", folder);
	assert.equal(await key("upload", folder), before, "the same files, the same key");
	writeFileSync(join(folder, "index.html"), "<h1>Shop 2</h1>");
	assert.notEqual(await key("upload", folder), before);
});
