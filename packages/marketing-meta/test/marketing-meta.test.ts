import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import { checkOptions, summary, table } from "../src/meta-options.ts";
import { TOKEN } from "./fake-graph.ts";

// The marketing-meta plugin's options, its piece and its load refusals, against the fake host (spec/roadmap.md,
// entry 122): every refusal comes at load, names the option or the project, and never a value. docs/marketing-meta.md.

const INSTANCES = [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }];
const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };

test("checkOptions refuses an unknown option, a wrong instance list and a doubled or doubled-unnamed name, naming each path", () => {
	assert.deepEqual(checkOptions({ instances: INSTANCES, nope: 1 }), [{ path: "nope", problem: "unknown option; options: instances, apiUrl, uploadUrl, ads" }]);
	// Entry 129's daily report: { reportAt } alone, a time of day.
	for (const reportAt of ["00:00", "09:00", "23:59"]) assert.deepEqual(checkOptions({ instances: INSTANCES, ads: { reportAt } }), [], reportAt);
	for (const reportAt of ["24:00", "9:00", "09:60", "09:00 ", " 09:00", 9, undefined])
		assert.deepEqual(checkOptions({ instances: INSTANCES, ads: { reportAt } }).map(({ path }) => path), ["ads.reportAt"], String(reportAt));
	assert.deepEqual(checkOptions({ instances: INSTANCES, ads: {} }), [{ path: "ads.reportAt", problem: 'expected "HH:MM", 00:00 to 23:59, got nothing' }]);
	assert.deepEqual(checkOptions({ instances: INSTANCES, ads: { reportAt: "09:00", at: 1 } }), [{ path: "ads.at", problem: "unknown key; keys: reportAt" }]);
	for (const ads of [null, "09:00", ["09:00"]]) assert.deepEqual(checkOptions({ instances: INSTANCES, ads }).map(({ path, problem }) => [path, problem.startsWith("expected { reportAt }, got ")]), [["ads", true]], JSON.stringify(ads));
	assert.deepEqual(checkOptions({}), [{ path: "instances", problem: "expected a list of at least one instance, got nothing" }]);
	assert.deepEqual(checkOptions({ instances: [] }), [{ path: "instances", problem: "expected a list of at least one instance, got an empty list" }]);
	assert.deepEqual(checkOptions({ instances: ["x"] }), [{ path: "instances[0]", problem: 'expected an instance { name?, tokenEnv, adsTokenEnv? }, got "x"' }]);
	// An array entry is the instance-shape problem too, never read as a record of keys.
	assert.match(checkOptions({ instances: [["x"]] })[0]?.problem ?? "", /^expected an instance \{ name\?, tokenEnv, adsTokenEnv\? \}, got /);
	assert.deepEqual(checkOptions({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", extra: 1 }] }), [{ path: "instances[0].extra", problem: "unknown key; keys: name, tokenEnv, adsTokenEnv" }]);
	assert.deepEqual(checkOptions({ instances: [{ name: "Shop", tokenEnv: "X" }] }), [{ path: "instances[0].name", problem: 'expected lowercase letters, digits and single dashes, from a letter, got "Shop"' }]);
	assert.deepEqual(checkOptions({ instances: [{}] }), [{ path: "instances[0].tokenEnv", problem: "expected the name of an env variable, got nothing" }]);
	assert.deepEqual(checkOptions({ instances: [{ tokenEnv: "A" }, { tokenEnv: "B" }] }), [{ path: "instances[1]", problem: "instances[0] has no name either; at most one instance is unnamed" }]);
	assert.deepEqual(checkOptions({ instances: [{ name: "client", tokenEnv: "A" }, { name: "client", tokenEnv: "B" }] }), [{ path: "instances[1].name", problem: "client is the name of instances[0] too" }]);
	// A null entry is a problem line, never a crash, and a wrong list keeps the problems found before it.
	assert.deepEqual(checkOptions({ instances: [null] }).map(({ path }) => path), ["instances[0]"]);
	assert.match(checkOptions({ instances: [null] })[0]?.problem ?? "", /^expected an instance \{ name\?, tokenEnv, adsTokenEnv\? \}, got /);
	assert.deepEqual(checkOptions({ instances: {}, nope: 1 }).map(({ path }) => path), ["nope", "instances"]);
	assert.deepEqual(checkOptions({ instances: [{ name: "b2b", tokenEnv: "ARTHUR_MARKETING_META_B2B_TOKEN" }] }), [], "digits in a name");
	assert.deepEqual(checkOptions({ instances: [{ name: "client-2", tokenEnv: "ARTHUR_MARKETING_META_CLIENT_2_TOKEN" }] }), [], "a digit after a dash");
	// The table's own check, which arthur setup walks: one instance is enough, none is not.
	const instances = table.instances as { check(value: unknown): string | undefined };
	assert.equal(instances.check(INSTANCES), undefined);
	assert.equal(instances.check([]), "a list of at least one instance");
});

// Entry 125 shows in what arthur setup prints: the summary names the stats and the ad account, the option its adsTokenEnv.
test("the options file names the ads reads: the summary says stats and the ad account, the instances option adsTokenEnv", () => {
	assert.ok(summary.includes("stats") && summary.includes("the ad account"), summary);
	assert.ok((table.instances?.about ?? "").includes("adsTokenEnv"), table.instances?.about);
});

test("apiUrl takes https anywhere and http on loopback alone; off loopback it is refused at load", () => {
	for (const good of ["https://graph.facebook.com/v27.0", "http://localhost:3000/v27.0", "http://127.0.0.1:8080", "http://[::1]:9/v27.0"])
		assert.deepEqual(checkOptions({ instances: INSTANCES, apiUrl: good }), [], good);
	for (const bad of ["http://graph.facebook.com/v27.0", "http://10.0.0.5:3000", "ftp://x", "graph.facebook.com", 7])
		assert.deepEqual(checkOptions({ instances: INSTANCES, apiUrl: bad }).map(({ path }) => path), ["apiUrl"], String(bad));
	assert.deepEqual(checkOptions({ instances: INSTANCES, apiUrl: "http://10.0.0.5:3000" }), [
		{ path: "apiUrl", problem: 'expected an https URL, or an http one on loopback (localhost, 127.0.0.0/8, ::1), got "http://10.0.0.5:3000"' },
	]);
});

// Entry 133: the video's bytes and the token go to uploadUrl, checked as apiUrl is.
test("uploadUrl takes https anywhere and http on loopback alone; off loopback it is refused at load", () => {
	for (const good of ["https://rupload.facebook.com/v27.0", "http://127.0.0.1:8080/v27.0"]) assert.deepEqual(checkOptions({ instances: INSTANCES, uploadUrl: good }), [], good);
	assert.deepEqual(checkOptions({ instances: INSTANCES, uploadUrl: "http://rupload.facebook.com/v27.0" }), [
		{ path: "uploadUrl", problem: 'expected an https URL, or an http one on loopback (localhost, 127.0.0.0/8, ::1), got "http://rupload.facebook.com/v27.0"' },
	]);
});

// AR0880: the upload URLs are built as `<host>/<route>/<version>/<id>`, so the path is the version and nothing else.
test("an uploadUrl whose path is not the API version alone is refused at load, naming the option", () => {
	for (const good of ["https://rupload.facebook.com/v27.0/", "http://localhost:8080/v3.10"]) assert.deepEqual(checkOptions({ instances: INSTANCES, uploadUrl: good }), [], good);
	for (const bad of ["https://rupload.facebook.com", "https://rupload.facebook.com/", "https://rupload.facebook.com/video-upload", "https://rupload.facebook.com/v27", "https://rupload.facebook.com/v27.0x", "https://rupload.facebook.com/xv27.0", "https://rupload.facebook.com/proxy/v27.0", "https://rupload.facebook.com/v27.0/video-upload"])
		assert.deepEqual(checkOptions({ instances: INSTANCES, uploadUrl: bad }), [{ path: "uploadUrl", problem: `expected a URL whose path is the API version alone, such as https://rupload.facebook.com/v27.0, got ${JSON.stringify(bad)}` }], bad);
	// The table's own check, which arthur setup walks.
	const entry = table.uploadUrl as { check(value: unknown): string | undefined };
	assert.equal(entry.check("https://rupload.facebook.com"), "a URL whose path is the API version alone, such as https://rupload.facebook.com/v27.0");
	assert.equal(entry.check("https://rupload.facebook.com/v27.0"), undefined);
});

test("the piece checks its shape, the ids and the instance, and a load with a bad piece is refused naming the project", async () => {
	const plugin = marketingMeta({ instances: [...INSTANCES, { name: "client", tokenEnv: "ARTHUR_MARKETING_META_CLIENT_TOKEN" }] });
	const piece = (value: unknown) => plugin.piece?.(value, { instances: [...INSTANCES, { name: "client", tokenEnv: "X" }] });
	assert.equal(piece({ page: "134895793791914" }), undefined);
	assert.equal(piece({ instance: "client", page: "134895793791914", instagram: "17841405822304914" }), undefined);
	for (const bad of [undefined, null, [], "x", { page: 7 }, { page: "1", instagram: 7 }, { page: "1", extra: 1 }]) assert.equal(piece(bad), "expected { instance?, page, instagram?, ads? }, each a string, ads an object", JSON.stringify(bad) ?? "undefined");
	assert.equal(piece({ page: "no" }), "page is not a Facebook Page id: 1 to 20 digits");
	assert.equal(piece({ page: "134895793791914", instagram: "@acmeshop" }), "instagram is not an Instagram account id: 1 to 20 digits");
	assert.equal(piece({ instance: "other", page: "1" }), "its instance is not an instance of marketing-meta; marketing-meta's instances: (unnamed), client");
	const named = marketingMeta({ instances: [{ name: "client", tokenEnv: "X" }] });
	assert.equal(named.piece?.({ page: "1" }, { instances: [{ name: "client", tokenEnv: "X" }] }), "it names no instance and marketing-meta has no unnamed one; marketing-meta's instances: client");
	// The fake host runs the piece as the real one does: a malformed piece refuses the load, naming the project.
	const fake = fakeHost({ name: "marketing-meta", options: { instances: INSTANCES }, env: ENV });
	fake.provide("projects", () => [{ name: "shop", pieces: { "marketing-meta": { page: "no" } } }]);
	await assert.rejects(fake.setup(marketingMeta({ instances: INSTANCES })), /project shop: marketing-meta.project\(\.\.\.\): page is not a Facebook Page id/);
});

test("a token that is empty or that a header cannot carry refuses the load, naming the option and the variable, never the value", async () => {
	for (const [value, name] of [[undefined, "unset"], ["", "empty"], ["spa ced", "a space"], ["zażółć", "outside ASCII"]] as const) {
		const fake = fakeHost({ name: "marketing-meta", options: { instances: INSTANCES }, env: value === undefined ? {} : { ARTHUR_MARKETING_META_TOKEN: value } });
		fake.provide("projects", () => []);
		const refusal = await fake.setup(marketingMeta({ instances: INSTANCES })).then(
			() => assert.fail("expected a refusal"),
			(error: Error) => error.message,
		);
		assert.match(refusal, /instances\[0\]\.tokenEnv: ARTHUR_MARKETING_META_TOKEN is empty or holds a space or a character outside ASCII, which a header cannot carry/, name);
		if (value !== undefined && value !== "") assert.ok(!refusal.includes(value), `the value appears in: ${refusal}`);
	}
});

test("setup registers arthur meta with its doc page and provides doctor; the plugin needs projects first", async () => {
	const fake = fakeHost({ name: "marketing-meta", options: { instances: INSTANCES }, env: ENV });
	fake.provide("projects", () => [{ name: "shop", pieces: marketingMeta.project({ page: "134895793791914" }) }]);
	const plugin = marketingMeta({ instances: INSTANCES });
	assert.deepEqual(plugin.requires, ["projects"]);
	assert.ok((plugin.module ?? "").endsWith("packages/marketing-meta/src/marketing-meta.ts"), plugin.module);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	assert.ok(command !== undefined, "arthur meta is registered");
	assert.match(command.doc.pathname, /docs\/commands\/meta\.md$/);
	const [requirements] = fake.collect<readonly { name: string }[]>("doctor");
	assert.deepEqual(requirements?.map(({ name }) => name), ["meta token ((unnamed))", "meta page (shop)"]);
});
