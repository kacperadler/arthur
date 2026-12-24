import { setTimeout as sleep } from "node:timers/promises";

// The one wait of every test (AR0578; a test's own is refused): checks `predicate` every 20 ms until it gives a value other than `undefined` and
// `false`, and returns it; past `deadlineMs` (default 20 s) it throws, naming `what`. Both times are real under `t.mock.timers` too (AR0861).
export async function until<T>(what: string, predicate: () => T | undefined | false, { deadlineMs = 20_000 }: { readonly deadlineMs?: number } = {}): Promise<T> {
	for (const end = performance.now() + deadlineMs; ; await sleep(20)) {
		const value = predicate();
		if (value !== undefined && value !== false) return value;
		if (performance.now() > end) throw new Error(`waited ${deadlineMs / 1000} s for ${what}`);
	}
}
