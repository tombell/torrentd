import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";

import { AddDialog, type Offer } from "./add.tsx";
import { act, getSettings, messageOf } from "./api.ts";
import { type Group, type Sort, arrange, keepSort, loadSort } from "./arrange.ts";
import { useDaemon } from "./daemon.ts";
import { Detail } from "./detail.tsx";
import { useDrop } from "./drop.ts";
import { isStopped, rate, size } from "./format.ts";
import { KeysDialog, useKeys } from "./keys.tsx";
import { List } from "./list.tsx";
import { Login } from "./login.tsx";
import { RemoveDialog } from "./remove.tsx";
import { useSelection } from "./selection.ts";
import { SettingsDialog } from "./settings.tsx";
import type { Settings, Snapshot, Torrent } from "./types.ts";

type Open =
  | { what: "add"; offer: Offer }
  | { what: "remove"; torrents: Torrent[] }
  | { what: "settings"; settings: Settings }
  | { what: "keys" };

const NOTHING: Offer = { files: [], links: "" };

const isPhone = () => matchMedia("(max-width: 52rem)").matches;

const focusRow = (hash: string) =>
  document.querySelector<HTMLElement>(`#rows [data-hash="${hash}"] .name button`)?.focus();

function Header({ snapshot, children }: { snapshot: Snapshot; children: ComponentChildren }) {
  const { torrents, room, dht, dht_nodes: nodes } = snapshot;
  return (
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
          <dd>{dht ? `${nodes} ${nodes === 1 ? "node" : "nodes"}` : "off"}</dd>
        </div>
        <div id="room" data-gone={room.drive === "gone"}>
          <dt>Free</dt>
          <dd>
            {room.drive === "gone" ? "no drive" : room.drive === "there" ? size(room.free) : ""}
          </dd>
        </div>
      </dl>
      <nav>{children}</nav>
    </header>
  );
}

function Main({ snapshot, onSignedOut }: { snapshot: Snapshot; onSignedOut: () => void }) {
  const { torrents } = snapshot;
  const [word, setWord] = useState("");
  const [group, setGroup] = useState<Group>("all");
  const [sort, setSort] = useState(loadSort);
  const [picked, setPicked] = useState("");
  const [cursor, setCursor] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [error, setError] = useState("");

  const shown = arrange(torrents, word, group, sort);
  const selection = useSelection(shown);
  const one = torrents.find((t) => t.hash === picked);

  // A dialog tells that it closed a moment later, when another may be open.
  const closed = (what: Open["what"]) => () => setOpen((now) => (now?.what === what ? null : now));
  const offerOf = () => (open?.what === "add" ? open.offer : NOTHING);
  const openAdd = (offer: Offer) => setOpen({ what: "add", offer });
  const hovering = useDrop(
    (files) => openAdd({ ...offerOf(), files }),
    (links) => openAdd({ ...offerOf(), links }),
  );

  const pick = (hash: string) => {
    setCursor(hash);
    setPicked(hash);
  };
  const back = () => {
    setPicked("");
    // On a phone the list only shows once the details are gone.
    requestAnimationFrame(() => focusRow(picked));
  };
  const askRemove = (which: Torrent[]) => {
    if (which.length) setOpen({ what: "remove", torrents: which });
  };
  const run = async (verb: "start" | "pause", which: Torrent[]) => {
    setError("");
    const failed: string[] = [];
    for (const t of which) {
      if (t.state === "removing") continue;
      try {
        // oxlint-disable-next-line no-await-in-loop
        await act(t.hash, verb);
      } catch (err) {
        failed.push(`${t.name}: ${messageOf(err)}`);
      }
    }
    setError(failed.join(" "));
  };
  const openSettings = async () => {
    try {
      setOpen({ what: "settings", settings: await getSettings() });
    } catch {
      // The page already says that the daemon can't be reached.
    }
  };

  /** What a key acts on: the selected torrents, or else the one last used. */
  const targets = () =>
    selection.torrents.length ? selection.torrents : shown.filter((t) => t.hash === cursor);
  const move = (by: number) => {
    const at = shown.findIndex((t) => t.hash === cursor);
    const next = shown[at < 0 ? 0 : Math.max(0, Math.min(shown.length - 1, at + by))];
    if (!next) return;
    setCursor(next.hash);
    focusRow(next.hash);
    if (one && !isPhone()) setPicked(next.hash);
  };
  const askRemoval = () => askRemove(targets());
  useKeys({
    ArrowDown: () => move(1),
    ArrowUp: () => move(-1),
    " ": () => cursor && selection.toggle(cursor, false),
    "mod+a": selection.toggleAll,
    p: () => {
      const which = targets();
      void run(which.every(isStopped) ? "start" : "pause", which);
    },
    Delete: askRemoval,
    Backspace: askRemoval,
    n: () => openAdd(NOTHING),
    "/": () => document.getElementById("filter")?.focus(),
    "?": () => setOpen({ what: "keys" }),
    Escape: () => (selection.torrents.length ? selection.clear() : one && back()),
  });

  return (
    <>
      <Header snapshot={snapshot}>
        <button id="open-settings" onClick={openSettings}>
          Settings
        </button>
        <button id="open-add" class="main" onClick={() => openAdd(NOTHING)}>
          Add torrent
        </button>
      </Header>
      {error && (
        <p id="notice" role="alert">
          {error} <button onClick={() => setError("")}>Dismiss</button>
        </p>
      )}
      <main class={one ? "picked" : ""}>
        <List
          torrents={torrents}
          shown={shown}
          word={word}
          onWord={setWord}
          group={group}
          onGroup={setGroup}
          sort={sort}
          onSort={(next: Sort) => {
            keepSort(next);
            setSort(next);
          }}
          open={one ? picked : ""}
          cursor={cursor}
          selected={selection.hashes}
          onOpen={pick}
          onCursor={setCursor}
          onSelect={selection.toggle}
          onSelectAll={selection.toggleAll}
          selection={
            selection.torrents.length ? (
              <div id="selected" role="group" aria-label="Selected torrents">
                <span aria-live="polite">{selection.torrents.length} selected</span>
                <button onClick={() => run("start", selection.torrents)}>Start</button>
                <button onClick={() => run("pause", selection.torrents)}>Pause</button>
                <button onClick={() => askRemove(selection.torrents)}>Remove</button>
                <button class="plain" onClick={selection.clear}>
                  Clear
                </button>
              </div>
            ) : null
          }
        />
        {one && (
          <section id="detail" aria-label="Details">
            <Detail
              key={one.hash}
              t={one}
              takeFocus={isPhone()}
              onBack={back}
              onRemove={() => askRemove([one])}
            />
          </section>
        )}
      </main>
      {open?.what === "add" && (
        <AddDialog
          offer={open.offer}
          room={snapshot.room}
          owed={torrents.reduce((n, t) => n + t.left, 0)}
          onChange={openAdd}
          onClose={closed("add")}
        />
      )}
      {open?.what === "remove" && (
        <RemoveDialog
          torrents={open.torrents}
          here={new Set(torrents.map((t) => t.hash))}
          onClose={closed("remove")}
        />
      )}
      {open?.what === "settings" && (
        <SettingsDialog
          settings={open.settings}
          snapshot={snapshot}
          onClose={closed("settings")}
          onSignedOut={onSignedOut}
          onKeys={() => setOpen({ what: "keys" })}
        />
      )}
      {open?.what === "keys" && <KeysDialog onClose={closed("keys")} />}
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
          Lost the connection to torrentd. Reconnecting.
        </p>
      )}
      {snapshot && <Main snapshot={snapshot} onSignedOut={signedOut} />}
    </div>
  );
}
