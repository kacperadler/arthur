import { describe } from "@arthur/core";
import type { Check, OptionTable, Tool, ValueOption } from "@arthur/core/option-table";
import type { OptionProblem, Options } from "@arthur/core/plugin";

// The marketing-meta plugin's options file (spec/roadmap.md, entry 122), checked before any setup by walking `table`:
// packages/marketing-meta/docs/marketing-meta.md, "Options". The token's value, and each project's
// `marketingMeta.project(...)`, are checked at load.

export const summary = "a project's Facebook Page and the Instagram account linked to it: the Page token's health, the posts, their stats and the ad account, read through arthur meta";

export const tools: readonly Tool[] = [];

// The Graph API version the plugin is built against (Meta's v27.0 documentation); apiUrl's default.
export const API_URL = "https://graph.facebook.com/v27.0";

// uploadUrl's default: the host a video's bytes go to (entry 133), with the same version.
export const UPLOAD_URL = "https://rupload.facebook.com/v27.0";

const variable: Check = (value) => (typeof value === "string" && value !== "" ? undefined : "the name of an env variable");

// The Graph API's address and the upload host: https anywhere, http on loopback only, the same check as telegram's apiUrl, so the token
// never crosses the network in plain text.
const address: Check = (value) => { const url = typeof value === "string" ? URL.parse(value) : null; return url?.protocol === "https:" || (url?.protocol === "http:" && /^(localhost|127(\.\d+){3}|\[::1\])$/.test(url.hostname)) ? undefined : "an https URL, or an http one on loopback (localhost, 127.0.0.0/8, ::1)"; };
// The upload host's path is the API version alone: rupload.ts builds `<route>/<version>/<id>` from it.
const uploadAddress: Check = (value) => address(value) ?? (/^\/+v\d+\.\d+\/*$/.test(new URL(value as string).pathname) ? undefined : "a URL whose path is the API version alone, such as https://rupload.facebook.com/v27.0");

const INSTANCE: Readonly<Record<string, ValueOption>> = {
	name: { about: "The instance's name, which a project's marketingMeta.project({ instance }) gives", default: "none: the unnamed instance", check: (value) => (typeof value === "string" && /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(value) ? undefined : "lowercase letters, digits and single dashes, from a letter") },
	tokenEnv: { about: "The variable holding the long-lived Page token, read from /me/accounts as the doc page's setup says", check: variable },
	adsTokenEnv: { about: "The variable holding the system user's ads token, from the doc page's ads setup", default: "none: arthur meta ads is refused", check: (value) => (value === undefined ? undefined : variable(value)) },
};

const instanceList: Check = (value) => (Array.isArray(value) && value.length > 0 ? undefined : "a list of at least one instance");
const time: Check = (value) => (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? undefined : '"HH:MM", 00:00 to 23:59');

export const table: OptionTable = {
	instances: { about: "The Meta apps, each { name?, tokenEnv, adsTokenEnv? }; at most one without a name", check: instanceList, each: INSTANCE },
	apiUrl: { about: "The Graph API's address; a test points it at its fake", default: API_URL, check: address },
	uploadUrl: { about: "Where a video's bytes are uploaded, its path the API version; a test points it at its fake", default: UPLOAD_URL, check: uploadAddress },
	ads: {
		about: "The daily ads report, a schedule entry; arthur meta ads report and /ads give it on demand all the same",
		default: "none: no daily report",
		fields: { reportAt: { about: "When each project with a running campaign gets it, in core.timeZone", check: time } },
	},
};

export function checkOptions(options: Options): OptionProblem[] {
	const problems: OptionProblem[] = Object.keys(options)
		.filter((key) => !Object.hasOwn(table, key))
		.map((key) => ({ path: key, problem: `unknown option; options: ${Object.keys(table).join(", ")}` }));
	const { instances, apiUrl, uploadUrl } = options;
	for (const [path, value, check] of [["apiUrl", apiUrl, address], ["uploadUrl", uploadUrl, uploadAddress]] as const)
		if (value !== undefined && check(value) !== undefined) problems.push({ path, problem: `expected ${check(value)}, got ${describe(value)}` });
	const ads = options.ads as Readonly<Record<string, unknown>> | null | undefined;
	if (ads !== undefined) {
		if (typeof ads !== "object" || ads === null || Array.isArray(ads)) problems.push({ path: "ads", problem: `expected { reportAt }, got ${describe(ads)}` });
		else {
			for (const key of Object.keys(ads)) if (key !== "reportAt") problems.push({ path: `ads.${key}`, problem: "unknown key; keys: reportAt" });
			if (time(ads.reportAt) !== undefined) problems.push({ path: "ads.reportAt", problem: `expected ${time(ads.reportAt)}, got ${describe(ads.reportAt)}` });
		}
	}
	if (!Array.isArray(instances) || instances.length === 0)
		return [...problems, { path: "instances", problem: `expected ${instanceList(instances)}, got ${Array.isArray(instances) ? "an empty list" : describe(instances)}` }];
	const names = new Map<unknown, number>();
	instances.forEach((instance: unknown, index) => {
		const at = `instances[${index}]`;
		if (typeof instance !== "object" || instance === null || Array.isArray(instance)) return problems.push({ path: at, problem: `expected an instance { name?, tokenEnv, adsTokenEnv? }, got ${describe(instance)}` });
		const record = instance as Readonly<Record<string, unknown>>;
		for (const key of Object.keys(record)) if (!Object.hasOwn(INSTANCE, key)) problems.push({ path: `${at}.${key}`, problem: `unknown key; keys: ${Object.keys(INSTANCE).join(", ")}` });
		for (const [key, entry] of Object.entries(INSTANCE)) {
			const expected = key === "name" && record.name === undefined ? undefined : entry.check(record[key]);
			if (expected !== undefined) problems.push({ path: `${at}.${key}`, problem: `expected ${expected}, got ${describe(record[key])}` });
		}
		const first = names.get(record.name);
		if (first === undefined) names.set(record.name, index);
		else if (record.name === undefined) problems.push({ path: at, problem: `instances[${first}] has no name either; at most one instance is unnamed` });
		else problems.push({ path: `${at}.name`, problem: `${String(record.name)} is the name of instances[${first}] too` });
	});
	return problems;
}
