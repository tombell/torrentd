import { expect, test } from "vitest";

import { niceTop, readings } from "./speed.ts";

test("the scale ends at a round number that holds everything", () => {
  expect([0, 10_000, 10_001, 4_100_000, 9_999_999, 10_000_000].map(niceTop)).toEqual([
    10_000, 10_000, 20_000, 5_000_000, 10_000_000, 10_000_000,
  ]);
});

test("the newest reading is always at the right", () => {
  expect(readings([1, 2], [3, 4], 120).map((r) => r.slot)).toEqual([118, 119]);
});
