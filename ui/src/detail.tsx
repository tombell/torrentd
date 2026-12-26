import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

import { act, messageOf } from "./api.ts";
import { useDetail } from "./daemon.ts";
import { isLink, isStopped, joined, percent, size, stateOf, timeLeft } from "./format.ts";
import { PieceMap } from "./piece-map.tsx";
import type { Detail as Details, FileView, PeerView, Torrent } from "./types.ts";

const MAX_FILES = 500;

function Files({ files }: { files: FileView[] }) {
  if (!files.length) return <p class="hint">Not known yet.</p>;
  return (
    <ul id="files">
      {files.slice(0, MAX_FILES).map((f) => (
        <li key={f.path}>
          <span>{f.path}</span>
          <span class="numbers">
            {f.done === f.len
              ? size(f.len)
              : `${Math.floor((f.done * 100) / f.len)}% of ${size(f.len)}`}
          </span>
        </li>
      ))}
      {files.length > MAX_FILES && <li class="hint">and {files.length - MAX_FILES} more</li>}
    </ul>
  );
}

function Peers({ peers }: { peers: PeerView[] }) {
  if (!peers.length) return <p class="hint">Not connected to anyone.</p>;
  return (
    <ul id="peers">
      {peers.map((p, i) => (
        // Two peers may share an address.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={`${p.address} ${i}`}>
          <span>{p.address}</span>
          <span>{p.client}</span>
          <span class="numbers">
            has {p.has}%, received {size(p.received)}, sent {size(p.sent)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function trackerOf(t: Torrent, d: Details) {
  if (t.tracker !== "none") return t.tracker;
  return d.private ? "None" : "None: peers come from the DHT";
}

function Facts({ t, d }: { t: Torrent; d: Details }) {
  const facts: [string, ComponentChildren][] = [
    ["Size", isLink(t) ? "Not known yet" : size(t.total)],
    ["Downloaded", size(t.downloaded)],
    ["Uploaded", size(t.uploaded)],
    ["Folder", d.folder],
    ["Tracker", trackerOf(t, d)],
    ["Privacy", d.private ? "Private: peers come from its tracker only" : "Public"],
    ["Hash", t.hash],
  ];
  return (
    <dl id="facts">
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface Props {
  t: Torrent;
  /** Whether it takes the place of the list, and so of the focus. */
  takeFocus: boolean;
  onBack: () => void;
  onRemove: () => void;
}

export function Detail({ t, takeFocus, onBack, onRemove }: Props) {
  const d = useDetail(t.hash);
  const [error, setError] = useState("");
  const name = useRef<HTMLHeadingElement>(null);
  // Only as it opens: later the user may have gone elsewhere.
  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(() => void (takeFocus && name.current?.focus({ preventScroll: true })), []);
  const run = async (verb: "start" | "pause" | "recheck") => {
    setError("");
    try {
      await act(t.hash, verb);
    } catch (err) {
      setError(messageOf(err));
    }
  };
  const gone = t.state === "removing";
  const link = isLink(t);
  const legend = link
    ? "Peers are asked what this link holds. The download starts once one of them answers."
    : d
      ? `${d.held.toLocaleString()} of ${d.pieces.toLocaleString()} pieces, ${size(d.piece_len)} each`
      : "";
  return (
    <article id="one" class={t.state}>
      <button id="back" onClick={onBack}>
        Close
      </button>
      <h2 id="name" ref={name} tabindex={-1}>
        {t.name}
      </h2>
      <p id="status">{joined(stateOf(t), !link && `${percent(t)}%`, timeLeft(t))}</p>
      {(error || t.error) && (
        <p id="why" class="error">
          {error || t.error}
        </p>
      )}
      <div id="actions">
        <button id="toggle" disabled={gone} onClick={() => run(isStopped(t) ? "start" : "pause")}>
          {t.state === "failed" ? "Try again" : isStopped(t) ? "Start" : "Pause"}
        </button>
        <button id="recheck" disabled={gone || link} onClick={() => run("recheck")}>
          Check files
        </button>
        <button id="open-remove" disabled={gone} onClick={onRemove}>
          Remove
        </button>
      </div>
      {!link && <PieceMap map={d?.map ?? null} label={legend} />}
      <p id="legend">{legend}</p>
      {d && (
        <>
          <Facts t={t} d={d} />
          <h3>Files</h3>
          <Files files={d.files} />
          <h3>Peers</h3>
          <Peers peers={d.peers} />
        </>
      )}
    </article>
  );
}
