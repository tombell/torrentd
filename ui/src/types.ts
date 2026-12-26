// What the daemon's API answers. These mirror the views in app/hub.blood and app/settings.blood.

export type State =
  | "fetching"
  | "checking"
  | "downloading"
  | "seeding"
  | "done"
  | "paused"
  | "failed"
  | "removing";

export interface Torrent {
  name: string;
  hash: string;
  state: State;
  error: string;
  total: number;
  left: number;
  downloaded: number;
  uploaded: number;
  down_rate: number;
  up_rate: number;
  peers: number;
  known_peers: number;
  tracker: string;
  /** In seconds since 1970, or 0 when that isn't known. */
  added: number;
}

export interface Snapshot {
  torrents: Torrent[];
  dht_nodes: number;
}

export interface FileView {
  path: string;
  len: number;
  done: number;
}

export interface PeerView {
  address: string;
  client: string;
  has: number;
  sent: number;
  received: number;
  incoming: boolean;
}

export interface Detail {
  folder: string;
  pieces: number;
  piece_len: number;
  held: number;
  /** How much is held of each equal share of the pieces, in percent. */
  map: number[];
  private: boolean;
  trackers: string[];
  files: FileView[];
  peers: PeerView[];
}

/** The daemon has more settings than these. All of them must be sent back when saving. */
export interface Settings {
  folder: string;
  max_down: number;
  max_up: number;
  max_peers: number;
  private_trackers: string[];
  dht: boolean;
}
