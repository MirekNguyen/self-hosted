# 2026-12-02 — Update all apps to the latest released versions

Versions were taken from each project's latest **GitHub release** (not the
`latest` tag), then checked to exist as a pinned image tag.

| App | Before | After | Notes |
|-----|--------|-------|-------|
| Hermes | v0.22.5 | v0.23.6 | old `browser_*` tools removed in favour of `browser_exec`; Webapp off by default |
| Open WebUI | 0.12.4 | 0.13.5 | DB schema migrations |
| Immich (server + ML) | v3.3.5 | v3.4.2 | chart 0.13.4 is still the latest |
| Immich DB | 16.9-0.4.3 | 16.15-1.1.1 | Immich runs `ALTER EXTENSION vchord UPDATE` + reindex itself (supported range `>=0.3 <2`) |
| Radarr | 6.4.4 | 7.0.3 | .NET 10, media info migration |
| Prowlarr | 2.6.5 | 3.1.0 | .NET 10 |
| Sonarr | develop-5.0.0.2701-ls198 | develop-5.0.0.3041-ls213 | stays on v5 pre-release (v4 stable can't read the v5 DB) |
| Navidrome | 0.64.2 | 0.65.0 | Last.fm no longer a default agent (`deezer,listenbrainz`) |
| Home Assistant | 2026.10.4 | 2026.11.3 | 2026.12.0 not yet published by linuxserver |
| Jellyseerr (Seerr) | v3.5.1 | v3.5.2 | |
| qBittorrent | 5.3.0 | 5.3.1 | |
| Jellyfin | 12.4ubu2604-ls57 | 12.4ubu2604-ls62 | same Jellyfin 12.4, newer linuxserver build |
| Jellyfin sidecar | openresty `alpine` | `1.31.9.1-alpine` | pinned instead of floating |
| External Secrets chart | 2.14.0 | 2.15.0 | |

Unchanged (already latest): Bazarr 1.6.2, FlareSolverr v3.5.2, cert-manager v1.21.3.

ArgoCD itself (v3.3.6, latest v3.6.4) is not managed from this repo
(`charts/argocd` only holds the ingress/config) and was not touched.

## Backups taken first

On the Beelink in `/storage/backups/pre-upgrade-2026-12-02/` (mode 700):
`*.tar.zst` of the config dirs of radarr, prowlarr, sonarr, bazarr,
qbittorrent, jellyseerr, navidrome, home-assistant, open-webui, hermes data
(without caches) and `immich-db.pg_dumpall.sql.gz`.

Consistent SQLite copies made with the backup API:
- `/opt/data/backups/{state,kanban,response_store}.db.pre-v0.23.6` (Hermes)
- `/app/backend/data/webui.db.pre-0.13.5` (Open WebUI)

## Other changes

- `charts/immich-db`: `strategy: Recreate`, so an image update never runs two
  postmasters on the same hostPath `PGDATA`.
