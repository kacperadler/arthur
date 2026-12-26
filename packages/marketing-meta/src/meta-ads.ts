import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Requirement } from "@arthur/core/plugin";
import { ADS_PERMISSIONS, ADS_RENEWAL, adsView, call, field, type Instance, mask, text } from "./graph-api.ts";
import type { MetaPiece, Served } from "./meta-page.ts";
import { expiry, tokenHealth } from "./meta-token.ts";

// The ads reads (spec/roadmap.md, entry 125): the ad account `arthur meta ads status` shows, the targeting search,
// and the doctor requirements of the ads token and the account. Nothing here creates or spends; ads-campaign.ts
// (entry 126) writes the campaign records this file lists, .arthur/marketing-meta/ads/<project>/<campaign>/campaign.json.

// Meta takes amounts in the currency's minor units; an account in a currency outside this table is refused.
export const MINOR: Readonly<Record<string, number>> = { EUR: 100, GBP: 100, PLN: 100, USD: 100 };

// What the ad account is read with (https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account, 2026-12-14;
// the two minimums, which entry 126's money checks read, 2026-12-15).
const FIELDS = "name,currency,timezone_name,spend_cap,amount_spent,funding_source,is_prepay_account,account_status,min_campaign_group_spend_cap,min_daily_budget";

// The permissions of the doc page's ads setup the ads token lacks.
export const lacksAds = (scopes: readonly string[]): string[] => ADS_PERMISSIONS.filter((permission) => !scopes.includes(permission));

// A minor-unit amount as the owner reads it: `350 PLN`, `12.34 EUR`; `unknown` for what is no number.
export function amount(value: unknown, currency: string): string {
	const minor = typeof value === "string" || typeof value === "number" ? Number(value) : Number.NaN;
	return Number.isFinite(minor) ? `${(minor / (MINOR[currency] ?? 100)).toFixed(2).replace(/\.?0+$/, "")} ${currency}` : `unknown ${currency}`;
}

// The piece's ads and the instance's ads token, or the one line saying which of the two is missing.
export function adsOf(instance: Instance, piece: MetaPiece, project: string) {
	if (piece.ads === undefined) throw new Error(`project ${project} has no ads in its marketingMeta.project(...): add ads: { account, capPerCampaign, payor, beneficiary } to projects/${project}/project.config.ts`);
	if (instance.ads === undefined) throw new Error(`instance ${instance.label} has no adsTokenEnv: add it beside tokenEnv in arthur.config.ts, its token from the ads setup of packages/marketing-meta/docs/marketing-meta.md`);
	return piece.ads;
}

// The ad account as Meta holds it; a currency outside the table is refused before any amount is shown.
export async function readAccount(instance: Instance, account: string, project: string): Promise<unknown> {
	const answer = await call(adsView(instance), account, { fields: FIELDS }, `the ad account of ${project}`, "ads_read");
	const currency = text(field(answer, "currency"));
	if (MINOR[currency] === undefined) throw new Error(`instance ${instance.label}: ad account ${account} is in ${mask(instance.hide, currency)}, which is outside marketing-meta's currency table (${Object.keys(MINOR).join(", ")})`);
	return answer;
}

// The money as one phrase: the spending limit (Meta's spend_cap of 0 means none) and a prepaid account's funds, each
// when there is one, both together (AR0840); a prepaid account counts as limited by its funds (AR-D803, is_prepay_account).
// `unshown` is what the doctor says instead of ok when Meta gave no funds of a prepaid account (AR0841).
type Money = { readonly phrase: string; readonly unshown?: string };

async function money(instance: Instance, account: string, project: string, answer: unknown, currency: string): Promise<Money> {
	const cap = Number(field(answer, "spend_cap") ?? 0) > 0 ? [`spending limit ${amount(field(answer, "spend_cap"), currency)}`] : [];
	const left = field(answer, "is_prepay_account") === true ? await funds(instance, account, project) : undefined;
	return { phrase: [...cap, ...(left === undefined ? [] : [left.phrase])].join(", ") || "no spending limit", unshown: left?.unshown };
}

// A prepaid account's funds left. Meta's ad account reference (https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account,
// read 2026-12-21) gives them no amount field of their own: `balance` is the "Bill amount due"; `funding_source_details`,
// the payment method, whose TYPE list holds 20 = STORED_BALANCE, has DISPLAY_STRING, "How the payment method is shown",
// printed as Meta wrote it. That field needs the MANAGE task, so it is read alone: its refusal leaves the rest readable.
async function funds(instance: Instance, account: string, project: string): Promise<Money> {
	const read = await call(adsView(instance), account, { fields: "funding_source_details" }, `the prepaid funds of ${project}`, "the MANAGE task on the ad account")
		.catch((error: Error) => error);
	if (read instanceof Error) {
		// A new token grants no task, so the assignment takes that advice's place; the split drops it even when the message's length limit shortened it.
		const phrase = `prepaid funds unreadable: ${read.cause === "denied" ? `${read.message.split("; the token lacks")[0]}; ${ASSIGN_MANAGE}` : read.message}`;
		return { phrase, unshown: phrase };
	}
	const shown = field(field(read, "funding_source_details"), "display_string");
	const clean = typeof shown === "string" ? mask(instance.hide, text(shown).trim()) : "";
	if (clean !== "") return { phrase: `prepaid funds ${clean} (funding_source_details)` };
	const phrase = "prepaid funds unknown: Meta's answer has no funding_source_details.display_string";
	return { phrase, unshown: phrase };
}

const ASSIGN_MANAGE = "in Business Settings assign the system user the ad account with the task that grants MANAGE";

const paid = (answer: unknown) => field(answer, "funding_source") !== undefined;

// `arthur meta ads status`: the ads token's health, the account, its money and the campaigns Arthur keeps.
export async function adsStatus(folder: string, instance: Instance, piece: MetaPiece, project: string): Promise<string[]> {
	const ads = adsOf(instance, piece, project);
	const health = await tokenHealth(adsView(instance));
	const lacks = lacksAds(health.scopes);
	const lines = [
		`instance ${instance.label}: ads token ${health.valid ? "valid" : "invalid (is_valid false)"}, expires ${expiry(health.expiresAt)}, permissions ${lacks.length === 0 ? `all ${ADS_PERMISSIONS.length}` : `missing ${lacks.join(", ")}`}`,
	];
	const answer = await readAccount(instance, ads.account, project);
	const currency = text(field(answer, "currency"));
	lines.push(`account ${ads.account}: ${text(field(answer, "name"))}, currency ${currency}, time zone ${text(field(answer, "timezone_name"))}`);
	lines.push(`${(await money(instance, ads.account, project, answer, currency)).phrase}, spent ${amount(field(answer, "amount_spent"), currency)}`);
	lines.push(paid(answer) ? "payment method: on file (funding_source)" : "payment method: none: ads would get no delivery, add one in Billing");
	return [...lines, ...campaigns(folder, project)];
}

// The names of the campaigns Arthur keeps for the project, from the records ads-campaign.ts writes.
export function keptNames(folder: string, project: string): string[] {
	const place = join(folder, "ads", project);
	return existsSync(place) ? readdirSync(place, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : [];
}

// Each one's state, as `ads status` lists it.
function campaigns(folder: string, project: string): string[] {
	const lines = keptNames(folder, project).map((name) => {
		try {
			return `campaign ${name}: ${text(field(JSON.parse(readFileSync(join(folder, "ads", project, name, "campaign.json"), "utf8")), "state"))}`;
		} catch {
			return `campaign ${name}: unreadable record (campaign.json)`;
		}
	});
	return lines.length === 0 ? ["campaigns: none"] : lines;
}

// Meta's targeting matches (https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/targeting-search):
// interests with their ids and audience bounds, places with their keys; the names are for display, the ids go into a brief (entry 126).
export async function targeting(instance: Instance, piece: MetaPiece, project: string, kind: string, words: string): Promise<string[]> {
	adsOf(instance, piece, project);
	const type = kind === "interest" ? "adinterest" : "adgeolocation";
	const answer = await call(adsView(instance), "search", { type, q: words }, `the targeting ${kind} search of ${project}`, "ads_read");
	const data = Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
	const lines = data.map((item) =>
		kind === "interest"
			? `${text(field(item, "id"))} ${text(field(item, "name"))}, audience ${text(field(item, "audience_size_lower_bound"))} to ${text(field(item, "audience_size_upper_bound"))}`
			: `${text(field(item, "key"))} ${text(field(item, "name"))} (${text(field(item, "type"))}, ${text(field(item, "country_code"))})`,
	);
	return lines.length === 0 ? [`no ${kind} matches ${words}`] : lines;
}

const FIX = "the ads setup of packages/marketing-meta/docs/marketing-meta.md, then arthur doctor";

// The `arthur doctor` lines of entry 125: per instance with an ads token its health, per project with ads its account
// (no payment method and no spending limit each named; a prepaid account with no limit is ok, AR-D803, its funds shown,
// AR0840; one whose funds Meta does not give is missing, AR0841).
export function adsRequirements(servers: readonly Instance[], served: readonly Served[]): Requirement[] {
	const tokens = servers.filter((instance) => instance.ads !== undefined).map((instance): Requirement => ({
		name: `meta ads token (${instance.label})`,
		costs: "arthur meta ads cannot read the ad accounts of this instance's projects",
		fix: FIX,
		async check() {
			const health = await tokenHealth(adsView(instance)).catch((error: Error) => error);
			if (health instanceof Error) return `missing: ${health.message}`;
			if (!health.valid) return `missing: the ads token in ${instance.ads?.tokenEnv} is invalid (is_valid false); ${ADS_RENEWAL}`;
			const lacks = lacksAds(health.scopes);
			if (lacks.length > 0) return `missing: the ads token lacks ${lacks.join(", ")}; ${ADS_RENEWAL}`;
			return `ok (expires ${expiry(health.expiresAt)}, all ${ADS_PERMISSIONS.length} permissions)`;
		},
	}));
	const accounts = served.filter(({ piece }) => piece.ads !== undefined).map(({ name, instance, piece }): Requirement => ({
		name: `meta ads account (${name})`,
		costs: `arthur meta ads cannot read all of ${name}'s ad account, or no campaign of it can start or deliver (entry 126)`,
		fix: FIX,
		async check() {
			try {
				const account = adsOf(instance, piece, name).account;
				const answer = await readAccount(instance, account, name);
				const currency = text(field(answer, "currency"));
				const { phrase, unshown } = await money(instance, account, name, answer, currency);
				const short = [
					...(paid(answer) ? [] : ["no payment method: ads would get no delivery, add one in Billing"]),
					...(phrase === "no spending limit" ? ["no spending limit: set one in Billing, Meta stops all delivery at it"] : []),
					...(unshown === undefined ? [] : [unshown]),
				];
				return short.length === 0 ? `ok (${currency}, ${phrase}, spent ${amount(field(answer, "amount_spent"), currency)}, payment method on file)` : `missing: ${short.join("; ")}`;
			} catch (error) {
				return `missing: ${(error as Error).message}`;
			}
		},
	}));
	return [...tokens, ...accounts];
}
