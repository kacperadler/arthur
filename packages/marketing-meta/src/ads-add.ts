import type { Host } from "@arthur/core/plugin";
import { adFault, type BriefAd, NAME, pictureFault } from "./ads-brief.ts";
import { creativeForm, type Kept, maker, readKept, tags, upload, writeKept } from "./ads-campaign.ts";
import { claim } from "./ads-names.ts";
import { changeable, idOf } from "./ads-changes.ts";
import { CREATIVE_FIELDS, every } from "./ads-commands.ts";
import { holding } from "./ads-lock.ts";
import { bytesOf } from "./draft-command.ts";
import { adsView, call, field, type Instance, mask, text } from "./graph-api.ts";
import { adsOf } from "./meta-ads.ts";
import type { MetaPiece } from "./meta-page.ts";
import type { Done } from "./meta-writes.ts";

// `arthur meta ads add` (spec/roadmap.md, entry 128): a new ad in an ad set of a campaign not ended, created PAUSED with
// its UTM tags, so no decision is needed: nothing of it delivers until `ads resume` (or `ads start`) on the owner's yes.
// The ad is checked as a brief's ads are, before any request; its name is held in the record before Meta is asked, and its
// ids join it once Meta made the ad. An ad an earlier run made and Meta never answered is taken up, not made twice
// (AR0860). It holds the campaign's lock for its whole run (AR0885). docs/commands/meta.md.

export async function addAd(host: Host, instance: Instance, piece: MetaPiece, project: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	return holding(host.folder, project, words[0] ?? "", () => add(host, instance, piece, project, words, flags));
}

async function add(host: Host, instance: Instance, piece: MetaPiece, project: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const ads = adsOf(instance, piece, project);
	const [campaign = "", adSet = ""] = words;
	const which = `${project}/${campaign}`;
	const kept = changeable(host.folder, project, campaign, ["paused", "started"]);
	const setId = idOf(kept.ids.adSets, adSet, "ad set", project, campaign);
	const [name = "", textFile = "", path = "", link = ""] = ["--name", "--text-file", "--picture", "--link"].map((flag) => flags.get(flag));
	const [headline, button] = [flags.get("--headline"), flags.get("--button")];
	if (!NAME.test(name)) throw new Error(`--name ${name} is not a name: lowercase letters, digits and dashes, from a letter or digit, at most 40`);
	if (Object.hasOwn(kept.ids.ads, name)) throw new Error(`campaign ${which} has an ad ${name} already: give the new one its own name`);
	const said = bytesOf("--text-file", textFile).toString("utf8");
	if (said.trim() === "") throw new Error(`--text-file ${textFile}: the ad's text is empty`);
	const fault = adFault(headline, link, button);
	if (fault !== undefined) throw new Error(`--${fault}`);
	const picture = bytesOf("--picture", path);
	const wrong = pictureFault(picture);
	if (wrong !== undefined) throw new Error(`--picture ${path} ${wrong}`);
	const view = adsView(instance);
	const made = maker(view, ads.account);
	// Held before Meta is asked: refused when another campaign has it, and kept whatever Meta answers.
	claim(host.folder, project, campaign, { ...kept, names: [...new Set([...(kept.names ?? []), name])] }, [name]);
	const image = await upload(view, ads.account, picture, `the picture ${path} of ${which}`);
	const wanted = { name, text: said, link, ...(headline === undefined ? {} : { headline }), ...(button === undefined ? {} : { button }) };
	const left = await leftOver(view, kept, which, setId, image, wanted, tags(campaign, name));
	const creative = left?.creative ?? (await made("adcreatives", creativeForm(piece, campaign, wanted, image), `the creative ${name} of ${which}`));
	const id = left?.id ?? (await made("ads", { name, adset_id: setId, creative: JSON.stringify({ creative_id: creative }), status: "PAUSED" }, `the ad ${name} of ${which}`));
	// Over the record as it is now, so a change another command made meanwhile is kept; a path that held another picture
	// keeps its entry, which `ads show` finds the older ad's picture by.
	const now = readKept(host.folder, project, campaign) ?? kept;
	const held = now.ids.images[path] === undefined || now.ids.images[path] === image ? path : `${path}#${name}`;
	writeKept(host.folder, project, campaign, { ...now, ids: { ...now.ids, images: { ...now.ids.images, [held]: image }, creatives: { ...now.ids.creatives, [name]: creative }, ads: { ...now.ids.ads, [name]: id } } });
	const next = now.state === "started" ? `arthur meta ads resume ${campaign} ${name} starts it, on the owner's yes` : `it starts with the campaign, on the owner's yes to arthur meta ads start ${campaign}`;
	const how = left === undefined ? `created paused in ad set ${adSet}` : `an earlier run made it, paused in ad set ${adSet}, and it is in the record now`;
	return { code: 0, lines: [`ad ${name} of campaign ${which}: ${how} (${id}); ${next}`, `arthur meta ads show ${campaign} prints it as Meta holds it, with its preview link`] };
}

// The ad of this name Meta holds in the campaign and the record lacks, which an unanswered create leaves: its ids once it
// is PAUSED and shows what would be made now, undefined when there is none; any other is refused.
async function leftOver(view: Instance, kept: Kept, which: string, setId: string, image: string, ad: Omit<BriefAd, "adSet" | "picture">, urlTags: string): Promise<{ readonly id: string; readonly creative: string } | undefined> {
	const recorded = Object.values(kept.ids.ads);
	const held = await every(view, `${kept.ids.campaign}/ads`, { fields: "name,status,adset_id,creative" }, `the ads of ${which}`, recorded.length);
	const [found, ...more] = held.filter((each) => field(each, "name") === ad.name && !recorded.includes(String(field(each, "id"))));
	if (found === undefined) return undefined;
	const refuse = (what: string, why: string) => new Error(`Meta holds ${what} of campaign ${which} that its record lacks${why}; delete in Ads Manager and run this again, or give the new one another name`);
	if (more.length > 0) throw refuse(`${more.length + 1} ads ${ad.name}`, "");
	if (field(found, "status") !== "PAUSED") throw refuse(`an ad ${ad.name}`, `, ${mask(view.hide, text(field(found, "status")))} and not PAUSED`);
	const creative = text(field(field(found, "creative"), "id"));
	const read = await call(view, creative, { fields: CREATIVE_FIELDS }, `the creative of ${ad.name} in ${which}`, "ads_read");
	const data = field(field(read, "object_story_spec"), "link_data");
	const differs = [
		["ad set", field(found, "adset_id"), setId],
		["text", String(field(data, "message") ?? "").trim(), ad.text.trim()],
		["headline", field(data, "name") ?? "", ad.headline ?? ""],
		["link", field(data, "link"), ad.link],
		["button", field(field(data, "call_to_action"), "type") ?? "", ad.button ?? ""],
		["picture", field(data, "image_hash"), image],
		["url_tags", field(read, "url_tags"), urlTags],
	].flatMap(([what, shows, wants]) => (shows === wants ? [] : [what]));
	if (differs.length > 0) throw refuse(`an ad ${ad.name}`, `, with another ${differs.join(", ")} than this command gives`);
	return { id: String(field(found, "id")), creative };
}
