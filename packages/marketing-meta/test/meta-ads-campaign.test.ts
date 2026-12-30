import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { type TestContext, test } from "node:test";
import { takeLock } from "@arthur/core/lock";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import type { Kept } from "../src/ads-campaign.ts";
import { claim } from "../src/ads-names.ts";
import { ADS_RENEWAL, mask } from "../src/graph-api.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, fakeGraph, graphError, PAGE, PAGE_TOKEN, SHARING_REFUSED, STORED_BALANCE, TOKEN } from "./fake-graph.ts";

// `arthur meta ads create|show|discard|start` on the fake host, against the fake Marketing API answering in the
// shape Meta's v27.0 documentation shows (spec/roadmap.md, entry 126): every object created PAUSED with the
// campaign's spend_cap, the brief and the money checked before any request, show read back from Meta, and start only
// on the owner's recorded `outside` decision for the exact key, while the account has a spending limit or is prepaid
// (AR-D803). No test ever reaches the real Meta API, and nothing in them starts spending. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN };
const IG = PAGE.instagram?.id ?? "";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);

// 14 days, the most it can spend 400 + 14 * 10 = 540 PLN, under the piece's 600 PLN cap.
const BRIEF = {
	name: "spring",
	objective: "OUTCOME_TRAFFIC",
	special: [],
	start: "2026-12-20",
	end: "2027-01-03",
	adSets: [
		{ name: "warsaw", budget: { total: 400 }, optimize: "LANDING_PAGE_VIEWS", places: { countries: ["PL"], cities: [{ key: "2430536", name: "Warsaw" }] }, age: [25, 45], interests: [{ id: "6003384248805", name: "Yoga" }], placements: ["facebook:feed", "instagram:stream"] },
		{ name: "krakow", budget: { daily: 10 }, optimize: "LINK_CLICKS", places: { countries: ["PL"] }, age: [18, 65], placements: "auto" },
	],
	ads: [
		{ name: "a1", adSet: "warsaw", text: "Spring sale", headline: "Mats", picture: "marketing/ads/a1.jpg", link: "https://acme.example/signup", button: "SIGN_UP" },
		{ name: "a2", adSet: "krakow", text: "Click here", picture: "marketing/ads/a2.jpg", link: "https://acme.example/" },
	],
};
const PATH = "marketing/ads/spring.json";

// The plugin on the fake host, with a checkout holding the brief and its pictures; `gate` plays decision-use.ts's
// answer, `approved` its key match: only the exact key the owner saw passes.
async function load(t: TestContext, url: string, cap = 600) {
	const checkout = temporaryFolder();
	mkdirSync(join(checkout, "marketing", "ads"), { recursive: true });
	writeFileSync(join(checkout, "marketing", "ads", "a1.jpg"), JPEG);
	writeFileSync(join(checkout, "marketing", "ads", "a2.jpg"), Buffer.concat([JPEG, Buffer.from([1])]));
	const write = (brief: unknown) => writeFileSync(join(checkout, PATH), typeof brief === "string" ? brief : JSON.stringify(brief));
	write(BRIEF);
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", path: checkout, pieces: marketingMeta.project({ page: PAGE.id, instagram: IG, ads: { account: ACCOUNT.id, capPerCampaign: cap, payor: "Acme sp. z o.o.", beneficiary: "Acme" } }) }]);
	const gate = { why: "", approved: undefined as string | undefined };
	const uses: unknown[] = [];
	fake.provide("decision.owner", (use: { readonly id: string; readonly what: string }) => {
		uses.push(use);
		if (gate.approved !== undefined && use.what !== gate.approved) return `${use.id} lets through ${gate.approved}, not ${use.what}: the campaign changed since his yes; ask the owner again with --what '${use.what}'`;
		return gate.why;
	});
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const run = async (...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args, project: "shop" });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	return {
		run,
		gate,
		uses,
		checkout,
		write,
		folder: fake.host.folder,
		record: (): Kept => JSON.parse(readFileSync(join(fake.host.folder, "ads", "shop", "spring", "campaign.json"), "utf8")) as Kept,
		async key(): Promise<string> {
			return /key: meta ads start shop\/spring ([0-9a-f]{12})/.exec((await run("ads", "show", "spring")).out)?.[1] ?? "";
		},
	};
}

// A refusal: one line, never a token.
async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	for (const secret of [TOKEN, PAGE_TOKEN, ADS_TOKEN]) assert.ok(!error.message.includes(secret), `a token appears in: ${error.message}`);
	return error.message;
}

test("ads create checks the brief and the money, then creates the campaign, ad sets, pictures, creatives and ads, every object PAUSED, each id in the record", async (t) => {
	const graph = await fakeGraph(t);
	const { run, record } = await load(t, graph.url);
	const { code, out } = await run("ads", "create", PATH);
	assert.equal(code, 0);
	assert.match(out, /^campaign shop\/spring: created paused on act_1029384756 \(\d+\), 2 ad sets and 2 ads, spend_cap 600 PLN; nothing delivers until it is started\n/);
	const posts = graph.seen.filter((each) => each.method === "POST");
	assert.deepEqual(graph.seen[0]?.path, `/v27.0/${ACCOUNT.id}`, "the money is checked against the account first");
	assert.deepEqual(
		posts.map(({ path }) => path),
		["campaigns", "adsets", "adsets", "adimages", "adimages", "adcreatives", "adcreatives", "ads", "ads"].map((edge) => `/v27.0/${ACCOUNT.id}/${edge}`),
		"campaign, ad sets, pictures, creatives, ads, in order",
	);
	for (const { path, auth } of graph.seen) assert.equal(auth, `Bearer ${ADS_TOKEN}`, path);
	assert.match(graph.seen[0]?.query.fields ?? "", /min_campaign_group_spend_cap,min_daily_budget/, "the account read asks for the two minimums the money checks use");
	const kept = record();
	assert.deepEqual(
		posts[0]?.fields,
		{ name: "spring", objective: "OUTCOME_TRAFFIC", special_ad_categories: "[]", status: "PAUSED", spend_cap: "60000", is_adset_budget_sharing_enabled: "false" },
		"the campaign is PAUSED, carries the cap in minor units, and keeps each ad set to its own budget (AR0813)",
	);
	const warsaw = posts[1]?.fields ?? {};
	assert.deepEqual(
		[warsaw.name, warsaw.campaign_id, warsaw.lifetime_budget, warsaw.daily_budget, warsaw.start_time, warsaw.end_time, warsaw.optimization_goal, warsaw.billing_event, warsaw.bid_strategy, warsaw.dsa_payor, warsaw.dsa_beneficiary, warsaw.status],
		["warsaw", kept.ids.campaign, "40000", undefined, "2026-12-20T00:00:00Z", "2027-01-03T00:00:00Z", "LANDING_PAGE_VIEWS", "IMPRESSIONS", "LOWEST_COST_WITHOUT_CAP", "Acme sp. z o.o.", "Acme", "PAUSED"],
	);
	assert.deepEqual(JSON.parse(warsaw.targeting ?? "{}"), {
		age_min: 25,
		age_max: 45,
		geo_locations: { countries: ["PL"], cities: [{ key: "2430536" }] },
		interests: [{ id: "6003384248805", name: "Yoga" }],
		publisher_platforms: ["facebook", "instagram"],
		facebook_positions: ["feed"],
		instagram_positions: ["stream"],
	});
	const krakow = posts[2]?.fields ?? {};
	assert.deepEqual([krakow.daily_budget, krakow.lifetime_budget, krakow.status], ["1000", undefined, "PAUSED"]);
	assert.deepEqual(JSON.parse(krakow.targeting ?? "{}"), { age_min: 18, age_max: 65, geo_locations: { countries: ["PL"] } }, "auto placements send none, and no interests key without interests");
	assert.deepEqual(posts[3]?.fields, { bytes: JPEG.toString("base64") }, "the picture travels as documented base64 bytes");
	const creative = posts[5]?.fields ?? {};
	assert.equal(creative.url_tags, "utm_source=meta&utm_medium=paid&utm_campaign=spring&utm_content=a1");
	assert.deepEqual(JSON.parse(creative.object_story_spec ?? "{}"), {
		page_id: PAGE.id,
		instagram_user_id: IG,
		link_data: { message: "Spring sale", link: "https://acme.example/signup", name: "Mats", image_hash: kept.ids.images["marketing/ads/a1.jpg"], call_to_action: { type: "SIGN_UP" } },
	});
	const plain = JSON.parse(posts[6]?.fields?.object_story_spec ?? "{}") as { link_data: Record<string, unknown> };
	assert.deepEqual([plain.link_data.name, plain.link_data.call_to_action], [undefined, undefined], "an ad without headline or button sends neither");
	assert.deepEqual(posts[7]?.fields, { name: "a1", adset_id: kept.ids.adSets.warsaw, creative: JSON.stringify({ creative_id: kept.ids.creatives.a1 }), status: "PAUSED" });
	assert.deepEqual([kept.state, kept.brief, Object.keys(kept.ids.ads)], ["paused", PATH, ["a1", "a2"]]);
	assert.match((await run("ads", "status")).out, /campaign spring: paused/);
	// A second create of the same brief creates nothing twice.
	graph.seen.length = 0;
	assert.deepEqual(await run("ads", "create", PATH), { code: 0, out: "campaign shop/spring is created already, every object paused; arthur meta ads show spring prints it", err: "" });
	assert.deepEqual(graph.seen, [], "nothing is asked of Meta again");
});

test("a refusal Meta gives a reason for names error_user_title and error_user_msg after its message; one without them, and the token, permission, 270 and throttle lines, read as before (AR0813)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, record } = await load(t, graph.url);
	const line = (said: string) => `instance (unnamed): error 100 for the campaign shop/spring: ${said}`;
	const cases = [
		[SHARING_REFUSED, line("Invalid parameter: Must specify True or False in is_adset_budget_sharing_enabled field: You must specify True or False in is_adset_budget_sharing_enabled field if you are not using campaign budget.")],
		[graphError(400, 100, "Invalid parameter", 4834011, undefined, { msg: "Set the field." }), line("Invalid parameter: Set the field.")],
		[graphError(400, 100, "Invalid parameter", 4834011, undefined, {}), line("Invalid parameter")],
		[graphError(400, 100, "Invalid parameter", 4834011, undefined, { title: "A title" }), line("Invalid parameter")],
		[graphError(400, 100, "Invalid parameter", 4834011, undefined, { title: "A title", msg: " " }), line("Invalid parameter")],
		[graphError(401, 190, "Session has expired", 463), `instance (unnamed): the ads token in ARTHUR_MARKETING_META_ADS_TOKEN was refused (error 190/463) for the campaign shop/spring: Session has expired; ${ADS_RENEWAL}`],
		[graphError(403, 200, "Permissions error"), `instance (unnamed): may not write the campaign shop/spring (error 200): Permissions error; the token lacks ads_management; ${ADS_RENEWAL} with it`],
		[graphError(400, 613, "Too many calls"), "instance (unnamed): rate limited (error 613) for the campaign shop/spring: wait a few minutes, then try again: Too many calls"],
		[graphError(400, 270, "Requires admin"), "instance (unnamed): may not write the campaign shop/spring (error 270): Requires admin; the app has development access and the ads token's user is not admin of both the app and the ad account: assign the system user to both, or switch to your own token (the ads setup of packages/marketing-meta/docs/marketing-meta.md)"],
	] as const;
	for (const [answer, said] of cases) {
		graph.scripted.set("campaign-create", answer);
		assert.equal(await refusal(run("ads", "create", PATH)), said);
	}
	assert.equal(record().ids.campaign, undefined, "a refused campaign keeps no id");
});

test("every broken brief is one line naming what is wrong, before any request", async (t) => {
	const graph = await fakeGraph(t);
	const { run, write } = await load(t, graph.url);
	const set = { ...BRIEF.adSets[1] };
	const ad = { ...BRIEF.ads[1] };
	const rows: [unknown, string | RegExp][] = [
		["{not json", /^brief marketing\/ads\/spring\.json is not JSON: /],
		[{ ...BRIEF, extra: 1 }, "the brief.extra: unknown key; keys: name, objective, special, start, end, adSets, ads"],
		[{ ...BRIEF, name: "Spring" }, "name is not a name: lowercase letters, digits and dashes, from a letter or digit, at most 40"],
		[{ ...BRIEF, name: "a".repeat(41) }, "name is not a name: lowercase letters, digits and dashes, from a letter or digit, at most 40"],
		[{ ...BRIEF, objective: "OUTCOME_SALES" }, "objective is not allowed: OUTCOME_TRAFFIC (link clicks or landing page views) or OUTCOME_AWARENESS (reach)"],
		[{ ...BRIEF, special: undefined }, "special must be written out: a list of Meta's special ad categories, [] for none"],
		[{ ...BRIEF, special: ["housing"] }, "special must be written out: a list of Meta's special ad categories, [] for none"],
		[{ ...BRIEF, end: undefined }, "start and end are always required, YYYY-MM-DD each"],
		[{ ...BRIEF, start: "soon" }, "start and end are always required, YYYY-MM-DD each"],
		[{ ...BRIEF, end: "2026-12-20" }, "end is not a real day after start"],
		[{ ...BRIEF, end: "2026-02-30" }, "end is not a real day after start"],
		[{ ...BRIEF, adSets: [] }, "adSets is not a list of at least one ad set"],
		[{ ...BRIEF, adSets: [{ ...set, spend: 1 }] }, "adSets[0].spend: unknown key; keys: name, budget, optimize, places, age, interests, placements"],
		[{ ...BRIEF, adSets: [{ ...set, budget: {} }] }, "adSets[0].budget is { total } or { daily }, one positive amount in the account's currency"],
		[{ ...BRIEF, adSets: [{ ...set, budget: { total: 400, daily: 10 } }] }, "adSets[0].budget is { total } or { daily }, one positive amount in the account's currency"],
		[{ ...BRIEF, adSets: [{ ...set, budget: { total: -5 } }] }, "adSets[0].budget is { total } or { daily }, one positive amount in the account's currency"],
		[{ ...BRIEF, adSets: [{ ...set, budget: { weekly: 10 } }] }, "adSets[0].budget.weekly: unknown key; keys: total, daily"],
		[{ ...BRIEF, adSets: [{ ...set, optimize: "REACH" }] }, "adSets[0].optimize is not a goal of OUTCOME_TRAFFIC: LINK_CLICKS or LANDING_PAGE_VIEWS"],
		[{ ...BRIEF, objective: "OUTCOME_AWARENESS" }, "adSets[0].optimize is not a goal of OUTCOME_AWARENESS: REACH"],
		[{ ...BRIEF, adSets: [{ ...set, places: {} }] }, "adSets[0].places names no countries and no cities"],
		[{ ...BRIEF, adSets: [{ ...set, places: { countries: ["Poland"] } }] }, "adSets[0].places.countries is a list of two-letter codes"],
		[{ ...BRIEF, adSets: [{ ...set, places: { cities: [{ key: "x", name: "Warsaw" }] } }] }, "adSets[0].places.cities[0] is { key, name }, the key Meta's id from arthur meta ads targeting place"],
		[{ ...BRIEF, adSets: [{ ...set, age: [12, 45] }] }, "adSets[0].age is [from, to], each 13 to 65"],
		[{ ...BRIEF, adSets: [{ ...set, age: [25, 66] }] }, "adSets[0].age is [from, to], each 13 to 65"],
		[{ ...BRIEF, adSets: [{ ...set, age: [45, 25] }] }, "adSets[0].age is [from, to], each 13 to 65"],
		[{ ...BRIEF, adSets: [{ ...set, age: [13, 65] }, { ...set, age: [18.5, 30] }] }, "adSets[1].age is [from, to], each 13 to 65"],
		[{ ...BRIEF, adSets: [{ ...set, interests: [{ id: "yoga", name: "Yoga" }] }] }, "adSets[0].interests[0] is { id, name }, the id Meta's from arthur meta ads targeting interest"],
		[{ ...BRIEF, adSets: [{ ...set, placements: [] }] }, 'adSets[0].placements is "auto" or a list of <platform>:<position>'],
		[{ ...BRIEF, adSets: [{ ...set, placements: ["facebookfeed"] }] }, 'adSets[0].placements is "auto" or a list of <platform>:<position>'],
		[{ ...BRIEF, adSets: [set, set] }, "two ad sets share a name"],
		[{ ...BRIEF, ads: [] }, "ads is not a list of at least one ad"],
		[{ ...BRIEF, ads: [{ ...ad, alt: "x" }] }, "ads[0].alt: unknown key; keys: name, adSet, text, headline, picture, link, button"],
		[{ ...BRIEF, ads: [{ ...ad, adSet: "nope" }] }, "ads[0].adSet names no ad set of the brief"],
		[{ ...BRIEF, ads: [{ ...ad, text: " " }] }, "ads[0].text is not the ad's text"],
		[{ ...BRIEF, ads: [{ ...ad, headline: "" }] }, "ads[0].headline is not a line of text"],
		[{ ...BRIEF, ads: [{ ...ad, link: "http://acme.example/" }] }, "ads[0].link is not an https URL"],
		[{ ...BRIEF, ads: [{ ...ad, button: "sign up" }] }, "ads[0].button is not one of Meta's call-to-action types, written as SIGN_UP is"],
		[{ ...BRIEF, ads: [{ ...ad, picture: PATH }] }, `ads[0].picture ${PATH} is not a JPEG (its first bytes are not a JPEG's)`],
		[{ ...BRIEF, ads: [ad, ad] }, "two ads share a name"],
	];
	for (const [brief, expected] of rows) {
		write(brief);
		const said = await refusal(run("ads", "create", PATH));
		if (typeof expected === "string") assert.equal(said, `brief ${PATH}: ${expected}`.replace(`brief ${PATH}: brief`, "brief"), JSON.stringify(brief).slice(0, 80));
		else assert.match(said, expected);
	}
	assert.deepEqual(graph.seen, [], "a broken brief asks Meta nothing");
});

test("a picture over 8 MB is refused naming its size; one at exactly 8 MB passes the size check", async (t) => {
	const graph = await fakeGraph(t);
	const { run, write, checkout } = await load(t, graph.url);
	const big = Buffer.alloc(8 * 1024 * 1024 + 1);
	JPEG.copy(big);
	writeFileSync(join(checkout, "marketing", "ads", "big.jpg"), big);
	write({ ...BRIEF, ads: [{ ...BRIEF.ads[0], picture: "marketing/ads/big.jpg" }] });
	assert.equal(await refusal(run("ads", "create", PATH)), `brief ${PATH}: ads[0].picture marketing/ads/big.jpg is ${(big.length / (1024 * 1024)).toFixed(1)} MB; at most 8 MB`);
	const edge = Buffer.alloc(8 * 1024 * 1024);
	JPEG.copy(edge);
	writeFileSync(join(checkout, "marketing", "ads", "big.jpg"), edge);
	const edged = await run("ads", "create", PATH);
	assert.equal(edged.code, 0, "exactly 8 MB is within Meta's limit");
	assert.match(edged.out, /campaign shop\/spring: created paused on act_1029384756 \(\d+\), 2 ad sets and 1 ad, spend_cap 600 PLN/, "one ad counts as 1 ad");
	// A two-letter call-to-action type like OK is still a type by shape; one letter is not (the brief table above).
	write({ ...BRIEF, name: "buttons", ads: [{ ...BRIEF.ads[0], name: "b1", button: "OK" }] });
	assert.equal((await run("ads", "create", PATH)).code, 0, "a two-letter button passes the shape check");
	// A 40-character name is the boundary, in; 41 is refused in the table above.
	write({ ...BRIEF, name: "a".repeat(40), ads: [{ ...BRIEF.ads[0], name: "c1" }] });
	assert.equal((await run("ads", "create", PATH)).code, 0, "a 40-character name passes");
	// One day between start and end is the shortest campaign; the created line counts one ad set in the singular.
	write({ ...BRIEF, name: "oneday", end: "2026-12-21", adSets: [BRIEF.adSets[0]], ads: [{ ...BRIEF.ads[0], name: "d1" }] });
	const oneday = await run("ads", "create", PATH);
	assert.equal(oneday.code, 0, "end one day after start passes");
	assert.match(oneday.out, /1 ad set and 1 ad, spend_cap 600 PLN/);
});

test("a path outside the checkout is refused in each form: absolute, a .. that climbs out and back, a symlink, a hard link, a folder, a missing file", async (t) => {
	const graph = await fakeGraph(t);
	const { run, write, checkout } = await load(t, graph.url);
	const outside = temporaryFolder();
	writeFileSync(join(outside, "secret.jpg"), JPEG);
	assert.equal(await refusal(run("ads", "create", join(outside, "secret.jpg"))), `the brief ${join(outside, "secret.jpg")}: a path inside the project's checkout: relative, without ..`);
	const climb = join("..", basename(checkout), PATH);
	assert.equal(await refusal(run("ads", "create", climb)), `the brief ${climb}: a path inside the project's checkout: relative, without ..`, "a .. that climbs out and comes back down through the checkout's own name");
	const picture = (path: string) => {
		write({ ...BRIEF, ads: [{ ...BRIEF.ads[0], picture: path }] });
		return refusal(run("ads", "create", PATH));
	};
	assert.equal(await picture(join(outside, "secret.jpg")), `ads[0].picture ${join(outside, "secret.jpg")}: a path inside the project's checkout: relative, without ..`);
	symlinkSync(join(outside, "secret.jpg"), join(checkout, "marketing", "ads", "soft.jpg"));
	assert.equal(await picture("marketing/ads/soft.jpg"), "ads[0].picture marketing/ads/soft.jpg: a symlink or a hard link, which could bring in a file from outside the checkout; copy the real file into the repository");
	linkSync(join(outside, "secret.jpg"), join(checkout, "marketing", "ads", "hard.jpg"));
	assert.equal(await picture("marketing/ads/hard.jpg"), "ads[0].picture marketing/ads/hard.jpg: a symlink or a hard link, which could bring in a file from outside the checkout; copy the real file into the repository");
	mkdirSync(join(checkout, "marketing", "ads", "dir.jpg"));
	assert.equal(await picture("marketing/ads/dir.jpg"), "ads[0].picture marketing/ads/dir.jpg: a folder, not a file");
	assert.equal(await picture("marketing/ads/none.jpg"), "ads[0].picture marketing/ads/none.jpg: no such file in the project's checkout");
	assert.deepEqual(graph.seen, [], "an escaping path asks Meta nothing");
});

test("the money checks name the amounts: a total over the cap, a cap below Meta's minimum, a daily share below min_daily_budget; nothing is created", async (t) => {
	const graph = await fakeGraph(t);
	const capped = await load(t, graph.url, 500);
	assert.equal(await refusal(capped.run("ads", "create", PATH)), "the campaign can spend 540 PLN (its ad sets' budgets over 14 days), over shop's cap of 500 PLN per campaign (capPerCampaign)");
	const floor = await fakeGraph(t, { account: { ...ACCOUNT, min_campaign_group_spend_cap: "70000" } });
	const low = await load(t, floor.url);
	assert.equal(await refusal(low.run("ads", "create", PATH)), "the cap 600 PLN (capPerCampaign) is below Meta's minimum campaign spend cap, 700 PLN (min_campaign_group_spend_cap)");
	const daily = await fakeGraph(t, { account: { ...ACCOUNT, min_daily_budget: 3000 } });
	const slim = await load(t, daily.url);
	// warsaw's 400 PLN over 14 days is 28.57 PLN a day, below the account's 30 PLN minimum.
	assert.equal(await refusal(slim.run("ads", "create", PATH)), "ad set warsaw's daily share, 28.57 PLN, is below the account's minimum of 30 PLN a day (min_daily_budget)");
	for (const seen of [graph.seen, floor.seen, daily.seen]) assert.deepEqual(seen.filter((each) => each.method === "POST"), [], "a refused campaign creates nothing");
	// Spending exactly the cap is within it: the refusal is only for more.
	const exact = await load(t, graph.url, 540);
	assert.equal((await exact.run("ads", "create", PATH)).code, 0, "the most it can spend may equal the cap");
});

test("a creation cut short is picked up by the next create where it stopped, nothing created twice; a brief changed after creation began is refused", async (t) => {
	const graph = await fakeGraph(t);
	const { run, write, record } = await load(t, graph.url);
	graph.scripted.set("adimage-create", graphError(400, 613, "Calls to this api have exceeded the rate limit."));
	assert.match(await refusal(run("ads", "create", PATH)), /rate limited \(error 613\) for the picture marketing\/ads\/a1\.jpg of shop\/spring/);
	const half = record();
	assert.deepEqual([half.state, half.ids.campaign !== undefined, Object.keys(half.ids.adSets), half.ids.images, half.ids.ads], ["creating", true, ["warsaw", "krakow"], {}, {}], "every id Meta returned is already kept");
	assert.match((await run("ads", "status")).out, /campaign spring: creating/);
	assert.equal(await refusal(run("ads", "show", "spring")), `campaign shop/spring is not finished creating: run arthur meta ads create ${PATH} again, or discard it`);
	assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), `campaign shop/spring is not finished creating: run arthur meta ads create ${PATH} again, or discard it`);
	// A brief edited while the campaign is half-made no longer matches the record: discard is the way out.
	write({ ...BRIEF, ads: [{ ...BRIEF.ads[0], text: "Other words" }] });
	assert.equal(await refusal(run("ads", "create", PATH)), "the brief changed after creation began: arthur meta ads discard spring, then create again");
	write(BRIEF);
	graph.scripted.delete("adimage-create");
	// The next cut, one step later: each picture's hash was kept the moment it came, so none is uploaded twice.
	graph.scripted.set("creative-create", graphError(400, 613, "Calls to this api have exceeded the rate limit."));
	await refusal(run("ads", "create", PATH));
	assert.deepEqual([record().state, Object.keys(record().ids.images).length, record().ids.creatives], ["creating", 2, {}], "both image hashes are kept before the cut");
	graph.scripted.delete("creative-create");
	graph.seen.length = 0;
	assert.equal((await run("ads", "create", PATH)).code, 0);
	const edges = graph.seen.filter((each) => each.method === "POST").map(({ path }) => path.replace(`/v27.0/${ACCOUNT.id}/`, ""));
	assert.deepEqual(edges, ["adcreatives", "adcreatives", "ads", "ads"], "the campaign, ad sets and pictures are never created twice");
	assert.equal(record().state, "paused");
});

// The line a creation without Meta's answer leaves behind; only for the campaign itself may an object discard cannot delete exist.
const mayExist = (asked: string, campaign: boolean): string => `campaign shop/spring: no answer of Meta to the creation of ${asked} is recorded, so it may exist: ${campaign ? "delete the campaign spring in Ads Manager if it is there, then " : ""}arthur meta ads discard spring, then create again`;

// The answer to one creation lost after Meta made the object. Only an answer that is not JSON is run here: no timeout, no dropped connection.
for (const { what, route, asked, campaign } of [
	{ what: "campaign", route: "campaign-create", asked: "the campaign", campaign: true },
	{ what: "ad set", route: "adset-create", asked: "ad set warsaw", campaign: false },
	{ what: "ad", route: "ad-create", asked: "ad a1", campaign: false },
]) {
	test(`after a lost ${what} answer, ads create sends nothing and names what may exist; discard works, and a create after it starts clean`, async (t) => {
		const graph = await fakeGraph(t);
		const { run, write, record } = await load(t, graph.url);
		// Read while the POST is in flight: a process killed then must leave the note behind.
		let noted: string | undefined;
		graph.scripted.set(route, { pages: () => ((noted = record().asked), "<html>not json</html>") });
		assert.match(await refusal(run("ads", "create", PATH)), /is not JSON/);
		assert.equal(noted, asked, "noted before Meta answers");
		graph.scripted.delete(route);
		const id = record().ids.campaign;
		graph.seen.length = 0;
		const line = mayExist(asked, campaign);
		for (const verb of [["create", PATH], ["create", PATH], ["show", "spring"], ["start", "spring"]]) assert.equal(await refusal(run("ads", ...verb)), line, verb.join(" "));
		// A brief edited meanwhile gets the same line: its own would not name a stray campaign.
		write({ ...BRIEF, ads: [{ ...BRIEF.ads[0], text: "Other words" }, BRIEF.ads[1]] });
		assert.equal(await refusal(run("ads", "create", PATH)), line);
		write(BRIEF);
		assert.deepEqual(graph.seen, [], "nothing is asked of Meta");
		const gone = campaign ? "; its creation got no answer from Meta: delete the campaign spring in Ads Manager if it is there" : ` and deleted on Meta (${id})`;
		assert.deepEqual(await run("ads", "discard", "spring"), { code: 0, out: `campaign shop/spring discarded${gone}`, err: "" });
		assert.deepEqual(graph.seen.map(({ method, path }) => [method, path]), campaign ? [] : [["DELETE", `/v27.0/${id}`]]);
		assert.equal((await run("ads", "create", PATH)).code, 0);
		assert.deepEqual([record().state, record().asked], ["paused", undefined]);
		const shown = (await run("ads", "show", "spring")).out;
		assert.deepEqual([shown.match(/^ad set /gm)?.length, shown.match(/^ad a\d/gm)?.length], [2, 2], "no object of the lost run is in the new campaign");
	});
}

// A 2xx answer without an id, the field left out or empty.
for (const { route, asked, campaign, body } of [
	{ route: "campaign-create", asked: "the campaign", campaign: true, body: { success: true } },
	{ route: "adset-create", asked: "ad set warsaw", campaign: false, body: { id: "", success: true } },
	{ route: "ad-create", asked: "ad a1", campaign: false, body: { success: true } },
]) {
	test(`an answer with no id for ${asked}: nothing is recorded as its id and the next ads create sends nothing`, async (t) => {
		const graph = await fakeGraph(t);
		const { run, record } = await load(t, graph.url);
		graph.scripted.set(route, { status: 200, body });
		assert.match(await refusal(run("ads", "create", PATH)), /^instance \(unnamed\): the answer for .* has no id$/);
		assert.deepEqual([record().state, record().asked], ["creating", asked]);
		assert.doesNotMatch(JSON.stringify(record().ids), /""|unknown/);
		graph.scripted.delete(route);
		graph.seen.length = 0;
		assert.equal(await refusal(run("ads", "create", PATH)), mayExist(asked, campaign));
		assert.deepEqual(graph.seen, [], "nothing is asked of Meta");
	});
}

// A server between Arthur and Meta answering its own 5xx in JSON (AR0878): the line as before, the creation lost. The
// last two rows hold parts of an `error` object, one a throttle's code, but no `fbtrace_id` of Meta's.
for (const { status, body, line } of [
	{ status: 500, body: { message: "Internal server error" }, line: "error 500 for the campaign shop/spring: Internal Server Error" },
	{ status: 502, body: { error: "Bad Gateway" }, line: "error 502 for the campaign shop/spring: Bad Gateway" },
	{ status: 503, body: { error: { code: 17, message: "upstream busy" } }, line: "error 17 for the campaign shop/spring: upstream busy" },
	{ status: 504, body: { error: { type: "about:blank", message: "upstream timed out" } }, line: "error 504 for the campaign shop/spring: upstream timed out" },
]) {
	test(`a ${status} answering ${JSON.stringify(body)} is no answer of Meta: the next ads create sends nothing`, async (t) => {
		const graph = await fakeGraph(t);
		const { run, record } = await load(t, graph.url);
		graph.scripted.set("campaign-create", { status, body });
		assert.equal(await refusal(run("ads", "create", PATH)), `instance (unnamed): ${line}`);
		graph.scripted.delete("campaign-create");
		graph.seen.length = 0;
		assert.equal(await refusal(run("ads", "create", PATH)), mayExist("the campaign", true));
		assert.deepEqual([record().asked, graph.seen], ["the campaign", []]);
	});
}

// Meta's own error, a 5xx one too, and any answer below 500 are refusals: the next create posts again.
for (const { answer, line } of [
	{ answer: graphError(500, 1, "An unknown error occurred", undefined, undefined, {}), line: "error 1 for the campaign shop/spring: An unknown error occurred" },
	{ answer: graphError(503, 2, "Service temporarily unavailable", undefined, undefined, {}), line: "error 2 for the campaign shop/spring: Service temporarily unavailable" },
	{ answer: { status: 400, body: { message: "no" } }, line: "error 400 for the campaign shop/spring: Bad Request" },
	{ answer: { status: 499, body: {} }, line: "error 499 for the campaign shop/spring: unknown" },
]) {
	test(`a ${answer.status} answering ${JSON.stringify(answer.body)} is a refusal: the next ads create posts again`, async (t) => {
		const graph = await fakeGraph(t);
		const { run, record } = await load(t, graph.url);
		graph.scripted.set("campaign-create", answer);
		assert.equal(await refusal(run("ads", "create", PATH)), `instance (unnamed): ${line}`);
		assert.equal(record().asked, undefined);
		graph.scripted.delete("campaign-create");
		assert.equal((await run("ads", "create", PATH)).code, 0);
	});
}

test("a campaign, ad set or ad Meta refused with an error is picked up by the next create", async (t) => {
	const graph = await fakeGraph(t);
	const { run, record } = await load(t, graph.url);
	for (const route of ["campaign-create", "adset-create", "ad-create"]) {
		graph.scripted.set(route, graphError(400, 100, "Invalid parameter"));
		assert.match(await refusal(run("ads", "create", PATH)), /error 100 for /, route);
		assert.equal(record().asked, undefined, route);
		graph.scripted.delete(route);
	}
	assert.equal((await run("ads", "create", PATH)).code, 0);
	assert.equal(record().state, "paused");
});

test("ads show reads everything back from Meta, not from the brief, and prints the campaign, each ad's text, link with UTM tags, picture and preview link, and the key", async (t) => {
	const graph = await fakeGraph(t);
	const { run, checkout, record } = await load(t, graph.url);
	await run("ads", "create", PATH);
	// The brief is gone: show still answers, because everything comes back from Meta.
	rmSync(join(checkout, PATH));
	graph.seen.length = 0;
	const { code, out } = await run("ads", "show", "spring");
	assert.equal(code, 0);
	const kept = record();
	assert.deepEqual(
		graph.seen.map(({ method, path }) => [method, path]),
		[
			["GET", `/v27.0/${kept.ids.campaign}`],
			["GET", `/v27.0/${kept.ids.campaign}/adsets`],
			["GET", `/v27.0/${kept.ids.campaign}/ads`],
			["GET", `/v27.0/${kept.ids.creatives.a1}`],
			["GET", `/v27.0/${kept.ids.creatives.a2}`],
			["GET", `/v27.0/${ACCOUNT.id}`],
		],
		"only reads, every object back from Meta",
	);
	const lines = out.split("\n");
	assert.equal(lines[0], `campaign shop/spring as Meta holds it (${kept.ids.campaign}): PAUSED, objective OUTCOME_TRAFFIC, special [], spend_cap 600 PLN`);
	assert.equal(lines[1], "ad set warsaw: PAUSED, total 400 PLN, 2026-12-20T00:00:00Z to 2027-01-03T00:00:00Z, optimize LANDING_PAGE_VIEWS");
	assert.match(lines[2] ?? "", /^ {2}targeting: \{"age_min":25,"age_max":45/);
	assert.equal(lines[3], "ad set krakow: PAUSED, daily 10 PLN, 2026-12-20T00:00:00Z to 2027-01-03T00:00:00Z, optimize LINK_CLICKS");
	assert.equal(lines[5], "ad a1: PAUSED, headline Mats, button SIGN_UP");
	assert.equal(lines[6], "  text: Spring sale");
	assert.equal(lines[7], "  link: https://acme.example/signup + utm_source=meta&utm_medium=paid&utm_campaign=spring&utm_content=a1");
	assert.equal(lines[8], `  picture: marketing/ads/a1.jpg (image hash ${kept.ids.images["marketing/ads/a1.jpg"]})`);
	assert.match(lines[9] ?? "", /^ {2}preview: https:\/\/www\.facebook\.com\/ads\/experience\/confirmation\?experience_id=\d+$/);
	assert.equal(lines[10], "ad a2: PAUSED");
	assert.match(lines.at(-1) ?? "", /^key: meta ads start shop\/spring [0-9a-f]{12}$/);
});

test("ads start sends nothing without --decision and prints the exact ask line; with the owner's decision the ads and ad sets go ACTIVE first, the campaign last", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, record, key } = await load(t, graph.url);
	await run("ads", "create", PATH);
	const hash = await key();
	graph.seen.length = 0;
	const bare = await run("ads", "start", "spring");
	assert.deepEqual(
		[bare.code, bare.out.split("\n")[1]],
		[1, `arthur decision ask --kind outside --what 'meta ads start shop/spring ${hash}' --question '<what he decides>' --option '<the approval>' --project shop`],
		"the exact line to ask the owner",
	);
	assert.deepEqual([graph.seen.filter((each) => each.method === "POST"), uses], [[], []], "nothing sent, no decision asked");
	graph.seen.length = 0;
	const sent = await run("ads", "start", "spring", "--decision", "SH-D7");
	assert.deepEqual(uses, [{ id: "SH-D7", what: `meta ads start shop/spring ${hash}`, kind: "outside", use: "meta ads start shop/spring", project: "shop" }]);
	assert.deepEqual(sent, { code: 0, out: "campaign shop/spring started: its ads and ad sets went ACTIVE first, the campaign last; Meta now reviews each ad before it delivers", err: "" });
	const kept = record();
	const posts = graph.seen.filter((each) => each.method === "POST");
	assert.deepEqual(
		posts.map(({ path, fields }) => [path.replace("/v27.0/", ""), fields?.status]),
		[
			[kept.ids.ads.a1, "ACTIVE"],
			[kept.ids.ads.a2, "ACTIVE"],
			[kept.ids.adSets.warsaw, "ACTIVE"],
			[kept.ids.adSets.krakow, "ACTIVE"],
			[kept.ids.campaign, "ACTIVE"],
		],
		"ads first, then ad sets, the campaign last",
	);
	assert.equal(kept.state, "started");
	assert.match((await run("ads", "status")).out, /campaign spring: started/);
	// A started campaign is not started, created or discarded again.
	uses.length = 0;
	graph.seen.length = 0;
	assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D8")), "campaign shop/spring is started already");
	assert.equal(await refusal(run("ads", "create", PATH)), "campaign shop/spring was started already; a new campaign needs a new name");
	assert.equal(await refusal(run("ads", "discard", "spring")), "campaign shop/spring was started: discard deletes only a campaign never started; arthur meta ads end spring pauses it for good");
	assert.deepEqual([graph.seen.filter((each) => each.method !== "GET"), uses], [[], []], "no decision is used and nothing changes on Meta");
});

test("start refuses a hash that differs from the owner's yes, a decision the log refuses, and an account with no spending limit; a prepaid one starts (AR-D803)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, record, key, write } = await load(t, graph.url);
	// One ad only: the scripted creative read below then touches exactly one creative, one field at a time.
	write({ ...BRIEF, ads: [BRIEF.ads[0]] });
	await run("ads", "create", PATH);
	const hash = await key();
	// The owner said yes to this exact campaign; Meta then changed (another spend_cap): the recomputed key differs.
	gate.approved = `meta ads start shop/spring ${hash}`;
	const kept = record();
	const campaign = { name: "spring", objective: "OUTCOME_TRAFFIC", status: "PAUSED", special_ad_categories: [], spend_cap: "60000", id: kept.ids.campaign };
	graph.scripted.set("campaign-read", { status: 200, body: { ...campaign, spend_cap: "50000" } });
	graph.seen.length = 0;
	assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), /lets through meta ads start shop\/spring .*the campaign changed since his yes/);
	assert.deepEqual(graph.seen.filter((each) => each.method === "POST"), [], "a changed campaign goes nowhere near ACTIVE");
	// The campaign's objective, special_ad_categories and status count too (AR0800).
	for (const [what, value] of [["objective", "OUTCOME_SALES"], ["special_ad_categories", ["HOUSING"]], ["status", "ACTIVE"]] as const) {
		graph.scripted.set("campaign-read", { status: 200, body: { ...campaign, [what]: value } });
		assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), /lets through/, `the campaign's ${what} changes the key`);
	}
	graph.scripted.set("campaign-read", { status: 200, body: campaign });
	assert.equal((await run("ads", "start", "spring")).code, 1, "the scripted campaign is the one created: the same key, the ask line");
	graph.scripted.delete("campaign-read");
	// Every piece of the key's hash counts: an ad set, ad or creative changed on Meta in any one field makes another key.
	gate.approved = `meta ads start shop/spring ${hash}`;
	graph.seen.length = 0;
	const sets = (await (await fetch(`${graph.url}/${kept.ids.campaign}/adsets`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	for (const what of ["name", "status", "daily_budget", "lifetime_budget", "start_time", "end_time", "targeting", "optimization_goal", "billing_event", "bid_strategy", "dsa_payor", "dsa_beneficiary"]) {
		graph.scripted.set("campaign-adsets", { status: 200, body: { data: sets.data.map((set, index) => (index === 0 ? { ...set, [what]: what === "targeting" ? { age_min: 99 } : "changed" } : set)) } });
		assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D2")), /lets through/, `an ad set's ${what} changes the key`);
	}
	graph.scripted.delete("campaign-adsets");
	const shown = (await (await fetch(`${graph.url}/${kept.ids.campaign}/ads`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	for (const what of ["name", "status", "adset_id"]) {
		graph.scripted.set("campaign-ads", { status: 200, body: { data: shown.data.map((ad, index) => (index === 0 ? { ...ad, [what]: "changed" } : ad)) } });
		assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D3")), /lets through/, `an ad's ${what} changes the key`);
	}
	graph.scripted.delete("campaign-ads");
	const creative = (await (await fetch(`${graph.url}/${kept.ids.creatives.a1}`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { object_story_spec: { link_data: Record<string, unknown> }; url_tags: string };
	for (const what of ["message", "name", "link", "image_hash", "call_to_action"]) {
		graph.scripted.set("creative-read", { status: 200, body: { ...creative, object_story_spec: { ...creative.object_story_spec, link_data: { ...creative.object_story_spec.link_data, [what]: "changed" } } } });
		assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D4")), /lets through/, `a creative's ${what} changes the key`);
	}
	graph.scripted.set("creative-read", { status: 200, body: { ...creative, url_tags: "utm_source=elsewhere" } });
	assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D5")), /lets through/, "changed UTM tags change the key");
	graph.scripted.delete("creative-read");
	assert.deepEqual(graph.seen.filter((each) => each.method === "POST"), [], "no changed campaign goes ACTIVE");
	gate.approved = undefined;
	// decision-use.ts's own refusals (used, another kind or project, policy, option 2) are the command's, nothing sent.
	gate.why = "SH-D1 was used already (meta ads start shop/spring); ask the owner again";
	graph.seen.length = 0;
	assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), gate.why);
	assert.deepEqual(graph.seen.filter((each) => each.method === "POST"), [], "a refused decision sends nothing");
	gate.why = "";
	// An account with neither a spending limit nor is_prepay_account refuses the start (AR-D803), before the owner is
	// asked and before his yes is used (AR0864).
	const account = { ...ACCOUNT, spend_cap: "0" };
	const bare = await fakeGraph(t, { account });
	const unlimited = await load(t, bare.url);
	await unlimited.run("ads", "create", PATH);
	await unlimited.key();
	bare.seen.length = 0;
	const noLimit = `ad account ${ACCOUNT.id} has no spending limit and is not prepaid (is_prepay_account): set one in Billing, where Meta stops all delivery, then start again`;
	assert.equal(await refusal(unlimited.run("ads", "start", "spring")), noLimit, "no line to ask the owner with");
	assert.equal(await refusal(unlimited.run("ads", "start", "spring", "--decision", "SH-D2")), noLimit);
	assert.deepEqual([bare.seen.filter((each) => each.method === "POST"), unlimited.uses], [[], []], "nothing goes ACTIVE without a limit, and no decision is used");
	// The limit set in Billing: the same yes starts the campaign.
	account.spend_cap = ACCOUNT.spend_cap;
	assert.equal((await unlimited.run("ads", "start", "spring", "--decision", "SH-D2")).code, 0);
	assert.equal(unlimited.uses.length, 1);
	// A prepaid account with no spending limit counts as limited by its funds and starts.
	const prepaid = await fakeGraph(t, { account: { ...ACCOUNT, spend_cap: "0", is_prepay_account: true, funding_source_details: STORED_BALANCE } });
	const funded = await load(t, prepaid.url);
	await funded.run("ads", "create", PATH);
	assert.equal((await funded.run("ads", "start", "spring", "--decision", "SH-D3")).code, 0, "a prepaid account with no spending limit starts");
});

test("a campaign of 30 ad sets and 30 ads is read a page of 25 at a time, shown, keyed and started whole; the next page is asked on the configured server with its cursor", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, record, key, write } = await load(t, graph.url);
	// 30 ad sets of 1 PLN a day over 14 days, 420 PLN, under the 600 PLN cap; one ad in each.
	const numbers = Array.from({ length: 30 }, (_, index) => index + 1);
	const adSets = numbers.map((n) => ({ name: `s${n}`, budget: { daily: 1 }, optimize: "LINK_CLICKS", places: { countries: ["PL"] }, age: [18, 65], placements: "auto" }));
	write({ ...BRIEF, adSets, ads: numbers.map((n) => ({ name: `a${n}`, adSet: `s${n}`, text: `Ad ${n}`, picture: "marketing/ads/a1.jpg", link: "https://acme.example/" })) });
	assert.equal((await run("ads", "create", PATH)).code, 0);
	const kept = record();
	const first = async (edge: string) => ((await (await fetch(`${graph.url}/${kept.ids.campaign}/${edge}`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { paging: { cursors: { after: string } } }).paging.cursors.after;
	const cursors = { adsets: await first("adsets"), ads: await first("ads") };
	graph.seen.length = 0;
	const { code, out } = await run("ads", "show", "spring");
	assert.equal(code, 0);
	const edges = graph.seen.filter(({ path }) => /\/(adsets|ads)$/.test(path)).map(({ path, query }) => [path.replace(`/v27.0/${kept.ids.campaign}/`, ""), query.after]);
	assert.deepEqual(edges, [["adsets", undefined], ["adsets", cursors.adsets], ["ads", undefined], ["ads", cursors.ads]], "two pages each, the second by the first's after cursor");
	assert.deepEqual([out.match(/^ad set s\d+: PAUSED/gm)?.length, out.match(/^ad a\d+: PAUSED/gm)?.length], [30, 30], "every ad set and ad shown");
	assert.match(out, /^ad set s30: /m);
	assert.match(out, /^ad a30: /m);
	const hash = await key();
	// An ad and an ad set on the second page changed on Meta after the show: another key, nothing sent.
	gate.approved = `meta ads start shop/spring ${hash}`;
	for (const id of [kept.ids.ads.a30, kept.ids.adSets.s30]) {
		const set = async (status: string) => {
			const form = new FormData();
			form.set("status", status);
			await fetch(`${graph.url}/${id}`, { method: "POST", body: form, headers: { Authorization: `Bearer ${ADS_TOKEN}` } });
		};
		await set("ACTIVE");
		graph.seen.length = 0;
		assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), /lets through/, `${id} on the second page changes the key`);
		assert.deepEqual(graph.seen.filter((each) => each.method === "POST"), []);
		await set("PAUSED");
	}
	graph.seen.length = 0;
	assert.equal((await run("ads", "start", "spring", "--decision", "SH-D2")).code, 0);
	assert.equal(graph.seen.filter((each) => each.method === "POST").length, 61, "30 ads, 30 ad sets and the campaign go ACTIVE");
});

test("start refuses ad sets or ads on Meta other than the record's, one missing, added or repeated, before the decision and with no POST; a paged read always ends", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, record } = await load(t, graph.url);
	await run("ads", "create", PATH);
	const kept = record();
	const read = async (edge: string) => ((await (await fetch(`${graph.url}/${kept.ids.campaign}/${edge}`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] }).data;
	const [sets, ads] = [await read("adsets"), await read("ads")];
	const refused = "campaign shop/spring: Meta holds other ad sets or ads than its record; arthur meta ads show spring prints them, or discard it";
	const rows: [string, string, Record<string, unknown>[]][] = [
		["campaign-adsets", "an ad set missing", sets.slice(1)],
		["campaign-adsets", "an ad set added", [...sets, { ...sets[0], id: "120210000000099" }]],
		["campaign-adsets", "an ad set repeated in place of another", [sets[0] ?? {}, sets[0] ?? {}]],
		["campaign-ads", "an ad missing", ads.slice(1)],
		["campaign-ads", "an ad added", [...ads, { ...ads[0], id: "120210000000098" }]],
		["campaign-ads", "an ad repeated in place of another", [ads[0] ?? {}, ads[0] ?? {}]],
	];
	for (const [route, what, data] of rows) {
		graph.scripted.set(route, { status: 200, body: { data } });
		graph.seen.length = 0;
		assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), refused, what);
		assert.deepEqual([graph.seen.filter((each) => each.method === "POST"), uses], [[], []], `${what}: nothing sent, no decision used`);
		graph.scripted.delete(route);
	}
	// The record's 2 ads fill at most 3 pages: one a page and an empty last one is read whole, the campaign as created.
	const next = `${graph.url}/${kept.ids.campaign}/ads?after=c1`;
	const afters = () => graph.seen.filter(({ path }) => path.endsWith("/ads")).map(({ query }) => query.after);
	graph.scripted.set("campaign-ads", { pages: ({ after }) => ({ data: after === undefined ? [ads[0]] : after === "c0" ? [ads[1]] : [], paging: { cursors: { before: "c0", after: after === undefined ? "c0" : "c1" }, ...(after === "c1" ? {} : { next }) } }) });
	graph.seen.length = 0;
	assert.equal((await run("ads", "start", "spring")).code, 1, "three pages for two ads: the ask line");
	assert.deepEqual(afters(), [undefined, "c0", "c1"]);
	// A server naming a fourth page is refused, whatever its cursors: taking turns (A, B, A, ...) or a fresh one each time.
	const turns = (after: string | undefined) => (after === "A" ? "B" : "A");
	let fresh = 0;
	for (const [what, cursor, seen] of [["cursors taking turns", turns, [undefined, "A", "B"]], ["a fresh cursor each page", () => `f${++fresh}`, [undefined, "f1", "f2"]]] as const) {
		graph.scripted.set("campaign-ads", { pages: ({ after }) => ({ data: after === undefined ? ads : [], paging: { cursors: { before: "c0", after: cursor(after) }, next } }) });
		graph.seen.length = 0;
		assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), "the ads of shop/spring: Meta named a page past 3, more than 2 items can fill; nothing is shown or sent", what);
		assert.deepEqual([afters(), graph.seen.filter((each) => each.method === "POST"), uses], [seen, [], []], `${what}: three pages asked, nothing sent`);
	}
	graph.scripted.set("campaign-adsets", { pages: ({ after }) => ({ data: after === undefined ? sets : [], paging: { cursors: { before: "c0", after: turns(after) }, next } }) });
	assert.equal(await refusal(run("ads", "show", "spring")), "the ad sets of shop/spring: Meta named a page past 3, more than 2 items can fill; nothing is shown or sent");
	graph.scripted.delete("campaign-adsets");
	// A `next` without an `after` cursor ends the read at that page: the campaign as created, the ask line.
	graph.scripted.set("campaign-ads", { status: 200, body: { data: ads, paging: { cursors: { before: "c0" }, next } } });
	graph.seen.length = 0;
	assert.equal((await run("ads", "start", "spring")).code, 1);
	assert.deepEqual(graph.seen.filter(({ path }) => path.endsWith("/ads")).map(({ query }) => query.after), [undefined]);
	graph.scripted.delete("campaign-ads");
	assert.equal((await run("ads", "start", "spring", "--decision", "SH-D1")).code, 0, "the campaign as recorded starts");
});

test("ads discard deletes a campaign never started on Meta and removes the record; one cut short before the campaign existed is removed without a request", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder, record } = await load(t, graph.url);
	await run("ads", "create", PATH);
	const id = record().ids.campaign;
	graph.seen.length = 0;
	assert.deepEqual(await run("ads", "discard", "spring"), { code: 0, out: `campaign shop/spring discarded and deleted on Meta (${id})`, err: "" });
	assert.deepEqual(graph.seen.map(({ method, path }) => [method, path]), [["DELETE", `/v27.0/${id}`]]);
	assert.equal(existsSync(join(folder, "ads", "shop", "spring")), false, "the record is gone");
	assert.match((await run("ads", "status")).out, /campaigns: none/);
	assert.equal(await refusal(run("ads", "discard", "spring")), "project shop has no campaign spring; arthur meta ads create <brief> makes one, arthur meta ads status lists them");
	assert.equal(await refusal(run("ads", "show", "Nope")), "Nope is not a campaign name; arthur meta ads status lists them");
	assert.equal(await refusal(run("ads", "show", "x")), "project shop has no campaign x; arthur meta ads create <brief> makes one, arthur meta ads status lists them", "one letter is a campaign name by shape");
	// A creation that died before Meta returned the campaign id leaves a record discard removes without a request.
	graph.scripted.set("campaign-create", graphError(400, 613, "Calls to this api have exceeded the rate limit."));
	await refusal(run("ads", "create", PATH));
	graph.scripted.delete("campaign-create");
	graph.seen.length = 0;
	assert.deepEqual(await run("ads", "discard", "spring"), { code: 0, out: "campaign shop/spring discarded", err: "" });
	assert.deepEqual(graph.seen, [], "nothing existed on Meta, nothing is asked");
	// A hand-edited record is one line naming the file, never half-read.
	mkdirSync(join(folder, "ads", "shop", "spring"), { recursive: true });
	const sound = { brief: PATH, hash: "0123456789ab", state: "paused", ids: { adSets: {}, images: {}, creatives: {}, ads: {} } };
	const rows = ["{broken", JSON.stringify({ ...sound, hash: undefined }), JSON.stringify({ ...sound, brief: 7 }), JSON.stringify({ ...sound, state: "live" }), JSON.stringify({ ...sound, asked: 7 }), JSON.stringify({ ...sound, ids: { ...sound.ids, images: null } }), ...["adSets", "images", "creatives", "ads"].map((map) => JSON.stringify({ ...sound, ids: { ...sound.ids, [map]: undefined } }))];
	for (const broken of rows) {
		writeFileSync(join(folder, "ads", "shop", "spring", "campaign.json"), broken);
		assert.match(await refusal(run("ads", "show", "spring")), /campaign shop\/spring has a broken record: .*campaign\.json is not what arthur meta wrote; fix or remove it/, broken.slice(0, 60));
	}
});

const inUse = (pid: number | undefined) => `campaign shop/spring is in use by another arthur (pid ${pid}): run this again once it is done`;

test("of two ads create of one brief at once one makes the campaign, the other sends nothing and names the campaign and the process (AR0885)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder, record } = await load(t, graph.url);
	const ended = await Promise.allSettled([run("ads", "create", PATH), refusal(run("ads", "create", PATH))]);
	const edges = graph.seen.map(({ method, path }) => `${method} ${path.split("/").at(-1)}`);
	assert.equal(edges.filter((edge) => edge === "POST campaigns").length, 1, "one campaign on Meta");
	assert.equal(edges.filter((edge) => edge === `GET ${ACCOUNT.id}`).length, 1, "the other asked nothing of Meta");
	assert.deepEqual(ended.map((each) => (each.status === "fulfilled" ? (typeof each.value === "string" ? each.value : each.value.code) : each.reason)), [0, inUse(process.pid)]);
	assert.equal(record().state, "paused");
	assert.deepEqual(readdirSync(join(folder, "ads", "shop")), ["spring"], "no lock is left");
});

test("ads discard during a create is refused, before the record exists and after, and the record stays (AR0885)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder, record } = await load(t, graph.url);
	const said: unknown[] = [];
	const discard = async () => said.push(await refusal(run("ads", "discard", "spring")), existsSync(join(folder, "ads", "shop", "spring", "campaign.json")));
	graph.scripted.set("ad-account", { after: discard });
	graph.scripted.set("adset-create", { after: discard });
	assert.equal((await run("ads", "create", PATH)).code, 0);
	assert.deepEqual(said, [inUse(process.pid), false, inUse(process.pid), true, inUse(process.pid), true]);
	assert.deepEqual(graph.seen.filter(({ method }) => method === "DELETE"), []);
	assert.equal(record().state, "paused");
});

test("a create and a discard leave the lock another process holds, and take over one a dead process left (AR0885)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder, record } = await load(t, graph.url);
	const lock = join(folder, "ads", "shop", "spring.lock");
	const dead = String(spawnSync("true").pid);
	mkdirSync(join(folder, "ads", "shop"), { recursive: true });
	for (const args of [["create", PATH], ["discard", "spring"]]) {
		writeFileSync(lock, String(process.ppid));
		graph.seen.length = 0;
		assert.equal(await refusal(run("ads", ...args)), inUse(process.ppid), args[0]);
		assert.deepEqual([graph.seen, readFileSync(lock, "utf8")], [[], String(process.ppid)], args[0]);
		if (args[0] === "discard") assert.equal(record().state, "paused");
		writeFileSync(lock, dead);
		assert.equal((await run("ads", ...args)).code, 0, args[0]);
		assert.equal(existsSync(lock), false, args[0]);
	}
});

test("the lock is outside the folder a discard and a refused claim of names remove, so neither frees a held campaign (AR0885)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder, write } = await load(t, graph.url);
	await run("ads", "create", PATH);
	const shop = join(folder, "ads", "shop");
	const during: unknown[] = [];
	graph.scripted.set("campaign-delete", { after: async () => during.push(await refusal(run("ads", "create", PATH)), readdirSync(shop).toSorted(), readdirSync(join(shop, "spring"))) });
	assert.equal((await run("ads", "discard", "spring")).code, 0);
	assert.deepEqual(during, [inUse(process.pid), ["spring", "spring.lock"], ["campaign.json"]]);
	// autumn takes the name a1; spring's claim of it is refused while spring's lock is held.
	write({ ...BRIEF, name: "autumn" });
	assert.equal((await run("ads", "create", PATH)).code, 0);
	const lock = takeLock(join(shop, "spring.lock"));
	assert.ok("release" in lock);
	assert.throws(() => claim(folder, "shop", "spring", { brief: PATH, hash: "0123456789ab", state: "creating", ids: { adSets: {}, images: {}, creatives: {}, ads: {} } }, ["a1"]), /campaign shop\/autumn has an ad a1 already/);
	assert.equal(existsSync(join(shop, "spring")), false, "the refused claim's record is gone");
	assert.equal(await refusal(run("ads", "discard", "spring")), inUse(process.pid), "the lock is still held");
	lock.release();
});

test("a word that is no campaign name is refused before a lock is made of it, whatever it climbs to (AR0885)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder } = await load(t, graph.url);
	for (const name of ["../spring", "/tmp/spring", "Spring", "a".repeat(41), "spring.lock"]) {
		const said = `${name} is not a campaign name; arthur meta ads status lists them`;
		assert.equal(await refusal(run("ads", "discard", name)), said);
		assert.equal(await refusal(run("ads", "add", name, "warsaw", "--name", "a3", "--text-file", "x", "--picture", "y", "--link", "https://acme.example/")), said);
	}
	assert.deepEqual([existsSync(join(folder, "ads")), graph.seen], [false, []]);
});

test("wrong words on the campaign verbs exit 2 with the usage, before Meta is asked", async (t) => {
	const graph = await fakeGraph(t);
	const { run } = await load(t, graph.url);
	for (const args of [["ads", "create"], ["ads", "show"], ["ads", "discard"], ["ads", "start"], ["ads", "start", "spring", "extra"], ["ads", "create", PATH, "--decision", "SH-D1"]])
		assert.equal((await run(...args)).code, 2, args.join(" "));
	assert.deepEqual(graph.seen, [], "wrong usage asks Meta nothing");
});

// What `ads show` prints for the first ad set when Meta holds `targeting` in it.
async function holding(t: TestContext) {
	const graph = await fakeGraph(t);
	const { run } = await load(t, graph.url);
	await run("ads", "create", PATH);
	const id = /\((\d+)\)/.exec((await run("ads", "show", "spring")).out)?.[1] ?? "";
	const read = async (path: string) => (await (await fetch(`${graph.url}/${path}`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	const sets = (await read(`${id}/adsets`)).data;
	return {
		sent: sets[0]?.targeting,
		async show(targeting: unknown) {
			graph.scripted.set("campaign-adsets", { status: 200, body: { data: sets.map((set, index) => (index === 0 ? { ...set, targeting } : set)) } });
			return (await run("ads", "show", "spring")).out.split("\n")[2];
		},
	};
}

const cut = (token: string, gap: string) => `${token.slice(0, 4)}${gap}${token.slice(4)}`;

test("ads show masks a token split in the targeting's strings and keys, though JSON escapes what splits it (AR0879)", async (t) => {
	const { show } = await holding(t);
	const held = await show({ age_min: 25, interests: [{ id: "1", name: `see ${cut(ADS_TOKEN, "\u0001")}` }], [cut(TOKEN, "\u0001")]: { [cut(ADS_TOKEN, "\u0001")]: [cut(TOKEN, "\u0001")] } });
	assert.equal(held, '  targeting: {"age_min":25,"interests":[{"id":"1","name":"see [token]"}],"[token]":{"[token]":["[token]"]}}');
	// Each escape JSON writes: `\b \f \n \r \t`, `\u001f`, a lone surrogate's `\ud800`, and two in a row.
	for (const gap of ["\b", "\f", "\n", "\r", "\t", "\u001f", "\ud800", "\u0001\n"]) assert.equal(await show({ name: cut(ADS_TOKEN, gap) }), '  targeting: {"name":"[token]"}', JSON.stringify(gap));
	// A token may hold a quote or a backslash, before each of which JSON writes a backslash.
	const odd = 'ab"c\\d\\"e';
	assert.equal(mask([odd], JSON.stringify({ name: `see ${odd}` })), '{"name":"see [token]"}');
});

test("ads show prints a targeting without a token as JSON writes it (AR0879)", async (t) => {
	const { sent, show } = await holding(t);
	for (const targeting of [sent, { "d\u0001": 'say "x" \\ \u0001\u00a0\u2028', c: [null, true, 1.5] }]) assert.equal(await show(targeting), `  targeting: ${JSON.stringify(targeting)}`);
});

test("ads show prints [token] for a token split by any invisible character or space (AR0879)", async (t) => {
	const { show } = await holding(t);
	// A grapheme joiner, a variation selector, the Hangul filler and a tag; the line and paragraph separators, a no-break,
	// a hair and a plain space; the blank braille cell; a private-use and an unassigned code point; a combining accent; DEL.
	for (const gap of ["\u034f", "\ufe0f", "\u3164", "\u{e0100}", "\u2028", "\u2029", "\u00a0", "\u200a", " ", "\u2800", "\ue000", "\u0378", "\u0301", "\u007f"]) {
		const line = await show({ name: cut(ADS_TOKEN, gap), [cut(TOKEN, gap)]: cut(ADS_TOKEN, gap.repeat(3)) });
		assert.equal(line, '  targeting: {"name":"[token]","[token]":"[token]"}', JSON.stringify(gap));
		assert.equal(mask([ADS_TOKEN], `said ${cut(ADS_TOKEN, gap)}.`), "said [token].", JSON.stringify(gap));
	}
	// `!` and `~`, the first and last printable ASCII, may stand in a token, so what they split is not one and prints as written.
	for (const gap of ["!", "~"]) assert.equal(await show({ name: cut(ADS_TOKEN, gap) }), `  targeting: {"name":"${cut(ADS_TOKEN, gap)}"}`, gap);
});
