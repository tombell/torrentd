import { useState } from "preact/hooks";

import { messageOf, putSettings, signOut } from "./api.ts";
import { Dialog } from "./dialog.tsx";
import { REACH } from "./reach.ts";
import type { Settings, Snapshot } from "./types.ts";

interface Props {
  settings: Settings;
  snapshot: Snapshot;
  onClose: () => void;
  onSignedOut: () => void;
  onKeys: () => void;
}

const LIMITS = [
  { id: "max_down", label: "Download limit", min: 0, max: 1_000_000_000 },
  { id: "max_up", label: "Upload limit", min: 0, max: 1_000_000_000 },
  { id: "max_peers", label: "Connection limit", min: 1, max: 2000 },
] as const;

export function SettingsDialog({ settings, snapshot, onClose, onSignedOut, onKeys }: Props) {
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
          <div class="fields">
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
              </div>
            ))}
            <p class="hint">Speeds are in KiB/s. 0 means no limit.</p>
          </div>
          <label for="private_trackers">Allowed private trackers, one host per line</label>
          <textarea
            id="private_trackers"
            rows={3}
            autocapitalize="off"
            spellcheck={false}
            value={trackers}
            onInput={(e) => setTrackers(e.currentTarget.value)}
          />
          <p class="hint">Only add a tracker that accepts torrentd. Others may ban your account.</p>
          <label class="check">
            <input
              id="dht"
              type="checkbox"
              checked={next.dht}
              onChange={(e) => setNext({ ...next, dht: e.currentTarget.checked })}
            />{" "}
            Use the DHT
          </label>
          <p class="hint">
            It finds more peers for public torrents. Private torrents never use it.
          </p>
          <dl class="pairs" id="fixed">
            <div>
              <dt>Folder</dt>
              <dd>
                <code>{settings.folder}</code>
              </dd>
            </div>
          </dl>
          <p class="hint">
            To change it, run <code>torrentd settings folder</code> on the machine it runs on.
          </p>
          <dl class="pairs">
            <div id="reach">
              <dt>Peer port</dt>
              <dd>
                <code>{snapshot.peer_port}</code> {REACH[snapshot.reach].short}
              </dd>
            </div>
          </dl>
          <p class="hint">{REACH[snapshot.reach].long}</p>
          <p class="error" role="alert">
            {error}
          </p>
          <footer>
            <button type="button" id="logout" class="plain" onClick={leave}>
              Sign out
            </button>
            <button type="button" id="open-keys" class="plain" onClick={onKeys}>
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
