import { useEffect, useState } from "preact/hooks";

import { add, getSettings, messageOf } from "./api.ts";
import { Dialog } from "./dialog.tsx";

export interface Offer {
  files: File[];
  links: string;
}

interface Props {
  offer: Offer;
  onChange: (offer: Offer) => void;
  onClose: () => void;
}

/** `offer` lives in the app, as files and links may also be dropped or pasted on the page. */
export function AddDialog({ offer, onChange, onClose }: Props) {
  const [base, setBase] = useState("");
  const [folder, setFolder] = useState("");
  const [paused, setPaused] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const links = offer.links.split(/\s+/).filter(Boolean);

  useEffect(() => {
    getSettings().then(
      (s) => setBase(s.folder),
      (err: unknown) => setErrors([messageOf(err)]),
    );
  }, []);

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
          await add(one, folder.trim(), paused);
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
                "Choose .torrent files, or drop them anywhere on the page"}
            </span>
          </label>
          <label for="links">Or magnet links, one per line</label>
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
            Folder inside <span id="base">{base}</span>
          </label>
          <input
            id="folder"
            placeholder="Leave empty for the folder itself"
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
            Don't start yet
          </label>
          <ul class="error" id="add-error" role="alert">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <footer>
            <button type="button" data-close onClick={close}>
              Cancel
            </button>
            <button
              class="main"
              id="add-go"
              disabled={busy || (!offer.files.length && !links.length)}
            >
              Add
            </button>
          </footer>
        </>
      )}
    </Dialog>
  );
}
