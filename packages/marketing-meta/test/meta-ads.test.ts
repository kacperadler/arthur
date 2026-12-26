import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, type FakeAccount, fakeGraph, graphError, PAGE, PAGE_TOKEN, split, STORED_BALANCE, type Scripted, TOKEN, usageHeader } from "./fake-graph.ts";

// `arthur meta ads status|targeting` on the fake host, against the fake Marketing API answering in the shape Meta's
// v27.0 documentation shows (spec/roadmap.md, entry 125): the ads token goes only in the Authorization header, and
// every refusal names what the owner fixes. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN };
const ADS = { account: ACCOUNT.id, capPerCampaign: 600, payor: "Acme sp. z o.o.", beneficiary: "Acme" };
const PROJECTS = [
	{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: PAGE.instagram?.id, ads: ADS }) },
	{ name: "site", prefix: "SI", pieces: marketingMeta.project({ page: PAGE.id }) },
];
const RENEW = "generate the system user's token anew: the ads setup of packages/marketing-meta/docs/marketing-meta.md";

// The plugin on the fake host against the fake at `url`; `run` runs `arthur meta` and returns its exit code and output.
async function load(t: TestContext, url: string, { projects = PROJECTS as readonly unknown[], instances = [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }] as readonly unknown[], env = ENV as Readonly<Record<string, string>>, actor = undefined as unknown } = {}) {
	const plugin = marketingMeta({ instances: instances as { tokenEnv: string }[], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env });
	fake.provide("projects", () => projects);
	if (actor !== undefined) fake.provide("actor", () => actor);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const run = async (project: string | undefined, ...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args, project });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	return Object.assign(run, { fake });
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

test("ads status prints the ads token, the account, its money, the payment method and the campaigns; the ads token goes only in the header", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	const { code, out, err } = await run("shop", "ads", "status");
	assert.deepEqual([code, err], [0, ""]);
	assert.deepEqual(out.split("\n"), [
		"instance (unnamed): ads token valid, expires never, permissions all 5",
		`account ${ACCOUNT.id}: Acme Ads, currency PLN, time zone Europe/Warsaw`,
		"spending limit 2000 PLN, spent 350 PLN",
		"payment method: on file (funding_source)",
		"campaigns: none",
	]);
	assert.deepEqual(graph.seen.map(({ path }) => path), ["/v27.0/debug_token", `/v27.0/${ACCOUNT.id}`]);
	for (const { path, query, auth } of graph.seen) {
		assert.equal(auth, `Bearer ${ADS_TOKEN}`, path);
		assert.ok(!("access_token" in query), `a token in the URL of ${path}`);
		assert.equal("input_token" in query, path === "/v27.0/debug_token");
	}
	assert.ok(!out.includes(ADS_TOKEN) && !out.includes(TOKEN), "no token in the output");
});

test("ads status says what the ads token lacks and when it is invalid, and names a missing payment method", async (t) => {
	const lacking = await fakeGraph(t, { adsToken: { is_valid: false, scopes: ["ads_read", "pages_show_list"] } });
	const one = await load(t, lacking.url);
	assert.equal((await one("shop", "ads", "status")).out.split("\n")[0], "instance (unnamed): ads token invalid (is_valid false), expires never, permissions missing ads_management, pages_read_engagement, instagram_basic");
	const unpaid = await fakeGraph(t, { account: { ...ACCOUNT, funding_source: undefined } });
	const two = await load(t, unpaid.url);
	assert.equal((await two("shop", "ads", "status")).out.split("\n")[3], "payment method: none: ads would get no delivery, add one in Billing");
});

test("ads status and the doctor show a prepaid account's funds left from funding_source_details, with a spending limit or without (AR0840)", async (t) => {
	const FUNDS = "prepaid funds Available balance (PLN434.94) (funding_source_details)";
	const REFUSED = graphError(403, 200, "(#200) Requires the MANAGE task on the ad account");
	const cases: readonly (readonly [string, Partial<FakeAccount>, Scripted | undefined, string])[] = [
		["prepaid with a limit", { spend_cap: "50000", amount_spent: "6506", is_prepay_account: true, funding_source_details: STORED_BALANCE }, undefined, `spending limit 500 PLN, ${FUNDS}, spent 65.06 PLN`],
		["prepaid without a limit", { spend_cap: "0", is_prepay_account: true, funding_source_details: STORED_BALANCE }, undefined, `${FUNDS}, spent 350 PLN`],
		["a limit, not prepaid", {}, undefined, "spending limit 2000 PLN, spent 350 PLN"],
		["neither a limit nor prepaid", { spend_cap: "0" }, undefined, "no spending limit, spent 350 PLN"],
		["prepaid, the funds field missing", { spend_cap: "0", is_prepay_account: true }, { status: 200, body: { id: ACCOUNT.id } }, "prepaid funds unknown: Meta's answer has no funding_source_details.display_string, spent 350 PLN"],
		["prepaid, a blank display string", { is_prepay_account: true, funding_source_details: { ...STORED_BALANCE, display_string: " " } }, undefined, "spending limit 2000 PLN, prepaid funds unknown: Meta's answer has no funding_source_details.display_string, spent 350 PLN"],
		// Meta's text is printed without its control characters (C0 and C1), its ends trimmed; one of only those is none.
		["prepaid, control characters in the display string", { spend_cap: "0", is_prepay_account: true, funding_source_details: { ...STORED_BALANCE, display_string: "\u001bAvailable balance\u0085 (PLN434.94)\u0007\n" } }, undefined, `${FUNDS}, spent 350 PLN`],
		["prepaid, a padded display string", { spend_cap: "0", is_prepay_account: true, funding_source_details: { ...STORED_BALANCE, display_string: "  Available balance (PLN434.94)  " } }, undefined, `${FUNDS}, spent 350 PLN`],
		["prepaid, only control characters", { is_prepay_account: true, funding_source_details: { ...STORED_BALANCE, display_string: "\u001b\u0007\u009b" } }, undefined, "spending limit 2000 PLN, prepaid funds unknown: Meta's answer has no funding_source_details.display_string, spent 350 PLN"],
		[
			"prepaid, a display string that is no text",
			{ is_prepay_account: true },
			{ status: 200, body: { funding_source_details: { ...STORED_BALANCE, display_string: 43494 }, id: ACCOUNT.id } },
			"spending limit 2000 PLN, prepaid funds unknown: Meta's answer has no funding_source_details.display_string, spent 350 PLN",
		],
		[
			"prepaid, the funds refused",
			{ is_prepay_account: true },
			REFUSED,
			"spending limit 2000 PLN, prepaid funds unreadable: instance (unnamed): may not read the prepaid funds of shop (error 200): (#200) Requires the MANAGE task on the ad account; in Business Settings assign the system user the ad account with the task that grants MANAGE, spent 350 PLN",
		],
	];
	for (const [name, account, script, money] of cases) {
		const graph = await fakeGraph(t, { account: { ...ACCOUNT, ...account } });
		if (script !== undefined) graph.scripted.set("ad-account-funds", script);
		const run = await load(t, graph.url);
		const { code, out } = await run("shop", "ads", "status");
		assert.deepEqual([code, out.split("\n")[2]], [0, money], name);
		const asked = graph.seen.filter(({ query }) => query.fields === "funding_source_details");
		assert.deepEqual(asked.map(({ path, auth }) => [path, auth]), account.is_prepay_account === true ? [[`/v27.0/${ACCOUNT.id}`, `Bearer ${ADS_TOKEN}`]] : [], `${name}: the funds are asked only of a prepaid account`);
		const [requirements = []] = run.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
		// Funds Meta does not give are `missing:` in the doctor (AR0841), tested below.
		if (money.includes("prepaid funds un")) continue;
		const doctor = money.startsWith("no spending limit") ? "missing: no spending limit: set one in Billing, Meta stops all delivery at it" : `ok (PLN, ${money}, payment method on file)`;
		assert.equal(await requirements[4]?.check(), doctor, name);
	}
});

test("the doctor's account line is missing when Meta gives no funds of a prepaid account, a refused permission naming the MANAGE task assignment (AR0841)", async (t) => {
	const ASSIGN = "in Business Settings assign the system user the ad account with the task that grants MANAGE";
	const UNKNOWN = "prepaid funds unknown: Meta's answer has no funding_source_details.display_string";
	const MAY = "prepaid funds unreadable: instance (unnamed): may not read the prepaid funds of shop";
	const SAID = "(#200) Requires the MANAGE task on the ad account";
	const long = "x".repeat(300);
	const cases: readonly (readonly [string, Partial<FakeAccount>, Scripted | undefined, string | RegExp])[] = [
		["refused with 200", {}, graphError(403, 200, SAID), `missing: ${MAY} (error 200): ${SAID}; ${ASSIGN}`],
		["refused with 299, no spending limit", { spend_cap: "0" }, graphError(403, 299, SAID), `missing: ${MAY} (error 299): ${SAID}; ${ASSIGN}`],
		["refused with 10", {}, graphError(403, 10, SAID), `missing: ${MAY} (error 10): ${SAID}; ${ASSIGN}`],
		["refused, no payment method either", { funding_source: undefined }, graphError(403, 200, SAID), `missing: no payment method: ads would get no delivery, add one in Billing; ${MAY} (error 200): ${SAID}; ${ASSIGN}`],
		// The client cuts its message at 300 characters: the step is named all the same, and no new token.
		["refused with a long reason", {}, graphError(403, 200, long), new RegExp(`^missing: ${MAY.replace(/[()]/g, "\\$&")} \\(error 200\\): x{200,}; ${ASSIGN}$`)],
		["refused with a reason that cuts the next step", {}, graphError(403, 200, "y".repeat(100)), `missing: ${MAY} (error 200): ${"y".repeat(100)}; ${ASSIGN}`],
		// Any other failure keeps its own next step.
		["development access, error 270", {}, graphError(403, 270, "no"), /^missing: prepaid funds unreadable: .*\(error 270\): no; the app has development access(?!.*MANAGE)/],
		["a dead token", {}, graphError(401, 190, "expired"), /^missing: prepaid funds unreadable: .*\(error 190\).*generate the system user's token anew(?!.*Business Settings)/],
		["a throttle", {}, graphError(400, 80004, "slow down"), /^missing: prepaid funds unreadable: .*rate limited \(error 80004\)(?!.*Business Settings)/],
		["another error", {}, graphError(400, 300, "odd"), "missing: prepaid funds unreadable: instance (unnamed): error 300 for the prepaid funds of shop: odd: A title: A message"],
		["no display string", {}, { status: 200, body: { id: ACCOUNT.id } }, `missing: ${UNKNOWN}`],
		["a blank display string, no spending limit", { spend_cap: "0", funding_source_details: { ...STORED_BALANCE, display_string: " " } }, undefined, `missing: ${UNKNOWN}`],
	];
	for (const [name, account, script, line] of cases) {
		const graph = await fakeGraph(t, { account: { ...ACCOUNT, is_prepay_account: true, funding_source_details: STORED_BALANCE, ...account } });
		if (script !== undefined) graph.scripted.set("ad-account-funds", script);
		const run = await load(t, graph.url);
		const [requirements = []] = run.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
		const said = (await requirements[4]?.check()) ?? "";
		if (typeof line === "string") assert.equal(said, line, name);
		else assert.match(said, line, name);
	}
});

test("ads status lists the campaigns Arthur keeps with each one's state, and names an unreadable record", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	const folder = run.fake.host.folder;
	mkdirSync(join(folder, "ads", "shop", "spring"), { recursive: true });
	writeFileSync(join(folder, "ads", "shop", "spring", "campaign.json"), JSON.stringify({ state: "created" }));
	mkdirSync(join(folder, "ads", "shop", "winter"), { recursive: true });
	writeFileSync(join(folder, "ads", "shop", "winter", "campaign.json"), "{not json");
	assert.deepEqual((await run("shop", "ads", "status")).out.split("\n").slice(4), ["campaign spring: created", "campaign winter: unreadable record (campaign.json)"]);
});

test("ads targeting prints interests with ids and audience bounds, places with keys; Meta's paging.next, which holds the token, is never printed or followed", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	assert.deepEqual(await run("shop", "ads", "targeting", "interest", "yoga"), { code: 0, out: "6003384248805 Yoga, audience 250000000 to 294147200", err: "" });
	assert.deepEqual(await run("shop", "ads", "targeting", "place", "warsaw", "poland"), { code: 0, out: "2430536 Warsaw (city, PL)", err: "" });
	assert.deepEqual(graph.seen.map(({ path, query }) => [path, query.type, query.q]), [["/v27.0/search", "adinterest", "yoga"], ["/v27.0/search", "adgeolocation", "warsaw poland"]], "two words join into one query; nothing follows paging.next");
	const empty = await fakeGraph(t, { interests: [] });
	const none = await load(t, empty.url);
	assert.equal((await none("shop", "ads", "targeting", "interest", "x")).out, "no interest matches x");
});

test("a project without ads in its piece, and an instance without adsTokenEnv, are each refused before Meta is asked", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	assert.equal(await refusal(run("site", "ads", "status")), "project site has no ads in its marketingMeta.project(...): add ads: { account, capPerCampaign, payor, beneficiary } to projects/site/project.config.ts");
	const bare = await load(t, graph.url, { instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }] });
	assert.equal(await refusal(bare("shop", "ads", "targeting", "interest", "yoga")), "instance (unnamed) has no adsTokenEnv: add it beside tokenEnv in arthur.config.ts, its token from the ads setup of packages/marketing-meta/docs/marketing-meta.md");
	assert.deepEqual(graph.seen, [], "a refused call asks Meta nothing");
});

test("an ads token without ads_read names the permission, error 270 names the development-access rule, and 80004 names Meta's wait", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	graph.scripted.set("ad-account", graphError(403, 200, "(#200) Requires ads_read permission to manage the object"));
	assert.equal(
		await refusal(run("shop", "ads", "status")),
		`instance (unnamed): may not read the ad account of shop (error 200): (#200) Requires ads_read permission to manage the object; the token lacks ads_read; ${RENEW} with it`,
	);
	graph.scripted.set("ad-account", graphError(400, 270, "(#270) This Ads API call requires the user to be admin of the application"));
	const admin = await refusal(run("shop", "ads", "status"));
	assert.match(admin, /error 270.*development access.*admin of both the app and the ad account/);
	graph.scripted.set("ad-account", graphError(400, 80004, "There have been too many calls to this ad-account.", undefined, usageHeader(14)));
	assert.match(await refusal(run("shop", "ads", "status")), /^instance \(unnamed\): rate limited \(error 80004\) for the ad account of shop: wait about 14 minutes \(estimated_time_to_regain_access\), then try again: /);
	// An invalidated ads token names its own variable and renewal, never the Page token's.
	graph.scripted.set("ad-account", graphError(401, 190, "Error validating access token: The session is invalid.", 463));
	assert.equal(await refusal(run("shop", "ads", "status")), `instance (unnamed): the ads token in ARTHUR_MARKETING_META_ADS_TOKEN was refused (error 190/463) for the ad account of shop: Error validating access token: The session is invalid.; ${RENEW}`);
	// Error 199 is below the permission range: the generic line, never "may not read".
	graph.scripted.set("ad-account", graphError(400, 199, "an odd code", undefined, undefined, {}));
	assert.equal(await refusal(run("shop", "ads", "status")), "instance (unnamed): error 199 for the ad account of shop: an odd code");
});

test("a currency outside the table is refused naming it, and a Meta error echoing the ads token prints [token]", async (t) => {
	const sek = await fakeGraph(t, { account: { ...ACCOUNT, currency: "SEK" } });
	const run = await load(t, sek.url);
	assert.equal(await refusal(run("shop", "ads", "status")), `instance (unnamed): ad account ${ACCOUNT.id} is in SEK, which is outside marketing-meta's currency table (EUR, GBP, PLN, USD)`);
	const echo = await fakeGraph(t);
	echo.scripted.set("ad-account", graphError(400, 1, `token ${ADS_TOKEN} rejected`));
	const masked = await load(t, echo.url);
	assert.match(await refusal(masked("shop", "ads", "status")), /token \[token\] rejected/);
});

test("an account's currency and a prepaid account's display_string echoing a token show [token], in the refusal and in the doctor's line (AR0870)", async (t) => {
	const currency = await fakeGraph(t, { account: { ...ACCOUNT, currency: split(ADS_TOKEN) } });
	const refused = await load(t, currency.url);
	assert.equal(await refusal(refused("shop", "ads", "status")), `instance (unnamed): ad account ${ACCOUNT.id} is in [token], which is outside marketing-meta's currency table (EUR, GBP, PLN, USD)`);
	const funds = await fakeGraph(t, { account: { ...ACCOUNT, is_prepay_account: true, funding_source_details: { ...STORED_BALANCE, display_string: split(ADS_TOKEN) } } });
	const run = await load(t, funds.url);
	const [requirements = []] = run.fake.collect<readonly { name: string; check(): Promise<string> }[]>("doctor");
	const account = requirements.find(({ name }) => name === "meta ads account (shop)");
	assert.equal(await account?.check(), "ok (PLN, spending limit 2000 PLN, prepaid funds [token] (funding_source_details), spent 350 PLN, payment method on file)");
});

test("ads verbs keep the actor rule and the usage gate: another project's agent is refused, wrong words exit 2 before Meta is asked", async (t) => {
	const graph = await fakeGraph(t);
	const other = await load(t, graph.url, { actor: { actor: "agent:site", on: [] } });
	assert.equal(await refusal(other("shop", "ads", "status")), "the agent of project site may not act on shop: a project's agent acts on its own project alone");
	const run = await load(t, graph.url);
	for (const args of [["ads"], ["ads", "x"], ["ads", "status", "extra"], ["ads", "targeting"], ["ads", "targeting", "interest"], ["ads", "targeting", "nope", "yoga"]])
		assert.equal((await run("shop", ...args)).code, 2, args.join(" "));
	assert.deepEqual(graph.seen, [], "a refused call asks Meta nothing");
});

test("a named instance's ads token loads from ARTHUR_MARKETING_META_<INSTANCE>_ADS_TOKEN and speaks on the ads routes", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url, {
		instances: [{ name: "client", tokenEnv: "ARTHUR_MARKETING_META_CLIENT_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_CLIENT_ADS_TOKEN" }],
		env: { ARTHUR_MARKETING_META_CLIENT_TOKEN: TOKEN, ARTHUR_MARKETING_META_CLIENT_ADS_TOKEN: ADS_TOKEN },
		projects: [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ instance: "client", page: PAGE.id, ads: ADS }) }],
	});
	const { code, out } = await run("shop", "ads", "status");
	assert.equal(code, 0);
	assert.equal(out.split("\n")[0], "instance client: ads token valid, expires never, permissions all 5");
	for (const { auth } of graph.seen) assert.equal(auth, `Bearer ${ADS_TOKEN}`);
});

test("an ads token that is empty or that a header cannot carry refuses the load, naming adsTokenEnv, never the value", async () => {
	for (const [value, name] of [["", "empty"], ["spa ced", "a space"], ["zażółć", "outside ASCII"]] as const) {
		const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }], apiUrl: "http://127.0.0.1:9" });
		const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: value } });
		fake.provide("projects", () => []);
		const refused = await fake.setup(plugin).then(
			() => assert.fail("expected a refusal"),
			(error: Error) => error.message,
		);
		assert.match(refused, /instances\[0\]\.adsTokenEnv: ARTHUR_MARKETING_META_ADS_TOKEN is empty or holds a space or a character outside ASCII/, name);
		if (value !== "") assert.ok(!refused.includes(value), `the value appears in: ${refused}`);
	}
});

test("the piece's ads is checked at load: each wrong shape names its key, a sound one passes", () => {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }] });
	const piece = (ads: unknown) => plugin.piece?.({ page: PAGE.id, ads }, { instances: [{ tokenEnv: "X" }] });
	assert.equal(piece(ADS), undefined);
	assert.equal(piece({ ...ADS, outcomes: ["node", "scripts/signups.ts"] }), undefined);
	assert.equal(piece("x"), "ads: expected { account, capPerCampaign, payor, beneficiary, outcomes? }");
	assert.equal(piece({ ...ADS, extra: 1 }), "ads.extra: unknown key; keys: account, capPerCampaign, payor, beneficiary, outcomes");
	for (const account of ["1029384756", "act_", "act_x", `act_${"9".repeat(21)}`]) assert.equal(piece({ ...ADS, account }), "ads.account is not an ad account id: act_ then 1 to 20 digits", account);
	assert.equal(piece({ ...ADS, account: `act_${"9".repeat(20)}` }), undefined, "exactly 20 digits passes");
	for (const capPerCampaign of [0, -5, Number.NaN, "600"]) assert.equal(piece({ ...ADS, capPerCampaign }), "ads.capPerCampaign is not a positive number in the account's currency", String(capPerCampaign));
	for (const broken of [{ ...ADS, payor: "" }, { ...ADS, beneficiary: 7 }]) assert.equal(piece(broken), "ads.payor and ads.beneficiary are Meta's EU transparency names, each a non-empty string");
	for (const outcomes of [[], ["node", ""], "node", [7]]) assert.equal(piece({ ...ADS, outcomes }), "ads.outcomes is not a command: a list of at least one non-empty word", JSON.stringify(outcomes));
});

test("the doctor checks the ads token and the account: no payment method and no spending limit each named, a prepaid account ok", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	const [requirements = []] = run.fake.collect<readonly { name: string; check(): Promise<string> }[]>("doctor");
	assert.deepEqual(requirements.map(({ name }) => name), ["meta token ((unnamed))", "meta page (shop)", "meta page (site)", "meta ads token ((unnamed))", "meta ads account (shop)"]);
	const [token, account] = requirements.slice(3);
	assert.equal(await token?.check(), "ok (expires never, all 5 permissions)");
	assert.equal(await account?.check(), "ok (PLN, spending limit 2000 PLN, spent 350 PLN, payment method on file)");
	const broke = await fakeGraph(t, { account: { ...ACCOUNT, spend_cap: "0", funding_source: undefined }, adsToken: { is_valid: false } });
	const two = await load(t, broke.url);
	const [missing = []] = two.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.equal(await missing[3]?.check(), `missing: the ads token in ARTHUR_MARKETING_META_ADS_TOKEN is invalid (is_valid false); ${RENEW}`);
	assert.equal(await missing[4]?.check(), "missing: no payment method: ads would get no delivery, add one in Billing; no spending limit: set one in Billing, Meta stops all delivery at it");
	const prepaid = await fakeGraph(t, { account: { ...ACCOUNT, spend_cap: "0", is_prepay_account: true, funding_source_details: STORED_BALANCE }, adsToken: { scopes: ["ads_management"] } });
	const three = await load(t, prepaid.url);
	const [paid = []] = three.fake.collect<readonly { check(): Promise<string> }[]>("doctor");
	assert.equal(await paid[3]?.check(), `missing: the ads token lacks ads_read, pages_show_list, pages_read_engagement, instagram_basic; ${RENEW}`);
	assert.equal(await paid[4]?.check(), "ok (PLN, prepaid funds Available balance (PLN434.94) (funding_source_details), spent 350 PLN, payment method on file)");
	// An instance without adsTokenEnv has no ads token line, and the account line says what to add.
	const bare = await load(t, graph.url, { instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }] });
	const [none = []] = bare.fake.collect<readonly { name: string; check(): Promise<string> }[]>("doctor");
	assert.deepEqual(none.map(({ name }) => name).slice(3), ["meta ads account (shop)"]);
	assert.match((await none[3]?.check()) ?? "", /^missing: instance \(unnamed\) has no adsTokenEnv/);
});
