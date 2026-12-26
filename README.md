# torrentd

A BitTorrent daemon with a web UI, written in [Blood](https://github.com/anomalyco/blood). It runs in the background on macOS.

> Early work: it downloads and seeds single torrents from the command line. There's no daemon to add torrents to yet. See [Phases](#phases).

## Design

One process, three kinds of thread, joined by channels:

- **Engine:** one thread and one readiness queue. It owns all torrent state and all peer sockets, and never blocks.
- **Workers:** disk I/O, hashing and HTTP trackers.
- **HTTP:** the web UI, its JSON API and live updates. It sends commands to the engine and reads published snapshots.

Choices worth knowing:

- HTTP trackers go through `/usr/bin/curl`, because Blood's TLS is 1.3 only and unaudited, and many trackers only speak 1.2. The URL is passed over stdin, so passkeys never show in the process list.
- Private torrents are refused unless their tracker is allowed by name, and then only allowed trackers are used. torrentd never pretends to be another client.
- Trackers and peers on private networks are refused, so a torrent file can't make torrentd call services on your network. Each tracker name is resolved once, checked, and connected to at that exact address.
- When a piece fails its check, the bad copy is kept until a good one arrives. Comparing them shows which peer sent bad blocks, so honest peers are never banned with it.
- A plain struct shared between threads must not be marked `linear`: that stops it being `Shareable`. Its linear fields already make it impossible to drop.
- State is saved every minute, on completion and on exit, after the data is flushed. At the next start, saved pieces are trusted only if every file's size and time still match; everything else is hashed again. So a crash or `kill -9` never loses a verified piece.
- `pkg/peername` is the only C binding: Blood's standard library can't tell who connected to a socket.

## Phases

| # | Scope | Status |
|---|---|---|
| 0 | Spike: engine loop, workers, HTTP server, HTTPS tracker request | Done |
| 1 | Torrent files, magnets, storage, piece checking | Done |
| 2 | Downloading, private torrent rules, no tracker requests to local addresses | Done |
| 3 | Seeding, limits, crash recovery | Done |
| 4 | Daemon, JSON API, CLI, launchd | |
| 5 | Web UI | |
| 6 | Magnets, DHT, peer exchange | |
| 7 | Hardening: a week with 50 torrents | |

Later: Linux, uTP, port mapping, local discovery, protocol encryption, BitTorrent v2.

## Development

```sh
blood check
blood lint
blood test
mkdir -p build && blood build torrentd.main -o build/torrentd
build/torrentd download FILE.torrent FOLDER          # --seed keeps uploading afterwards
build/torrentd info FILE.torrent
build/torrentd verify FILE.torrent FOLDER
```

| Package | Holds |
|---|---|
| `pkg/bencode` | Bencode parser and writers |
| `pkg/metainfo` | Torrent files and magnet links |
| `pkg/storage` | Pieces mapped to files, safe paths, piece checking |
| `pkg/wire` | Peer protocol messages |
| `pkg/tracker` | HTTP and UDP tracker messages |
| `pkg/swarm` | Which blocks to ask which peer for, and who may download from us |
| `pkg/peername` | The address of a connected peer |
| `app` | The daemon and command line |
