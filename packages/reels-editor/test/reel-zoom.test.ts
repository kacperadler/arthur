import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { temporaryFolder } from "@arthur/core/testing";
import { captions } from "../src/reel-captions.ts";
import { cuts, film } from "../src/reel-ffmpeg.ts";

// AR0828: a picture's slow zoom glides. The film's own graph, by the real ffmpeg, zooms a picture white right of x=140 and below
// y=560, 400 px from the centre (540, 960) both ways, black elsewhere. In each frame's top-left quarter, the white of the row
// and of the column next to the centre gives each edge's distance from it to a fraction of a pixel.
const ffmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

test("a picture's zoom glides: each edge moves one way only, each step within 0.5 px of the one before, to 110 % at the end", { skip: !ffmpeg && "no ffmpeg on PATH" }, () => {
	const folder = temporaryFolder();
	const [black, white] = [Buffer.alloc(1080, 0), Buffer.alloc(1080, 0).fill(255, 140)];
	const rows = Array.from({ length: 1920 }, (_, y) => (y < 560 ? black : white));
	writeFileSync(join(folder, "edge.pgm"), Buffer.concat([Buffer.from("P5 1080 1920 255\n"), ...rows]));
	writeFileSync(join(folder, "captions.ass"), captions([], [], "#FFCC00", "Montserrat", false));
	const { inputs, graph } = film(folder, cuts([{ picture: "edge.pgm", seconds: 2 }], 2), join(folder, "captions.ass"));
	const argv = ["-nostdin", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", `${graph};[film]format=gray,crop=540:960:0:0[quarter]`, "-map", "[quarter]", "-f", "rawvideo", "-"];
	const ran = spawnSync("ffmpeg", argv, { maxBuffer: 1 << 26 });
	assert.equal(ran.status, 0, ran.stderr?.toString());
	const size = 540 * 960;
	const frames = Array.from({ length: ran.stdout.length / size }, (_, n) => ran.stdout.subarray(n * size, (n + 1) * size));
	assert.equal(frames.length, 60);
	for (const [axis, line] of [
		["x", (pixels: Buffer) => pixels.subarray(959 * 540)],
		["y", (pixels: Buffer) => Buffer.from(Array.from({ length: 960 }, (_, y) => pixels[y * 540 + 539] ?? 0))],
	] as const) {
		const distances = frames.map((pixels) => line(pixels).reduce((sum, value) => sum + ((value - (pixels[0] ?? 0)) / ((pixels.at(-1) ?? 0) - (pixels[0] ?? 0))), 0));
		const steps = distances.slice(1).map((distance, n) => distance - (distances[n] ?? 0));
		const shown = `${axis}: distances ${distances.map((distance) => distance.toFixed(2)).join(" ")}`;
		assert.deepEqual(steps.flatMap((step, n) => (step > 0 ? [] : [n])), [], `moves one way only: ${shown}`);
		assert.deepEqual(steps.flatMap((step, n) => (n > 0 && Math.abs(step - (steps[n - 1] ?? 0)) > 0.5 ? [n] : [])), [], `each step within 0.5 px of the one before: ${shown}`);
		// Frame n zooms by 1 + 0.1 * (n + 1)/60, 110 % at the last: the edge lands 400 * zoom px from the centre.
		assert.deepEqual(distances.flatMap((distance, n) => (Math.abs(distance - 400 * (1 + (0.1 * (n + 1)) / 60)) > 0.5 ? [n] : [])), [], shown);
	}
});
