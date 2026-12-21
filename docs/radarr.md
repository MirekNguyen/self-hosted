# Radarr

Server: `radarr.mirekng.com`
Image: `linuxserver/radarr:7.0.3.10918-ls331`

## Configuration

- **API key**: stored in app config (`/config/config.xml`)
- **Branch**: master
- **Auth**: Forms (required)
- **Analytics**: disabled
- **Database**: SQLite

### Root folders

| Path | Purpose |
|------|---------|
| `/downloads/movies` | Movies |

### Download client

- **qBittorrent** (id 4) — connected, enabled

### Indexers (via Prowlarr)

- 1337x — enabled (min seeders: 5)
- Nyaa.si — enabled (min seeders: 2, radarr compatibility on)
- The Pirate Bay — enabled (min seeders: 5)
- YTS — enabled (min seeders: 1, movies only)

### Settings

- **RSS sync interval**: 15 minutes (was 30)

### Media management

- `copyUsingHardlinks`: true — hardlinks work because `/downloads` is the same filesystem across all media apps
- `importExtraFiles`: true (`srt`)
- `downloadPropersAndRepacks`: preferAndUpgrade
- `createEmptyMovieFolders`: false
- `deleteEmptyFolders`: false
- `rescanAfterRefresh`: always

### Naming

- `renameMovies`: true
- `standardMovieFormat`: `{Movie CleanTitle} ({Release Year}) [{Quality Full}]{[MediaInfo VideoDynamicRangeType]}{[Mediainfo AudioCodec}{ Mediainfo AudioChannels]}{[MediaInfo VideoCodec]}{-Release Group}`
- `movieFolderFormat`: `{Movie CleanTitle} ({Release Year})`
- `colonReplacementFormat`: dash

### Quality profiles in use

- Any, SD, HD-720p, HD-1080p (upgrades enabled, cutoff: Bluray-1080p), Ultra-HD, HD-720p/1080p

### Notifications

- **ntfy.sh** (id 1) — server: `ntfy.mirekng.com`, user: `binh`, topic: `radarr`

## Known issues

Sonarr and Radarr warn that qBittorrent can remove completed downloads before import. See [the share limits](qbittorrent.md#seeding-settings).

## Changelog

- [2026-12-21](changelog/2026-12-21-app-updates.md) — Pinned the stable LinuxServer build and verified the API.

- [2026-04-10](changelog/2026-04-10-media-stack.md) — Enabled extra file import (.srt), removed dead Transmission client, image update 6.0.4 -> 6.1.1
- [2026-04-10](changelog/2026-04-10-media-stack-optimization.md) — Enabled movie renaming, enabled quality upgrades for HD-1080p, removed dead Ruddarr webhook
- [2026-04-10](changelog/2026-04-10-indexer-overhaul.md) — RSS sync interval 30min -> 15min, indexer min seeders tuned
