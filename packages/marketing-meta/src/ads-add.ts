import type { Host } from "@arthur/core/plugin";
import { adFault, NAME, pictureFault } from "./ads-brief.ts";
import { creativeForm, maker, readKept, upload, writeKept } from "./ads-campaign.ts";
import { claim } from "./ads-names.ts";
import { changeable, idOf } from "./ads-changes.ts";
import { bytesOf } from "./draft-command.ts";
import { adsView, type Instance } from "./graph-api.ts";
import { adsOf } from "./meta-ads.ts";
import type { MetaPiece } from "./meta-page.ts";
import type { Done } from "./meta-writes.ts";

// `arthur meta ads add` (spec/roadmap.md, entry 128): a new ad in an ad set of a campaign not ended, created PAUSED with
// its UTM tags, so no decision is needed: nothing of it delivers until `ads resume` (or `ads start`) on the owner's yes.
// The ad is checked as a brief's ads are, before any request; its name is held in the record before Meta is asked, and its
// ids join it once Meta made the ad. docs/commands/meta.md.

export async function addAd(host: Host, instance: Instance, piece: MetaPiece, project: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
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
	const creative = await made("adcreatives", creativeForm(piece, campaign, { name, text: said, link, ...(headline === undefined ? {} : { headline }), ...(button === undefined ? {} : { button }) }, image), `the creative ${name} of ${which}`);
	const id = await made("ads", { name, adset_id: setId, creative: JSON.stringify({ creative_id: creative }), status: "PAUSED" }, `the ad ${name} of ${which}`);
	// Over the record as it is now, so a change another command made meanwhile is kept; a path that held another picture
	// keeps its entry, which `ads show` finds the older ad's picture by.
	const now = readKept(host.folder, project, campaign) ?? kept;
	const held = now.ids.images[path] === undefined || now.ids.images[path] === image ? path : `${path}#${name}`;
	writeKept(host.folder, project, campaign, { ...now, ids: { ...now.ids, images: { ...now.ids.images, [held]: image }, creatives: { ...now.ids.creatives, [name]: creative }, ads: { ...now.ids.ads, [name]: id } } });
	const next = now.state === "started" ? `arthur meta ads resume ${campaign} ${name} starts it, on the owner's yes` : `it starts with the campaign, on the owner's yes to arthur meta ads start ${campaign}`;
	return { code: 0, lines: [`ad ${name} of campaign ${which}: created paused in ad set ${adSet} (${id}); ${next}`, `arthur meta ads show ${campaign} prints it as Meta holds it, with its preview link`] };
}
