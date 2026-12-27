import type { FileView } from "./types.ts";

export const skippedOf = (files: FileView[]) =>
  new Set(files.filter((f) => f.skipped).map((f) => f.index));

export const sizeOf = (files: FileView[]) => files.reduce((n, f) => n + f.len, 0);

export const sameFiles = (a: Set<number>, b: Set<number>) =>
  a.size === b.size && [...a].every((i) => b.has(i));

/** Skipped files as the daemon reads them, such as `0,4-9`. */
export function rangesOf(skip: Set<number>): string {
  const runs: [number, number][] = [];
  for (const i of [...skip].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  }
  return runs.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(",");
}
