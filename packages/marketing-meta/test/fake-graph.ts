import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";

// The fake Graph and Marketing APIs the marketing-meta tests share: a `node:http` server on a port the OS picks,
// answering as Meta's v27.0 documentation shows, every field of each answer that test/marketing-meta-shapes.json
// records. It takes the Page token (the ads routes the ads token) only as `Authorization: Bearer` (`input_token` is
// debug_token's own documented parameter); a request carrying `access_token` in its query fails loudly, so a client
// that lets a token into a URL is caught here.

export const TOKEN = "EAAGm0PX4ZCpsZBtokenKeptInTheHeader0nly1234567890abcdefghijkLMNO";
// The Page's own access_token of the /{page} answer, which later entries' writes use: never in any output.
export const PAGE_TOKEN = "EAAGm0PX4ZCpsZBpageTokenOfThePageNodeNeverPrinted0987654321uvwxyz";
// The system user's ads token (entry 125): the ads routes take it alone, so a Page-token call to them is caught.
export const ADS_TOKEN = "EAAGm0PX4ZCpsZBadsSystemUserTokenNeverInAnyOutput1122334455aabbcc";
// A token Meta echoes with control characters inside it, which dropping them would rebuild.
export const split = (token: string): string => `${token.slice(0, 4)}\u0001${token.slice(4, 8)}\u009b${token.slice(8)}`;

export type FakePage = { readonly id: string; readonly name: string; readonly instagram?: { readonly id: string; readonly username: string } };
export type FakePost = { readonly id: string; readonly created_time: string; readonly message?: string; readonly permalink_url: string };
// `attachments`: a photo post's, its photo the target (https://developers.facebook.com/docs/graph-api/reference/story-attachment/).
export type FakeScheduled = { readonly id: string; readonly message?: string; readonly scheduled_publish_time: number; readonly attachments?: { readonly data: readonly { readonly target: { readonly id: string } }[] } };
export type FakeMedia = { readonly id: string; readonly caption?: string; readonly timestamp: string; readonly permalink: string };
// The ad account (https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account):
// `funding_source` left undefined is an account without a payment method, as Meta leaves the field out;
// `funding_source_details` its FundingSourceDetails, answered alone to `fields=funding_source_details` (AR0840).
export type FakeFunds = { readonly id: string; readonly display_string: string; readonly type: number };
export type FakeAccount = { readonly id: string; readonly name: string; readonly currency: string; readonly timezone_name: string; readonly spend_cap: string; readonly amount_spent: string; readonly funding_source?: string; readonly funding_source_details: FakeFunds; readonly is_prepay_account: boolean; readonly account_status: number; readonly min_campaign_group_spend_cap: string; readonly min_daily_budget: number };
// debug_token's answer, where a test turns the token bad: is_valid, when it ends (0: never) and what it may do.
export type FakeToken = { readonly is_valid?: boolean; readonly expires_at?: number; readonly scopes?: readonly string[] };
// What a route answers in place of its own: a status, body and headers, a redirect to `location`, text that is not
// JSON, `after`: the route's own answer once that promise ends, `hang`: never an answer, so the client's own timeout is the only end, or `pages`: a 200 body made from each
// request's query, as a server whose paging changes from one request to the next.
export type Scripted =
	| { readonly status: number; readonly body: unknown; readonly headers?: Readonly<Record<string, string>> }
	| { readonly redirect: string }
	| { readonly after: () => Promise<unknown> }
	| { readonly pages: (query: Readonly<Record<string, string>>) => unknown }
	| "not-json"
	| "hang";
// A request: its path without the query, the query itself, the Authorization header it came with and, for a POST,
// its form's text fields and file parts (the picture's bytes); an upload its headers and its bytes.
export type Seen = { readonly method: string; readonly path: string; readonly query: Readonly<Record<string, string>>; readonly auth: string | undefined; readonly fields?: Readonly<Record<string, string>>; readonly files?: Readonly<Record<string, Buffer>>; readonly headers?: Readonly<Record<string, string | undefined>>; readonly bytes?: Buffer };

export const PAGE: FakePage = { id: "134895793791914", name: "Acme Shop", instagram: { id: "17841405822304914", username: "acmeshop" } };

// Entry 124's ids, the reference pages' own samples: the Page photo (the temporary one too), the IG container and the
// published IG media; OTHER owns the `others` media, another account's. The photo's two image URLs, the widest the one
// the container gets, carry a signature like Meta's, never to be printed.
export const [PHOTO, CONTAINER, MEDIA, OTHER] = ["1063068124", "17889455560051444", "17920238422030506", "17841400008460056"];
// The post part of a `bareSchedule` photo's scheduled post id, unlike its photo's, as no join of the Page and photo ids can guess it.
export const SCHEDULED = "1075688055817001";
export const IMAGES = [
	{ height: 130, source: `https://scontent.xx.fbcdn.net/v/t39.30808-6/${PHOTO}_s.jpg?oh=00_AfSmallSig&oe=6790A1B2`, width: 130 },
	{ height: 1080, source: `https://scontent.xx.fbcdn.net/v/t39.30808-6/${PHOTO}_n.jpg?oh=00_AfWideSig0x5ecret&oe=6790A1B2`, width: 1440 },
];

export const ACCOUNT: FakeAccount = { id: "act_1029384756", name: "Acme Ads", currency: "PLN", timezone_name: "Europe/Warsaw", spend_cap: "200000", amount_spent: "35000", funding_source: "2318987224863360", funding_source_details: { id: "2318987224863360", display_string: "Visa *1234", type: 1 }, is_prepay_account: false, account_status: 1, min_campaign_group_spend_cap: "10000", min_daily_budget: 100 };
// A prepaid account's payment method, its stored balance (TYPE 20); the display string is a sample, Meta's text.
export const STORED_BALANCE: FakeFunds = { id: "2318987224863361", display_string: "Available balance (PLN434.94)", type: 20 };

// Targeting matches (https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/targeting-search;
// the audience bounds and description: the detailed-targeting page's response fields).
export const INTERESTS = [{ id: "6003384248805", name: "Yoga", audience_size_lower_bound: 250000000, audience_size_upper_bound: 294147200, path: ["Interests", "Fitness and wellness", "Yoga"], description: "People who like yoga" }];
export const PLACES = [{ key: "2430536", name: "Warsaw", type: "city", country_code: "PL", country_name: "Poland", region: "Masovian Voivodeship", region_id: 1100, supports_region: true, supports_city: true }];

// One insights metric as Meta answers it (the Page platforminsights guide and the IG media insights reference).
const entry = (node: string, name: string, value: unknown) => ({ name, period: "lifetime", values: [{ value }], title: `Lifetime ${name}`, description: `Lifetime: ${name} of the post.`, id: `${node}/insights/${name}/lifetime` });

// Meta's error body, as https://developers.facebook.com/docs/graph-api/guides/error-handling/ shows it; `user` holds
// the `error_user_title` and `error_user_msg` Meta sends when it has a reason for a human, `{}` for an error without them.
export const graphError = (status: number, code: number, message: string, subcode?: number, headers?: Readonly<Record<string, string>>, user: { readonly title?: string; readonly msg?: string } = { title: "A title", msg: "A message" }) => ({
	status,
	headers,
	body: {
		error: {
			message,
			type: "OAuthException",
			code,
			...(subcode === undefined ? {} : { error_subcode: subcode }),
			...(user.title === undefined ? {} : { error_user_title: user.title }),
			...(user.msg === undefined ? {} : { error_user_msg: user.msg }),
			fbtrace_id: "EJplcsCHuLu",
		},
	},
});

// Meta's refusal, since v24.0, of a campaign without is_adset_budget_sharing_enabled whose budgets are its ad sets'
// (https://developers.facebook.com/documentation/ads-commerce/marketing-api/marketing-api-changelog/version24.0): error 100/4834011.
export const SHARING_REFUSED = graphError(400, 100, "Invalid parameter", 4834011, undefined, {
	title: "Must specify True or False in is_adset_budget_sharing_enabled field",
	msg: "You must specify True or False in is_adset_budget_sharing_enabled field if you are not using campaign budget.",
});

// The BUC rate-limit header a throttled answer carries (https://developers.facebook.com/docs/graph-api/overview/rate-limiting/).
export const usageHeader = (minutes: number) => ({
	"x-business-use-case-usage": JSON.stringify({ [PAGE.id]: [{ type: "pages", call_count: 100, total_cputime: 25, total_time: 25, estimated_time_to_regain_access: minutes }] }),
});

// One insights row Meta holds for the ad of this name, `date` its day of a time_increment=1 read and left out the row
// of the whole range (all_days): the metrics as the Ad Account Insights reference types them, numeric strings and
// lists of AdsActionStats. Meta has no row for an ad or a day with no delivery, and leaves out an empty list.
export type FakeInsight = {
	readonly ad: string; readonly date?: string; readonly spend: string; readonly impressions: string; readonly reach: string; readonly frequency: string;
	readonly inline_link_clicks: string; readonly inline_link_click_ctr: string; readonly cost_per_inline_link_click?: string;
	readonly actions?: readonly { readonly action_type: string; readonly value: string }[]; readonly cost_per_action_type?: readonly { readonly action_type: string; readonly value: string }[];
};

const CURSORS = { before: "NDMyNzQyODI3OTQw", after: "MTAxNTExOTQ1MjAwNzI5NDE=" };

// An answer holds the fields the request names, and the id Meta always adds to a node; a request naming none gets the
// whole row, as the campaign tests read one.
const only = (row: Readonly<Record<string, unknown>>, fields: string | undefined): Readonly<Record<string, unknown>> => (fields === undefined ? row : Object.fromEntries([...fields.split(","), "id"].flatMap((name) => (name in row ? [[name, row[name]]] : []))));

// The fake, with the `page` it serves, its published `posts`, `scheduled` posts, Instagram `media`, the posts already
// published today (`quotaUsed`), the `token`'s and the `adsToken`'s health, the ad `account`, the targeting `interests`
// and `places`, the `statuses` a container answers read after read (the last one kept), the `others`, media of
// another account, and `bareSchedule`: a scheduled photo answered as Meta answered the owner's Page (AR0802), its photo id
// alone, its post (SCHEDULED) then among the scheduled posts; `insights`, the rows Meta holds (FakeInsight), and
// `effective`, an ad's effective_status by its name, else CAMPAIGN_PAUSED until its campaign is ACTIVE; `spend`, what an ad
// set has spent since the start, by its name, and `feedback`, an ad's ad_review_feedback by its name (entry 128), both read
// at each request, so a test changes them as it goes; `scripted` what a route answers instead of its own, by route
// name (debug_token, debug_token_ads, page, published_posts, scheduled_posts, post, instagram, media, content_publishing_limit,
// photos, feed, delete, ad-account, ad-account-funds, targeting-interest, targeting-place, post-insights, instagram-media-insights, entry 126's campaign-create,
// adset-create, adimage-create, creative-create, ad-create, campaign-read, campaign-adsets, campaign-ads, creative-read,
// object-update, campaign-delete, entry 127's campaign-adsets-stats, campaign-ads-stats, campaign-insights-daily, campaign-insights,
// entry 128's ad-read, campaign-update, campaign-ads-watch, campaign-insights-spend, campaign-insights-adset,
// and entry 124's photo, container-create, container, media-publish, media-node, media-delete, entry 133's reels-start,
// reels-finish, rupload, video-status, video-permalink, video-from); `seen`: every request, in order. Entry 133's reel:
// `cuts`, the bytes each upload attempt keeps before the connection drops; `processing`, the processing_phase.status a
// video answers read after read (the last one kept), and `processingError` the error message it holds.
export async function fakeGraph(
	t: TestContext,
	{ page = PAGE as FakePage, posts = [] as readonly FakePost[], scheduled = [] as readonly FakeScheduled[], media = [] as readonly FakeMedia[], quotaUsed = 2, token = {} as FakeToken, adsToken = {} as FakeToken, account = ACCOUNT as FakeAccount, interests = INTERESTS as readonly unknown[], places = PLACES as readonly unknown[], key = TOKEN, adsKey = ADS_TOKEN, statuses = ["FINISHED"] as readonly string[], others = [] as readonly string[], bareSchedule = false, insights = [] as readonly FakeInsight[], effective = {} as Readonly<Record<string, string>>, spend = {} as Readonly<Record<string, string>>, feedback = {} as Readonly<Record<string, unknown>>, cuts = [] as readonly number[], processing = ["complete"] as readonly string[], processingError = "" } = {},
) {
	const scripted = new Map<string, Scripted>();
	const seen: Seen[] = [];
	// What the campaign routes created, kept so the reads answer it back; ids are Meta-shaped numeric strings.
	const made = { campaigns: [] as Record<string, string>[], adsets: [] as Record<string, string>[], creatives: [] as Record<string, string>[], ads: [] as Record<string, string>[] };
	// The scheduled posts, a `bareSchedule` photo's added.
	const queued: FakeScheduled[] = [...scheduled];
	let counter = 0;
	const minted = () => `12021000000000${String(++counter).padStart(4, "0")}`;
	// How many times the container was read: the index into `statuses`.
	let reads = 0;
	// Entry 133's videos, the bytes Meta holds of each, and how often a status was read.
	const videos = new Map<string, Buffer>();
	const dropped = [...cuts];
	let processed = 0;
	// A route's name and body, and its status when it is not 200 (a refusal Meta makes on its own).
	const routes = (path: string, method: string, query: Readonly<Record<string, string>>, fields: Readonly<Record<string, string>>): [string, unknown, number?] | undefined => {
		const paging = (list: readonly unknown[], edge: string) => ({ cursors: CURSORS, ...(list.length === 0 ? {} : { next: `${url}/${edge}?limit=25&after=${CURSORS.after}&access_token=${key}` }) });
		// An ad as its node and its edge answer it: `ad_review_feedback` only where Meta has a review to say (`feedback`).
		const adRow = (ad: Record<string, string>, owner: Record<string, string> | undefined) => {
			// The stored `creative` field is the JSON the plugin sent: { creative_id }.
			const sent = JSON.parse(ad.creative ?? "{}") as { creative_id?: string };
			const status = ad.status ?? "PAUSED";
			// An own key alone: an ad may be named `constructor`.
			const scripted = <Value>(by: Readonly<Record<string, Value>>) => (Object.hasOwn(by, ad.name ?? "") ? by[ad.name ?? ""] : undefined);
			const review = scripted(feedback);
			return { name: ad.name ?? "", status, effective_status: scripted(effective) ?? (owner?.status === "ACTIVE" ? status : "CAMPAIGN_PAUSED"), adset_id: ad.adset_id ?? "", creative: { id: sent.creative_id ?? "" }, preview_shareable_link: `https://www.facebook.com/ads/experience/confirmation?experience_id=${ad.id}`, ...(review === undefined ? {} : { ad_review_feedback: review }), id: ad.id ?? "" };
		};
		// A campaign's edge a page at a time, as Meta's cursor pagination does (graph-api-results): `limit` items, 25 when
		// not asked, from the one after the `after` cursor; `next` only while items remain, and it carries the token.
		const paged = (list: readonly unknown[], edge: string) => {
			const cursor = (at: number) => Buffer.from(`item:${at}`).toString("base64");
			const from = query.after === undefined ? 0 : Number(Buffer.from(query.after, "base64").toString().replace("item:", "")) + 1;
			const limit = Number(query.limit ?? 25);
			const data = list.slice(from, from + limit);
			const after = cursor(from + data.length - 1);
			const cursors = data.length === 0 ? CURSORS : { before: cursor(from), after };
			return { data, paging: { cursors, ...(from + data.length < list.length ? { next: `${url}/${edge}?limit=${limit}&after=${after}&access_token=${key}` } : {}) } };
		};
		if (path === "debug_token" && query.input_token === adsKey) {
			// The same documented shape as the Page token's, the system user's scopes in it.
			const data = {
				app_id: "138483919580948",
				application: "arthur-meta",
				...(adsToken.is_valid === false ? { error: { code: 190, message: "Error validating access token: The session is invalid.", subcode: 463 } } : {}),
				data_access_expires_at: 1797724800,
				expires_at: adsToken.expires_at ?? 0,
				is_valid: adsToken.is_valid ?? true,
				issued_at: 1765584000,
				metadata: { auth_type: "rerequest" },
				profile_id: "113771788177303",
				scopes: adsToken.scopes ?? ["ads_management", "ads_read", "pages_show_list", "pages_read_engagement", "instagram_basic"],
				granular_scopes: [{ scope: "ads_read", target_ids: [account.id.replace("act_", "")] }],
				user_id: "113771788177303",
			};
			return ["debug_token_ads", { data }];
		}
		if (method === "POST" && path === `${page.id}/video_reels` && fields.upload_phase === "start") {
			const id = minted();
			videos.set(id, Buffer.alloc(0));
			// The guide's upload_url, on a port nothing answers: the client builds the upload URL from its own uploadUrl.
			return ["reels-start", { video_id: id, upload_url: `http://127.0.0.1:1/video-upload/${id}` }];
		}
		if (method === "POST" && path === `${page.id}/video_reels`) return ["reels-finish", { success: true }];
		const video = videos.get(path);
		if (method === "GET" && video !== undefined && query.fields === "status") {
			const step = processing[Math.min(processed++, processing.length - 1)] ?? "complete";
			// The guide's sample: a processing error sits in processing_phase, the video still `processing`.
			const state = {
				video_status: step === "complete" && processingError === "" ? "ready" : "processing",
				uploading_phase: { status: "complete", bytes_transfered: video.length },
				processing_phase: processingError === "" ? { status: step } : { status: "not_started", error: { message: processingError } },
				publishing_phase: { status: "not_started", publish_status: "draft", publish_time: 1798761600 },
			};
			return ["video-status", { status: state, id: path }];
		}
		if (method === "GET" && video !== undefined && query.fields === "permalink_url") return ["video-permalink", { permalink_url: `/reel/${path}/`, id: path }];
		if (method === "GET" && video !== undefined && query.fields === "from") return ["video-from", { from: { name: page.name, id: page.id }, id: path }];
		if (path === "debug_token") {
			const bad = token.is_valid === false;
			// Every documented field of https://developers.facebook.com/docs/graph-api/reference/debug_token/; `error` only on a bad token.
			const data = {
				app_id: "138483919580948",
				application: "arthur-meta",
				...(bad ? { error: { code: 190, message: "Error validating access token: The session is invalid.", subcode: 463 } } : {}),
				data_access_expires_at: 1797724800,
				expires_at: token.expires_at ?? 0,
				is_valid: token.is_valid ?? true,
				issued_at: 1765584000,
				metadata: { auth_type: "rerequest" },
				profile_id: page.id,
				scopes: token.scopes ?? ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "instagram_manage_contents", "read_insights", "instagram_manage_insights"],
				granular_scopes: [{ scope: "pages_read_engagement", target_ids: [page.id] }],
				user_id: "10237414947570816",
			};
			return ["debug_token", { data }];
		}
		if (path === page.id) return ["page", { name: page.name, access_token: PAGE_TOKEN, ...(page.instagram === undefined ? {} : { instagram_business_account: { id: page.instagram.id } }), id: page.id }];
		if (path === `${page.id}/published_posts`) return ["published_posts", { data: posts, paging: paging(posts, `${page.id}/published_posts`) }];
		if (path === `${page.id}/scheduled_posts`) return ["scheduled_posts", paged(queued, `${page.id}/scheduled_posts`)];
		if (path === page.instagram?.id) return ["instagram", { username: page.instagram.username, id: page.instagram.id }];
		if (method === "GET" && path === `${page.instagram?.id}/media`) return ["media", { data: media, paging: paging(media, `${page.instagram?.id}/media`) }];
		if (path === `${page.instagram?.id}/content_publishing_limit`) return ["content_publishing_limit", { data: [{ quota_usage: quotaUsed, config: { quota_total: 100, quota_duration: 86400 } }] }];
		if (path === account.id && query.fields === "funding_source_details") return ["ad-account-funds", { funding_source_details: account.funding_source_details, id: account.id }];
		if (path === account.id)
			return ["ad-account", { name: account.name, account_status: account.account_status, amount_spent: account.amount_spent, currency: account.currency, ...(account.funding_source === undefined ? {} : { funding_source: account.funding_source }), is_prepay_account: account.is_prepay_account, min_campaign_group_spend_cap: account.min_campaign_group_spend_cap, min_daily_budget: account.min_daily_budget, spend_cap: account.spend_cap, timezone_name: account.timezone_name, id: account.id }];
		if (path === "search" && query.type === "adinterest") return ["targeting-interest", { data: interests, paging: paging(interests, "search") }];
		if (path === "search" && query.type === "adgeolocation") return ["targeting-place", { data: places, paging: paging(places, "search") }];
		const node = path.replace(/\/insights$/, "");
		if (node !== path && posts.some((post) => post.id === node))
			return ["post-insights", {
				data: [entry(node, "post_total_media_view_unique", 412), entry(node, "post_media_view", 598), entry(node, "post_reactions_by_type_total", { like: 9, love: 2 }), entry(node, "post_clicks", 31)],
				paging: { previous: `${url}/${node}/insights?metric=post_clicks&access_token=${key}`, next: `${url}/${node}/insights?metric=post_clicks&access_token=${key}` },
			}];
		if (node !== path && media.some((each) => each.id === node))
			return ["instagram-media-insights", { data: [entry(node, "reach", 321), entry(node, "views", 654), entry(node, "likes", 12), entry(node, "comments", 3), entry(node, "shares", 2), entry(node, "saved", 5), entry(node, "total_interactions", 22)] }];
		if (method === "POST" && path === `${page.id}/photos` && bareSchedule && fields.scheduled_publish_time !== undefined) {
			queued.push({ id: `${page.id}_${SCHEDULED}`, message: fields.message ?? "", scheduled_publish_time: Number(fields.scheduled_publish_time), attachments: { data: [{ target: { id: PHOTO } }] } });
			return ["photos", { id: PHOTO }];
		}
		if (method === "POST" && path === `${page.id}/photos`) return ["photos", { id: PHOTO, post_id: `${page.id}_${PHOTO}` }];
		// A Page post read: its id, and a scheduled photo post's attachments.
		if (method === "GET" && /^\d+_\d+$/.test(path)) {
			const held = queued.find((each) => each.id === path)?.attachments;
			return ["post", { ...(held === undefined ? {} : { attachments: held }), id: path }];
		}
		if (method === "POST" && path === `${page.id}/feed`) return ["feed", { id: `${page.id}_1075688055816001` }];
		// Entry 124's Instagram writes: the Return Types and fields of test/marketing-meta-shapes.json.
		if (method === "GET" && path === PHOTO) return ["photo", { images: IMAGES, id: PHOTO }];
		if (method === "POST" && path === `${page.instagram?.id}/media`) return ["container-create", { id: CONTAINER }];
		if (method === "GET" && path === CONTAINER) {
			const status = statuses[Math.min(reads++, statuses.length - 1)] ?? "FINISHED";
			// `status` is an error subcode when the container is in ERROR (the IG Container reference); else its state in words.
			return ["container", { status_code: status, status: status === "ERROR" ? "2207026" : status.toLowerCase().replace("_", " "), id: CONTAINER }];
		}
		if (method === "POST" && path === `${page.instagram?.id}/media_publish`) return ["media-publish", { id: MEDIA }];
		const mine = [MEDIA, ...media.map((each) => each.id)].includes(path);
		if (method === "GET" && (mine || others.includes(path))) return ["media-node", { owner: { id: mine ? page.instagram?.id : OTHER }, permalink: `https://www.instagram.com/p/C${path.slice(-6)}/`, id: path }];
		if (method === "DELETE" && (mine || others.includes(path))) return ["media-delete", { success: true, deleted_id: path }];
		// Entry 126's Marketing API: every Return Type as the reference pages show it (test/marketing-meta-shapes.json).
		if (method === "POST" && path === `${account.id}/campaigns`) {
			const shared = fields.is_adset_budget_sharing_enabled;
			if (fields.daily_budget === undefined && fields.lifetime_budget === undefined && shared !== "true" && shared !== "false") return ["campaign-create", SHARING_REFUSED.body, SHARING_REFUSED.status];
			const row = { ...fields, id: minted() };
			made.campaigns.push(row);
			return ["campaign-create", { id: row.id, success: true }];
		}
		if (method === "POST" && path === `${account.id}/adsets`) {
			const row = { daily_budget: "0", lifetime_budget: "0", ...fields, id: minted() };
			made.adsets.push(row);
			return ["adset-create", { id: row.id, success: true }];
		}
		if (method === "POST" && path === `${account.id}/adimages`) {
			const hash = createHash("sha256").update(fields.bytes ?? "").digest("hex").slice(0, 32);
			const image = { hash, url: `https://scontent.xx.fbcdn.net/v/${hash}.jpg`, url_128: `https://scontent.xx.fbcdn.net/v/${hash}_128.jpg`, url_256: `https://scontent.xx.fbcdn.net/v/${hash}_256.jpg`, url_256_height: "256", url_256_width: "256", height: 400, width: 400, name: "bytes" };
			return ["adimage-create", { images: { bytes: image } }];
		}
		if (method === "POST" && path === `${account.id}/adcreatives`) {
			const row = { ...fields, id: minted() };
			made.creatives.push(row);
			return ["creative-create", { id: row.id, success: true }];
		}
		if (method === "POST" && path === `${account.id}/ads`) {
			const row = { ...fields, id: minted() };
			// An error Meta answers makes no ad; an answer that never came (not-json, hang) leaves it made.
			const script = scripted.get("ad-create");
			if (!(typeof script === "object" && "status" in script)) made.ads.push(row);
			return ["ad-create", { id: row.id, success: true }];
		}
		const object = [...made.campaigns, ...made.adsets, ...made.creatives, ...made.ads].find((each) => each.id === path);
		if (method === "POST" && object !== undefined) {
			// A scripted answer changes nothing here, as a refused write changes nothing on Meta; one ad's or ad set's write alone
			// is scripted by its id, `object-update:<id>`.
			const one = `object-update:${object.id}`;
			const route = made.campaigns.includes(object) ? "campaign-update" : scripted.has(one) ? one : "object-update";
			if (!scripted.has(route)) Object.assign(object, fields);
			return [route, { success: true }];
		}
		if (method === "DELETE" && made.campaigns.some((each) => each.id === path)) {
			const sets = made.adsets.filter((set) => set.campaign_id === path).map((set) => set.id);
			made.ads = made.ads.filter((ad) => !sets.includes(ad.adset_id ?? ""));
			made.adsets = made.adsets.filter((set) => set.campaign_id !== path);
			made.campaigns = made.campaigns.filter((each) => each.id !== path);
			return ["campaign-delete", { success: true }];
		}
		const campaign = made.campaigns.find((each) => each.id === path);
		if (method === "GET" && campaign !== undefined)
			return ["campaign-read", { name: campaign.name ?? "", objective: campaign.objective ?? "", status: campaign.status ?? "PAUSED", special_ad_categories: JSON.parse(campaign.special_ad_categories ?? "[]") as unknown, spend_cap: campaign.spend_cap ?? "0", id: campaign.id ?? "" }];
		const edge = /^(\d+)\/(adsets|ads|insights)$/.exec(path);
		const owner = made.campaigns.find((each) => each.id === edge?.[1]);
		if (edge !== null && owner !== undefined) {
			const held = made.adsets.filter((set) => set.campaign_id === edge[1]);
			const mine = made.ads.filter((ad) => held.some((set) => set.id === ad.adset_id));
			// The money reads of entry 128: the whole run (date_preset=maximum), the campaign's one row or a row per ad set.
			if (edge[2] === "insights" && query.date_preset === "maximum") {
				const day = { date_start: "2026-12-20", date_stop: "2026-12-22" };
				const rows = held.flatMap((set) => (spend[set.name ?? ""] === undefined ? [] : [{ adset_id: set.id, spend: spend[set.name ?? ""], ...day }]));
				if (query.level === "adset") return ["campaign-insights-adset", paged(rows, path)];
				const total = rows.reduce((sum, row) => sum + Number(row.spend), 0);
				return ["campaign-insights-spend", { data: rows.length === 0 ? [] : [{ spend: String(Number(total.toFixed(2))), account_currency: account.currency, ...day }], paging: { cursors: CURSORS } }];
			}
			if (edge[2] === "insights") {
				const { since, until } = JSON.parse(query.time_range ?? "{}") as { since: string; until: string };
				const daily = query.time_increment === "1";
				const data = insights
					.filter((each) => (daily ? each.date !== undefined && each.date >= since && each.date <= until : each.date === undefined))
					.flatMap(({ ad: name, date, ...numbers }) => {
						const ad = mine.find((each) => each.name === name);
						if (ad === undefined) return [];
						const row = { ad_id: ad.id, ad_name: ad.name, adset_id: ad.adset_id, optimization_goal: held.find((set) => set.id === ad.adset_id)?.optimization_goal, ...numbers };
						return [{ ...only(row, query.fields), date_start: date ?? since, date_stop: date ?? until }];
					});
				return [daily ? "campaign-insights-daily" : "campaign-insights", paged(data, path)];
			}
			// `ads stats` asks fewer fields than `ads show`, the start time among them in the form Meta answers a datetime.
			const stats = query.fields?.includes("effective_status") === true || query.fields?.includes("optimization_goal,start_time") === true ? "-stats" : "";
			if (edge[2] === "adsets") {
				const data = held.map((set) => ({
					name: set.name ?? "", status: set.status ?? "PAUSED", daily_budget: set.daily_budget ?? "0", lifetime_budget: set.lifetime_budget ?? "0", start_time: stats === "" ? (set.start_time ?? "") : (set.start_time ?? "").replace("Z", "+0000"), end_time: set.end_time ?? "",
					targeting: JSON.parse(set.targeting ?? "{}") as unknown, optimization_goal: set.optimization_goal ?? "", billing_event: set.billing_event ?? "", bid_strategy: set.bid_strategy ?? "",
					dsa_payor: set.dsa_payor ?? "", dsa_beneficiary: set.dsa_beneficiary ?? "", id: set.id ?? "",
				}));
				return [`campaign-adsets${stats}`, paged(data.map((row) => only(row, query.fields)), path)];
			}
			const data = mine.map((ad) => adRow(ad, owner));
			return [`campaign-ads${query.fields?.includes("ad_review_feedback") === true ? "-watch" : stats}`, paged(data.map((row) => only(row, query.fields)), path)];
		}
		const single = made.ads.find((each) => each.id === path);
		if (method === "GET" && single !== undefined) {
			const set = made.adsets.find((each) => each.id === single.adset_id);
			return ["ad-read", only(adRow(single, made.campaigns.find((each) => each.id === set?.campaign_id)), query.fields)];
		}
		const creative = made.creatives.find((each) => each.id === path);
		if (method === "GET" && creative !== undefined)
			return ["creative-read", { name: creative.name ?? "", object_story_spec: JSON.parse(creative.object_story_spec ?? "{}") as unknown, url_tags: creative.url_tags ?? "", id: creative.id ?? "" }];
		if (method === "DELETE" && /^\d+(_\d+)?$/.test(path)) return ["delete", { success: true }];
		return undefined;
	};
	const server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => void chunks.push(chunk));
		request.on("end", () => {
			const asked = new URL(request.url ?? "/", "http://127.0.0.1");
			const query = Object.fromEntries(asked.searchParams);
			const [auth, method] = [request.headers.authorization, request.method ?? ""];
			const upload = /^\/video-upload\/v27\.0\/(\d+)$/.exec(asked.pathname)?.[1];
			const form = method === "POST" && upload === undefined ? parseForm(Buffer.concat(chunks), request.headers["content-type"] ?? "") : undefined;
			const header = (name: string) => request.headers[name]?.toString();
			const sent = upload === undefined ? {} : { headers: { offset: header("offset"), file_size: header("file_size"), "content-type": header("content-type"), "content-length": header("content-length") }, bytes: Buffer.concat(chunks) };
			seen.push({ method, path: asked.pathname, query, auth, ...form, ...sent });
			const answer = (status: number, body: unknown, headers: Readonly<Record<string, string>> = {}) => {
				response.writeHead(status, { "Content-Type": "application/json; charset=UTF-8", ...headers });
				response.end(typeof body === "string" ? body : JSON.stringify(body));
			};
			// The guard this fake exists for: a token in a URL is a leak, never answered as Meta would.
			if (asked.searchParams.has("access_token")) return answer(500, { fake: "the token came in the URL; it goes in the Authorization header alone" });
			// rupload (entry 133): the token as `OAuth`, the bytes from the offset Meta holds; a `cuts` entry keeps that many and drops the line.
			if (upload !== undefined) {
				const script = scripted.get("rupload");
				if (script === "hang") return;
				if (script === "not-json") return answer(200, "<html>not json</html>");
				if (typeof script === "object" && "redirect" in script) return answer(302, {}, { Location: script.redirect });
				if (typeof script === "object" && "status" in script) return answer(script.status, script.body);
				const held = videos.get(upload);
				if (auth !== `OAuth ${key}`) return answer(401, { debug_info: { retriable: false, type: "NotAuthorizedError", message: "User not authorized to perform this action" } });
				if (held === undefined || Number(header("offset")) !== held.length) return answer(400, { debug_info: { retriable: false, type: "OffsetInvalidError", message: "Request starting offset is invalid" } });
				const kept = dropped.shift();
				const bytes = Buffer.concat(chunks);
				videos.set(upload, Buffer.concat([held, kept === undefined ? bytes : bytes.subarray(0, kept)]));
				if (kept !== undefined) return void request.socket.destroy();
				return answer(200, { success: true });
			}
			const route = routes(asked.pathname.replace(/^\/v27\.0\//, ""), method, query, form?.fields ?? {});
			if (route === undefined) return answer(404, graphError(404, 803, `(#803) Some of the aliases you requested do not exist: ${asked.pathname}`).body);
			const [name, body, status = 200] = route;
			const script = scripted.get(name);
			if (script === "not-json") return answer(200, "<html>not json</html>");
			if (script === "hang") return;
			if (script !== undefined && "pages" in script) return answer(200, script.pages(query));
			if (script !== undefined && "redirect" in script) {
				response.writeHead(302, { Location: script.redirect });
				return response.end();
			}
			if (script !== undefined && !("after" in script)) return answer(script.status, script.body, script.headers);
			const ads = ["ad-account", "ad-account-funds", "targeting-interest", "targeting-place", "debug_token_ads", "campaign-create", "adset-create", "adimage-create", "creative-create", "ad-create", "campaign-read", "campaign-adsets", "campaign-ads", "creative-read", "object-update", "campaign-delete", "campaign-adsets-stats", "campaign-ads-stats", "campaign-insights-daily", "campaign-insights", "ad-read", "campaign-update", "campaign-ads-watch", "campaign-insights-spend", "campaign-insights-adset"];
			const wants = ads.includes(name) ? adsKey : key;
			if (auth !== `Bearer ${wants}`) return answer(401, graphError(401, 190, "Invalid OAuth access token - Cannot parse access token").body);
			if (name === "debug_token" && query.input_token !== key) return answer(400, graphError(400, 100, "Invalid parameter").body);
			void script?.after().then(() => answer(status, body));
			if (script === undefined) answer(status, body);
		});
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => {
		const { promise, resolve } = Promise.withResolvers<void>();
		server.close(() => resolve());
		// An answer a failed test still holds back would keep the server open.
		server.closeAllConnections();
		return promise;
	});
	const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v27.0`;
	return { url, seen, scripted };
}

// The parts of a multipart/form-data body, as Meta reads them: a text field by its name, a file part (one with a
// filename, the picture) its bytes; `binary` keeps each byte as it came.
function parseForm(body: Buffer, contentType: string): { readonly fields: Readonly<Record<string, string>>; readonly files: Readonly<Record<string, Buffer>> } {
	const [fields, files] = [{} as Record<string, string>, {} as Record<string, Buffer>];
	const boundary = /boundary=(.+)$/.exec(contentType)?.[1];
	for (const part of boundary === undefined ? [] : body.toString("binary").split(`--${boundary}`).slice(1, -1)) {
		const split = part.indexOf("\r\n\r\n");
		const [head, value] = [part.slice(0, split), part.slice(split + 4, part.length - 2)];
		const name = /name="([^"]+)"/.exec(head)?.[1];
		if (name === undefined) continue;
		if (head.includes('filename="')) files[name] = Buffer.from(value, "binary");
		else fields[name] = value;
	}
	return { fields, files };
}
