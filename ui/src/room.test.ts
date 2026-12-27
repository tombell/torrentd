import { expect, test } from "vitest";

import { warningOf } from "./room.ts";

const room = { drive: "there" as const, free: 50e9 };

test("warns when a torrent won't fit, alone or with what others still need", () => {
  expect(warningOf(room, 30e9, 20e9)).toBe("");
  expect(warningOf(room, 0, 80e9)).toBe("");
  expect(warningOf(room, 80e9, 20e9)).toBe(
    "This may not fit. It needs 80.0 GB, but only 50.0 GB is free.",
  );
  expect(warningOf(room, 40e9, 20e9)).toBe(
    "This may not fit. It needs 40.0 GB and other torrents still need 20.0 GB, but only 50.0 GB is free.",
  );
});

test("a missing drive is told whatever the size, and an unknown one never", () => {
  expect(warningOf({ drive: "gone", free: 0 }, 0, 0)).toContain("isn't connected");
  expect(warningOf({ drive: "unknown", free: 0 }, 1e12, 0)).toBe("");
});
