# 2026-12-21 — Application upgrades and Immich v4 migration

All 18 Argo CD Applications reconciled as Synced and Healthy after the
upgrade. The public Immich API returned v4.0.1 at 20:37:01 UTC, 84 seconds
after the last v3 server pod stopped. All 26,115 original files were
accessible at their recorded sizes.

## Releases

Compared upstream releases with published container images and Helm charts.
The pins live in `apps/`, the custom charts and the Argo CD Kustomize overlay.
All active application and init containers use versioned images.

| Component | Previous | Deployed |
|---|---|---|
| Immich server and machine learning | v3.4.2 | v4.0.1 |
| Immich chart | 0.13.4 | 0.14.0 |
| Valkey (chart-managed) | 9.1.2 | 9.2.2-alpine |
| PostgreSQL / VectorChord / pgvector | 16.9 / 0.4.3 / 0.8.0 | 19.0 / 1.5.0 / 0.8.7 |
| cert-manager | v1.21.3 | v1.22.0 |
| External Secrets | 2.15.0 | 3.0.0 |
| Argo CD | v3.6.4 | v3.6.7 |
| Hermes | v0.23.6 | v1.0.8 |
| Open WebUI | 0.13.5 | 0.14.3 |
| Home Assistant | 2026.11.3 | 2026.12.3 |
| Bazarr | 1.6.2 | 1.6.3 |
| Sonarr | `develop-5.0.0.3041-ls213` | `develop-5.0.0.3190-ls218` |
| Jellyfin | `12.4ubu2604-ls62` | `12.4ubu2604-ls64` |
| OpenResty subtitle proxy | `1.31.9.1-alpine` | `1.31.9.1-2-alpine` |
| qBittorrent | `5.3.1` | `5.3.1_v2.1.3-ls495` |
| Radarr | `7.0.3` | `7.0.3.10918-ls331` |
| Prowlarr | `3.1.0` | `3.1.0.5799-ls173` |
| Seerr permissions init container | `alpine:latest` | `alpine:3.25.1` |

- [Radarr 7.1.2.11103](https://github.com/Radarr/Radarr/releases/tag/v7.1.2.11103)
  and [Prowlarr 3.2.1.5871](https://github.com/Prowlarr/Prowlarr/releases/tag/v3.2.1.5871)
  were published on GitHub on December 20. Both Servarr `master` feeds and
  the stable LinuxServer images on Docker Hub and GHCR still served the
  previous releases. The LinuxServer release pages confirmed both pins. Check for the two
  newer images on the next update.
- Sonarr stays on the v5 develop channel because v4 stable cannot read its
  current database. Jellyfin and qBittorrent received newer container builds
  of the same upstream versions.
- Seerr v3.5.2, FlareSolverr v3.5.2 and Navidrome 0.65.0 were current.
  Updated stale chart metadata and pinned Seerr's Alpine init container.

## Immich migration

Read the [v4 migration guide](https://immich.app/blog/v4-migration) and
[v4.0.1 notes](https://github.com/immich-app/immich/releases/tag/v4.0.1).
The previous VectorChord already met v4's minimum of 0.4. PostgreSQL 19 was
recommended and optional. Used the standalone Immich image after the
[earlier CloudNativePG image failed to start](2026-12-02-app-updates.md).

1. Restored a rehearsal dump to an isolated PG19 instance and ran the v4
   migrations there without mounting the live library. Checked row counts,
   the asset inventory, collation, indexes and schema.
2. Created `immich-db-secret` out of band. Only PostgreSQL and the Immich
   server receive the new password. Initialized the new cluster in the
   `pg19` subdirectory of `immich-db-pvc` outside the Service selector.
3. Drained queues, set server replicas to zero via GitOps (`09502ff`),
   confirmed the old pod and client connections were gone and took the
   final PG16 dump. Restored with `psql` in one transaction with
   `ON_ERROR_STOP=1`, replacing the dump's empty `search_path` with
   `public, pg_catalog` for the vector types. Compared the restored data,
   analyzed the database, checkpointed it and stopped the staging pod.
4. Switched `apps/immich-db.yml` and `charts/immich-db` to the new directory
   (`97a4eb6`). Confirmed PG19 was serving the matching inventory before
   enabling the new server and ML images in `apps/immich.yml` (`3f95f89`).
   Kept the PG16 directory intact. The chart supplies `/cache` on local
   storage and sets the ML URL. No custom ML endpoint or map style needed
   migration. The existing storage template and CLIP model were retained.

### Verification and client changes

- Before and after: 26,115 assets (26,105 active), 25 albums, 1 user, 252
  people, 7,301 faces, 15,554 search embeddings and 7,301 face embeddings.
  The SHA-256 of ordered asset IDs, original paths and stored checksums
  matched at each cutover stage. Checked every original on disk for
  accessibility, regular file type and size. No mismatches. File contents
  were not independently rehashed.
- A startup schema warning coincided with the geodata index rebuild.
  Subsequent `immich-admin schema-check` runs reported up-to-date migrations
  and no drift. Zero invalid indexes or unvalidated constraints. Collation
  matched the host libraries, data checksums were on and vector search
  returned neighbors. Initial Valkey connection retries cleared.
- Checked all six library markers, public UI, ping, version and protected
  user endpoint. Tested v2 model downloads, 512-dimensional text and image
  embeddings, face detection and OCR. The visual tests used a packaged icon.
- Mobile clients must use v3 or v4. New shared links default to uploads off.
  API clients should use JSON on JSON endpoints and the dedicated original
  download route. Default Helmet headers can affect custom map sources and
  cross-origin embeds.

## Backups

On the Beelink: `/storage/backups/pre-upgrade-2026-12-21/` (3.2 GiB,
root-only directory `0700`, files `0600`). Verified all 21 entries in
`SHA256SUMS`, including:

- Ten application configuration archives with checked SQLite snapshots:
  Bazarr, Hermes, Home Assistant, Jellyfin, Seerr (`jellyseerr`), Open WebUI,
  Prowlarr, qBittorrent, Radarr and Sonarr. Caches and logs were excluded.
- Argo CD configuration and RBAC, CRDs, issuers and secret stores.
- `immich-pg16-final.sql.gz`, `immich-pg19-v4.sql.gz`, the rehearsal dump
  and two asset inventory fingerprints. `immich-pg19-secret.json.gz` holds
  the matching PG19 Secret. Treat the entire backup as sensitive.
- `immich-v3-recovery.tar.gz` with recovery charts, Application manifests
  and a README. The manifests reference a separately provisioned credential.

The backup is local to the same machine and excludes photos and media.
`/ext-storage/photos` and `/ext-storage/media` share a disk with only
36 GiB free (99% used) at the time of the upgrade.

## Immich recovery

Prefer recovery on PG19 using a current backup and its matching media. The
stopped PG16 database reflects the library at 20:35 UTC on December 21.
Reverting to it would lose later database changes and could leave originals
and metadata inconsistent.

If a v3 rollback is necessary, verify `SHA256SUMS` and extract
`immich-v3-recovery.tar.gz` outside the repository. Follow its README:

1. Drain jobs, stop v4 via GitOps and preserve PG19 and the corresponding
   library. Plan how to reconcile changes since the cutover.
2. Verify `/storage/config/immich-db/pgdata/PG_VERSION` is `16`. Prepare
   `immich-pg16-recovery` in namespace `immich` with the PG16 role's
   credential. Keep the PG19 Secret and `pg19/pgdata` intact.
3. Deploy the bundled v3 chart and Application with **zero** server replicas.
   After reconciliation, switch the database Application to the bundled
   PG16 chart. Check data and rotate the historical PG16 credential and
   its Secret together before reopening access.
4. Once the media and database agree, restore one v3 server replica in a
   separate commit and verify storage, schema and clients.

The published 0.13.4 chart fails on Argo CD's Helm 4.3.3 because of a remote
schema reference. The recovery copy embeds its packaged common 5.2.1 schema.
Tested both replica counts with that Helm version and ran Kubernetes server
dry runs for the recovery manifests. No live downgrade was performed.

## Other checks

- **Infrastructure:** the issuer and wildcard certificate are Ready. The four
  affected External Secrets CRDs already served and stored only `v1` before
  [v3](https://external-secrets.io/latest/guides/migration-3.0/). Verified
  Infisical and a fresh `SecretSynced` result. Migrated the three remaining
  reusable templates to `v1`; the archived apps remain inactive.
- **Argo CD:** upgraded after Immich chart 0.14.0 bundled its schema.
  Validated all 61 resources, kept CRD deletion protections and checked all
  controllers, including ApplicationSet. Hard-refreshed all 18 Applications.
- **Hermes and Open WebUI:** SQLite integrity checks passed. Hermes retained
  285 sessions and 8,732 messages, migrated config 56 → 60, and reconnected
  to Telegram after plugin installation. Checked login redirects, rejected
  anonymous access and confirmed authenticated model listing. No generic
  webhook was configured. Open WebUI retained 39 chats and two memories;
  one user and zero folders limited the impact of the new shared-folder
  memory behavior. Checked health, version, the OIDC provider in app config
  and the redirect from the SSO login endpoint.
- **Home Assistant and media:** `Recreate` prevents the host-network port
  conflict and overlapping writers on shared volumes. Home Assistant now
  waits for TCP 8123 before becoming Ready; the public UI returned HTTP 200.
  Verified Seerr's init container and API, Jellyfin's render device and proxy
  configuration, Bazarr's SignalR connections, qBittorrent's WebUI and torrent
  count, the Servarr APIs, Navidrome and FlareSolverr.
- **Existing warnings:** Sonarr reported unavailable notifications; its
  pre-upgrade snapshot already showed ntfy failures. Sonarr and Radarr warn
  that qBittorrent may delete completed downloads before import. Preserved
  the existing `RemoveWithContent` policy and notification credentials.
