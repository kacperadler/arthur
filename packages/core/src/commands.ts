import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The command registry (spec/roadmap.md, entry 6): every command a plugin or the core registers, each with its doc page, run
// from a shell as `arthur <name>`; a phone command also answers `/name text` on a channel, without the model.

export type CommandInput = {
	readonly args: readonly string[];
	// `--project <name>`: the project the command acts on; undefined means the main one.
	readonly project: string | undefined;
};

export type Command = {
	// Lowercase letters, digits and dashes; `/Jobs` is not `jobs`. A phone command's name has no dash and at most 32 characters.
	readonly name: string;
	// What `arthur <name> --help` prints, e.g. `new URL("../docs/commands/jobs.md", import.meta.url)`; it must exist at registration. A group's page beside it, `jobs-<word>.md`, is what `arthur <name> <word> --help` prints (`groupPage`).
	readonly doc: URL;
	// Writes its own output; returns the exit code, nothing meaning 0.
	readonly run: (input: CommandInput) => number | void | Promise<number | void>;
	// `about` is the line of a channel's menu, 1 to 256 characters, not only spaces; `reply` answers the text after `/name`, empty when there is none.
	// Both limits are Telegram's for its command menu, so every phone command can be listed there.
	readonly phone?: { readonly about: string; readonly reply: (text: string, from: PhoneFrom) => string | Promise<string> };
	// `true`: it runs inside a job too (inside-job.ts); absent, the CLI refuses it there before it runs (`arthur help --help`).
	readonly inJob?: true;
	// How many of its leading words its `command-ran` keeps, the rest left out of every log (a value typed where a name goes); absent, all.
	readonly loggedWords?: number;
};

// Where `/name text` came from: the channel (its plugin's name), the place the message names (a topic, a channel id) and the named instance (a bot); the reply goes back there.
// `project`: the project whose agent's chat that place is, set by the host from orchestration's `chat.project`; none in any other place.
export type PhoneFrom = { readonly channel?: string; readonly place?: string; readonly instance?: string; readonly project?: string };

// What a plugin sees as `host.commands`.
export type Commands = {
	register(command: Command): void;
	// A channel's `/name text`: the phone command's reply, or one line naming the unknown command or the error.
	route(text: string, from?: PhoneFrom): Promise<string>;
	// The phone commands, by name, for a channel's menu.
	phone(): { readonly name: string; readonly about: string }[];
	// Every registered command, the core's and each plugin's, by name, with its doc page (what `arthur <name> --help` prints).
	docs(): { readonly name: string; readonly doc: URL }[];
};

export type CommandRegistry = Omit<Commands, "register"> & {
	register(owner: string, command: Command): void;
	find(name: string): Command | undefined;
	// Every name, sorted.
	names(): string[];
};

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const PHONE_NAME = /^[a-z][a-z0-9]{0,31}$/;

// The page `arthur <name> <word> --help` prints: `<doc>-<word>.md` beside the doc when `word` is lowercase letters, digits and dashes and that file exists (a group's page), else the doc.
export const groupPage = (doc: URL, word = ""): URL => (/^[a-z][a-z0-9-]*$/.test(word) ? [new URL(doc.href.replace(/\.md$/, `-${word}.md`))].find((page) => existsSync(page)) : undefined) ?? doc;

// `owner` is the plugin that registers, or `core`; a refusal names it.
export function commandRegistry(): CommandRegistry {
	const commands = new Map<string, { readonly owner: string; readonly command: Command }>();
	const sorted = () => [...commands.values()].map((entry) => entry.command).sort((a, b) => (a.name < b.name ? -1 : 1));
	const phone = () => sorted().flatMap(({ name, phone }) => (phone ? [{ name, about: phone.about }] : []));
	return {
		register(owner: string, command: Command) {
			const { name, doc, loggedWords: words = 0 } = command;
			if (typeof name !== "string" || !NAME.test(name)) throw new Error(`command ${JSON.stringify(name)}: expected a name of lowercase letters, digits and dashes`);
			const first = commands.get(name);
			if (first) throw new Error(`command ${name}: registered by ${first.owner} and by ${owner}; a command belongs to one plugin`);
			if (!(doc instanceof URL) || doc.protocol !== "file:") throw new Error(`command ${name}: no doc file; register it with doc: new URL("../docs/commands/${name}.md", import.meta.url)`);
			if (!existsSync(doc)) throw new Error(`command ${name}: its doc file ${fileURLToPath(doc)} does not exist`);
			if (command.inJob !== undefined && command.inJob !== true) throw new Error(`command ${name}: inJob is true or absent; got ${JSON.stringify(command.inJob)}`);
			if (!Number.isInteger(words) || words < 0) throw new Error(`command ${name}: loggedWords is 0 or more words, or absent; got ${JSON.stringify(words)}`);
			if (command.phone) {
				if (!PHONE_NAME.test(name)) throw new Error(`command ${name}: a phone command's name has no dash and at most 32 characters, as a channel's menu needs`);
				const { about } = command.phone;
				if (typeof about !== "string" || about.trim() === "" || about.length > 256)
					throw new Error(`command ${name}: a phone command's about has 1 to 256 characters, not only spaces; got ${typeof about === "string" ? about.length : "none"}`);
			}
			commands.set(name, { owner, command });
		},
		find: (name) => commands.get(name)?.command,
		names: () => sorted().map((command) => command.name),
		phone,
		docs: () => sorted().map(({ name, doc }) => ({ name, doc })),
		async route(text, from = {}) {
			const [, word = "", rest = ""] = /^(\S*)\s*([\s\S]*)$/.exec(text.trim()) ?? [];
			const command = word.startsWith("/") ? commands.get(word.slice(1))?.command : undefined;
			if (!command?.phone) {
				const known = phone().map((entry) => `/${entry.name}`);
				return `unknown command ${word}; ${known.length > 0 ? `phone commands: ${known.join(", ")}` : "no phone commands"}`;
			}
			try {
				return await command.phone.reply(rest, from);
			} catch (error) {
				return `${word} failed: ${(error instanceof Error ? error.message : String(error)).split("\n")[0]}`;
			}
		},
	};
}
