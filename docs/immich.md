# Immich

`https://photos.mirekng.com` serves the web and mobile API through Traefik.
`apps/immich.yml` pins the [upstream Helm chart](https://github.com/immich-app/immich-charts/releases/tag/immich-0.14.0)
to `0.14.0` and overrides its shared server and machine-learning image version
to `v4.0.1`. All workloads run in `immich`.

| Workload | Version | Storage |
|----------|---------|---------|
| `immich-server` | `ghcr.io/immich-app/immich-server:v4.0.1` | `photos-pvc` at `/data`, node-local temporary cache at `/cache` |
| `immich-machine-learning` | `ghcr.io/immich-app/immich-machine-learning:v4.0.1` | Separate `/cache` for downloaded models (revision `v2`) |
| `immich-valkey` | Chart-pinned `9.2.2-alpine` | Temporary job queue; check for pending jobs before replacing the pod |
| `immich-postgres` | `ghcr.io/immich-app/postgres:19-vectorchord1.5.0` | `immich-db-pvc`, subdirectory `pg19` |

## Configuration

- The library remains at `/ext-storage/photos` on the Beelink. The server
  mounts it at `/data`. The `emptyDir` caches live on the NVMe.
  Replacing a pod clears its cache; models download again on first use.
- `server.controllers.main.strategy: Recreate` stops the previous server
  before the new one runs database migrations.
- The chart sets `IMMICH_CONFIG_MACHINE_LEARNING_URLS` to
  `http://immich-machine-learning:3003`. This takes precedence over the admin
  UI. The upgrade retained the existing `ViT-B-32__openai` model and its
  512-dimensional search index. Valkey is at `immich-valkey:6379`.
- The ingress uses the `ssl-certificate` TLS secret. When calling the API,
  send JSON for JSON endpoints. Immich v4 no longer supports v2 mobile
  clients. New shared links require an explicit `allowUpload: true` to
  accept uploads. See the [v4 migration guide](https://immich.app/blog/v4-migration)
  for shared-link permissions, response changes and security headers.

## Database

`apps/immich-db.yml` and `charts/immich-db` deploy a standalone PostgreSQL
server at `immich-postgres-service:5432`. The database and login are both
`immich`. Only the server and database receive the password from the
`immich-db-secret` Kubernetes Secret (key `password`, namespace `immich`).
Provision the Secret before bootstrapping either application. For an existing
cluster, restore the matching credential. Changing the Secret alone does not
change a PostgreSQL role's password.

The image supplies the PostgreSQL configuration and loads `vchord.so`.
PostgreSQL 19.0 uses data checksums, VectorChord 1.5.0 and pgvector 0.8.7.
The pod mounts a 128 MiB memory-backed `/dev/shm` and checks readiness with
`pg_isready`. `Recreate` prevents concurrent writers during a rollout.

`volumes/immich-db.volume.yml` defines the retained 5 GiB hostPath PV/PVC at
`/storage/config/immich-db`. `PGDATA` is `/var/lib/postgresql/data/pgdata`
in the container. The PVC subdirectory determines which cluster it sees:

| Host directory | Purpose |
|----------------|---------|
| `/storage/config/immich-db/pg19/pgdata` | Live PostgreSQL 19 cluster |
| `/storage/config/immich-db/pgdata` | Stopped PostgreSQL 16 cluster from before the v4 migration |

Keep the database major version paired with its directory. For another
major upgrade, rehearse a restore into an empty directory first. Never point
a new major version at the old data directory.

## Checks and recovery

```sh
curl -fsS https://photos.mirekng.com/api/server/version
kubectl --context=k3s -n immich exec deploy/immich-server -- immich-admin schema-check
kubectl --context=k3s -n immich exec deploy/immich-server -- curl -fsS http://immich-machine-learning:3003/ping
kubectl --context=k3s -n immich exec deploy/immich-postgres -- psql -X -U immich -d immich -c "SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','vchord');"
```

The [December migration log](changelog/2026-12-21-app-updates.md#immich-recovery) records
the backup paths and rollback sequence. Database dumps do not contain the
original photos or videos. Back up the library separately; see
[Immich backup and restore](https://docs.immich.app/administration/backup-and-restore/).

## Changelog

- [2026-12-21](changelog/2026-12-21-app-updates.md) — Immich v4.0.1 and PostgreSQL 19 migration.
- [2026-12-02](changelog/2026-12-02-app-updates.md) — Immich v3.4.2 and previous database image rollback.
- [2026-07-03](changelog/2026-07-03-immich.md) — Immich v3.0.1 and VectorChord.
