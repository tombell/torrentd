import { expect, test } from "vitest";

import { arrange, countGroups } from "./arrange.ts";
import { torrent } from "./testing.ts";

const names = (list: { name: string }[]) => list.map((t) => t.name);

test("equal torrents keep the order of their names either way", () => {
  const list = [
    torrent({ name: "part 10", total: 5 }),
    torrent({ name: "part 9", total: 5 }),
    torrent({ name: "big", total: 9 }),
  ];
  expect(names(arrange(list, "", "all", { id: "size", down: true }))).toEqual([
    "big",
    "part 9",
    "part 10",
  ]);
  expect(names(arrange(list, "", "all", { id: "size", down: false }))).toEqual([
    "part 9",
    "part 10",
    "big",
  ]);
  expect(names(arrange(list, " PART ", "all", { id: "name", down: true }))).toEqual([
    "part 10",
    "part 9",
  ]);
});

test("a torrent being checked counts as what it was", () => {
  const list = [
    torrent({ state: "checking", left: 0 }),
    torrent({ state: "checking", left: 5 }),
    torrent({ state: "fetching", total: 0 }),
    torrent({ state: "failed" }),
    torrent({ state: "removing" }),
  ];
  expect(countGroups(list)).toEqual({ all: 5, downloading: 2, seeding: 1, paused: 0, failed: 1 });
  expect(arrange(list, "", "seeding", { id: "name", down: false })).toEqual([list[0]]);
});
