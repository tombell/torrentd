import { useState } from "preact/hooks";

import { messageOf, remove } from "./api.ts";
import { Dialog } from "./dialog.tsx";
import type { Torrent } from "./types.ts";

const MAX_NAMES = 5;

interface Props {
  torrents: Torrent[];
  /** The hashes that are still there. */
  here: Set<string>;
  onClose: () => void;
}

export function RemoveDialog({ torrents, here, onClose }: Props) {
  const [data, setData] = useState(false);
  const [error, setError] = useState("");
  const one = torrents.length === 1;
  const submit = async () => {
    try {
      // One that another browser removed meanwhile isn't there to ask for.
      for (const t of torrents.filter(({ hash }) => here.has(hash))) {
        // oxlint-disable-next-line no-await-in-loop
        await remove(t.hash, data);
      }
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  };
  return (
    <Dialog
      id="remove"
      title={one ? "Remove this torrent?" : `Remove ${torrents.length} torrents?`}
      onClose={onClose}
      onSubmit={submit}
    >
      {(close) => (
        <>
          <ul id="remove-names">
            {torrents.slice(0, MAX_NAMES).map((t) => (
              <li key={t.hash}>{t.name}</li>
            ))}
            {torrents.length > MAX_NAMES && <li>and {torrents.length - MAX_NAMES} more</li>}
          </ul>
          <label class="check">
            <input
              id="remove-data"
              type="checkbox"
              checked={data}
              onChange={(e) => setData(e.currentTarget.checked)}
            />{" "}
            Delete {one ? "its" : "their"} downloaded files too
          </label>
          <p class="error" role="alert">
            {error}
          </p>
          <footer>
            <button type="button" data-close onClick={close}>
              Keep {one ? "it" : "them"}
            </button>
            <button class="danger" id="remove-go">
              Remove
            </button>
          </footer>
        </>
      )}
    </Dialog>
  );
}
