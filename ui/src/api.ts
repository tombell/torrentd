import { rangesOf } from "./skip.ts";
import type { Detail, Look, Settings } from "./types.ts";

let csrf = "";
let signedOut = () => {};

/** Sets what happens when the daemon no longer knows our session. */
export const onSignedOut = (run: () => void) => {
  signedOut = run;
};

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

async function call<T>(method: string, path: string, body?: BodyInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method, body: body ?? null, headers: { "X-CSRF-Token": csrf } });
  } catch (cause) {
    throw new Error("Can't reach torrentd.", { cause });
  }
  if (res.status === 401 && path !== "/api/login") {
    signedOut();
    throw new Error("Signed out.");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    // Not every answer has a body.
  }
  if (!res.ok) {
    const told = (data as { message?: string } | null)?.message;
    throw new Error(told ?? `torrentd answered ${res.status}.`);
  }
  return data as T;
}

interface Session {
  csrf: string;
}

export const resume = async () => {
  csrf = (await call<Session>("GET", "/api/session")).csrf;
};
export const signIn = async (password: string) => {
  csrf = (await call<Session>("POST", "/api/login", JSON.stringify({ password }))).csrf;
};
export const signOut = () => call<null>("POST", "/api/logout");

export const getDetail = (hash: string) => call<Detail>("GET", `/api/torrents/${hash}`);
export const act = (hash: string, verb: "start" | "pause" | "recheck") =>
  call<null>("POST", `/api/torrents/${hash}/${verb}`);
export const remove = (hash: string, data: boolean) =>
  call<null>("DELETE", `/api/torrents/${hash}?data=${data ? 1 : 0}`);
/** Downloads the torrent's files but for those in `skip`. */
export const chooseFiles = (hash: string, skip: Set<number>) =>
  call<null>("POST", `/api/torrents/${hash}/files`, rangesOf(skip));
/** Tells what a torrent file holds, without adding it. */
export const look = (file: File) => call<Look>("POST", "/api/look", file);
/** Adds a torrent file or a magnet link. */
export const add = (
  what: File | string,
  folder: string,
  paused: boolean,
  skip: Set<number> = new Set(),
) =>
  call<{ hash: string }>(
    "POST",
    `/api/torrents?paused=${paused ? 1 : 0}&folder=${encodeURIComponent(folder)}&skip=${rangesOf(skip)}`,
    what,
  );

export const getSettings = () => call<Settings>("GET", "/api/settings");
export const putSettings = (next: Settings) =>
  call<Settings>("PUT", "/api/settings", JSON.stringify(next));
