# 2026-12-02 — Update all apps to the latest released versions

Versions were taken from each project's latest **GitHub release** (not the
`latest` tag), then checked to exist as a pinned image tag.

| App | Before | After | Notes |
|-----|--------|-------|-------|
| Hermes | v0.22.5 | v0.23.6 | old `browser_*` tools removed in favour of `browser_exec`; Webapp off by default |
| Open WebUI | 0.12.4 | 0.13.5 | DB schema migrations |
| Immich (server + ML) | v3.3.5 | v3.4.2 | chart 0.13.4 is still the latest |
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

## Immich DB: attempted and reverted

`ghcr.io/tensorchord/cloudnative-vectorchord:16.15-1.1.1` crash-looped with
`exec: "-c": executable file not found`. The newer images are built only
for CloudNativePG: no `ENTRYPOINT` (no `docker-entrypoint.sh`), `Cmd: bash`,
no `PGDATA`/`PG_VERSION` env. They can't run as a plain Deployment. Reverted
to `16.9-0.4.3` (commit `40c6dcf`); the data was untouched because the
container never started. Immich was unavailable for about 4 minutes.

Upgrading VectorChord later requires a different standalone image (for
example `tensorchord/vchord-postgres`). The base OS/glibc may change, so
plan for a collation check/reindex. Backup:
`/storage/backups/pre-upgrade-2026-12-02/immich-db.pg_dumpall.sql.gz`.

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

## Verification

All 18 ArgoCD apps Synced/Healthy. Reported versions: Hermes 0.23.6
(Telegram connected, config schema 51 → 56), Open WebUI 0.13.5, Immich
3.4.2, Navidrome 0.65.0, Seerr 3.5.2, Radarr 7.0.3.10918 / Sonarr
5.0.0.3041 / Prowlarr 3.1.0.5799 (.NET 10.0.15), qBittorrent
5.3.1_v2.1.3-ls491, Jellyfin 12.4.0, Home Assistant 2026.11.3 (about 2 min of
first-start permission fixing), External Secrets v2.15.0 (Infisical store
Ready).

Cluster quirks seen: the ArgoCD repo-server was stuck `Unknown`, so the
pod was deleted. `argocd-applicationset-controller` has been crash-looping
for a long time (45k restarts, ApplicationSet cache sync timeout); this is
unrelated to the update. The old Home Assistant pod was deleted to release
its hostPort.
