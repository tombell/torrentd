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
  /** Bytes to download, without skipped files, and how many are missing. */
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

/** The room for downloads. */
export interface Room {
  /** `gone` when it isn't connected. */
  drive: "there" | "gone" | "unknown";
  free: number;
}

export type Reach = "both" | "v4" | "v6" | "nobody" | "unknown";

export interface Snapshot {
  torrents: Torrent[];
  room: Room;
  dht: boolean;
  dht_nodes: number;
  peer_port: number;
  /** How peers from outside reached us in the last day. `nobody` when none did though they had time. */
  reach: Reach;
}

export interface FileView {
  /** Its place in the torrent. Some places hold padding, which isn't listed. */
  index: number;
  path: string;
  len: number;
  done: number;
  skipped: boolean;
}

/** What a torrent file holds. */
export interface Look {
  name: string;
  files: FileView[];
}

export interface PeerView {
  address: string;
  client: string;
  has: number;
  sent: number;
  received: number;
  incoming: boolean;
  encrypted: boolean;
}

export interface Detail {
  folder: string;
  pieces: number;
  piece_len: number;
  held: number;
  /** Pieces that hold nothing but skipped files. */
  skipped: number;
  /** How much is held of each equal share of the pieces, in percent. */
  map: number[];
  private: boolean;
  /** Hosts only, which of them is in use, and the seconds until it's asked again. */
  trackers: string[];
  tracker: number;
  ask_in: number;
  /** Whether its peers may come from the DHT. */
  dht: boolean;
  /** Empty for a private torrent. */
  magnet: string;
  /** Bytes a second, oldest first, one reading each `speed_ms`. */
  speed_ms: number;
  down_speeds: number[];
  up_speeds: number[];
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
