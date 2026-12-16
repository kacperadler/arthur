import { createHash } from "node:crypto";
import { rmSync } from "node:fs";
import type { Host } from "@arthur/core/plugin";
import { create, type Kept, readKept, whereCampaign, writeKept } from "./ads-campaign.ts";
import { adsView, call, field, type Instance, send, text } from "./graph-api.ts";
import { adsOf, amount, readAccount } from "./meta-ads.ts";
import type { MetaPiece } from "./meta-page.ts";

// `arthur meta ads create|show|discard|start` (spec/roadmap.md, entry 126): show reads every object back from Meta,
// never from the brief, and prints the key, `meta ads start <project>/<campaign>` with a hash of what Meta holds;
// start refuses ad sets or ads on Meta other than the record's, sends nothing without the owner's recorded `outside`
// decision for that exact key (`decision.owner`, used once), refuses a hash that differs, and an account with neither
// a spending limit nor is_prepay_account true (AR-D803: a prepaid account counts as limited by its balance); discard
// deletes only a campaign never started.

type Done = { readonly code: number; readonly lines: readonly string[] };
type Back = { readonly campaign: unknown; readonly sets: readonly unknown[]; readonly ads: readonly { readonly ad: unknown; readonly creative: unknown }[] };

// The lines to print and the exit code; a refusal throws one line. The caller checked the verb, words and flags.
export async function campaignCommand(host: Host, instance: Instance, piece: MetaPiece, project: string, checkout: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const ads = adsOf(instance, piece, project);
	if (verb === "ads create") return { code: 0, lines: await create(host.folder, instance, piece, project, checkout, words[0] ?? "") };
	const name = words[0] ?? "";
	if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(name)) throw new Error(`${name} is not a campaign name; arthur meta ads status lists them`);
	const kept = readKept(host.folder, project, name);
	if (kept === undefined) throw new Error(`project ${project} has no campaign ${name}; arthur meta ads create <brief> makes one, arthur meta ads status lists them`);
	if (verb === "ads discard") return discard(host.folder, instance, project, name, kept);
	if (kept.state === "creating") throw new Error(`campaign ${project}/${name} is not finished creating: run arthur meta ads create ${kept.brief} again, or discard it`);
	if (verb === "ads start" && kept.state === "started") throw new Error(`campaign ${project}/${name} is started already`);
	const back = await readBack(adsView(instance), kept, project, name);
	const key = `meta ads start ${project}/${name} ${hashOfBack(back)}`;
	if (verb === "ads show") {
		const currency = text(field(await readAccount(instance, ads.account, project), "currency"));
		return { code: 0, lines: [...shown(back, kept, project, name, currency), `key: ${key}`] };
	}
	// `start` turns on the record's ad sets and ads, so those must be exactly the ones read back, shown and keyed: one
	// missing, added or repeated on Meta is refused before the decision is touched.
	const sorted = (ids: readonly unknown[]) => JSON.stringify(ids.map(String).toSorted());
	if (sorted(back.sets.map((set) => field(set, "id"))) !== sorted(Object.values(kept.ids.adSets)) || sorted(back.ads.map(({ ad }) => field(ad, "id"))) !== sorted(Object.values(kept.ids.ads)))
		throw new Error(`campaign ${project}/${name}: the ad sets and ads Meta holds are not the ones its record names; nothing sent: check them with arthur meta ads show ${name}, or discard it and create it again`);
	return start(host, instance, ads.account, project, name, kept, key, flags);
}

// `discard` deletes a campaign never started, on Meta first, then the record; it is also the way out of a record
// whose brief changed or whose creation will not be finished.
async function discard(folder: string, instance: Instance, project: string, name: string, kept: Kept): Promise<Done> {
	if (kept.state === "started") throw new Error(`campaign ${project}/${name} was started: discard deletes only a campaign never started; pausing a started one comes with roadmap entry 128`);
	if (kept.ids.campaign !== undefined) await send(adsView(instance), "DELETE", kept.ids.campaign, {}, `the campaign ${project}/${name}`, "ads_management");
	rmSync(whereCampaign(folder, project, name), { recursive: true, force: true });
	return { code: 0, lines: [`campaign ${project}/${name} discarded${kept.ids.campaign === undefined ? "" : ` and deleted on Meta (${kept.ids.campaign})`}`] };
}

const items = (answer: unknown): readonly unknown[] => (Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : []);

// Every item of a campaign's edge: Meta answers 25 a page and names a further one in `paging.next`, which is asked on
// the configured server with the page's `after` cursor, never at the next URL, which may hold the token. A cursor
// Meta repeats ends the read, so a broken answer cannot loop forever.
async function every(view: Instance, path: string, fields: string, what: string): Promise<readonly unknown[]> {
	const list: unknown[] = [];
	for (let after = ""; ; ) {
		const answer = await call(view, path, { fields, ...(after === "" ? {} : { after }) }, what, "ads_read");
		list.push(...items(answer));
		const paging = field(answer, "paging");
		const next = field(field(paging, "cursors"), "after");
		if (field(paging, "next") === undefined || typeof next !== "string" || next === after) return list;
		after = next;
	}
}

// Everything read back from Meta, never from the brief or the record: what the owner decides on is what Meta holds.
async function readBack(view: Instance, kept: Kept, project: string, name: string): Promise<Back> {
	const id = kept.ids.campaign ?? "";
	const campaign = await call(view, id, { fields: "name,objective,status,special_ad_categories,spend_cap" }, `campaign ${project}/${name}`, "ads_read");
	const sets = await every(view, `${id}/adsets`, "name,status,daily_budget,lifetime_budget,start_time,end_time,targeting,optimization_goal,billing_event,bid_strategy,dsa_payor,dsa_beneficiary", `the ad sets of ${project}/${name}`);
	const ads: { ad: unknown; creative: unknown }[] = [];
	for (const ad of await every(view, `${id}/ads`, "name,status,adset_id,creative,preview_shareable_link", `the ads of ${project}/${name}`))
		ads.push({ ad, creative: await call(view, text(field(field(ad, "creative"), "id")), { fields: "name,object_story_spec,url_tags" }, `the creative of ${text(field(ad, "name"))} in ${project}/${name}`, "ads_read") });
	return { campaign, sets, ads };
}

// The key's hash covers what Meta holds (the AR0773 plan, AR0800): the campaign's objective, special_ad_categories,
// status and spend_cap; each ad set's status, budgets, dates and targeting, the placements and optimization, and its
// dsa_payor and dsa_beneficiary; each ad's status and ad set; each creative's text, headline, link, url_tags, button
// and image hash. A change on Meta between the show and the yes makes another key, which decision.owner refuses
// before any request.
function hashOfBack({ campaign, sets, ads }: Back): string {
	const one = (item: unknown, keys: readonly string[]) => keys.map((key) => JSON.stringify(field(item, key) ?? "")).join("|");
	const lines = [
		`campaign:${one(campaign, ["objective", "special_ad_categories", "status", "spend_cap"])}`,
		...sets.map((set) => `adset:${one(set, ["name", "status", "daily_budget", "lifetime_budget", "start_time", "end_time", "targeting", "optimization_goal", "billing_event", "bid_strategy", "dsa_payor", "dsa_beneficiary"])}`).toSorted(),
		...ads.map(({ ad, creative }) => `ad:${one(ad, ["name", "status", "adset_id"])}|${one(field(field(creative, "object_story_spec"), "link_data"), ["message", "name", "link", "image_hash", "call_to_action"])}|${one(creative, ["url_tags"])}`).toSorted(),
	];
	return createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 12);
}

// What `ads show` prints, every value as Meta returned it; the doc page tells the agent to send the owner each
// picture with `arthur send --file` and each preview link beside these lines.
function shown({ campaign, sets, ads }: Back, kept: Kept, project: string, name: string, currency: string): string[] {
	const money = (item: unknown, key: string) => amount(field(item, key), currency);
	const lines = [`campaign ${project}/${name} as Meta holds it (${text(field(campaign, "id"))}): ${text(field(campaign, "status"))}, objective ${text(field(campaign, "objective"))}, special [${(field(campaign, "special_ad_categories") as string[] | undefined)?.join(", ") ?? ""}], spend_cap ${money(campaign, "spend_cap")}`];
	for (const set of sets) {
		const budget = text(field(set, "daily_budget")) === "0" ? `total ${money(set, "lifetime_budget")}` : `daily ${money(set, "daily_budget")}`;
		lines.push(`ad set ${text(field(set, "name"))}: ${text(field(set, "status"))}, ${budget}, ${text(field(set, "start_time"))} to ${text(field(set, "end_time"))}, optimize ${text(field(set, "optimization_goal"))}`);
		lines.push(`  targeting: ${JSON.stringify(field(set, "targeting")) ?? "unknown"}`);
	}
	for (const { ad, creative } of ads) {
		const data = field(field(creative, "object_story_spec"), "link_data");
		const button = field(field(data, "call_to_action"), "type");
		const picture = Object.entries(kept.ids.images).find(([, hash]) => hash === field(data, "image_hash"))?.[0];
		lines.push(`ad ${text(field(ad, "name"))}: ${text(field(ad, "status"))}${field(data, "name") === undefined ? "" : `, headline ${text(field(data, "name"))}`}${button === undefined ? "" : `, button ${text(button)}`}`);
		lines.push(`  text: ${text(field(data, "message"))}`);
		lines.push(`  link: ${text(field(data, "link"))} + ${text(field(creative, "url_tags"))}`);
		lines.push(`  picture: ${picture ?? "unknown"} (image hash ${text(field(data, "image_hash"))})`);
		lines.push(`  preview: ${text(field(ad, "preview_shareable_link"))}`);
	}
	return lines;
}

// `start`: nothing without the owner's decision for this exact key; with it, the hash was read back already, the
// decision is checked and used once, the account must still have a limit, and only then anything goes ACTIVE.
async function start(host: Host, instance: Instance, account: string, project: string, name: string, kept: Kept, key: string, flags: ReadonlyMap<string, string>): Promise<Done> {
	const id = flags.get("--decision");
	if (id === undefined)
		return { code: 1, lines: [`nothing sent: ${key} needs the owner's decision; ask him:`, `arthur decision ask --kind outside --what '${key}' --question '<what he decides>' --option '<the approval>' --project ${project}`, "then run it again with --decision <his answer's id>"] };
	const why = host.call<string>("decision.owner", { id, what: key, kind: "outside", use: `meta ads start ${project}/${name}`, project });
	if (why !== "") throw new Error(why);
	// AR-D803: an account with a spending limit, or a prepaid one limited by its balance, may start; any other is refused.
	const read = await readAccount(instance, account, project);
	if (!(Number(field(read, "spend_cap") ?? 0) > 0) && field(read, "is_prepay_account") !== true)
		throw new Error(`ad account ${account} has no spending limit and is not prepaid (is_prepay_account): set one in Billing, where Meta stops all delivery, then start again`);
	const view = adsView(instance);
	// The ads and ad sets go ACTIVE while the campaign is still paused, the campaign last: nothing delivers half set up.
	for (const [what, ids] of [["ad", kept.ids.ads], ["ad set", kept.ids.adSets]] as const) for (const [each, one] of Object.entries(ids)) await send(view, "POST", one, { status: "ACTIVE" }, `the ${what} ${each} of ${project}/${name}`, "ads_management");
	await send(view, "POST", kept.ids.campaign ?? "", { status: "ACTIVE" }, `campaign ${project}/${name}`, "ads_management");
	writeKept(host.folder, project, name, { ...kept, state: "started" });
	return { code: 0, lines: [`campaign ${project}/${name} started: its ads and ad sets went ACTIVE first, the campaign last; Meta now reviews each ad before it delivers`] };
}
