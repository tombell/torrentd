import type { Torrent } from "./types.ts";

export const torrent = (over: Partial<Torrent>): Torrent => ({
  name: "a",
  hash: "0",
  state: "downloading",
  error: "",
  total: 1000,
  left: 0,
  downloaded: 0,
  uploaded: 0,
  down_rate: 0,
  up_rate: 0,
  peers: 1,
  known_peers: 1,
  tracker: "none",
  added: 0,
  ...over,
});
