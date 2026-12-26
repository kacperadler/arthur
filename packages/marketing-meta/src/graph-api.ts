// Meta's Graph API (spec/roadmap.md, entries 122, 123 and 125): GET, POST and DELETE of `<apiUrl>/<path>`, the Page
// or ads token as `Authorization: Bearer`, never as a query parameter, redirects never followed, so the token goes
// only to the configured server; the one exception is `debug_token`, whose documented `input_token` parameter is the
// inspected token itself (https://developers.facebook.com/docs/graph-api/reference/debug_token/). Meta's `paging.next`
// URL, which may hold the token, is never printed or followed (a paged read asks by its `after` cursor); `mask` writes each token the client holds `[token]`.

export type Instance = {
	readonly name: string | undefined;
	// The name, or `(unnamed)`, as errors and output say it.
	readonly label: string;
	readonly tokenEnv: string;
	// The configured apiUrl without a trailing slash: `https://graph.facebook.com/v27.0`.
	readonly base: string;
	readonly token: string;
	// `page` for the instance's Page token, `ads` for the system user's ads token (`adsView`): what refusals call it.
	readonly word?: "page" | "ads";
	// The ads token and the variable it came from; absent when the instance has no `adsTokenEnv`.
	readonly ads?: { readonly tokenEnv: string; readonly token: string };
	// Where uploads go: the configured uploadUrl's origin and its version path (entry 133).
	readonly uploads: { readonly origin: string; readonly version: string };
	// Every token the client holds, masked in each failing and printed line: the instance's own, and what a read's
	// answer carried (`readPage` adds the Page node's `access_token`), so Meta's text echoing one never reaches a line.
	readonly hide: string[];
};

// How long one call may wait for its answer.
export const TIMEOUT_SECONDS = 30;

// The permissions the doc page's setup grants (the AR0770 plan; entry 125 adds the two insights ones); the daily
// check names each one the token lacks.
export const PERMISSIONS = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "instagram_manage_contents", "read_insights", "instagram_manage_insights"] as const;

// The permissions the ads token needs (the AR0773 plan); `arthur meta ads status` and the doctor name each one it lacks.
export const ADS_PERMISSIONS = ["ads_management", "ads_read", "pages_show_list", "pages_read_engagement", "instagram_basic"] as const;

// How the owner gets a fresh Page token when his died; every token refusal names it.
export const RENEWAL = "renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md";

// How the owner gets a fresh ads token: the system user's token, generated anew.
export const ADS_RENEWAL = "generate the system user's token anew: the ads setup of packages/marketing-meta/docs/marketing-meta.md";

// The instance speaking with its ads token: the same client, base and `hide`, the refusals naming the ads token and
// its own renewal; only a caller that checked `instance.ads` uses it.
export function adsView(instance: Instance): Instance {
	const { tokenEnv, token } = instance.ads ?? { tokenEnv: "", token: "" };
	return { ...instance, tokenEnv, token, word: "ads" };
}

// Meta's throttle codes (https://developers.facebook.com/docs/graph-api/overview/rate-limiting/); 80004 is the ad
// account's own (https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account, Error Codes).
const THROTTLED = [4, 17, 32, 613, 80004];

// `path` under the instance's base (`<page id>/published_posts`), answered with `query`; `what` names what was asked;
// `permission` the one the call needs, which a refusal (error 200 to 299 or 10) names.
export async function call(instance: Instance, path: string, query: Readonly<Record<string, string>>, what: string, permission?: string): Promise<unknown> {
	return request(instance, "GET", path, query, undefined, what, permission);
}

// A write (entry 123): POST sends `form` as multipart form data, the picture's bytes a field like any other; DELETE
// sends nothing. The failure lines are a read's, `write` in place of `read`; one whose error carries
// `cause: "unanswered"` left Meta's verdict unknown, so the write may have gone through.
export async function send(instance: Instance, method: "POST" | "DELETE", path: string, form: Readonly<Record<string, string | Buffer>>, what: string, permission?: string): Promise<unknown> {
	const body = new FormData();
	for (const [key, value] of Object.entries(form)) typeof value === "string" ? body.set(key, value) : body.set(key, new Blob([new Uint8Array(value)], { type: "image/jpeg" }), "picture.jpg");
	return request(instance, method, path, {}, method === "POST" ? body : undefined, what, permission);
}

// The line a call fails with, naming the instance; every token the client holds is masked before the cut.
// `unanswered` marks a failure that leaves Meta's verdict unknown: the write may have gone through; `throttled` a
// throttle, which the Instagram slot timer tries again each minute (entry 124); `missing` an id Meta holds no object for;
// `denied` a permission the token lacks, whose next step a caller may replace (AR0841).
export function failed({ label, hide }: Instance, said: string, cause?: "unanswered" | "throttled" | "missing" | "denied"): Error {
	return new Error(`instance ${label}: ${text(mask(hide, said).replace(/\s+/g, " ")).slice(0, 300)}`, cause === undefined ? undefined : { cause });
}

async function request(instance: Instance, method: string, path: string, query: Readonly<Record<string, string>>, form: FormData | undefined, what: string, permission?: string): Promise<unknown> {
	const { tokenEnv, token, base } = instance;
	const url = new URL(`${base}/${path}`);
	const fail = (said: string, cause?: "unanswered" | "throttled" | "missing" | "denied") => failed(instance, said, cause);
	for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
	let response: Response;
	let body: string;
	try {
		response = await fetch(url, { method, body: form, headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1000) });
		body = await response.text();
	} catch (error) {
		if (error instanceof DOMException && error.name === "TimeoutError") throw fail(`no answer in ${TIMEOUT_SECONDS} s from ${base} for ${what}`, "unanswered");
		const cause = error instanceof Error && error.cause instanceof Error ? error.cause : undefined;
		// fetch carries a custom header to wherever a redirect points, so none is followed.
		if (cause?.message === "unexpected redirect") throw fail(`${base} answered ${what} with a redirect, which is not followed: the token goes only to the configured url`, "unanswered");
		const code = cause !== undefined && "code" in cause && typeof cause.code === "string" ? ` (${cause.code})` : "";
		throw fail(`cannot reach ${base} for ${what}${code}`, "unanswered");
	}
	let answer: unknown;
	try {
		answer = JSON.parse(body);
	} catch {
		throw fail(`the answer for ${what} is not JSON`, "unanswered");
	}
	if (response.ok) return answer;
	// { error: { message, code, fbtrace_id, ... } } (https://developers.facebook.com/docs/graph-api/guides/error-handling/): a 5xx without is a gateway's.
	const error = field(answer, "error");
	const [message, code, subcode] = [field(error, "message"), field(error, "code"), field(error, "error_subcode")];
	const said = typeof message === "string" && message.trim() !== "" ? message : response.statusText || "no reason given";
	if (response.status >= 500 && !field(error, "fbtrace_id")) throw fail(`error ${Number(code) || response.status} for ${what}: ${said}`, "unanswered");
	// The reason a human can act on (AR0813): `error_user_msg`, after `error_user_title` when Meta sends one too.
	const [title, detail] = ["error_user_title", "error_user_msg"].map((key) => field(error, key)).map((value) => (typeof value === "string" ? value.trim() : ""));
	const reason = [said, ...(detail === "" ? [] : [title, detail])].filter((part) => part !== "").join(": ");
	const verb = method === "GET" ? "read" : "write";
	const [name, renew] = instance.word === "ads" ? ["ads token", ADS_RENEWAL] : ["Page token", RENEWAL];
	if (code === 190) throw fail(`the ${name} in ${tokenEnv} was refused (error 190${typeof subcode === "number" ? `/${subcode}` : ""}) for ${what}: ${said}; ${renew}`);
	// The ad set's budget limit (four changes an hour, then an hour blocked: the Marketing API rate-limiting page) sends no header.
	if (typeof code === "number" && THROTTLED.includes(code)) throw fail(`rate limited (error ${code}) for ${what}: wait ${subcode === 1487632 ? "an hour" : wait(response.headers)}, then try again: ${said}`, "throttled");
	// Error 270: an app with development access to the Marketing API whose token's user is not admin of both the app
	// and the ad account; the owner's way out is the doc page's switch to his own token (the AR0773 plan, Option 2).
	if (code === 270) throw fail(`may not ${verb} ${what} (error 270): ${said}; the app has development access and the ads token's user is not admin of both the app and the ad account: assign the system user to both, or switch to your own token (the ads setup of packages/marketing-meta/docs/marketing-meta.md)`);
	if (code === 10 || (typeof code === "number" && code >= 200 && code <= 299))
		throw fail(`may not ${verb} ${what} (error ${code}): ${said}; the token lacks ${permission ?? "a permission"}${instance.word === "ads" ? `; ${ADS_RENEWAL} with it` : `: grant it in Graph API Explorer, then ${RENEWAL}`}`, "denied");
	// Meta's GraphMethodException for an id that does not exist (100/33): unschedule's post deleted meanwhile (AR0802).
	throw fail(`error ${typeof code === "number" ? code : response.status} for ${what}: ${reason}`, code === 100 && subcode === 33 ? "missing" : undefined);
}

// The wait a throttled answer names: `estimated_time_to_regain_access`, minutes, anywhere in the
// `X-Business-Use-Case-Usage` header (Pages and Instagram calls under a Page token are BUC-limited); Meta sends none
// below the limit, so a missing or unreadable header is a plain few minutes.
function wait(headers: Headers): string {
	let longest: number | undefined;
	try {
		const usage = JSON.parse(headers.get("x-business-use-case-usage") ?? "") as Readonly<Record<string, readonly unknown[]>>;
		for (const entries of Object.values(usage))
			for (const entry of Array.isArray(entries) ? entries : []) {
				const minutes = field(entry, "estimated_time_to_regain_access");
				if (typeof minutes === "number" && minutes > (longest ?? -1)) longest = minutes;
			}
	} catch {
		longest = undefined;
	}
	return longest === undefined ? "a few minutes" : `about ${longest} minutes (estimated_time_to_regain_access)`;
}

export function field(item: unknown, key: string): unknown {
	return typeof item === "object" && item !== null && key in item ? (item as Readonly<Record<string, unknown>>)[key] : undefined;
}

// `line` with every token of `hide` written `[token]`, also one that control or formatting characters split (a newline,
// a zero-width space), so neither dropping them nor showing the line makes it whole again.
export function mask(hide: readonly string[], line: string): string {
	// In a `u` regex only syntax characters may be escaped. No token is empty: the load and `readPage` see to it.
	return hide.reduce((kept, secret) => kept.replace(new RegExp([...secret].map((char) => char.replace(/[\\^$.*+?()[\]{}|]/, "\\$&")).join("[\\p{Cc}\\p{Cf}]*"), "gu"), "[token]"), line);
}

// Meta's text as one line that may be printed: control characters, which could drive the terminal, dropped; `unknown`
// for a value that is no text or number, so a field a later version drops prints, not crashes.
export function text(value: unknown): string {
	return typeof value === "string" || typeof value === "number" ? String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g, "") : "unknown";
}
