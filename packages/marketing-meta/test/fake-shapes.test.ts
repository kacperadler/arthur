import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ACCOUNT, ADS_TOKEN, fakeGraph, graphError, PAGE, TOKEN } from "./fake-graph.ts";

// The keys of each answer, recorded in marketing-meta-shapes.json from Meta's v27.0 documentation (its `sources`, each
// read on its `recorded` day). The fake changes shape only through a reviewed change of that file.
const { shapes } = JSON.parse(readFileSync(new URL("marketing-meta-shapes.json", import.meta.url), "utf8")) as { shapes: Record<string, unknown> };

// Each key path where `got` and the recorded `shape` differ: `-` a key the record shows and the fake leaves out, `+` one the
// fake adds, or a list or object the fake answers as something else. Each item of a list is held to the recorded first
// item; a null on either side, or a value recorded as neither list nor object, is not compared.
const drift = (got: unknown, shape: unknown, at = ""): string[] => {
	if (got === null || shape === null || typeof shape !== "object") return [];
	if (Array.isArray(shape)) return Array.isArray(got) ? got.flatMap((item, index) => drift(item, shape[0], `${at}[${index}]`)) : [`${at}: not a list`];
	if (typeof got !== "object" || Array.isArray(got)) return [`${at}: not an object`];
	const [has, shown] = [got as Record<string, unknown>, shape as Record<string, unknown>];
	return [
		...Object.keys(shown).filter((key) => !(key in has)).map((key) => `${at}.${key}: -`),
		...Object.keys(has).filter((key) => !(key in shown)).map((key) => `${at}.${key}: +`),
		...Object.keys(shown).filter((key) => key in has).flatMap((key) => drift(has[key], shown[key], `${at}.${key}`)),
	];
};

test("every route of the fake Graph API answers with the fields Meta's v27.0 documentation shows, at every depth", async (t) => {
	const posts = [{ id: `${PAGE.id}_1075688055814992`, created_time: "2026-12-10T18:00:00+0000", message: "Winter sale\nEverything on the shelf", permalink_url: "https://www.facebook.com/134895793791914/posts/1075688055814992" }];
	const scheduled = [{ id: `${PAGE.id}_1075688055815000`, message: "New year post", scheduled_publish_time: 1798761600 }];
	const media = [{ id: "17895695668004550", caption: "Bronzed fonzes #sale", timestamp: "2026-12-09T22:36:43+0000", permalink: "https://www.instagram.com/p/CMebAChB/" }];
	const full = await fakeGraph(t, { posts, scheduled, media });
	const bad = await fakeGraph(t, { token: { is_valid: false, expires_at: 1765584000 } });
	const bare = await fakeGraph(t, { page: { id: PAGE.id, name: PAGE.name } });
	const unpaid = await fakeGraph(t, { account: { ...ACCOUNT, funding_source: undefined } });
	const get = async (base: string, path: string, key = TOKEN) => (await fetch(`${base}/${path}`, { headers: { Authorization: `Bearer ${key}` } })).json();
	const act = async (path: string, method: string, form?: FormData) => (await fetch(`${full.url}/${path}`, { method, body: form, headers: { Authorization: `Bearer ${TOKEN}` } })).json();
	const photo = new FormData();
	photo.set("message", "Winter sale");
	photo.set("source", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "picture.jpg");
	const feed = new FormData();
	feed.set("message", "Winter sale");
	const routes: [string, unknown][] = [
		["content-publishing-limit", await get(full.url, `${PAGE.instagram?.id}/content_publishing_limit?fields=quota_usage,config`)],
		["ad-account", await get(full.url, `${ACCOUNT.id}?fields=name,currency,timezone_name,spend_cap,amount_spent,funding_source,is_prepay_account,balance,account_status`, ADS_TOKEN)],
		["ad-account-no-payment", await get(unpaid.url, `${ACCOUNT.id}?fields=name,currency,timezone_name,spend_cap,amount_spent,funding_source,is_prepay_account,balance,account_status`, ADS_TOKEN)],
		["debug-token", await get(full.url, `debug_token?input_token=${TOKEN}`)],
		["debug-token-ads", await get(full.url, `debug_token?input_token=${ADS_TOKEN}`, ADS_TOKEN)],
		["debug-token-invalid", await get(bad.url, `debug_token?input_token=${TOKEN}`)],
		["error", graphError(400, 190, "Error validating access token", 463).body],
		["instagram-media", await get(full.url, `${PAGE.instagram?.id}/media?fields=id,caption,timestamp,permalink`)],
		["instagram-media-insights", await get(full.url, `${media[0]?.id}/insights?metric=reach,views,likes,comments,shares,saved,total_interactions`)],
		["instagram-user", await get(full.url, `${PAGE.instagram?.id}?fields=username`)],
		["page", await get(full.url, `${PAGE.id}?fields=name,access_token,instagram_business_account`)],
		["page-feed", await act(`${PAGE.id}/feed`, "POST", feed)],
		["page-no-instagram", await get(bare.url, `${PAGE.id}?fields=name,access_token,instagram_business_account`)],
		["page-photos", await act(`${PAGE.id}/photos`, "POST", photo)],
		["page-post-delete", await act(posts[0]?.id ?? "", "DELETE")],
		["page-published-posts", await get(full.url, `${PAGE.id}/published_posts?fields=id,created_time,message,permalink_url`)],
		["page-scheduled-posts", await get(full.url, `${PAGE.id}/scheduled_posts?fields=id,message,scheduled_publish_time`)],
		["post-insights", await get(full.url, `${posts[0]?.id}/insights?metric=post_total_media_view_unique,post_media_view,post_reactions_by_type_total,post_clicks`)],
		["targeting-interest", await get(full.url, "search?type=adinterest&q=yoga", ADS_TOKEN)],
		["targeting-place", await get(full.url, "search?type=adgeolocation&q=warsaw", ADS_TOKEN)],
	];
	assert.deepEqual(Object.keys(shapes).toSorted(), routes.map(([name]) => name).toSorted(), "every recorded route is answered, every answered route recorded");
	assert.deepEqual(
		routes.flatMap(([name, got]) => (name in shapes ? drift(got, shapes[name], name) : [`${name} not recorded`])),
		[],
	);
});

test("the comparison names a key the fake leaves out, one it adds, a list or object answered as something else, at any depth and in any item", () => {
	const shape = { data: [{ id: null, nested: { deep: null } }], paging: null };
	assert.deepEqual(drift({ data: [{ id: "1", nested: {} }], paging: "x" }, shape), [".data[0].nested.deep: -"]);
	assert.deepEqual(drift({ data: [{ id: "1", nested: { deep: 1, more: 2 } }, { nested: { deep: 1 } }] }, shape), [".paging: -", ".data[0].nested.more: +", ".data[1].id: -"]);
	assert.deepEqual(drift({ data: {} }, { data: [null] }), [".data: not a list"]);
	assert.deepEqual(drift({ data: [1] }, { data: [{ id: null }] }), [".data[0]: not an object"]);
	assert.deepEqual(drift({ data: null }, { data: [{ id: null }] }), [], "null on either side is not compared");
});
