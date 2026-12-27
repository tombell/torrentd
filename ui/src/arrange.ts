import { isLink, percent } from "./format.ts";
import type { Torrent } from "./types.ts";

export const GROUPS = [
  { id: "all", label: "All" },
  { id: "downloading", label: "Downloading" },
  { id: "seeding", label: "Seeding" },
  { id: "paused", label: "Paused" },
  { id: "failed", label: "Failed" },
] as const;
export type Group = (typeof GROUPS)[number]["id"];

/** What a torrent counts as in the filters. Every torrent but one being removed has one. */
export function groupOf(t: Torrent): Group {
  switch (t.state) {
    case "paused":
    case "failed":
      return t.state;
    case "removing":
      return "all";
    case "seeding":
    case "done":
      return "seeding";
    case "checking":
      return t.left || isLink(t) ? "downloading" : "seeding";
    default:
      return "downloading";
  }
}

export function countGroups(torrents: Torrent[]): Record<Group, number> {
  const counts = { all: torrents.length, downloading: 0, seeding: 0, paused: 0, failed: 0 };
  for (const t of torrents) {
    const group = groupOf(t);
    if (group !== "all") counts[group] += 1;
  }
  return counts;
}

/** The columns, whether each starts from the top end when first sorted by, and what the two orders
 * are called where there are no column headings: upwards, then downwards. */
export const SORTS = [
  { id: "name", label: "Name", down: false, orders: ["Name, A to Z", "Name, Z to A"] },
  { id: "progress", label: "Status", down: false, orders: ["Least complete", "Most complete"] },
  { id: "size", label: "Size", down: true, orders: ["Smallest", "Largest"] },
  { id: "down", label: "Down", down: true, orders: ["Slowest download", "Fastest download"] },
  { id: "up", label: "Up", down: true, orders: ["Slowest upload", "Fastest upload"] },
  { id: "added", label: "Added", down: true, orders: ["Oldest", "Newest"] },
] as const;
export type SortId = (typeof SORTS)[number]["id"];
export interface Sort {
  id: SortId;
  down: boolean;
}

const VALUES: Record<Exclude<SortId, "name">, (t: Torrent) => number> = {
  progress: percent,
  size: (t) => t.total,
  down: (t) => t.down_rate,
  up: (t) => t.up_rate,
  added: (t) => t.added,
};

const byName = (a: Torrent, b: Torrent) =>
  a.name.localeCompare(b.name, undefined, { numeric: true }) || (a.hash < b.hash ? -1 : 1);

/** The torrents to list, in order. Equal ones go by name, so that rows never swap for no reason. */
export function arrange(torrents: Torrent[], word: string, group: Group, sort: Sort): Torrent[] {
  const wanted = word.trim().toLowerCase();
  const sign = sort.down ? -1 : 1;
  const { id } = sort;
  return torrents
    .filter(
      (t) =>
        (group === "all" || groupOf(t) === group) &&
        (!wanted || t.name.toLowerCase().includes(wanted)),
    )
    .toSorted((a, b) =>
      id === "name" ? sign * byName(a, b) : sign * (VALUES[id](a) - VALUES[id](b)) || byName(a, b),
    );
}

const KEY = "torrentd.sort";

export function loadSort(): Sort {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "") as Partial<Sort>;
    const known = SORTS.find((s) => s.id === kept.id);
    if (known) return { id: known.id, down: kept.down === true };
  } catch {
    // Nothing kept, or storage is off.
  }
  return { id: "added", down: true };
}

export function keepSort(sort: Sort) {
  try {
    localStorage.setItem(KEY, JSON.stringify(sort));
  } catch {
    // It lasts until the page is closed.
  }
}
