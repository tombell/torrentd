# torrentd

A BitTorrent daemon with a web UI, written in [Blood](https://github.com/anomalyco/blood). It runs in the background on macOS.

> Early work: it can't download anything yet. See [Phases](#phases).

## Design

One process, three kinds of thread, joined by bounded channels:

- **Engine:** one thread and one readiness queue. It owns all torrent state and all peer sockets, and never blocks.
- **Workers:** disk I/O, hashing and HTTP trackers.
- **HTTP:** the web UI, its JSON API and live updates. It sends commands to the engine and reads published snapshots.

Choices worth knowing:

- HTTP trackers go through `/usr/bin/curl`, because Blood's TLS is 1.3 only and unaudited, and many trackers only speak 1.2. The URL is passed over stdin, so passkeys never show in the process list.
- Private torrents will be refused unless their tracker is allowed by name. torrentd never pretends to be another client.
- A plain struct shared between threads must not be marked `linear`: that stops it being `Shareable`. Its linear fields already make it impossible to drop.

## Phases

| # | Scope | Status |
|---|---|---|
| 0 | Spike: engine loop, workers, HTTP server, HTTPS tracker request | Done |
| 1 | Torrent files, magnets, storage, piece checking | Done |
| 2 | Downloading, private torrent rules, no tracker requests to local addresses | |
| 3 | Seeding, limits, crash recovery | |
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
build/torrentd info FILE.torrent
build/torrentd verify FILE.torrent FOLDER
```

| Package | Holds |
|---|---|
| `pkg/bencode` | Bencode parser and writers |
| `pkg/metainfo` | Torrent files and magnet links |
| `pkg/storage` | Pieces mapped to files, safe paths, piece checking |
| `app` | The daemon and command line |
