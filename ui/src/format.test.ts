import { expect, test } from "vitest";

import { percent, size, timeLeft } from "./format.ts";
import type { Torrent } from "./types.ts";

const torrent = (over: Partial<Torrent>): Torrent => ({
  name: "a",
  hash: "0",
  state: "downloading",
  error: "",
  total: 1000,
  left: 0,
  downloaded: 0,
  uploaded: 0,
  down_rate: 0,
  up_rate: 0,
  peers: 1,
  known_peers: 1,
  tracker: "none",
  ...over,
});

test("sizes keep three digits at most, and change unit in time", () => {
  expect([0, 999, 1000, 1_234_567, 99_940_000, 150_000_000, 2.5e15].map(size)).toEqual([
    "0 B",
    "999 B",
    "1 kB",
    "1.2 MB",
    "99.9 MB",
    "150 MB",
    "2500 TB",
  ]);
});

test("nothing says 100% until it's whole", () => {
  expect(percent(torrent({ total: 1_000_000, left: 1 }))).toBe(99.9);
  expect(percent(torrent({ total: 1_000_000, left: 0 }))).toBe(100);
  expect(percent(torrent({ total: 0 }))).toBe(0);
});

test("time left only shows while something comes in", () => {
  expect(timeLeft(torrent({ left: 600, down_rate: 10 }))).toBe("60 s left");
  expect(timeLeft(torrent({ left: 72_000, down_rate: 10 }))).toBe("2 h left");
  expect(timeLeft(torrent({ left: 600 }))).toBe("");
  expect(timeLeft(torrent({ left: 600, down_rate: 10, state: "paused" }))).toBe("");
});
