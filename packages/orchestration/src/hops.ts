import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Message } from "./inbox.ts";

// How far a talk between agents went (spec/roadmap.md, entry 118): each tell carries its chain, the sessions whose tells led to
// it, oldest first, its length the hop. The inbox extension keeps the chain of each turn it hands messages to in
// `<session folder>/inbox/chain`, which the session's next tells go on from, one a background command sends after the turn too:
// docs/commands/agent.md, "The hop limit".

export const HOPS = 4;

const fileOf = (folder: string) => join(folder, "inbox", "chain");

// Keeps the chain of a turn of `messages`: none with a message of the owner's or of Arthur's (no `from`), else its tells' longest.
export function keepChain(folder: string, messages: readonly Message[]): void {
	const chains = messages.map(({ from = "", chain = [from] }) => chain);
	const longest = messages.some(({ from }) => from === undefined) ? [] : chains.reduce<readonly string[]>((most, chain) => (chain.length > most.length ? chain : most), []);
	mkdirSync(join(folder, "inbox"), { recursive: true });
	writeFileSync(`${fileOf(folder)}.new`, JSON.stringify(longest));
	renameSync(`${fileOf(folder)}.new`, fileOf(folder));
}

export const keptChain = (folder: string): readonly string[] => (existsSync(fileOf(folder)) ? (JSON.parse(readFileSync(fileOf(folder), "utf8")) as string[]) : []);
