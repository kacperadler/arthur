// Umami's API (AR0833): only a GET of `<url>/api/<path>`, with the API key as `Authorization: Bearer`, never following a
// redirect, so the key goes only to the configured server. Every failure is one line naming the instance, the key never
// in it: `[token]` where it would be, as `/api/me` echoes it back.

export type Instance = {
	readonly name: string | undefined;
	// The name, or `(unnamed)`, as errors and output say it.
	readonly label: string;
	readonly tokenEnv: string;
	// The configured url without a trailing slash: `https://analytics.example.com`, or `https://host/umami` under a path.
	readonly base: string;
	readonly token: string;
	readonly timeoutSeconds: number;
};

// A project with a piece: its name, the instance its piece names and its website's id.
export type Served = { readonly name: string; readonly instance: Instance; readonly website: string };

// An Umami id: websites, teams and users are UUIDs. Only such an id goes into a path.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The instance at `instances[index]`, its key from the variable it names: an Umami API key (`umami_` and more, v3.4.1's
// src/lib/api-key.ts) that a header can carry, else the load is refused, naming the option and the variable, never the value.
export function server(env: Readonly<Record<string, string>>, { name, url, tokenEnv }: { readonly name?: string; readonly url: string; readonly tokenEnv: string }, index: number, timeoutSeconds: number): Instance {
	const token = env[tokenEnv] ?? "";
	if (!/^umami_[\x21-\x7e]+$/.test(token)) throw new Error(`instances[${index}].tokenEnv: ${tokenEnv} does not hold an Umami API key (umami_...): it is empty, lacks the umami_ prefix, or holds a space or a character outside ASCII`);
	const parsed = new URL(url);
	return { name, label: name ?? "(unnamed)", tokenEnv, base: `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`, token, timeoutSeconds };
}

// The JSON answer of `GET <url>/api/<path>` with `query`; `what` names what was asked, for each failure.
export async function get(instance: Instance, path: string, query: Readonly<Record<string, string>>, what: string): Promise<unknown> {
	const { label, tokenEnv, token, base, timeoutSeconds } = instance;
	const url = new URL(`${base}/api/${path}`);
	for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
	// The key is hidden after the text is cleaned, so a control character inside it cannot hide it and then rebuild it.
	const fail = (said: string) => new Error(`instance ${label}: ${said.replace(/\s+/g, " ").replace(CONTROL, "").replaceAll(token, "[token]").slice(0, 300)}`);
	let response: Response;
	let body: string;
	try {
		response = await fetch(url, { method: "GET", headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(timeoutSeconds * 1000) });
		body = await response.text();
	} catch (error) {
		if (error instanceof DOMException && error.name === "TimeoutError") throw fail(`no answer in ${timeoutSeconds} s from ${base} for ${what}`);
		const cause = error instanceof Error && error.cause instanceof Error ? error.cause : undefined;
		// fetch carries the Authorization header to wherever a redirect points, so none is followed.
		if (cause?.message === "unexpected redirect") throw fail(`${base} answered ${what} with a redirect, which is not followed: the key goes only to the configured url`);
		const code = cause !== undefined && "code" in cause && typeof cause.code === "string" ? ` (${cause.code})` : "";
		throw fail(`cannot reach ${base} for ${what}${code}`);
	}
	let answer: unknown;
	try {
		answer = JSON.parse(body);
	} catch {
		if (response.ok) throw fail(`the answer for ${what} is not JSON`);
	}
	if (response.ok) return answer;
	// Umami's error body (src/lib/response.ts): `{ error: { message, code, status } }`.
	const told = [field(field(answer, "error"), "message"), response.statusText].find((each) => typeof each === "string" && each.trim() !== "") ?? "no reason given";
	// Umami answers 401 both for a key it does not know and for a website or team the key's user may not see.
	if (response.status === 401) throw fail(`401 for ${what}: the key in ${tokenEnv} was refused, or its user may not read it: ${String(told)}`);
	if (response.status === 403) throw fail(`403: the key's user may not read ${what}: ${String(told)}`);
	if (response.status === 404) throw fail(`404: ${what} not found`);
	throw fail(`${response.status} for ${what}: ${String(told)}`);
}

export function field(item: unknown, key: string): unknown {
	return typeof item === "object" && item !== null && key in item ? (item as Readonly<Record<string, unknown>>)[key] : undefined;
}

// Control characters, which could drive the terminal, and Unicode's direction marks and line separators, which could reorder
// or split what it shows: dropped from every line printed.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;

// Umami's text as one line that may be printed: cleaned, the instance's key `token` written `[token]`, then cut at 120
// characters, so neither a control character inside the key nor the cut lets any of it through; `unknown` for a value
// that is no text or number, so a key a later Umami drops prints, not crashes.
export function text(value: unknown, token: string): string {
	return typeof value === "string" || typeof value === "number" ? String(value).replace(CONTROL, "").replaceAll(token, "[token]").slice(0, 120) : "unknown";
}
