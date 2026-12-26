import type { State, Torrent } from "./types.ts";

const STATES: Record<State, string> = {
  fetching: "Getting details",
  checking: "Checking files",
  downloading: "Downloading",
  seeding: "Seeding",
  done: "Done",
  paused: "Paused",
  failed: "Failed",
  removing: "Removing",
};

export function size(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const units = ["kB", "MB", "GB", "TB"];
  let n = bytes / 1000;
  let i = 0;
  for (; n >= 1000 && i < units.length - 1; i++) n /= 1000;
  return `${i > 0 && n < 100 ? n.toFixed(1) : Math.round(n)} ${units[i]}`;
}

export const rate = (bytes: number) => `${size(bytes)}/s`;

export const stateOf = (t: Torrent) =>
  t.state === "downloading" && !t.peers ? "Looking for peers" : STATES[t.state];

/** Rounded down, so that 100% always means everything. */
export const percent = (t: Torrent) =>
  t.total ? Math.floor(((t.total - t.left) * 1000) / t.total) / 10 : 0;

/** Whether only a magnet link is known so far. No real torrent is empty. */
export const isLink = (t: Torrent) => !t.total;

export const isStopped = (t: Torrent) => t.state === "paused" || t.state === "failed";

export function timeLeft(t: Torrent): string {
  if (t.state !== "downloading" || !t.down_rate) return "";
  const s = t.left / t.down_rate;
  if (s < 90) return `${Math.ceil(s)} s left`;
  if (s < 5400) return `${Math.round(s / 60)} min left`;
  return s < 172800 ? `${Math.round(s / 3600)} h left` : `${Math.round(s / 86400)} days left`;
}

/** Uploaded for each byte of the torrent, so that seeding data we had already counts as well. */
export const ratio = (t: Torrent) => (t.total ? (t.uploaded / t.total).toFixed(2) : "");

export const soon = (seconds: number) =>
  seconds < 90 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;

/** A date, short enough for a column. This year's go without the year. */
export function day(seconds: number, now = new Date()): string {
  const date = new Date(seconds * 1000);
  const year = date.getFullYear() === now.getFullYear() ? undefined : "numeric";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year });
}

export const joined = (...parts: (string | false | 0)[]) => parts.filter(Boolean).join(", ");
