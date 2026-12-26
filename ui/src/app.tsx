import { useState } from "preact/hooks";

import { AddDialog, type Offer } from "./add.tsx";
import { getSettings } from "./api.ts";
import { useDaemon } from "./daemon.ts";
import { Detail } from "./detail.tsx";
import { useDrop } from "./drop.ts";
import { rate } from "./format.ts";
import { List } from "./list.tsx";
import { Login } from "./login.tsx";
import { RemoveDialog } from "./remove.tsx";
import { SettingsDialog } from "./settings.tsx";
import type { Settings, Snapshot } from "./types.ts";

type Open =
  | { what: "add"; offer: Offer }
  | { what: "remove"; hash: string }
  | { what: "settings"; settings: Settings };

function Main({ snapshot, onSignedOut }: { snapshot: Snapshot; onSignedOut: () => void }) {
  const { torrents, dht_nodes: nodes } = snapshot;
  const [picked, setPicked] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const one = torrents.find((t) => t.hash === picked);
  const leaving = open?.what === "remove" && torrents.find((t) => t.hash === open.hash);
  const close = () => setOpen(null);
  const offerOf = () => (open?.what === "add" ? open.offer : { files: [], links: "" });
  const hovering = useDrop(
    (files) => setOpen({ what: "add", offer: { ...offerOf(), files } }),
    (links) => setOpen({ what: "add", offer: { ...offerOf(), links } }),
  );
  const back = () => {
    const row = document.querySelector<HTMLElement>(`#rows [data-hash="${picked}"]`);
    setPicked("");
    // On a phone the list only shows once the details are gone.
    requestAnimationFrame(() => row?.focus());
  };
  return (
    <>
      <header>
        <h1>torrentd</h1>
        <dl id="rates">
          <div>
            <dt>Down</dt>
            <dd>{rate(torrents.reduce((n, t) => n + t.down_rate, 0))}</dd>
          </div>
          <div>
            <dt>Up</dt>
            <dd>{rate(torrents.reduce((n, t) => n + t.up_rate, 0))}</dd>
          </div>
          <div>
            <dt>DHT</dt>
            <dd>
              {nodes} {nodes === 1 ? "node" : "nodes"}
            </dd>
          </div>
        </dl>
        <nav>
          <button
            id="open-settings"
            onClick={async () => {
              try {
                setOpen({ what: "settings", settings: await getSettings() });
              } catch {
                // The page already says that the daemon can't be reached.
              }
            }}
          >
            Settings
          </button>
          <button
            id="open-add"
            class="main"
            onClick={() => setOpen({ what: "add", offer: { files: [], links: "" } })}
          >
            Add torrent
          </button>
        </nav>
      </header>
      <main class={one ? "picked" : ""}>
        <List torrents={torrents} open={one ? picked : ""} onOpen={setPicked} />
        <section id="detail" aria-label="Details">
          {one ? (
            <Detail
              key={one.hash}
              t={one}
              onBack={back}
              onRemove={() => setOpen({ what: "remove", hash: one.hash })}
            />
          ) : (
            <p id="none">Pick a torrent to see its pieces, files and peers.</p>
          )}
        </section>
      </main>
      {open?.what === "add" && (
        <AddDialog
          offer={open.offer}
          onChange={(offer) => setOpen({ what: "add", offer })}
          onClose={close}
        />
      )}
      {leaving && <RemoveDialog t={leaving} onClose={close} />}
      {open?.what === "settings" && (
        <SettingsDialog settings={open.settings} onClose={close} onSignedOut={onSignedOut} />
      )}
      {hovering && <p id="dropping">Drop to add</p>}
    </>
  );
}

export function App() {
  const { phase, offline, snapshot, signedIn, signedOut } = useDaemon();
  if (phase === "out") return <Login onDone={signedIn} />;
  return (
    <div id="app">
      {offline && (
        <p id="offline" role="status">
          Lost the connection to torrentd. Trying again.
        </p>
      )}
      {snapshot && <Main snapshot={snapshot} onSignedOut={signedOut} />}
    </div>
  );
}
