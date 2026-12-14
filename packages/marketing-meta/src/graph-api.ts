// Meta's Graph API (spec/roadmap.md, entries 122 and 123): GET, POST and DELETE of `<apiUrl>/<path>`, the Page token
// as `Authorization: Bearer`, never as a query parameter, redirects never followed, so the token goes only to the
// configured server; the one exception is `debug_token`, whose documented `input_token` parameter is the inspected
// token itself (https://developers.facebook.com/docs/graph-api/reference/debug_token/). Meta's `paging.next` URL,
// which may hold the token, is never read or followed; every failing line masks each token the client holds.

export type Instance = {
	readonly name: string | undefined;
	// The name, or `(unnamed)`, as errors and output say it.
	readonly label: string;
	readonly tokenEnv: string;
	// The configured apiUrl without a trailing slash: `https://graph.facebook.com/v27.0`.
	readonly base: string;
	readonly token: string;
	// Every token the client holds, masked in each failing and printed line: the instance's own, and what a read's
	// answer carried (`readPage` adds the Page node's `access_token`), so Meta's text echoing one never reaches a line.
	readonly hide: string[];
};

// How long one call may wait for its answer.
export const TIMEOUT_SECONDS = 30;

// The permissions the doc page's setup grants (the AR0770 plan); the daily check names each one the token lacks.
export const PERMISSIONS = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "instagram_manage_contents"] as const;

// How the owner gets a fresh Page token when his died; every token refusal names it.
export const RENEWAL = "renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md";

// Meta's throttle codes (https://developers.facebook.com/docs/graph-api/overview/rate-limiting/).
const THROTTLED = [4, 17, 32, 613];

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

async function request(instance: Instance, method: string, path: string, query: Readonly<Record<string, string>>, form: FormData | undefined, what: string, permission?: string): Promise<unknown> {
	const { label, tokenEnv, token, base, hide } = instance;
	const url = new URL(`${base}/${path}`);
	// `unanswered` marks a failure that leaves Meta's verdict unknown: the write may have gone through.
	const fail = (said: string, unanswered = false) =>
		new Error(`instance ${label}: ${text(hide.reduce((kept, secret) => (secret === "" ? kept : kept.replaceAll(secret, "[token]")), said).replace(/\s+/g, " ")).slice(0, 300)}`, unanswered ? { cause: "unanswered" } : undefined);
	for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
	let response: Response;
	let body: string;
	try {
		response = await fetch(url, { method, body: form, headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_SECONDS * 1000) });
		body = await response.text();
	} catch (error) {
		if (error instanceof DOMException && error.name === "TimeoutError") throw fail(`no answer in ${TIMEOUT_SECONDS} s from ${base} for ${what}`, true);
		const cause = error instanceof Error && error.cause instanceof Error ? error.cause : undefined;
		// fetch carries a custom header to wherever a redirect points, so none is followed.
		if (cause?.message === "unexpected redirect") throw fail(`${base} answered ${what} with a redirect, which is not followed: the token goes only to the configured url`, true);
		const code = cause !== undefined && "code" in cause && typeof cause.code === "string" ? ` (${cause.code})` : "";
		throw fail(`cannot reach ${base} for ${what}${code}`, true);
	}
	let answer: unknown;
	try {
		answer = JSON.parse(body);
	} catch {
		throw fail(`the answer for ${what} is not JSON`, true);
	}
	if (response.ok) return answer;
	// Meta's error body: { error: { message, type, code, error_subcode, fbtrace_id } }
	// (https://developers.facebook.com/docs/graph-api/guides/error-handling/).
	const error = field(answer, "error");
	const [message, code, subcode] = [field(error, "message"), field(error, "code"), field(error, "error_subcode")];
	const said = typeof message === "string" && message.trim() !== "" ? message : response.statusText || "no reason given";
	const verb = method === "GET" ? "read" : "write";
	if (code === 190) throw fail(`the Page token in ${tokenEnv} was refused (error 190${typeof subcode === "number" ? `/${subcode}` : ""}) for ${what}: ${said}; ${RENEWAL}`);
	if (typeof code === "number" && THROTTLED.includes(code)) throw fail(`rate limited (error ${code}) for ${what}: wait ${wait(response.headers)}, then try again: ${said}`);
	if (code === 10 || (typeof code === "number" && code >= 200 && code <= 299)) throw fail(`may not ${verb} ${what} (error ${code}): ${said}; the token lacks ${permission ?? "a permission"}: grant it in Graph API Explorer, then ${RENEWAL}`);
	throw fail(`error ${typeof code === "number" ? code : response.status} for ${what}: ${said}`);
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

// Meta's text as one line that may be printed: control characters, which could drive the terminal, dropped; `unknown`
// for a value that is no text or number, so a field a later version drops prints, not crashes.
export function text(value: unknown): string {
	return typeof value === "string" || typeof value === "number" ? String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g, "") : "unknown";
}
