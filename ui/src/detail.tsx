import { useEffect, useRef, useState } from "preact/hooks";

import { act, chooseFiles, messageOf } from "./api.ts";
import { copy } from "./copy.ts";
import { useDetail } from "./daemon.ts";
import { FilePicker } from "./files.tsx";
import {
  isLink,
  isStopped,
  joined,
  percent,
  ratio,
  size,
  soon,
  stateOf,
  timeLeft,
} from "./format.ts";
import { PieceMap } from "./piece-map.tsx";
import { sameFiles, sizeOf, skippedOf } from "./skip.ts";
import { SpeedGraph } from "./speed-graph.tsx";
import { Tabs } from "./tabs.tsx";
import type { Detail as Details, FileView, PeerView, Torrent } from "./types.ts";

// Readings the daemon keeps for the graph: MAX_SPEEDS in app/engine.blood.
const MAX_SPEEDS = 120;

interface FilesProps {
  files: FileView[];
  /** What the user picked but didn't save yet. */
  draft: Set<number> | null;
  onDraft: (skip: Set<number> | null) => void;
  onSave: (skip: Set<number>) => Promise<void>;
}

function Files({ files, draft, onDraft, onSave }: FilesProps) {
  const [busy, setBusy] = useState(false);
  if (!files.length) return <p class="hint">No peer has sent the file list yet.</p>;
  const saved = skippedOf(files);
  const skip = draft ?? saved;
  const none = !sizeOf(files.filter((f) => !skip.has(f.index)));
  const save = async () => {
    setBusy(true);
    await onSave(skip);
    setBusy(false);
  };
  return (
    <FilePicker live files={files} skip={skip} onSkip={onDraft}>
      {/* It keeps its room, so that the list stays put. */}
      <span class="save" data-off={sameFiles(skip, saved)}>
        <button class="plain" disabled={busy} onClick={() => onDraft(null)}>
          Undo
        </button>
        <button id="save-files" class="main" disabled={busy || none} onClick={save}>
          Save
        </button>
      </span>
    </FilePicker>
  );
}

function Peers({ peers }: { peers: PeerView[] }) {
  if (!peers.length) return <p class="hint">No peers connected.</p>;
  return (
    <>
      <ul id="peers">
        {peers.map((p, i) => (
          // Two peers may share an address.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={`${p.address} ${i}`}>
            <span>{p.address}</span>
            <span>{p.client}</span>
            <span class="numbers">
              has {p.has}%, received {size(p.received)}, sent {size(p.sent)}
              {p.encrypted && ", encrypted"}
            </span>
          </li>
        ))}
      </ul>
      {peers.some((p) => p.encrypted) && (
        <p class="hint">Encryption gets past simple filters. It doesn't hide what you share.</p>
      )}
    </>
  );
}

function Trackers({ t, d }: { t: Torrent; d: Details }) {
  const active = !isStopped(t) && t.state !== "removing";
  return (
    <ul id="trackers">
      {d.trackers.map((host, i) => {
        const used = i === d.tracker;
        return (
          // One host may have several addresses, over HTTP and UDP.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={`${host} ${i}`}>
            <span>{host}</span>
            <span class="numbers">{used && active ? `next request in ${soon(d.ask_in)}` : ""}</span>
            {used && t.tracker && t.tracker !== "none" && <span class="hint">{t.tracker}</span>}
          </li>
        );
      })}
      <li>
        <span>DHT</span>
        <span class="numbers">
          {d.dht ? "on" : d.private ? "off, this torrent is private" : "off"}
        </span>
      </li>
      <li>
        <span>Peer exchange</span>
        <span class="numbers">{d.private ? "off, this torrent is private" : "on"}</span>
      </li>
    </ul>
  );
}

/** Facts whose every character counts. */
const EXACT = ["Folder", "Hash"];

function Facts({ t, d }: { t: Torrent; d: Details }) {
  const all = sizeOf(d.files);
  const facts: [string, string][] = [
    [
      "Size",
      isLink(t)
        ? "Not known yet"
        : d.files.some((f) => f.skipped)
          ? `${size(t.total)} of ${size(all)}`
          : size(t.total),
    ],
    ["Downloaded", size(t.downloaded)],
    ["Uploaded", joined(size(t.uploaded), !isLink(t) && `ratio ${ratio(t)}`)],
    ["Folder", d.folder],
    ["Privacy", d.private ? "Private" : "Public"],
    ["Hash", t.hash],
  ];
  if (t.added) facts.splice(3, 0, ["Added", new Date(t.added * 1000).toLocaleString()]);
  return (
    <dl id="facts">
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{EXACT.includes(name) ? <code>{value}</code> : value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CopyLink({ link }: { link: string }) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 2000);
    return () => clearTimeout(timer);
  }, [said]);
  return (
    <button
      id="copy"
      class="plain"
      disabled={!link}
      title={
        link ? "Copy a magnet link for this torrent" : "Private torrents have no link to share"
      }
      onClick={async () => setSaid((await copy(link)) ? "Copied" : "Can't copy")}
    >
      {/* Both are there, so that the button keeps its width. */}
      <span data-off={said !== ""}>Copy link</span>
      <span role="status">{said}</span>
    </button>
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
  const [d, reload] = useDetail(t.hash);
  const [draft, setDraft] = useState<Set<number> | null>(null);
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
  const save = async (skip: Set<number>) => {
    setError("");
    try {
      await chooseFiles(t.hash, skip);
      await reload();
      setDraft(null);
    } catch (err) {
      setError(messageOf(err));
    }
  };
  const gone = t.state === "removing";
  const link = isLink(t);
  const legend = link
    ? "torrentd is asking peers for this torrent's details. The download starts when one of them sends them."
    : d
      ? joined(
          `${d.held.toLocaleString()} of ${d.pieces.toLocaleString()} pieces`,
          `${size(d.piece_len)} each`,
          d.skipped > 0 && `${d.skipped.toLocaleString()} skipped`,
        )
      : "";
  return (
    <article id="one" class={t.state}>
      <button id="back" class="plain" onClick={onBack}>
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
        <button id="recheck" class="plain" disabled={gone || link} onClick={() => run("recheck")}>
          Check files
        </button>
        <CopyLink link={d?.magnet ?? ""} />
        <button id="open-remove" class="plain" disabled={gone} onClick={onRemove}>
          Remove
        </button>
      </div>
      {!link && <PieceMap map={d?.map ?? null} label={legend} />}
      <p id="legend">{legend}</p>
      {d && (
        <>
          {!link && (
            <SpeedGraph
              down={d.down_speeds}
              up={d.up_speeds}
              stepMs={d.speed_ms}
              room={MAX_SPEEDS}
            />
          )}
          <Facts t={t} d={d} />
          <Tabs
            label="More about this torrent"
            tabs={[
              {
                id: "files",
                label: "Files",
                count: d.files.length,
                body: <Files files={d.files} draft={draft} onDraft={setDraft} onSave={save} />,
              },
              {
                id: "peers",
                label: "Peers",
                count: d.peers.length,
                body: <Peers peers={d.peers} />,
              },
              {
                id: "trackers",
                label: "Trackers",
                count: d.trackers.length,
                body: <Trackers t={t} d={d} />,
              },
            ]}
          />
        </>
      )}
    </article>
  );
}
