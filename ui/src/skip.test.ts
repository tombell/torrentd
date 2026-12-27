import { expect, test } from "vitest";

import { rangesOf } from "./skip.ts";

test("skipped files are sent in order, with runs shortened", () => {
  expect(rangesOf(new Set())).toBe("");
  expect(rangesOf(new Set([10, 2, 9, 0, 3, 4, 11]))).toBe("0,2-4,9-11");
});
