# qBittorrent

Server: `qbittorrent.mirekng.com`
Image: `linuxserver/qbittorrent:5.3.1_v2.1.3-ls495`

## Configuration

- **WebUI user**: binh
- **WebUI**: built-in qBittorrent WebUI. VueTorrent is disabled in `apps/qbittorrent.yml`.
- **CSRF protection**: disabled (required for reverse proxy access)
- **Clickjacking protection**: disabled (required for reverse proxy access)

### Download settings

| Setting | Value |
|---------|-------|
| Default save path | `/downloads/` |
| Temp/incomplete path | `/downloads/incomplete/` |
| Global download limit (`GlobalDLSpeedLimit`) | 61035 |
| Global upload limit (`GlobalUPSpeedLimit`) | 30517 |
| Max active downloads | 8 |
| Max active uploads | 8 |
| Max active torrents | 10 |
| Queueing | enabled |
| Add torrent stopped | false (starts immediately) |

[BookOrbit](bookorbit.md) uses category `bookorbit` with save path `/downloads`.
It authenticates via the WebUI, reads this volume read-only and copies books to
the NVMe. Update the client in BookOrbit if the WebUI password changes.

### Seeding settings

| Setting | Value |
|---------|-------|
| Max ratio | 1 |
| Max seeding time | 1440 minutes |
| Max inactive seeding time | 720 minutes |
| Share limit action | `RemoveWithContent` |

### Network

| Setting | Value |
|---------|-------|
| Listening port | 6881 |
| UPnP | disabled (correct for k8s) |
| DHT | enabled (via Preferences) |
| PEX | enabled (via proxy profiles) |
| Port forwarding | enabled |

### Logging

- File logging enabled, max 65KB, 1 day age, auto-delete old logs, backup enabled

## Known issues

- Sonarr and Radarr warn that automatic removal can delete a download
  before import. The pre-upgrade backup already had `RemoveWithContent`.
  The December update preserved the seeding and removal settings.
- VueTorrent remains disabled because of the earlier
  [alternative WebUI issue](https://github.com/qbittorrent/qBittorrent/issues/24030).

## Changelog

- [2026-12-22](changelog/2026-12-22-bookorbit.md) — Added the `bookorbit` category and verified the client login.

- [2026-12-21](changelog/2026-12-21-app-updates.md) — Pinned the 5.3.1 image build and verified the existing session and WebUI.

- [2026-04-10](changelog/2026-04-10-media-stack.md) — Seeding time changed from 1 minute to 60 minutes
- [2026-04-10](changelog/2026-04-10-media-stack-optimization.md) — Fixed seeding time in config file, created incomplete directory, cleaned up .DS_Store files, added VueTorrent via DOCKER_MODS
