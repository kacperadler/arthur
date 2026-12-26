import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ACCOUNT, ADS_TOKEN, CONTAINER, fakeGraph, graphError, IMAGES, MEDIA, PAGE, PHOTO, TOKEN } from "./fake-graph.ts";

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
	// Two, so the edge's first page at limit=1 is not its last and carries `paging.next`; a photo post holds its photo as an attachment.
	const scheduled = [
		{ id: `${PAGE.id}_1075688055815000`, message: "New year post", scheduled_publish_time: 1798761600, attachments: { data: [{ target: { id: PHOTO } }] } },
		{ id: `${PAGE.id}_1075688055815001`, message: "Spring post", scheduled_publish_time: 1798848000, attachments: { data: [{ target: { id: "1063068125" } }] } },
	];
	const media = [{ id: "17895695668004550", caption: "Bronzed fonzes #sale", timestamp: "2026-12-09T22:36:43+0000", permalink: "https://www.instagram.com/p/CMebAChB/" }];
	// Entry 127's insights rows, two a read, so the first page at limit=1 carries `paging.next`.
	const results = { actions: [{ action_type: "link_click", value: "30" }], cost_per_action_type: [{ action_type: "link_click", value: "0.41" }] };
	const row = { ad: "a1", spend: "12.34", impressions: "1200", reach: "900", frequency: "1.333333", inline_link_clicks: "31", inline_link_click_ctr: "2.583333", cost_per_inline_link_click: "0.398065", ...results };
	const insights = [{ ...row, date: "2026-12-20" }, { ...row, date: "2026-12-21" }, row, { ...row, ad: "a2" }];
	// Entry 128's: a disapproved ad with its feedback, and what two ad sets spent.
	const review = { global: { "Personal attributes": "Your ad asserts a personal attribute." }, placement_specific: { instagram: { "Text on image": "Too much text." } } };
	const full = await fakeGraph(t, { posts, scheduled, media, insights, effective: { a1: "DISAPPROVED" }, feedback: { a1: review }, spend: { warsaw: "12.34", krakow: "1" } });
	// A scheduled photo as Meta answered it on a live Page (AR0802): the photo id alone.
	const later = await fakeGraph(t, { bareSchedule: true });
	const bad = await fakeGraph(t, { token: { is_valid: false, expires_at: 1765584000 } });
	const bare = await fakeGraph(t, { page: { id: PAGE.id, name: PAGE.name } });
	const unpaid = await fakeGraph(t, { account: { ...ACCOUNT, funding_source: undefined } });
	const get = async (base: string, path: string, key = TOKEN) => (await fetch(`${base}/${path}`, { headers: { Authorization: `Bearer ${key}` } })).json();
	// Entry 133's reel: the start, the upload to the rupload host, the finish, and the video's reads.
	const failing = await fakeGraph(t, { processingError: "Resolution too low. Video must have a minimum resolution of 540p." });
	const reel = async (base: string) => {
		const form = (fields: Readonly<Record<string, string>>) => {
			const body = new FormData();
			for (const [name, value] of Object.entries(fields)) body.set(name, value);
			return { method: "POST", body, headers: { Authorization: `Bearer ${TOKEN}` } };
		};
		const started = (await (await fetch(`${base}/${PAGE.id}/video_reels`, form({ upload_phase: "start" }))).json()) as { video_id: string };
		const id = started.video_id;
		const uploaded = await (await fetch(`${new URL(base).origin}/video-upload/v27.0/${id}`, { method: "POST", body: new Uint8Array([1, 2]), headers: { Authorization: `OAuth ${TOKEN}`, offset: "0", file_size: "2" } })).json();
		const finished = await (await fetch(`${base}/${PAGE.id}/video_reels`, form({ upload_phase: "finish", video_id: id, video_state: "PUBLISHED" }))).json();
		return { started, uploaded, finished, status: await get(base, `${id}?fields=status`), permalink: await get(base, `${id}?fields=permalink_url`), from: await get(base, `${id}?fields=from`) };
	};
	const act = async (path: string, method: string, form?: FormData) => (await fetch(`${full.url}/${path}`, { method, body: form, headers: { Authorization: `Bearer ${TOKEN}` } })).json();
	const photo = new FormData();
	photo.set("message", "Winter sale");
	photo.set("source", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "picture.jpg");
	const timed = new FormData();
	for (const [name, value] of photo) timed.set(name, value);
	timed.set("published", "false");
	timed.set("scheduled_publish_time", "1798761600");
	const feed = new FormData();
	feed.set("message", "Winter sale");
	const idOf = (answer: unknown): string => (typeof answer === "object" && answer !== null && "id" in answer ? String(answer.id) : "");
	// Entry 124's Instagram post, built as the plugin builds it: the container from the temporary photo's widest URL, then its publish.
	const container = new FormData();
	container.set("image_url", IMAGES[1]?.source ?? "");
	container.set("caption", "Winter sale");
	container.set("alt_text", "A red scarf on snow");
	const publish = new FormData();
	publish.set("creation_id", CONTAINER);
	const post = async (path: string, fields: Readonly<Record<string, string>>) => {
		const form = new FormData();
		for (const [name, value] of Object.entries(fields)) form.set(name, value);
		return (await fetch(`${full.url}/${path}`, { method: "POST", body: form, headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json();
	};
	// Entry 126's campaign, built as ads create does, so every write and read-back route answers and is recorded.
	const campaign = await post(`${ACCOUNT.id}/campaigns`, { name: "spring", objective: "OUTCOME_TRAFFIC", special_ad_categories: "[]", status: "PAUSED", spend_cap: "60000", is_adset_budget_sharing_enabled: "false" });
	const adset = await post(`${ACCOUNT.id}/adsets`, { name: "warsaw", campaign_id: idOf(campaign), lifetime_budget: "50000", start_time: "2026-12-20T00:00:00Z", end_time: "2027-01-03T00:00:00Z", targeting: '{"age_min":25}', optimization_goal: "LANDING_PAGE_VIEWS", billing_event: "IMPRESSIONS", bid_strategy: "LOWEST_COST_WITHOUT_CAP", dsa_payor: "Acme sp. z o.o.", dsa_beneficiary: "Acme", status: "PAUSED" });
	const image = await post(`${ACCOUNT.id}/adimages`, { bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64") });
	const creative = await post(`${ACCOUNT.id}/adcreatives`, { name: "a1", object_story_spec: JSON.stringify({ page_id: PAGE.id, link_data: { message: "x", link: "https://acme.example/", image_hash: "h" } }), url_tags: "utm_source=meta" });
	const ad = await post(`${ACCOUNT.id}/ads`, { name: "a1", adset_id: idOf(adset), creative: JSON.stringify({ creative_id: idOf(creative) }), status: "PAUSED" });
	// A second ad set and ad, so the edges' first page at limit=1 is not their last and carries `paging.next`.
	const second = await post(`${ACCOUNT.id}/adsets`, { name: "krakow", campaign_id: idOf(campaign), daily_budget: "1000", status: "PAUSED" });
	await post(`${ACCOUNT.id}/ads`, { name: "a2", adset_id: idOf(second), creative: JSON.stringify({ creative_id: idOf(creative) }), status: "PAUSED" });
	const insightsOf = (increment: string) => `${idOf(campaign)}/insights?level=ad&limit=1&time_increment=${increment}&time_range=${encodeURIComponent('{"since":"2026-12-20","until":"2026-12-23"}')}&fields=ad_id,ad_name,adset_id,spend,impressions,reach,frequency,inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click,actions,cost_per_action_type,optimization_goal`;
	const [published, errored] = [await reel(full.url), await reel(failing.url)];
	const routes: [string, unknown][] = [
		["reels-start", published.started],
		["reels-finish", published.finished],
		["rupload-video-upload", published.uploaded],
		["video-status", published.status],
		["video-status-error", errored.status],
		["video-permalink", published.permalink],
		["video-from", published.from],
		["instagram-container", await get(full.url, `${CONTAINER}?fields=status_code,status`)],
		["instagram-container-create", await act(`${PAGE.instagram?.id}/media`, "POST", container)],
		["instagram-media-publish", await act(`${PAGE.instagram?.id}/media_publish`, "POST", publish)],
		["instagram-media-node", await get(full.url, `${MEDIA}?fields=owner,permalink`)],
		["instagram-media-delete", await act(MEDIA, "DELETE")],
		["photo-images", await get(full.url, `${PHOTO}?fields=images`)],
		["content-publishing-limit", await get(full.url, `${PAGE.instagram?.id}/content_publishing_limit?fields=quota_usage,config`)],
		["ad-account", await get(full.url, `${ACCOUNT.id}?fields=name,currency,timezone_name,spend_cap,amount_spent,funding_source,is_prepay_account,account_status`, ADS_TOKEN)],
		["ad-account-no-payment", await get(unpaid.url, `${ACCOUNT.id}?fields=name,currency,timezone_name,spend_cap,amount_spent,funding_source,is_prepay_account,account_status`, ADS_TOKEN)],
		["ad-account-funds", await get(full.url, `${ACCOUNT.id}?fields=funding_source_details`, ADS_TOKEN)],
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
		["page-photos-scheduled", await (await fetch(`${later.url}/${PAGE.id}/photos`, { method: "POST", body: timed, headers: { Authorization: `Bearer ${TOKEN}` } })).json()],
		["page-post", await get(full.url, `${scheduled[0]?.id}?fields=id,attachments{target{id}}`)],
		["page-post-delete", await act(posts[0]?.id ?? "", "DELETE")],
		["page-published-posts", await get(full.url, `${PAGE.id}/published_posts?fields=id,created_time,message,permalink_url`)],
		["page-scheduled-posts", await get(full.url, `${PAGE.id}/scheduled_posts?limit=1&fields=id,message,scheduled_publish_time,attachments{target{id}}`)],
		["post-insights", await get(full.url, `${posts[0]?.id}/insights?metric=post_total_media_view_unique,post_media_view,post_reactions_by_type_total,post_clicks`)],
		["targeting-interest", await get(full.url, "search?type=adinterest&q=yoga", ADS_TOKEN)],
		["targeting-place", await get(full.url, "search?type=adgeolocation&q=warsaw", ADS_TOKEN)],
		["ad-create", ad],
		["adimage-create", image],
		["adset-create", adset],
		["campaign-adsets", await get(full.url, `${idOf(campaign)}/adsets?limit=1&fields=name,status,daily_budget,lifetime_budget,start_time,end_time,targeting,optimization_goal,billing_event,bid_strategy,dsa_payor,dsa_beneficiary`, ADS_TOKEN)],
		["campaign-ads", await get(full.url, `${idOf(campaign)}/ads?limit=1&fields=name,status,adset_id,creative,preview_shareable_link`, ADS_TOKEN)],
		["campaign-adsets-stats", await get(full.url, `${idOf(campaign)}/adsets?limit=1&fields=name,daily_budget,lifetime_budget,end_time,optimization_goal,start_time`, ADS_TOKEN)],
		["campaign-ads-stats", await get(full.url, `${idOf(campaign)}/ads?limit=1&fields=name,adset_id,effective_status`, ADS_TOKEN)],
		["campaign-insights", await get(full.url, insightsOf("all_days"), ADS_TOKEN)],
		["campaign-insights-daily", await get(full.url, insightsOf("1"), ADS_TOKEN)],
		["campaign-create", campaign],
		["campaign-read", await get(full.url, `${idOf(campaign)}?fields=name,objective,status,special_ad_categories,spend_cap`, ADS_TOKEN)],
		["creative-create", creative],
		["creative-read", await get(full.url, `${idOf(creative)}?fields=name,object_story_spec,url_tags`, ADS_TOKEN)],
		["object-update", await post(idOf(ad), { status: "ACTIVE" })],
		["ad-read", await get(full.url, `${idOf(ad)}?fields=name,status,effective_status,adset_id,creative,ad_review_feedback`, ADS_TOKEN)],
		["campaign-ads-watch", await get(full.url, `${idOf(campaign)}/ads?limit=1&fields=name,effective_status,ad_review_feedback`, ADS_TOKEN)],
		["campaign-insights-spend", await get(full.url, `${idOf(campaign)}/insights?date_preset=maximum&fields=spend,account_currency`, ADS_TOKEN)],
		["campaign-insights-adset", await get(full.url, `${idOf(campaign)}/insights?date_preset=maximum&level=adset&limit=1&fields=adset_id,spend`, ADS_TOKEN)],
		["campaign-update", await post(idOf(campaign), { status: "ACTIVE" })],
		["campaign-delete", await (await fetch(`${full.url}/${idOf(campaign)}`, { method: "DELETE", headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()],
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
