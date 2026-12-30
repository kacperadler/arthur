import { createHash } from "node:crypto";
import { rmSync } from "node:fs";
import type { Host } from "@arthur/core/plugin";
import { readBrief } from "./ads-brief.ts";
import { create, type Kept, lost, readKept, setState, whereCampaign, writeKept } from "./ads-campaign.ts";
import { checkName, holding } from "./ads-lock.ts";
import { adsView, call, field, type Instance, send, text } from "./graph-api.ts";
import { adsOf, amount, readAccount } from "./meta-ads.ts";
import type { MetaPiece } from "./meta-page.ts";
import { type Done, gate } from "./meta-writes.ts";

// `arthur meta ads create|show|discard|start` (spec/roadmap.md, entry 126): show reads every object back from Meta and
// prints the key, `meta ads start <project>/<campaign>` with a hash of what Meta holds; start refuses ad sets or ads
// other than the record's and an account with neither a spending limit nor is_prepay_account true (AR-D803: a prepaid
// account counts as limited by its balance), and sends nothing without the owner's `outside` decision for that exact key
// (`decision.owner`, used once); it writes no ad set or ad an earlier start sent ACTIVE (none of a campaign started
// before), and says which of those stay paused (AR0860, AR0864, AR0872); discard deletes only a campaign never started.
// create and discard hold the campaign's lock (ads-lock.ts). ads-changes.ts (entry 128) keys its changes on the same lines.

type Back = { readonly campaign: unknown; readonly sets: readonly unknown[]; readonly ads: readonly { readonly ad: unknown; readonly creative: unknown }[] };

// The lines to print and the exit code; a refusal throws one line. The caller checked the verb, words and flags.
export async function campaignCommand(host: Host, instance: Instance, piece: MetaPiece, project: string, checkout: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const ads = adsOf(instance, piece, project);
	if (verb === "ads create") {
		const [path, brief] = [words[0] ?? "", readBrief(checkout, words[0] ?? "")];
		return holding(host.folder, project, brief.name, async () => ({ code: 0, lines: await create(host.folder, instance, piece, project, path, brief) }));
	}
	const name = words[0] ?? "";
	if (verb === "ads discard") return holding(host.folder, project, name, () => discard(host.folder, instance, project, name, keptCampaign(host.folder, project, name)));
	const kept = keptCampaign(host.folder, project, name);
	if (kept.state === "creating") throw new Error(unfinished(kept, project, name));
	if (verb === "ads start" && kept.state === "ended") throw new Error(`campaign ${project}/${name} is ended: it is never started again; a new campaign needs a new name`);
	const back = await readBack(adsView(instance), kept, project, name);
	// A record says `started` once the campaign's ACTIVE was sent; one Meta does not show ACTIVE may be started again, on a new yes.
	const running = kept.state === "started" && field(back.campaign, "status") === "ACTIVE";
	if (verb === "ads start" && running) throw new Error(`campaign ${project}/${name} is started already`);
	const key = `meta ads start ${project}/${name} ${hashOfBack(back)}`;
	// The ids no `start` writes again: every ad set and ad of a campaign started before, else those a start sent ACTIVE
	// (`sent`). One of these that Meta does not show ACTIVE was turned off since (`ads pause`, Ads Manager) or added and never
	// resumed: it is left so, and said to stay paused.
	const done = kept.state === "started" ? [...Object.values(kept.ids.adSets), ...Object.values(kept.ids.ads)] : (kept.sent ?? []);
	const offSets = notActive("ad set", kept.ids.adSets, done, back.sets);
	const offAds = notActive("ad", kept.ids.ads, done, back.ads.map(({ ad }) => ad));
	if (verb === "ads show") {
		const currency = text(field(await readAccount(instance, ads.account, project), "currency"));
		const notes = [
			...(offSets ? [`${offSets.line}: ads start does not turn ${offSets.it} on; turn ${offSets.it} on in Ads Manager, Arthur has no command for it`] : []),
			...(offAds ? [`${offAds.line}: ads start does not turn ${offAds.it} on`] : []),
		];
		const ask = running || kept.state === "ended" ? [] : [...notes, `key: ${key}`];
		return { code: 0, lines: [...shown(back, kept, project, name, currency), ...ask] };
	}
	// `start` turns on the record's ad sets and ads: exactly those must be the ones read back, shown and keyed.
	const read = [...back.sets, ...back.ads.map(({ ad }) => ad)].map((each) => String(field(each, "id"))).toSorted();
	if (JSON.stringify(read) !== JSON.stringify([...Object.values(kept.ids.adSets), ...Object.values(kept.ids.ads)].toSorted()))
		throw new Error(`campaign ${project}/${name}: Meta holds other ad sets or ads than its record; arthur meta ads show ${name} prints them, or discard it`);
	return start(host, instance, ads.account, project, name, kept, key, flags, done, offSets, offAds);
}

// The record's names of the `sent` ids whose object in `held` Meta does not show ACTIVE; undefined when there is none.
type Off = { readonly line: string; readonly it: "it" | "them" } | undefined;
function notActive(word: "ad set" | "ad", ids: Readonly<Record<string, string>>, sent: readonly string[], held: readonly unknown[]): Off {
	const names = Object.entries(ids).filter(([, id]) => sent.includes(id) && held.some((each) => field(each, "id") === id && field(each, "status") !== "ACTIVE")).map(([name]) => name);
	if (names.length === 0) return undefined;
	const one = names.length === 1;
	return { line: `${word}${one ? "" : "s"} ${names.join(", ")} stay${one ? "s" : ""} paused`, it: one ? "it" : "them" };
}

// The record of the campaign the owner or an agent named, or one line saying what to run instead.
export function keptCampaign(folder: string, project: string, name: string): Kept {
	checkName(name);
	const kept = readKept(folder, project, name);
	if (kept === undefined) throw new Error(`project ${project} has no campaign ${name}; arthur meta ads create <brief> makes one, arthur meta ads status lists them`);
	return kept;
}

export const unfinished = (kept: Kept, project: string, name: string): string => (kept.asked === undefined ? `campaign ${project}/${name} is not finished creating: run arthur meta ads create ${kept.brief} again, or discard it` : lost(kept, project, name));

// `discard` deletes a campaign never started, on Meta first, then the record; it is also the way out of a record
// whose brief changed or whose creation will not be finished.
async function discard(folder: string, instance: Instance, project: string, name: string, kept: Kept): Promise<Done> {
	if (kept.state === "started" || kept.state === "ended") throw new Error(`campaign ${project}/${name} was started: discard deletes only a campaign never started${kept.state === "started" ? `; arthur meta ads end ${name} pauses it for good` : ""}`);
	if (kept.ids.campaign !== undefined) await send(adsView(instance), "DELETE", kept.ids.campaign, {}, `the campaign ${project}/${name}`, "ads_management");
	rmSync(whereCampaign(folder, project, name), { recursive: true, force: true });
	const stray = kept.asked === undefined ? "" : `; its creation got no answer from Meta: delete the campaign ${name} in Ads Manager if it is there`;
	return { code: 0, lines: [`campaign ${project}/${name} discarded${kept.ids.campaign === undefined ? stray : ` and deleted on Meta (${kept.ids.campaign})`}`] };
}

// Every item of a campaign's edge, a page at a time: `paging.next` is asked on the configured server by its `after` cursor, never at its URL (it may hold the token).
// The caller's `most` items fill `most + 1` pages at most (the last may come empty): a page past those is refused, so the read always ends.
export async function every(view: Instance, path: string, query: Readonly<Record<string, string>>, what: string, most: number): Promise<readonly unknown[]> {
	const list: unknown[] = [];
	for (let page = 0, after = ""; page <= most; page++) {
		const answer = await call(view, path, { ...query, ...(after === "" ? {} : { after }) }, what, "ads_read");
		list.push(...(Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : []));
		const next = field(field(field(answer, "paging"), "cursors"), "after");
		if (field(field(answer, "paging"), "next") === undefined || typeof next !== "string") return list;
		after = next;
	}
	throw new Error(`${what}: Meta named a page past ${most + 1}, more than ${most} items can fill; nothing is shown or sent`);
}

// What a key hashes of each object, as Meta holds it, and what each is read with.
export const CAMPAIGN_FIELDS = "name,objective,status,special_ad_categories,spend_cap";
export const SET_FIELDS = "name,status,daily_budget,lifetime_budget,start_time,end_time,targeting,optimization_goal,billing_event,bid_strategy,dsa_payor,dsa_beneficiary";
export const CREATIVE_FIELDS = "name,object_story_spec,url_tags";
const one = (item: unknown, keys: readonly string[]) => keys.map((key) => JSON.stringify(field(item, key) ?? "")).join("|");
export const campaignLine = (campaign: unknown): string => `campaign:${one(campaign, ["objective", "special_ad_categories", "status", "spend_cap"])}`;
export const setLine = (set: unknown): string => `adset:${one(set, SET_FIELDS.split(","))}`;
export const adLine = (ad: unknown, creative: unknown): string =>
	`ad:${one(ad, ["name", "status", "adset_id"])}|${one(field(field(creative, "object_story_spec"), "link_data"), ["message", "name", "link", "image_hash", "call_to_action"])}|${one(creative, ["url_tags"])}`;
export const digest = (lines: readonly string[]): string => createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 12);

// Everything read back from Meta, never from the brief or the record: what the owner decides on is what Meta holds.
async function readBack(view: Instance, kept: Kept, project: string, name: string): Promise<Back> {
	const id = kept.ids.campaign ?? "";
	const campaign = await call(view, id, { fields: CAMPAIGN_FIELDS }, `campaign ${project}/${name}`, "ads_read");
	const sets = await every(view, `${id}/adsets`, { fields: SET_FIELDS }, `the ad sets of ${project}/${name}`, Object.keys(kept.ids.adSets).length);
	const ads: { ad: unknown; creative: unknown }[] = [];
	for (const ad of await every(view, `${id}/ads`, { fields: "name,status,adset_id,creative,preview_shareable_link" }, `the ads of ${project}/${name}`, Object.keys(kept.ids.ads).length))
		ads.push({ ad, creative: await call(view, text(field(field(ad, "creative"), "id")), { fields: CREATIVE_FIELDS }, `the creative of ${text(field(ad, "name"))} in ${project}/${name}`, "ads_read") });
	return { campaign, sets, ads };
}

// The key's hash covers what Meta holds (the AR0773 plan, AR0800): the campaign's objective, special_ad_categories, status and
// spend_cap; every ad set field read back but its id; each ad's name, status and ad set; each creative's text, headline, link,
// url_tags, button and image hash. A change on Meta between the show and the yes makes another key, which decision.owner refuses.
function hashOfBack({ campaign, sets, ads }: Back): string {
	return digest([campaignLine(campaign), ...sets.map(setLine).toSorted(), ...ads.map(({ ad, creative }) => adLine(ad, creative)).toSorted()]);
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

// `start`: an account without a limit is refused before the owner is asked or his yes is used (AR0864); then nothing
// without his decision for this exact key, the hash read back already, checked and used once, and only then anything goes
// ACTIVE.
async function start(host: Host, instance: Instance, account: string, project: string, name: string, kept: Kept, key: string, flags: ReadonlyMap<string, string>, done: readonly string[], offSets: Off, offAds: Off): Promise<Done> {
	// AR-D803: an account with a spending limit, or a prepaid one limited by its balance, may start; any other is refused.
	const read = await readAccount(instance, account, project);
	if (!(Number(field(read, "spend_cap") ?? 0) > 0) && field(read, "is_prepay_account") !== true)
		throw new Error(`ad account ${account} has no spending limit and is not prepaid (is_prepay_account): set one in Billing, where Meta stops all delivery, then start again`);
	// No apostrophe here: the note goes inside the ask line's single-quoted question.
	const note = [...(offSets ? [`${offSets.line}, to be turned on in Ads Manager`] : []), ...(offAds ? [offAds.line] : [])].join("; ");
	const refused = gate(host, flags, project, key, `meta ads start ${project}/${name}`, note);
	if (refused !== undefined) return refused;
	const view = adsView(instance);
	// The ads and ad sets no earlier start sent ACTIVE go ACTIVE while the campaign is still paused, the campaign last, so
	// nothing delivers half set up. Those sent (every one, of a campaign started before) stay as the owner left them, a paused
	// one paused (AR0860, AR0864, AR0872): none is written, so a pause made meanwhile is not undone either.
	const unsent = ([["ad", kept.ids.ads], ["ad set", kept.ids.adSets]] as const).flatMap(([what, ids]) => Object.entries(ids).filter(([, one]) => !done.includes(one)).map(([each, one]) => ({ what, each, one })));
	// Changed in the record as it is now, so what another command wrote meanwhile is kept.
	const mark = (change: (sent: readonly string[]) => readonly string[]) => {
		const now = readKept(host.folder, project, name) ?? kept;
		writeKept(host.folder, project, name, { ...now, sent: change(now.sent ?? []) });
	};
	for (const { what, each, one } of unsent) {
		// Recorded before its POST, so an answer that never came counts as sent; one Meta refused turned nothing on.
		mark((sent) => [...sent, one]);
		await send(view, "POST", one, { status: "ACTIVE" }, `the ${what} ${each} of ${project}/${name}`, "ads_management").catch((error: Error) => {
			if (error.cause !== "unanswered") mark((sent) => sent.toSpliced(sent.lastIndexOf(one), 1));
			throw error;
		});
	}
	// Recorded `started` before the campaign goes ACTIVE: a POST Meta never answered may have gone through, and the money
	// watch reads started campaigns; one Meta refused leaves the record as it was.
	setState(host.folder, project, name, kept, "started");
	await send(view, "POST", kept.ids.campaign ?? "", { status: "ACTIVE" }, `campaign ${project}/${name}`, "ads_management").catch((error: Error) => {
		if (error.cause !== "unanswered") setState(host.folder, project, name, kept, kept.state);
		throw error;
	});
	const partly = "the ads and ad sets no earlier start had sent ACTIVE went ACTIVE first, the campaign last, each other one left as it was";
	const turned = unsent.length === 0 ? "only the campaign went ACTIVE, each ad set and ad left as it was" : done.length === 0 ? "its ads and ad sets went ACTIVE first, the campaign last" : partly;
	const paused = [
		...(offSets ? [`${offSets.line}: turn ${offSets.it} on in Ads Manager, Arthur has no command for it`] : []),
		...(offAds ? [`${offAds.line}: arthur meta ads resume ${name} <ad> starts one, on the owner's yes`] : []),
	];
	return { code: 0, lines: [`campaign ${project}/${name} started: ${turned}; Meta now reviews each ad before it delivers`, ...paused] };
}
