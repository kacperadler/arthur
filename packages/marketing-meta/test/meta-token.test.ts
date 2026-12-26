import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost, until } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import { dailyCheck, problems, tokenHealth } from "../src/meta-token.ts";
import { fakeGraph, graphError, PAGE, PAGE_TOKEN, split, TOKEN } from "./fake-graph.ts";

// The Page token's health: debug_token read for arthur meta status, the doctor requirements and the daily check of
// start(), which tells the owner when a token is invalid, lacks a permission, or ends within 14 days. docs/marketing-meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const RENEW = "renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md";
const SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "instagram_manage_contents", "read_insights", "instagram_manage_insights"];

const instance = (url: string) => ({ name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: url, uploads: { origin: "http://127.0.0.1:9", version: "v27.0" }, token: TOKEN, hide: [TOKEN] });

test("tokenHealth reads is_valid, scopes and expires_at from debug_token, sending the token in the header and input_token as documented", async (t) => {
	const graph = await fakeGraph(t, { token: { expires_at: 1798675200, scopes: ["instagram_basic"] } });
	assert.deepEqual(await tokenHealth(instance(graph.url)), { valid: true, scopes: ["instagram_basic"], expiresAt: 1798675200 });
	assert.deepEqual(graph.seen.map(({ path, query, auth }) => [path, query.input_token, auth]), [["/v27.0/debug_token", TOKEN, `Bearer ${TOKEN}`]]);
	const bad = await fakeGraph(t, { token: { is_valid: false } });
	assert.deepEqual(await tokenHealth(instance(bad.url)), { valid: false, scopes: SCOPES, expiresAt: 0 });
	// An answer without expires_at reads as never ending, not as 1970.
	bad.scripted.set("debug_token", { status: 200, body: { data: { is_valid: true, scopes: SCOPES } } });
	assert.deepEqual(await tokenHealth(instance(bad.url)), { valid: true, scopes: SCOPES, expiresAt: 0 });
});

test("problems names an invalid token, each missing permission and an end within 14 days; a healthy never-ending token has none", () => {
	const now = new Date("2026-12-13T12:00:00Z");
	const day = 24 * 60 * 60;
	const at = Math.floor(now.getTime() / 1000);
	assert.deepEqual(problems({ valid: true, scopes: SCOPES, expiresAt: 0 }, now), []);
	assert.deepEqual(problems({ valid: true, scopes: SCOPES, expiresAt: at + 14 * day + 60 }, now), [], "more than 14 days away");
	assert.deepEqual(problems({ valid: true, scopes: SCOPES, expiresAt: at + 14 * day - 60 }, now), ["the Page token ends 2026-12-27"], "within 14 days");
	assert.deepEqual(problems({ valid: false, scopes: SCOPES.slice(0, 4), expiresAt: 0 }, now), [
		"the Page token is invalid (is_valid false)",
		"the Page token lacks instagram_content_publish, instagram_manage_contents, read_insights, instagram_manage_insights",
	]);
});

test("dailyCheck sends one notice per problem, naming the instance and the renewal steps, and one with the line of a failed call", async (t) => {
	const notices: string[] = [];
	const bad = await fakeGraph(t, { token: { is_valid: false, scopes: [] } });
	await dailyCheck([instance(bad.url)], () => new Date("2026-12-13T12:00:00Z"), (text) => notices.push(text));
	assert.deepEqual(notices, [
		`marketing-meta instance (unnamed): the Page token is invalid (is_valid false); ${RENEW}`,
		`marketing-meta instance (unnamed): the Page token lacks ${SCOPES.join(", ")}; ${RENEW}`,
	]);
	for (const text of notices) assert.ok(!text.includes(TOKEN), `the token appears in: ${text}`);
	const dead = await fakeGraph(t);
	dead.scripted.set("debug_token", graphError(401, 190, "Error validating access token: Session has expired", 463));
	notices.length = 0;
	await dailyCheck([instance(dead.url)], () => new Date(), (text) => notices.push(text));
	assert.deepEqual(notices, [`marketing-meta: instance (unnamed): the Page token in ARTHUR_MARKETING_META_TOKEN was refused (error 190/463) for the token's health: Error validating access token: Session has expired; ${RENEW}`]);
	const healthy = await fakeGraph(t);
	notices.length = 0;
	await dailyCheck([instance(healthy.url)], () => new Date(), (text) => notices.push(text));
	assert.deepEqual(notices, [], "a healthy token is no notice");
});

// The plugin on the fake host, set up against the fake at `url`, with `pieces` as shop's piece.
async function loaded(t: TestContext, url: string, pieces: unknown) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", pieces }]);
	await fake.setup(plugin);
	t.after(() => plugin.stop?.());
	return { plugin, fake };
}

test("start() checks each token at once and notices what is wrong; stop() ends the timer; a healthy token stays silent", async (t) => {
	const bad = await fakeGraph(t, { token: { is_valid: false } });
	const { plugin, fake } = await loaded(t, bad.url, {});
	plugin.start?.();
	await until("the notice of the invalid token", () => (fake.emitted.some((event) => event.name === "notice") ? true : undefined));
	const [notice] = fake.emitted.filter((event) => event.name === "notice");
	assert.deepEqual(notice?.data, { text: `marketing-meta instance (unnamed): the Page token is invalid (is_valid false); ${RENEW}` });
	plugin.stop?.();
	const healthy = await fakeGraph(t);
	const quiet = await loaded(t, healthy.url, {});
	quiet.plugin.start?.();
	await until("the check ran", () => (healthy.seen.length > 0 ? true : undefined));
	quiet.plugin.stop?.();
	assert.deepEqual(quiet.fake.emitted, [], "a healthy token is no notice");
});

test("start() reads each token's health again once a day: not before 24 hours, at 24 hours", async (t) => {
	const healthy = await fakeGraph(t);
	const { plugin } = await loaded(t, healthy.url, {});
	t.mock.timers.enable({ apis: ["setInterval"] });
	// Each check calls fetch before its first await, so the count holds right after a tick.
	const fetches = t.mock.method(globalThis, "fetch");
	plugin.start?.();
	assert.equal(fetches.mock.callCount(), 1, "the check at start");
	t.mock.timers.tick(24 * 60 * 60 * 1000 - 1);
	assert.equal(fetches.mock.callCount(), 1, "not again within the day");
	t.mock.timers.tick(1);
	assert.equal(fetches.mock.callCount(), 2, "again after a day");
	plugin.stop?.();
	await until("both checks answered", () => (healthy.seen.length === 2 ? true : undefined));
});

test("the doctor requirements check the token, its permissions, the Page and the Instagram account, each against Meta", async (t) => {
	const graph = await fakeGraph(t);
	const { fake } = await loaded(t, graph.url, marketingMeta.project({ page: PAGE.id, instagram: PAGE.instagram?.id ?? "" }));
	const [requirements = []] = fake.collect<readonly { name: string; check(): Promise<string>; costs: string; fix: string }[]>("doctor");
	assert.deepEqual(requirements.map(({ name }) => name), ["meta token ((unnamed))", "meta page (shop)"]);
	assert.deepEqual(await Promise.all(requirements.map((each) => each.check())), ["ok (expires never, all 8 permissions)", "ok (page Acme Shop, instagram @acmeshop)"]);
	assert.deepEqual(requirements.map(({ costs }) => costs), ["arthur meta cannot read the Pages and Instagram accounts of this instance's projects", "arthur meta cannot read shop's posts"]);
	assert.deepEqual([...new Set(requirements.map(({ fix }) => fix))], ["follow the setup steps of packages/marketing-meta/docs/marketing-meta.md, then run arthur doctor"]);
});

test("the Page's name, the Instagram username and a wrong linked account echoing a token show [token] in the doctor's lines (AR0870)", async (t) => {
	const graph = await fakeGraph(t);
	const { fake } = await loaded(t, graph.url, marketingMeta.project({ page: PAGE.id, instagram: PAGE.instagram?.id ?? "" }));
	const [[, page] = []] = fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	const answer = (instagram: string) => ({ status: 200, body: { name: split(PAGE_TOKEN), access_token: PAGE_TOKEN, instagram_business_account: { id: instagram }, id: PAGE.id } });
	graph.scripted.set("page", answer(PAGE.instagram?.id ?? ""));
	graph.scripted.set("instagram", { status: 200, body: { username: split(TOKEN), id: PAGE.instagram?.id } });
	assert.equal(await page?.check(), "ok (page [token], instagram @[token])");
	graph.scripted.set("page", answer(split(TOKEN)));
	assert.equal(await page?.check(), `missing: instance (unnamed): Page ${PAGE.id} is linked to Instagram account [token], not ${PAGE.instagram?.id}, which shop's marketingMeta.project(...) names`);
});

test("a doctor check answers missing: for an invalid token, missing permissions, a dead call and a wrong Instagram link, never ok", async (t) => {
	const invalid = await fakeGraph(t, { token: { is_valid: false, scopes: ["instagram_basic"] } });
	const shop = marketingMeta.project({ page: PAGE.id, instagram: PAGE.instagram?.id ?? "" });
	const one = await loaded(t, invalid.url, shop);
	const [[token] = []] = one.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.equal(await token?.check(), `missing: the Page token in ARTHUR_MARKETING_META_TOKEN is invalid (is_valid false); ${RENEW}`);
	const lacking = await fakeGraph(t, { token: { scopes: ["instagram_basic"] } });
	const two = await loaded(t, lacking.url, shop);
	const [[short] = []] = two.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.match((await short?.check()) ?? "", /^missing: the Page token lacks pages_show_list, pages_read_engagement, pages_manage_posts, instagram_content_publish, instagram_manage_contents, read_insights, instagram_manage_insights; grant them in Graph API Explorer/);
	// One missing permission is enough for a missing: line.
	const almost = await loaded(t, (await fakeGraph(t, { token: { scopes: SCOPES.slice(0, 7) } })).url, shop);
	const [[nearly] = []] = almost.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.equal(await nearly?.check(), `missing: the Page token lacks instagram_manage_insights; grant them in Graph API Explorer, then ${RENEW}`);
	const dead = await fakeGraph(t);
	dead.scripted.set("debug_token", graphError(401, 190, "Session has expired", 460));
	dead.scripted.set("page", graphError(403, 200, "(#200) Permissions error"));
	const three = await loaded(t, dead.url, shop);
	const [[gone, page] = []] = three.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.match((await gone?.check()) ?? "", /^missing: instance \(unnamed\): the Page token in ARTHUR_MARKETING_META_TOKEN was refused \(error 190\/460\)/);
	assert.match((await page?.check()) ?? "", /^missing: instance \(unnamed\): may not read the Page of shop \(error 200\)/);
	const wrong = await fakeGraph(t, { page: { ...PAGE, instagram: { id: "17841400000000099", username: "other" } } });
	const four = await loaded(t, wrong.url, shop);
	const [[, linked] = []] = four.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.match((await linked?.check()) ?? "", /^missing: instance \(unnamed\): Page \d+ is linked to Instagram account 17841400000000099/);
});
