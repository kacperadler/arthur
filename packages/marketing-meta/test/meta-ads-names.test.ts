import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import type { Kept } from "../src/ads-campaign.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, fakeGraph, graphError, PAGE, TOKEN } from "./fake-graph.ts";

// Ad names on the fake host, against the fake Marketing API (AR0858): an ad's name is its utm_content, by which alone
// the project's sign-ups are counted, so `ads create` and `ads add` give a name to one campaign of a project, and
// `ads stats` says where two kept ones share it. docs/commands/meta.md. No test reaches the real Meta API.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN };
const AD_SET = { places: { countries: ["PL"] }, age: [18, 65], placements: "auto", budget: { total: 100 }, optimize: "LANDING_PAGE_VIEWS" };
const AD = { text: "Spring sale", picture: "marketing/ads/a1.jpg", link: "https://acme.example/" };
// `picture` is the path every ad of a brief shows.
const brief = (name: string, ads: readonly string[], adSet = "warsaw", picture = AD.picture) => ({ name, objective: "OUTCOME_TRAFFIC", special: [], start: "2026-12-20", end: "2027-01-03", adSets: [{ ...AD_SET, name: adSet }], ads: ads.map((ad) => ({ ...AD, picture, name: ad, adSet })) });
const taken = (campaign: string, ad: string) => `campaign shop/${campaign} has an ad ${ad} already, and sign-ups are counted by an ad's name alone: give this one another name`;

// The plugin on the fake host, the clock at 2026-12-22; `create` writes a brief and runs `ads create` of it.
async function load(t: TestContext, { outcomes = false } = {}) {
	const graph = await fakeGraph(t);
	const checkout = realpathSync(temporaryFolder());
	mkdirSync(join(checkout, "marketing", "ads"), { recursive: true });
	const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
	writeFileSync(join(checkout, "marketing", "ads", "a1.jpg"), jpeg);
	writeFileSync(join(checkout, "constructor"), jpeg);
	writeFileSync(join(checkout, "signups.cjs"), 'console.log(JSON.stringify({ a1: 3, a2: 2 }))');
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }], apiUrl: graph.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	const ads = { account: ACCOUNT.id, capPerCampaign: 600, payor: "Acme sp. z o.o.", beneficiary: "Acme", ...(outcomes ? { outcomes: ["node", "signups.cjs"] } : {}) };
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", path: checkout, pieces: marketingMeta.project({ page: PAGE.id, ads }) }]);
	fake.setNow(new Date("2026-12-22T12:00:00Z"));
	await fake.setup(plugin);
	const meta = fake.commands.find((each) => each.name === "meta");
	// Not mocked per call, so two commands may run at once.
	const logs: string[] = [];
	t.mock.method(console, "log", (text: string) => void logs.push(text));
	t.mock.method(console, "error", () => {});
	const run = async (...args: string[]) => {
		logs.length = 0;
		assert.equal(await meta?.run({ args, project: "shop" }), 0, args.join(" "));
		return [...logs];
	};
	const create = (name: string, ads: readonly string[], adSet?: string, picture?: string) => {
		writeFileSync(join(checkout, `${name}.json`), JSON.stringify(brief(name, ads, adSet, picture)));
		return run("ads", "create", `${name}.json`);
	};
	const record = (name: string) => join(fake.host.folder, "ads", "shop", name, "campaign.json");
	const kept = (name: string) => JSON.parse(readFileSync(record(name), "utf8")) as Kept;
	// A record written by hand, as one from before the names were kept, or a second process, could be.
	const beside = (name: string, content: Kept | string) => {
		mkdirSync(join(fake.host.folder, "ads", "shop", name), { recursive: true });
		writeFileSync(record(name), typeof content === "string" ? content : JSON.stringify(content));
	};
	const add = (campaign: string, name: string) => {
		writeFileSync(join(checkout, "new.txt"), "New");
		return run("ads", "add", campaign, "warsaw", "--name", name, "--text-file", join(checkout, "new.txt"), "--picture", join(checkout, "marketing", "ads", "a1.jpg"), "--link", "https://acme.example/");
	};
	return { graph, run, create, add, record, kept, beside };
}

const bare = (ids: Partial<Kept["ids"]>): Kept => ({ brief: "old.json", hash: "0", state: "paused", ids: { adSets: {}, images: {}, creatives: {}, ads: {}, ...ids } });

test("ads create refuses a name another campaign's ad has, naming both, before anything is sent to Meta", async (t) => {
	const { graph, create, record } = await load(t);
	await create("spring", ["a1", "a2"]);
	graph.seen.length = 0;
	await assert.rejects(create("autumn", ["b1", "a2"]), { message: taken("spring", "a2") });
	assert.deepEqual(graph.seen, []);
	assert.equal(existsSync(record("autumn")), false);
	await create("autumn", ["b1"]);
});

test("a campaign not finished creating holds its names, and going on with it is not refused", async (t) => {
	const { graph, create, beside, kept } = await load(t);
	// Cut short right after the campaign: no ad yet, its names kept all the same.
	graph.scripted.set("adset-create", graphError(400, 613, "Calls to this api have exceeded the rate limit."));
	await assert.rejects(create("spring", ["a1"]), /rate limited/);
	assert.deepEqual([kept("spring").names, kept("spring").ids.ads], [["a1"], {}]);
	await assert.rejects(create("autumn", ["a1"]), { message: taken("spring", "a1") });
	graph.scripted.delete("adset-create");
	// Another record that took the name meanwhile does not stop the one begun.
	beside("older", bare({ ads: { a1: "1" } }));
	await create("spring", ["a1"]);
	assert.equal(kept("spring").state, "paused");
});

test("an unfinished create begun before the names were kept holds them once it goes on, whatever Meta then answers", async (t) => {
	const { graph, create, beside, kept } = await load(t);
	graph.scripted.set("adset-create", graphError(400, 613, "Calls to this api have exceeded the rate limit."));
	await assert.rejects(create("spring", ["a1"]), /rate limited/);
	beside("spring", { ...kept("spring"), names: undefined });
	await assert.rejects(create("spring", ["a1"]), /rate limited/);
	assert.deepEqual(kept("spring").names, ["a1"]);
	await assert.rejects(create("autumn", ["a1"]), { message: taken("spring", "a1") });
});

test("a record from before the names were kept holds those of its ads and creatives; a broken one refuses every new campaign", async (t) => {
	const { graph, create, beside, record } = await load(t);
	beside("older", bare({ ads: { a1: "1" } }));
	await assert.rejects(create("spring", ["a1"]), { message: taken("older", "a1") });
	beside("older", bare({ creatives: { a2: "1" } }));
	await assert.rejects(create("spring", ["a2"]), { message: taken("older", "a2") });
	for (const broken of ["{", JSON.stringify({ ...bare({}), names: "a1" })]) {
		beside("older", broken);
		await assert.rejects(create("spring", ["a9"]), { message: `campaign shop/older has a broken record: ${record("older")} is not what arthur meta wrote; fix or remove it` });
	}
	assert.deepEqual(graph.seen, []);
});

test("of two campaigns created at once with one ad name, one is created and the other leaves no record", async (t) => {
	const { create, record } = await load(t);
	const results = await Promise.allSettled([create("spring", ["a1"]), create("autumn", ["a1"])]);
	assert.deepEqual(results.map(({ status }) => status).toSorted(), ["fulfilled", "rejected"]);
	assert.equal([existsSync(record("spring")), existsSync(record("autumn"))].filter(Boolean).length, 1);
});

test("ads add refuses a name another campaign has, and holds its own from before Meta is asked", async (t) => {
	const { graph, create, add, kept } = await load(t);
	await create("spring", ["a1"]);
	await create("autumn", ["b1"]);
	const before = kept("autumn");
	graph.seen.length = 0;
	await assert.rejects(add("autumn", "a1"), { message: taken("spring", "a1") });
	assert.deepEqual(graph.seen, []);
	assert.deepEqual(kept("autumn"), before, "the record as it was");
	// Meta never made the ad, or its answer was lost: the name stays autumn's.
	graph.scripted.set("ad-create", "not-json");
	await assert.rejects(add("autumn", "c1"), /not JSON/);
	await assert.rejects(add("spring", "c1"), { message: taken("autumn", "c1") });
	await assert.rejects(create("winter", ["c1"]), { message: taken("autumn", "c1") });
	graph.scripted.delete("ad-create");
	await add("autumn", "c1");
	assert.deepEqual([kept("autumn").names, Object.keys(kept("autumn").ids.ads)], [["b1", "c1"], ["b1", "c1"]], "a name added again is held once");
});

test("ads stats says on the line of an ad whose name two campaigns share that its sign-ups include the other's", async (t) => {
	const { graph, run, create, beside, kept } = await load(t, { outcomes: true });
	await create("spring", ["a1", "a2"]);
	const since = async () => (await run("ads", "stats", "spring")).filter((line) => line.startsWith("  since")).map((line) => line.slice(line.indexOf("sign-ups")));
	assert.deepEqual(await since(), ["sign-ups 3", "sign-ups 2"]);
	beside("autumn", bare({ ads: { a1: "1" } }));
	beside("broken", "{");
	assert.deepEqual(await since(), ["sign-ups 3, which include those of ad a1 of campaign shop/autumn", "sign-ups 2"]);
	beside("winter", { ...bare({}), names: ["a1", "old"] });
	assert.deepEqual(await since(), ["sign-ups 3, which include those of ad a1 of campaigns shop/autumn, shop/winter", "sign-ups 2"]);
	// One made in Ads Manager under the same name counts the same sign-ups.
	const listed = Object.entries(kept("spring").ids.ads).map(([name, id]) => ({ id, name, effective_status: "ACTIVE", adset_id: kept("spring").ids.adSets.warsaw }));
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: [...listed, { ...listed[1], id: "999" }] } });
	assert.deepEqual((await since()).slice(1), ["sign-ups 2, which include those of each ad a2 of this campaign", "sign-ups 2, which include those of each ad a2 of this campaign"]);
});

test("a utm_content another campaign's ad has is not listed as one no ad has", async (t) => {
	const { run, create } = await load(t, { outcomes: true });
	await create("spring", ["a1"]);
	assert.equal((await run("ads", "stats", "spring")).at(-1), 'sign-ups under a utm_content no ad has, each written by visitors in a link: "a2" 2');
	await create("autumn", ["a2"]);
	assert.equal((await run("ads", "stats", "spring")).filter((line) => line.includes("no ad has")).length, 0);
});

test("with no campaign named, one Meta refuses gets a line and the others are printed; named, the command fails with it", async (t) => {
	const { run, create, beside } = await load(t);
	await create("spring", ["a1"]);
	// Meta knows no campaign 999.
	beside("autumn", { ...bare({}), ids: { campaign: "999", adSets: {}, images: {}, creatives: {}, ads: { b1: "1" } } });
	const refused = "instance (unnamed): error 803 for the ads of shop/autumn: (#803) Some of the aliases you requested do not exist: /v27.0/999/ads: A title: A message";
	const lines = await run("ads", "stats");
	assert.deepEqual(lines.filter((line) => line.startsWith("campaign ")), [`campaign shop/autumn: ${refused}`, "campaign shop/spring: since 2026-12-20, through 2026-12-22 (Europe/Warsaw)"]);
	await assert.rejects(run("ads", "stats", "autumn"), { message: refused });
});

test("an ad, an ad set and a picture named constructor are created like any other", async (t) => {
	const { run, create, kept } = await load(t);
	await create("spring", ["constructor"], "constructor", "constructor");
	const { adSets, creatives, ads, images } = kept("spring").ids;
	for (const made of [adSets, creatives, ads]) assert.match(String(Object.entries(made).find(([name]) => name === "constructor")?.[1]), /^\d+$/);
	assert.ok(Object.hasOwn(images, "constructor"), "the picture went up");
	const lines = await run("ads", "stats", "spring");
	assert.equal(lines[1], "ad constructor: CAMPAIGN_PAUSED");
});
