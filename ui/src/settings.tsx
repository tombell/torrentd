import { useState } from "preact/hooks";

import { messageOf, putSettings, signOut } from "./api.ts";
import { Dialog } from "./dialog.tsx";
import type { Settings } from "./types.ts";

interface Props {
  settings: Settings;
  onClose: () => void;
  onSignedOut: () => void;
  onKeys: () => void;
}

const LIMITS = [
  { id: "max_down", label: "Download limit, KiB/s", min: 0, max: 1_000_000_000 },
  { id: "max_up", label: "Upload limit, KiB/s", min: 0, max: 1_000_000_000 },
  { id: "max_peers", label: "Most connections", min: 1, max: 2000 },
] as const;

export function SettingsDialog({ settings, onClose, onSignedOut, onKeys }: Props) {
  const [next, setNext] = useState(settings);
  const [trackers, setTrackers] = useState(settings.private_trackers.join("\n"));
  const [error, setError] = useState("");
  const submit = async () => {
    try {
      await putSettings({ ...next, private_trackers: trackers.split(/[\s,]+/).filter(Boolean) });
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  };
  const leave = async () => {
    try {
      await signOut();
      onSignedOut();
    } catch (err) {
      setError(messageOf(err));
    }
  };
  return (
    <Dialog id="settings" title="Settings" onClose={onClose} onSubmit={submit}>
      {(close) => (
        <>
          {LIMITS.map(({ id, label, min, max }) => (
            <div class="field" key={id}>
              <label for={id}>{label}</label>
              <input
                id={id}
                type="number"
                min={min}
                max={max}
                required
                value={next[id]}
                onInput={(e) => setNext({ ...next, [id]: e.currentTarget.valueAsNumber || 0 })}
              />
              {id === "max_up" && <p class="hint">0 means no limit.</p>}
            </div>
          ))}
          <label for="private_trackers">Private trackers allowed, one host per line</label>
          <textarea
            id="private_trackers"
            rows={3}
            autocapitalize="off"
            spellcheck={false}
            value={trackers}
            onInput={(e) => setTrackers(e.currentTarget.value)}
          />
          <p class="hint">Only add a tracker that accepts torrentd. Others may ban your account.</p>
          <p class="hint">
            Downloads go to {settings.folder}. The DHT, which finds peers for public torrents, is{" "}
            {settings.dht ? "on" : "off"}. Change these with torrentd settings folder and torrentd
            settings dht, on the machine itself.
          </p>
          <p class="error" role="alert">
            {error}
          </p>
          <footer>
            <button type="button" id="logout" onClick={leave}>
              Sign out
            </button>
            <button type="button" id="open-keys" onClick={onKeys}>
              Shortcuts
            </button>
            <span />
            <button type="button" data-close onClick={close}>
              Cancel
            </button>
            <button class="main" id="settings-go">
              Save
            </button>
          </footer>
        </>
      )}
    </Dialog>
  );
}
