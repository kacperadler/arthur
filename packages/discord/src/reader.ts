import type { Bot } from "./rest.ts";

// Which bot reads a channel (spec/roadmap.md, entry 89; AR0905), so a message several bots see is heard once, by the right
// agent: the main channel is the coordinator's bot's, a channel an agent's chat names is that chat's bot's (the first chat's, when
// two name it), any other the coordinator's bot's, and so is one its chat's bot cannot see. On a server the main bot is not on,
// the first bot of that server stands for it: packages/discord/docs/discord.md, "Several bots in one server".

// An agent's chat, as orchestration's `orchestration.chats` lists it.
export type Chat = { readonly project: string; readonly plugin: string; readonly instance?: string; readonly place: string };
export type From = { readonly channel: "discord"; readonly place?: string; readonly instance?: string };
// `reads` is the bot that reads a channel `bot` sees; `from` what a message `bot` read there carries, a place unless it is its main
// channel and no chat names it; `asked` what a phone command there carries: that of the channel's own agent, whichever bot heard it.
export type Readers = { reads(bot: Bot, channel: string): Bot; from(bot: Bot, channel: string): From; asked(bot: Bot, channel: string): From };

// `sees`: whether a bot sees a channel, undefined until its gateway named them: its channel is still its own then.
export function readers(bots: readonly Bot[], main: Bot, chats: () => readonly Chat[], sees: (bot: Bot, channel: string) => boolean | undefined): Readers {
	const agents = (channel: string) => chats().filter(({ plugin, place }) => plugin === "discord" && place === channel).map(({ instance }) => bots.find(({ name }) => name === instance) ?? main);
	const pick = (bot: Bot, channel: string, own: readonly Bot[]) => {
		const first = [main, ...bots].find(({ guild }) => guild === bot.guild) as Bot;
		return channel === first.channel ? first : (own[0] ?? first);
	};
	const from = (bot: Bot, channel: string): From => {
		const place = channel === bot.channel && agents(channel).length === 0 ? {} : { place: channel };
		return { channel: "discord", ...place, ...(bot.name === undefined ? {} : { instance: bot.name }) };
	};
	return {
		reads: (bot, channel) => pick(bot, channel, agents(channel).filter((each) => sees(each, channel) !== false)),
		from,
		asked: (bot, channel) => from(pick(bot, channel, agents(channel)), channel),
	};
}
