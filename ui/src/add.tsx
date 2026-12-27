import { useEffect, useState } from "preact/hooks";

import { add, getSettings, look, messageOf } from "./api.ts";
import { Dialog } from "./dialog.tsx";
import { FilePicker } from "./files.tsx";
import { warningOf } from "./room.ts";
import { sizeOf } from "./skip.ts";
import type { Look, Room } from "./types.ts";

export interface Offer {
  files: File[];
  links: string;
}

/** One torrent file that's about to be added: what it holds, or why it can't be read. */
interface Read {
  file: File;
  found: Look | null;
  why: string;
  skip: Set<number>;
}

const bytesOf = (found: Look, skip: Set<number>) =>
  sizeOf(found.files.filter((f) => !skip.has(f.index)));

const isEmpty = ({ found, skip }: Read) => found !== null && !bytesOf(found, skip);

interface ContentsProps {
  read: Read;
  open: boolean;
  quiet: boolean;
  onSkip: (skip: Set<number>) => void;
}

function Contents({ read: { file, found, why, skip }, open, quiet, onSkip }: ContentsProps) {
  if (!found) return quiet ? null : <p class="error">{`${file.name}: ${why}`}</p>;
  return (
    <details class="contents" open={open}>
      <summary>{found.name}</summary>
      <FilePicker files={found.files} skip={skip} onSkip={onSkip} />
    </details>
  );
}

interface Props {
  offer: Offer;
  room: Room;
  /** Bytes that the torrents already here still have to write. */
  owed: number;
  onChange: (offer: Offer) => void;
  onClose: () => void;
}

/** `offer` lives in the app, as files and links may also be dropped or pasted on the page. */
export function AddDialog({ offer, room, owed, onChange, onClose }: Props) {
  const [base, setBase] = useState("");
  const [folder, setFolder] = useState("");
  const [paused, setPaused] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [read, setRead] = useState<Read[]>([]);
  const links = offer.links.split(/\s+/).filter(Boolean);

  useEffect(() => {
    getSettings().then(
      (s) => setBase(s.folder),
      (err: unknown) => setErrors([messageOf(err)]),
    );
  }, []);

  const { files: picked } = offer;
  useEffect(() => {
    let live = true;
    const readOne = async (file: File): Promise<Read> => {
      const skip = new Set<number>();
      try {
        return { file, found: await look(file), why: "", skip };
      } catch (err) {
        return { file, found: null, why: messageOf(err), skip };
      }
    };
    void Promise.all(picked.map(readOne)).then((all) => {
      // What was chosen for a file that's still here stays.
      if (live)
        setRead((old) => all.map((r) => old.find((o) => o.file === r.file && o.found) ?? r));
    });
    return () => {
      live = false;
    };
  }, [picked]);
  const shown = read.filter((r) => picked.includes(r.file));

  const need = shown.reduce((n, r) => n + (r.found ? bytesOf(r.found, r.skip) : 0), 0);
  const warning = warningOf(room, need, owed);

  const submit = async () => {
    setBusy(true);
    const why: string[] = [];
    // Those that went in must not be sent again.
    const send = async <T extends File | string>(all: T[], nameOf: (one: T) => string) => {
      const failed: T[] = [];
      for (const one of all) {
        try {
          // One at a time, so that they're listed in order.
          // oxlint-disable-next-line no-await-in-loop
          await add(one, folder.trim(), paused, read.find((r) => r.file === one)?.skip);
        } catch (err) {
          failed.push(one);
          why.push(`${nameOf(one)}: ${messageOf(err)}`);
        }
      }
      return failed;
    };
    const files = await send(offer.files, (f) => f.name);
    const left = await send(links, (l) => l.slice(0, 60));
    setBusy(false);
    setErrors(why);
    onChange({ files, links: left.join("\n") });
    return why.length === 0;
  };

  return (
    <Dialog id="add" title="Add torrents" onClose={onClose} onSubmit={submit}>
      {(close) => (
        <>
          <label class="drop">
            <input
              id="files-in"
              type="file"
              accept=".torrent,application/x-bittorrent"
              multiple
              onChange={(e) => onChange({ ...offer, files: [...(e.currentTarget.files ?? [])] })}
            />
            <span id="picked">
              {offer.files.map((f) => f.name).join(", ") ||
                "Choose .torrent files, or drop them on the page"}
            </span>
          </label>
          {shown.map((r, i) => (
            // The same file may be there twice.
            // oxlint-disable-next-line react/no-array-index-key
            <Contents
              key={`${r.file.name} ${i}`}
              read={r}
              open={shown.length === 1}
              // Adding it told why already.
              quiet={errors.length > 0}
              onSkip={(skip) =>
                setRead((old) => old.map((o) => (o.file === r.file ? { ...o, skip } : o)))
              }
            />
          ))}
          <label for="links">Magnet links, one per line</label>
          <textarea
            id="links"
            rows={3}
            placeholder="magnet:?xt=urn:btih:..."
            autocapitalize="off"
            spellcheck={false}
            value={offer.links}
            onInput={(e) => onChange({ ...offer, links: e.currentTarget.value })}
          />
          <label for="folder">
            Subfolder of <code id="base">{base}</code>
          </label>
          <input
            id="folder"
            placeholder="Optional"
            autocapitalize="off"
            spellcheck={false}
            value={folder}
            onInput={(e) => setFolder(e.currentTarget.value)}
          />
          <label class="check">
            <input
              id="paused"
              type="checkbox"
              checked={paused}
              onChange={(e) => setPaused(e.currentTarget.checked)}
            />{" "}
            Add paused
          </label>
          <p class="hint">
            A paused magnet link still gets its file list, so you can choose files before you start
            it.
          </p>
          <ul class="error" id="add-error" role="alert">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          {/* In the footer, or it could be out of sight. */}
          <footer>
            {warning && (
              <p id="room-warning" role="status">
                {warning}
              </p>
            )}
            <button type="button" data-close onClick={close}>
              Cancel
            </button>
            <button
              class="main"
              id="add-go"
              disabled={busy || (!picked.length && !links.length) || shown.some(isEmpty)}
            >
              Add
            </button>
          </footer>
        </>
      )}
    </Dialog>
  );
}
