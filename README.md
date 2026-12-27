# ![torrentd](docs/assets/banner.svg)

A BitTorrent daemon with a web UI, written in [Blood](https://github.com/anomalyco/blood). It runs in the background on macOS.

> Early work: usable, but not yet proven over a long run. See [Phases](#phases).

## Install

Needs macOS and Blood `0.0.22`.

```sh
mkdir -p build ~/.local/bin
blood build torrentd.main -o build/torrentd
cp build/torrentd ~/.local/bin/
~/.local/bin/torrentd password
~/.local/bin/torrentd install
```

To download to an external drive, give `torrentd` Full Disk Access under System Settings › Privacy & Security. macOS may forget that when the program is replaced, unless each build is signed with the same certificate.

## Use

```sh
torrentd password                     # for the web UI
torrentd install                      # run at login, under launchd
torrentd add FILE.torrent [FOLDER]    # or a magnet link, in quotes
torrentd list
torrentd pause NAME                   # also start, recheck, and remove [--delete-data]
torrentd settings                     # show them all
torrentd settings max_up 5000         # KiB a second
torrentd settings dht off             # on by default, for public torrents only; also in the web UI
```

In the web UI you can also choose which files of a torrent to download, as you add it or later under Files. A magnet link added paused fetches its file list and stops there, so you can choose first.

`torrentd` alone lists every command. To open the web UI to other machines on a Tailscale network, set `web_address` to this machine's Tailscale address and `hosts` to its Tailscale name, then restart.

Peers can only connect to you if your router lets them. Settings in the web UI says whether any from outside has; if not, forward the peer port (51500, TCP and UDP) to this machine in your router.

Everything is kept in `~/Library/Application Support/torrentd`, or in `TORRENTD_HOME`. The folder must be private to you, as it holds torrents with passkeys, the password's hash, and the token the command line uses.

## Design

One process, three kinds of thread, joined by channels:

- **Engine:** one thread and one readiness queue. It owns all torrent state and all peer sockets, and never blocks.
- **Workers:** disk I/O, hashing and HTTP trackers.
- **HTTP:** the web UI, its JSON API and live updates. It sends commands to the engine and reads published snapshots.

Choices worth knowing:

- HTTP trackers go through `/usr/bin/curl`, because Blood's TLS is 1.3 only and unaudited, and many trackers only speak 1.2. The URL is passed over stdin, so passkeys never show in the process list.
- Private torrents are refused unless their tracker is allowed by name, and then only allowed trackers are used. torrentd never pretends to be another client.
- Private torrents never use the DHT or peer exchange, and their details aren't given to peers who only have a link. A magnet link can't say that its torrent is private, so one is refused when a tracker in it carries what looks like a personal key and isn't allowed by name. With an allowed tracker, the torrent is treated as private from the start.
- A link that gives no such hint is looked up in the DHT before anyone can know it's private. Once the details show that it is, it's refused and leaves the DHT. For private trackers, prefer the torrent file.
- Up to four peers at a time send a magnet link's details, each all of them, so a wrong copy names its sender.
- Trackers and peers on private networks are refused, so a torrent file can't make torrentd call services on your network. Each tracker name is resolved once, checked, and connected to at that exact address.
- Peers may connect encrypted. torrentd dials in the clear first, and again with encryption when a peer doesn't answer, as some accept nothing else. This gets past simple filters but isn't privacy: the method (RC4, and keys without any proof of who sent them) is the one every client has, and is weak.
- When a piece fails its check, the bad copy is kept until a good one arrives. Comparing them shows which peer sent bad blocks, so honest peers are never banned with it.
- A plain struct shared between threads must not be marked `linear`: that stops it being `Shareable`. Its linear fields already make it impossible to drop.
- Pieces are fetched and checked whole, so a skipped file can still appear on disk when it shares a piece with a wanted one. It holds only that part, though its size may read as the full one. Skipping a file never deletes anything.
- Trackers are told what's missing of the whole torrent, skipped files included, and that a download completed only when every file is there.
- State is saved every minute, on completion and on exit, after the data is flushed. At the next start, saved pieces are trusted only if every file's size and time still match; everything else is hashed again. So a crash or `kill -9` never loses a verified piece.
- The web server answers only to host names it knows, which stops DNS rebinding. Browsers sign in with a password (Argon2id), and each change needs a token from the session.
- A browser can't change the download folder, addresses or host names, and can only add torrents under the download folder. Otherwise the password alone would let someone write anywhere on the machine. The command line can, with a token from the home folder.
- Memory is bounded over all torrents, not per torrent. Unfinished pieces share 32 MB, though each torrent may always have one. Sockets are read into one shared buffer, and an idle connection keeps none. Request and read-ahead windows start small and grow with a peer's speed.
- macOS keeps freed memory in the process until others run short, so torrentd hands it back every 30 seconds.
- `pkg/native` holds the only five C calls: both ends of a connection, where this program is, how much room a drive has, and giving freed memory back.
- Whether the peer port is open is judged only by peers that connected from outside in the last day. No outside service is asked, and with IPv6 a peer on your own network doesn't count, though it has a public address.
- When the drive with the download folder isn't connected, the header says so. A folder left behind where the drive was doesn't count as the drive, so the startup drive's room is never shown for it.

## Phases

| # | Scope | Status |
|---|---|---|
| 0 | Spike: engine loop, workers, HTTP server, HTTPS tracker request | Done |
| 1 | Torrent files, magnets, storage, piece checking | Done |
| 2 | Downloading, private torrent rules, no tracker requests to local addresses | Done |
| 3 | Seeding, limits, crash recovery | Done |
| 4 | Daemon, JSON API, CLI, launchd | Done, except the reboot test |
| 5 | Web UI | Done |
| 6 | Magnets, DHT (IPv4), peer exchange | Done |
| 7 | Hardening: a week with 50 torrents | Not finished: the longest run is 35 minutes, at 49 to 72 MB of memory |
| 8 | Telling whether peers can connect from outside | Done |
| 9 | Encrypted connections | Done |

Later: Linux, uTP, port mapping, local discovery, BitTorrent v2.

## Development

```sh
blood check
blood lint
blood test
mkdir -p build && blood build torrentd.main -o build/torrentd
build/torrentd download FILE.torrent FOLDER          # or a magnet link: one torrent, without the daemon; --seed keeps uploading
build/torrentd info FILE.torrent
build/torrentd verify FILE.torrent FOLDER
```

The web UI is built into the program through `app/assets.blood`, which is committed, so building torrentd needs only Blood. Changing `ui/` needs Node and pnpm, at the versions in `ui/mise.toml`:

```sh
cd ui
pnpm install
TORRENTD_URL=http://127.0.0.1:9191 pnpm dev          # live reload, against a running daemon
pnpm run check                                       # format, lint, types and tests
sh ../scripts/embed.sh                               # builds it into app/assets.blood
```

| Package | Holds |
|---|---|
| `pkg/bencode` | Bencode parser and writers |
| `pkg/metainfo` | Torrent files and magnet links |
| `pkg/storage` | Pieces mapped to files, safe paths, piece checking |
| `pkg/wire` | Peer protocol messages |
| `pkg/tracker` | HTTP and UDP tracker messages |
| `pkg/swarm` | Which blocks to ask which peer for, and who may download from us |
| `pkg/extend` | Extension messages: a torrent's details, and peer exchange |
| `pkg/veil` | Encrypted connections, without the sockets |
| `pkg/dht` | A DHT node, without the sockets |
| `pkg/native` | C calls |
| `ui` | The web UI, in Preact and TypeScript, built with Vite |
| `app` | The daemon and command line |

## License

BSD 3-Clause. See [LICENSE](LICENSE).
