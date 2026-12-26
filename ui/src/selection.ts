import { useMemo, useRef, useState } from "preact/hooks";

import type { Torrent } from "./types.ts";

/** Which of the torrents on show are selected. One that's filtered out never is. */
export function useSelection(shown: Torrent[]) {
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  // Where a range starts.
  const anchorRef = useRef("");
  const torrents = shown.filter((t) => marked.has(t.hash));
  const key = torrents.map((t) => t.hash).join();
  const hashes = useMemo(() => new Set(key ? key.split(",") : []), [key]);

  const toggle = (hash: string, range: boolean) => {
    const from = shown.findIndex((t) => t.hash === anchorRef.current);
    const to = shown.findIndex((t) => t.hash === hash);
    anchorRef.current = hash;
    const next = new Set(hashes);
    if (range && from >= 0) {
      for (const t of shown.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(t.hash);
    } else if (!next.delete(hash)) {
      next.add(hash);
    }
    setMarked(next);
  };
  const clear = () => setMarked(new Set());
  const toggleAll = () =>
    setMarked(new Set(torrents.length === shown.length ? [] : shown.map((t) => t.hash)));
  return { torrents, hashes, toggle, toggleAll, clear };
}
