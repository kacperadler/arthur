import type { Plugin } from "@arthur/core/plugin";
import { adsCommand, dailyReport } from "./ads-send.ts";
import { spendWatch } from "./ads-watch.ts";
import type { Instance } from "./graph-api.ts";
import { slotSweeper } from "./instagram-slots.ts";
import { metaCommand } from "./meta-command.ts";
import { requirements } from "./meta-doctor.ts";
import { API_URL, checkOptions, UPLOAD_URL } from "./meta-options.ts";
import { checkAds, type MetaPiece, type Project, type Served } from "./meta-page.ts";
import { dailyCheck } from "./meta-token.ts";

// The marketing-meta plugin (spec/roadmap.md, entries 122 to 129 and 133): a project's Facebook Page and the Instagram account
// linked to it, each instance a Meta app whose long-lived Page token lives in the variable its `tokenEnv` names, the
// system user's ads token in its `adsTokenEnv`. `arthur meta` reads the token's health, the published and the
// scheduled posts, each post's stats, the ad account and the targeting search, keeps drafts (of posts and of reels), writes to Facebook and
// Instagram, creates, shows, starts and changes a project's ad campaigns, each write, start and change only on the owner's
// recorded decision of kind `outside`, reads each ad's stats and judges the ads; `arthur run` watches the money spent and,
// at `ads.reportAt`, sends the daily ads report; `/ads` answers it on the phone. docs/marketing-meta.md,
// docs/commands/meta.md. It needs the project list: `projects` first.

export type InstanceOptions = { readonly name?: string; readonly tokenEnv: string; readonly adsTokenEnv?: string };

export type MarketingMetaOptions = { readonly enabled?: boolean; readonly instances: readonly InstanceOptions[]; readonly apiUrl?: string; readonly uploadUrl?: string; readonly ads?: { readonly reportAt: string } };

// A day in milliseconds: how often `start()` reads each token's health; an hour: each started campaign's spend; a minute:
// how often it sweeps the Instagram slots.
const [DAY, HOUR, MINUTE] = [24 * 60 * 60 * 1000, 60 * 60 * 1000, 60 * 1000];

export function marketingMeta(options: MarketingMetaOptions): Plugin {
	let servers: readonly Instance[] = [];
	let look = () => {};
	let spend = () => {};
	let slots = () => {};
	let timers: NodeJS.Timeout[] = [];
	return {
		name: "marketing-meta",
		module: import.meta.url,
		options,
		requires: ["projects"],
		after: ["schedule"],
		check: checkOptions,
		// A refusal names the project and the key, never a value.
		piece(value, options) {
			const { instance, page, instagram, ads, ...rest } = (typeof value === "object" && value !== null && !Array.isArray(value) ? value : {}) as Readonly<Record<string, unknown>>;
			if (Object.keys(rest).length > 0 || typeof page !== "string" || (instance !== undefined && typeof instance !== "string") || (instagram !== undefined && typeof instagram !== "string")) return "expected { instance?, page, instagram?, ads? }, each a string, ads an object";
			if (!/^\d{1,20}$/.test(page)) return "page is not a Facebook Page id: 1 to 20 digits";
			if (instagram !== undefined && !/^\d{1,20}$/.test(instagram)) return "instagram is not an Instagram account id: 1 to 20 digits";
			const bad = ads === undefined ? undefined : checkAds(ads);
			if (bad !== undefined) return bad;
			const names = (options as MarketingMetaOptions).instances.map((each) => each.name);
			const known = `marketing-meta's instances: ${names.map((name) => name ?? "(unnamed)").join(", ")}`;
			if (!names.includes(instance)) return instance === undefined ? `it names no instance and marketing-meta has no unnamed one; ${known}` : `its instance is not an instance of marketing-meta; ${known}`;
			return undefined;
		},
		setup(host) {
			const { instances, apiUrl = API_URL, uploadUrl = UPLOAD_URL, ads } = host.options as MarketingMetaOptions;
			const parsed = new URL(apiUrl);
			const base = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
			const to = new URL(uploadUrl);
			const uploads = { origin: to.origin, version: to.pathname.replace(/^\/+|\/+$/g, "") };
			servers = instances.map((each, index) => server(host.env, each, index, { base, uploads }));
			const [list] = host.collect<readonly { readonly name: string; readonly path?: string; readonly pieces?: { readonly "marketing-meta"?: MetaPiece } }[]>("projects");
			const projects: Project[] = (list ?? []).map(({ name, path, pieces }) => ({ name, path, piece: pieces?.["marketing-meta"] }));
			const served = projects.flatMap(({ name, piece }): Served[] => {
				const instance = servers.find((each) => each.name === piece?.instance);
				return piece === undefined || instance === undefined ? [] : [{ name, instance, piece }];
			});
			const doc = new URL("../docs/commands/meta.md", import.meta.url);
			host.commands.register({ name: "meta", doc, run: ({ args, project }) => metaCommand(host, servers, projects, () => host.collect("actor"), args, project) });
			host.commands.register(adsCommand(host, servers, projects));
			if (ads !== undefined) {
				const entry = { id: "ads-report", at: ads.reportAt, option: "ads.reportAt", run: dailyReport(host, served, projects) };
				if (host.collect("schedule.register", host.name, [entry]).length === 0) throw new Error("ads.reportAt needs the schedule plugin, which runs the daily ads report; add schedule() to the config's plugins, or leave ads out");
			}
			host.provide("doctor", () => requirements(servers, served));
			look = () => void dailyCheck(servers, () => host.clock.now(), (text) => void host.events.emit("notice", { text }));
			// Sweeps that overlap take each slot once: under the draft's lock it is `publishing` before the first request.
			const sweep = slotSweeper(host, served);
			slots = () => void sweep().catch((error: Error) => console.error(`marketing-meta: the Instagram slot sweep failed: ${error.message}`));
			const watch = spendWatch(host, served);
			spend = () => void watch().catch((error: Error) => console.error(`marketing-meta: the money watch failed: ${error.message}`));
		},
		// Only `arthur run` runs it: the token's health once a day, a notice when it is invalid, lacks a permission, or
		// ends within 14 days; each started campaign's spend and disapproved ads once an hour (entry 128); the Instagram
		// slots each minute, the due ones published (entry 124).
		start() {
			look();
			spend();
			slots();
			timers = [setInterval(look, DAY), setInterval(spend, HOUR), setInterval(slots, MINUTE)];
		},
		stop() {
			for (const timer of timers) clearInterval(timer);
		},
	};
}

// The instance at `instances[index]`, its tokens from the variables it names; a token a header cannot carry refuses
// the load, naming the option and the variable, never the value. `hide`: every token the client meets, masked everywhere.
function server(env: Readonly<Record<string, string>>, { name, tokenEnv, adsTokenEnv }: InstanceOptions, index: number, { base, uploads }: Pick<Instance, "base" | "uploads">): Instance {
	const token = env[tokenEnv] ?? "";
	if (!/^[\x21-\x7e]+$/.test(token)) throw new Error(`instances[${index}].tokenEnv: ${tokenEnv} is empty or holds a space or a character outside ASCII, which a header cannot carry`);
	const ads = adsTokenEnv === undefined ? undefined : { tokenEnv: adsTokenEnv, token: env[adsTokenEnv] ?? "" };
	if (ads !== undefined && !/^[\x21-\x7e]+$/.test(ads.token)) throw new Error(`instances[${index}].adsTokenEnv: ${ads.tokenEnv} is empty or holds a space or a character outside ASCII, which a header cannot carry`);
	return { name, label: name ?? "(unnamed)", tokenEnv, base, uploads, token, ads, hide: ads === undefined ? [token] : [token, ads.token] };
}

// A project file's piece: `marketingMeta.project({ page: "134895793791914", instagram: "17841405822304914", ads? })`;
// `ads` came with entry 125: { account: "act_<id>", capPerCampaign, payor, beneficiary, outcomes? }.
marketingMeta.project = (piece: MetaPiece) => ({ "marketing-meta": piece });
