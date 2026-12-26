import { useState } from "preact/hooks";

import { messageOf, remove } from "./api.ts";
import { Dialog } from "./dialog.tsx";
import type { Torrent } from "./types.ts";

export function RemoveDialog({ t, onClose }: { t: Torrent; onClose: () => void }) {
  const [data, setData] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    try {
      await remove(t.hash, data);
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  };
  return (
    <Dialog id="remove" title="Remove this torrent?" onClose={onClose} onSubmit={submit}>
      {(close) => (
        <>
          <p id="remove-name">{t.name}</p>
          <label class="check">
            <input
              id="remove-data"
              type="checkbox"
              checked={data}
              onChange={(e) => setData(e.currentTarget.checked)}
            />{" "}
            Delete its downloaded files too
          </label>
          <p class="error" role="alert">
            {error}
          </p>
          <footer>
            <button type="button" data-close onClick={close}>
              Keep it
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
