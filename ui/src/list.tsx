import type { ComponentChildren } from "preact";

import { type Group, GROUPS, type Sort, type SortId, SORTS, countGroups } from "./arrange.ts";
import { day, isLink, joined, percent, rate, size, stateOf, timeLeft } from "./format.ts";
import type { Torrent } from "./types.ts";

/** What the status column says. Its colour tells the state too, but never alone. */
function statusOf(t: Torrent) {
  if (isLink(t)) return stateOf(t);
  if (t.state === "downloading" && t.peers) return joined(`${percent(t)}%`, timeLeft(t));
  return t.left ? `${stateOf(t)}, ${percent(t)}%` : stateOf(t);
}

interface RowProps {
  t: Torrent;
  open: boolean;
  selected: boolean;
  /** Whether Tab stops here. Only one row has that, and the arrow keys go on from it. */
  stop: boolean;
  onClick: (e: MouseEvent) => void;
  onSelect: (range: boolean) => void;
  onFocus: () => void;
}

function Row({ t, open, selected, stop, onClick, onSelect, onFocus }: RowProps) {
  return (
    // The name is a button, so the keyboard needs nothing from the row itself.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <tr
      class={t.state}
      data-hash={t.hash}
      data-open={open}
      data-selected={selected}
      onClick={onClick}
    >
      <td class="pick" onClick={(e) => e.stopPropagation()}>
        <label>
          <input
            type="checkbox"
            tabindex={-1}
            aria-label={`Select ${t.name}`}
            checked={selected}
            onClick={(e) => onSelect(e.shiftKey)}
          />
        </label>
      </td>
      <td class="name">
        <button tabindex={stop ? 0 : -1} aria-current={open} title={t.name} onFocus={onFocus}>
          {t.name}
        </button>
      </td>
      <td class="progress">
        <span class="bar">
          <i style={{ width: `${percent(t)}%` }} />
        </span>
        <span class="state">{statusOf(t)}</span>
      </td>
      <td class="size">{isLink(t) ? "" : size(t.total)}</td>
      <td class="down">{t.down_rate ? rate(t.down_rate) : ""}</td>
      <td class="up">{t.up_rate ? rate(t.up_rate) : ""}</td>
      <td class="added">{t.added ? day(t.added) : ""}</td>
    </tr>
  );
}

interface ToolsProps {
  torrents: Torrent[];
  word: string;
  onWord: (word: string) => void;
  group: Group;
  onGroup: (group: Group) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  /** What to do with the selected torrents. It takes the place of the filters. */
  selection: ComponentChildren;
}

function Tools(p: ToolsProps) {
  const counts = countGroups(p.torrents);
  return (
    <div id="tools">
      {p.selection ?? (
        <div id="groups" role="group" aria-label="Show">
          {GROUPS.map(({ id, label }) => (
            <button key={id} aria-pressed={p.group === id} onClick={() => p.onGroup(id)}>
              {label} <span>{counts[id]}</span>
            </button>
          ))}
        </div>
      )}
      <div id="find">
        <input
          id="filter"
          type="search"
          placeholder="Filter by name"
          aria-label="Filter by name"
          value={p.word}
          onInput={(e) => p.onWord(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            p.onWord("");
            e.currentTarget.blur();
          }}
        />
        <select
          id="sort"
          aria-label="Sort by"
          value={`${p.sort.id} ${p.sort.down}`}
          onChange={(e) => {
            const [id, down] = e.currentTarget.value.split(" ");
            p.onSort({ id: id as SortId, down: down === "true" });
          }}
        >
          {SORTS.flatMap(({ id, label, down }) =>
            [down, !down].map((d) => (
              <option key={`${id} ${d}`} value={`${id} ${d}`}>
                {label} {d ? "↓" : "↑"}
              </option>
            )),
          )}
        </select>
      </div>
    </div>
  );
}

interface Props extends ToolsProps {
  shown: Torrent[];
  open: string;
  cursor: string;
  selected: Set<string>;
  onOpen: (hash: string) => void;
  onCursor: (hash: string) => void;
  /** Selects a torrent or not, or with `range` all from the last one to it. */
  onSelect: (hash: string, range: boolean) => void;
  onSelectAll: () => void;
}

export function List(p: Props) {
  const { shown, sort, selected } = p;
  const all = shown.length > 0 && shown.every((t) => selected.has(t.hash));
  const stop = shown.some((t) => t.hash === p.cursor) ? p.cursor : shown[0]?.hash;
  return (
    <section id="list" aria-label="Torrents">
      <Tools {...p} />
      <div id="scroll">
        <table>
          <thead>
            <tr>
              <th class="pick">
                <label>
                  <input
                    id="all"
                    type="checkbox"
                    aria-label="Select all"
                    checked={all}
                    ref={(box) => {
                      if (box) box.indeterminate = !all && selected.size > 0;
                    }}
                    onClick={p.onSelectAll}
                  />
                </label>
              </th>
              {SORTS.map(({ id, label, down }) => {
                const on = sort.id === id;
                return (
                  <th
                    key={id}

                    class={id}
                    aria-sort={on ? (sort.down ? "descending" : "ascending") : "none"}
                  >
                    <button onClick={() => p.onSort({ id, down: on ? !sort.down : down })}>
                      {label}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody id="rows">
            {shown.map((t) => (
              <Row
                key={t.hash}
                t={t}
                open={t.hash === p.open}
                selected={selected.has(t.hash)}
                stop={t.hash === stop}
                onClick={(e) => {
                  if (e.shiftKey || e.ctrlKey || e.metaKey) p.onSelect(t.hash, e.shiftKey);
                  else p.onOpen(t.hash);
                }}
                onSelect={(range) => p.onSelect(t.hash, range)}
                onFocus={() => p.onCursor(t.hash)}
              />
            ))}
          </tbody>
        </table>
        {shown.length === 0 && (
          <p id="empty">
            {p.torrents.length
              ? "No torrent matches."
              : "No torrents yet. Drop a .torrent file or paste a magnet link anywhere on this page to add one."}
          </p>
        )}
      </div>
    </section>
  );
}
