import { useState } from "preact/hooks";

import { isLink, joined, percent, rate, size, stateOf, timeLeft } from "./format.ts";
import type { Torrent } from "./types.ts";

const byName = (a: Torrent, b: Torrent) =>
  a.name.localeCompare(b.name, undefined, { numeric: true }) || (a.hash < b.hash ? -1 : 1);

function Row({ t, open, onOpen }: { t: Torrent; open: boolean; onOpen: () => void }) {
  const done = percent(t);
  return (
    <li>
      <button class={t.state} data-hash={t.hash} aria-current={open} onClick={onOpen}>
        <span class="title">{t.name}</span>
        <span class="state">{stateOf(t)}</span>
        <span class="bar">
          <i style={{ width: `${done}%` }} />
        </span>
        <span class="numbers">
          {isLink(t)
            ? "Size not known yet"
            : t.left
              ? `${done}% of ${size(t.total)}`
              : size(t.total)}
        </span>
        <span class="numbers">
          {joined(
            t.down_rate && `down ${rate(t.down_rate)}`,
            t.up_rate && `up ${rate(t.up_rate)}`,
            timeLeft(t),
          )}
        </span>
      </button>
    </li>
  );
}

interface Props {
  torrents: Torrent[];
  open: string;
  onOpen: (hash: string) => void;
}

export function List({ torrents, open, onOpen }: Props) {
  const [word, setWord] = useState("");
  const [only, setOnly] = useState("");
  const wanted = word.trim().toLowerCase();
  const shown = torrents
    .filter((t) => t.name.toLowerCase().includes(wanted) && (!only || t.state === only))
    .toSorted(byName);
  return (
    <section id="list" aria-label="Torrents">
      <div id="tools">
        <input
          id="filter"
          type="search"
          placeholder="Filter by name"
          aria-label="Filter by name"
          value={word}
          onInput={(e) => setWord(e.currentTarget.value)}
        />
        <select
          id="only"
          aria-label="Show"
          value={only}
          onChange={(e) => setOnly(e.currentTarget.value)}
        >
          <option value="">All</option>
          <option value="fetching">Fetching</option>
          <option value="downloading">Downloading</option>
          <option value="seeding">Seeding</option>
          <option value="paused">Paused</option>
          <option value="failed">Failed</option>
        </select>
      </div>
      <ul id="rows">
        {shown.map((t) => (
          <Row key={t.hash} t={t} open={t.hash === open} onOpen={() => onOpen(t.hash)} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p id="empty">
          {torrents.length
            ? "No torrent matches."
            : "No torrents yet. Drop a .torrent file or paste a magnet link anywhere on this page to add one."}
        </p>
      )}
    </section>
  );
}
