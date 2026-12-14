import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";

// The fake Graph API the marketing-meta tests share: a `node:http` server on a port the OS picks, answering as Meta's
// v27.0 documentation shows, every field of each answer that test/marketing-meta-shapes.json records. It takes the
// token only as `Authorization: Bearer` (`input_token` is debug_token's own documented parameter); a request carrying
// `access_token` in its query fails loudly, so a client that lets the token into a URL is caught here.

export const TOKEN = "EAAGm0PX4ZCpsZBtokenKeptInTheHeader0nly1234567890abcdefghijkLMNO";
// The Page's own access_token of the /{page} answer, which later entries' writes use: never in any output.
export const PAGE_TOKEN = "EAAGm0PX4ZCpsZBpageTokenOfThePageNodeNeverPrinted0987654321uvwxyz";

export type FakePage = { readonly id: string; readonly name: string; readonly instagram?: { readonly id: string; readonly username: string } };
export type FakePost = { readonly id: string; readonly created_time: string; readonly message?: string; readonly permalink_url: string };
export type FakeScheduled = { readonly id: string; readonly message?: string; readonly scheduled_publish_time: number };
export type FakeMedia = { readonly id: string; readonly caption?: string; readonly timestamp: string; readonly permalink: string };
// debug_token's answer, where a test turns the token bad: is_valid, when it ends (0: never) and what it may do.
export type FakeToken = { readonly is_valid?: boolean; readonly expires_at?: number; readonly scopes?: readonly string[] };
// What a route answers in place of its own: a status, body and headers, a redirect to `location`, text that is not
// JSON, or `hang`: never an answer, so the client's own timeout is the only end.
export type Scripted = { readonly status: number; readonly body: unknown; readonly headers?: Readonly<Record<string, string>> } | { readonly redirect: string } | "not-json" | "hang";
// A request: its path without the query, the query itself, the Authorization header it came with and, for a POST,
// its form's text fields and file parts (the picture's bytes).
export type Seen = { readonly method: string; readonly path: string; readonly query: Readonly<Record<string, string>>; readonly auth: string | undefined; readonly fields?: Readonly<Record<string, string>>; readonly files?: Readonly<Record<string, Buffer>> };

export const PAGE: FakePage = { id: "134895793791914", name: "Acme Shop", instagram: { id: "17841405822304914", username: "acmeshop" } };

// Meta's error body, as https://developers.facebook.com/docs/graph-api/guides/error-handling/ shows it.
export const graphError = (status: number, code: number, message: string, subcode?: number, headers?: Readonly<Record<string, string>>) => ({
	status,
	headers,
	body: { error: { message, type: "OAuthException", code, ...(subcode === undefined ? {} : { error_subcode: subcode }), error_user_title: "A title", error_user_msg: "A message", fbtrace_id: "EJplcsCHuLu" } },
});

// The BUC rate-limit header a throttled answer carries (https://developers.facebook.com/docs/graph-api/overview/rate-limiting/).
export const usageHeader = (minutes: number) => ({
	"x-business-use-case-usage": JSON.stringify({ [PAGE.id]: [{ type: "pages", call_count: 100, total_cputime: 25, total_time: 25, estimated_time_to_regain_access: minutes }] }),
});

const CURSORS = { before: "NDMyNzQyODI3OTQw", after: "MTAxNTExOTQ1MjAwNzI5NDE=" };

// The fake, with the `page` it serves, its published `posts`, `scheduled` posts, Instagram `media`, the posts already
// published today (`quotaUsed`) and the `token`'s health; `scripted` what a route answers instead of its own, by route
// name (debug_token, page, published_posts, scheduled_posts, instagram, media, content_publishing_limit, photos, feed,
// delete); `seen`: every request, in order.
export async function fakeGraph(
	t: TestContext,
	{ page = PAGE as FakePage, posts = [] as readonly FakePost[], scheduled = [] as readonly FakeScheduled[], media = [] as readonly FakeMedia[], quotaUsed = 2, token = {} as FakeToken, key = TOKEN } = {},
) {
	const scripted = new Map<string, Scripted>();
	const seen: Seen[] = [];
	const routes = (path: string, method: string): [string, unknown] | undefined => {
		const paging = (list: readonly unknown[], edge: string) => ({ cursors: CURSORS, ...(list.length === 0 ? {} : { next: `${url}/${edge}?limit=25&after=${CURSORS.after}&access_token=${key}` }) });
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
				scopes: token.scopes ?? ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic", "instagram_content_publish", "instagram_manage_contents"],
				granular_scopes: [{ scope: "pages_read_engagement", target_ids: [page.id] }],
				user_id: "10237414947570816",
			};
			return ["debug_token", { data }];
		}
		if (path === page.id) return ["page", { name: page.name, access_token: PAGE_TOKEN, ...(page.instagram === undefined ? {} : { instagram_business_account: { id: page.instagram.id } }), id: page.id }];
		if (path === `${page.id}/published_posts`) return ["published_posts", { data: posts, paging: paging(posts, `${page.id}/published_posts`) }];
		if (path === `${page.id}/scheduled_posts`) return ["scheduled_posts", { data: scheduled, paging: paging(scheduled, `${page.id}/scheduled_posts`) }];
		if (path === page.instagram?.id) return ["instagram", { username: page.instagram.username, id: page.instagram.id }];
		if (path === `${page.instagram?.id}/media`) return ["media", { data: media, paging: paging(media, `${page.instagram?.id}/media`) }];
		if (path === `${page.instagram?.id}/content_publishing_limit`) return ["content_publishing_limit", { data: [{ quota_usage: quotaUsed, config: { quota_total: 100, quota_duration: 86400 } }] }];
		if (method === "POST" && path === `${page.id}/photos`) return ["photos", { id: "1063068124", post_id: `${page.id}_1063068124` }];
		if (method === "POST" && path === `${page.id}/feed`) return ["feed", { id: `${page.id}_1075688055816001` }];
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
			const form = method === "POST" ? parseForm(Buffer.concat(chunks), request.headers["content-type"] ?? "") : undefined;
			seen.push({ method, path: asked.pathname, query, auth, ...form });
			const answer = (status: number, body: unknown, headers: Readonly<Record<string, string>> = {}) => {
				response.writeHead(status, { "Content-Type": "application/json; charset=UTF-8", ...headers });
				response.end(typeof body === "string" ? body : JSON.stringify(body));
			};
			// The guard this fake exists for: a token in a URL is a leak, never answered as Meta would.
			if (asked.searchParams.has("access_token")) return answer(500, { fake: "the token came in the URL; it goes in the Authorization header alone" });
			const route = routes(asked.pathname.replace(/^\/v27\.0\//, ""), method);
			if (route === undefined) return answer(404, graphError(404, 803, `(#803) Some of the aliases you requested do not exist: ${asked.pathname}`).body);
			const [name, body] = route;
			const script = scripted.get(name);
			if (script === "not-json") return answer(200, "<html>not json</html>");
			if (script === "hang") return;
			if (script !== undefined && "redirect" in script) {
				response.writeHead(302, { Location: script.redirect });
				return response.end();
			}
			if (script !== undefined) return answer(script.status, script.body, script.headers);
			if (auth !== `Bearer ${key}`) return answer(401, graphError(401, 190, "Invalid OAuth access token - Cannot parse access token").body);
			if (name === "debug_token" && query.input_token !== key) return answer(400, graphError(400, 100, "Invalid parameter").body);
			return answer(200, body);
		});
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => {
		const { promise, resolve } = Promise.withResolvers<void>();
		server.close(() => resolve());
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
