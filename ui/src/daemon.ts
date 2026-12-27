import { useCallback, useEffect, useState } from "preact/hooks";

import { getDetail, onSignedOut, resume } from "./api.ts";
import type { Detail, Snapshot } from "./types.ts";

const RETRY_MS = 3000;
const DETAIL_MS = 1500;

export type Phase = "starting" | "out" | "in";

/** Keeps the session and the live state of the daemon. */
export function useDaemon() {
  const [phase, setPhase] = useState<Phase>("starting");
  const [offline, setOffline] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  // Changes to connect anew.
  const [turn, setTurn] = useState(0);

  const signedOut = useCallback(() => {
    setPhase("out");
    setSnapshot(null);
  }, []);

  useEffect(() => onSignedOut(signedOut), [signedOut]);

  useEffect(() => {
    if (phase !== "starting") return;
    let timer = 0;
    let live = true;
    resume().then(
      () => live && setPhase("in"),
      () => {
        if (!live) return;
        // Unless it told us to sign in, it can't be reached.
        setOffline(true);
        timer = window.setTimeout(() => setTurn((n) => n + 1), RETRY_MS);
      },
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [phase, turn]);

  useEffect(() => {
    if (phase !== "in") return;
    const events = new EventSource("/api/events");
    let timer = 0;
    events.addEventListener("message", (e: MessageEvent<string>) => {
      setOffline(false);
      setSnapshot(JSON.parse(e.data) as Snapshot);
    });
    events.addEventListener("error", () => {
      setOffline(true);
      // The browser gives up for good on an error answer, such as after a restart ended the session.
      if (events.readyState === EventSource.CLOSED) {
        timer = window.setTimeout(() => setPhase("starting"), RETRY_MS);
      }
    });
    return () => {
      events.close();
      clearTimeout(timer);
    };
  }, [phase]);

  const signedIn = useCallback(() => {
    setOffline(false);
    setPhase("in");
  }, []);
  return { phase, offline, snapshot, signedIn, signedOut };
}

/**
 * One torrent's details, asked for again and again while `hash` is on screen, and a function that
 * asks for them at once.
 */
export function useDetail(hash: string): [Detail | null, () => Promise<void>] {
  const [found, setFound] = useState<{ hash: string; detail: Detail } | null>(null);
  useEffect(() => {
    let live = true;
    let timer = 0;
    const load = async () => {
      try {
        const detail = await getDetail(hash);
        if (live) setFound({ hash, detail });
      } catch {
        // The next try or the live updates will tell.
      }
      if (live) timer = window.setTimeout(load, DETAIL_MS);
    };
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [hash]);
  const again = useCallback(async () => setFound({ hash, detail: await getDetail(hash) }), [hash]);
  return [found?.hash === hash ? found.detail : null, again];
}
