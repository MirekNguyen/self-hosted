# BookOrbit

[Request a book](https://books.mirekng.com/requests) · [Books](https://books.mirekng.com/library/1) · [Request settings](https://books.mirekng.com/settings/admin/requests)

1. Search for the title and author. Leave **E-book**, **Automatic** and **Books** selected.
2. Select **Get automatically** on the matching result. The administrator's requests are approved immediately.
3. In **My requests**, open an **Available** request and select **Go to book** → **Read**. You can also download the file from its book page.

The site uses a local `admin` account. The initial password is on the workstation in
`~/.local/secrets/books-password.txt` (0600). Public registration is disabled. Change the
password in Account and keep the new one in a password manager. The initial contact
address `admin@books.mirekng.com` is a placeholder. SMTP and email recovery are unconfigured.

## How a request is filled

BookOrbit 3.13.0 manages the library, request queue and reader. It calls the request
feature **Beta**. Metadata searches and release searches are separate: finding a title
does not guarantee a downloadable edition. The release profile gives priority to:

| Order | Source | Automatic selection |
| --- | --- | --- |
| 1 | Project Gutenberg | Direct EPUB from `gutenberg.pglaf.org` |
| 2 | Prowlarr: Knaben and The Pirate Bay | EPUB |
| 3 | Same two indexers | PDF, AZW3 or MOBI |

The torrent tiers specify a minimum of one seeder and a 100 MiB limit. BookOrbit
applies the seed minimum when the indexer reports a count. It keeps the preferred
format of a multi-format release. Use **Choose a release** for manual selection.

The minimum automatic score is **80** with up to **3** attempts. Unfilled requests
are searched again on a 12-hour base interval, with backoff, for up to 60 days.
After download, BookOrbit verifies the work before filing. A score below **70**
holds it for review. Check **Needs action** for a missing match or failed verification.

The settings, account, library and encrypted client credentials live in PostgreSQL.
When rebuilding from scratch, configure these in Request settings:

- **Books**: writable `/books`, one folder per book, watch enabled. Set the default
  e-book destination to Books, folder `/books`. Set the profile tiers above using
  the new indexer IDs if they differ.
- **Project Gutenberg**: the chart mounts a local BookOrbit API v1 plugin. Enable
  the `gutenberg` adapter, with the fixed mirror `https://gutenberg.pglaf.org`.
- **Prowlarr**: two Torznab connections at
  `http://prowlarr-service.default.svc.cluster.local:9696/9/api` (Knaben) and
  `/3/api` (The Pirate Bay), with the Prowlarr key. E-book categories `7000`,
  `7020`; audiobooks disabled. Allow private addresses for these internal services.
- **qBittorrent**: `http://qbittorrent-service.default.svc.cluster.local:8080`,
  WebUI login, private addresses allowed, category `bookorbit`, identical remote
  and local `/downloads` paths. Disable hardlinks and removal of completed downloads.
  Existing global seeding rules apply. `RemoveWithContent` can remove a torrent
  before import if the share limit is reached too early.
- Anna's Archive is closed. Z-Library is unconfigured. Its separate community
  plugin requires a trusted endpoint and a personal account. Review third-party
  plugins before installation: they execute inside the BookOrbit server.

## Deployment and storage

`apps/bookorbit.yml` deploys `charts/bookorbit` via Argo CD in `default`.
Traefik serves HTTPS using `ssl-certificate`, with a DNS-only A record to the
Beelink. Network policies limit the web port to Traefik and the database port
to BookOrbit. The application runs as UID/GID 1000 with a read-only root filesystem.
PostgreSQL 18 uses `pgvector/pgvector:1.0.0-pg18-trixie`. Both deployments use
`Recreate`. Do not change PostgreSQL major versions without a migration.

| Claim | Beelink path | Container path |
| --- | --- | --- |
| `bookorbit-library-pvc` | `/storage/books` | `/books` |
| `bookorbit-data-pvc` | `/storage/config/bookorbit/data` | `/data` (covers, catalog, staging) |
| `bookorbit-postgres-pvc` | `/storage/config/bookorbit/postgres` | `/var/lib/postgresql/data` |
| `media-pvc` (existing) | `/ext-storage/media` | `/downloads` (read-only) |

The three new volumes are retained NVMe hostPaths. Their declared capacities are
binding sizes, not quotas. Monitor `/storage` free space. A path test may report
`EROFS` for hardlinks: read access and copying from the exFAT drive are intentional.

For a new cluster, create `volumes/bookorbit.volume.yml` and the `bookorbit-secret`
Secret **before** syncing the application. Keep ingress disabled until setup or
restore is complete. The workstation's `~/.local/secrets/bookorbit.env` (0600)
contains `POSTGRES_PASSWORD`, `JWT_SECRET`, `BOOK_REQUEST_ENCRYPTION_KEY` and
`SETUP_BOOTSTRAP_TOKEN`. Keep a secure backup of those values. Losing the request
key makes the stored client credentials unreadable.

```sh
kubectl --context=k3s create -f volumes/bookorbit.volume.yml
kubectl --context=k3s -n default create secret generic bookorbit-secret \
  --from-env-file="$HOME/.local/secrets/bookorbit.env"
```

For a fresh database, use a loopback port-forward to `service/bookorbit-service`
on port 3000 and the one-time setup token to create the administrator. Check
`/api/v1/auth/setup-status` for `needsSetup: false` and `allowRegistration: false`
before enabling ingress. Restore the original database and files for an existing installation.

### Gutenberg catalog

`bookorbit-gutenberg` refreshes the [machine-readable catalog](https://www.gutenberg.org/ebooks/offline_catalogs.html)
on Mondays at 03:23 Europe/Prague. It writes `/data/gutenberg/books.json` atomically.
A failed or unexpectedly small feed leaves the previous index in place. The plugin
matches titles locally, then checks at most four EPUBs with HEAD requests for
availability and size. Only a selected file is downloaded. To seed a fresh deployment
or force a refresh after the application has prepared `/data`:

```sh
job=bookorbit-catalog-$(date +%s)
kubectl --context=k3s -n default create job "$job" --from=cronjob/bookorbit-gutenberg
kubectl --context=k3s -n default wait --for=condition=complete "job/$job" --timeout=900s
kubectl --context=k3s -n default logs "job/$job"
```

Test plugin changes offline with `node --test tests/bookorbit/gutenberg.test.mjs`
and `python3 -B tests/bookorbit/test_catalog.py`. After an upgrade, check all three
indexers, the qBittorrent connection, EPUB import and the web reader.

## Backup and recovery

The [initial recovery snapshot](changelog/2026-12-22-bookorbit.md#recovery-snapshot)
is a one-time copy. For a current backup, pause new requests, wait for imports to
finish, and save these files together in a fresh private directory on the workstation:

```sh
umask 077
kubectl --context=k3s -n default exec deploy/bookorbit-postgres -- \
  pg_dump -U bookorbit -Fc -d bookorbit > bookorbit.dump
ssh beelink 'tar -C /storage --exclude="config/bookorbit/data/tmp" \
  --exclude="config/bookorbit/data/plugins/indexers/gutenberg/index.mjs" \
  -czf - config/bookorbit/data books' > files.tar.gz
sha256sum bookorbit.dump files.tar.gz > SHA256SUMS
```

To recover, verify `sha256sum -c SHA256SUMS`. Keep BookOrbit stopped through
GitOps during restore. Recreate the Secret from the matching environment file.
Restore `files.tar.gz` under `/storage` to **empty** target directories with UID/GID
1000. Restore the dump into an empty PostgreSQL 18 database with pgvector available:

```sh
kubectl --context=k3s -n default exec -i deploy/bookorbit-postgres -- \
  pg_restore -U bookorbit -d bookorbit --no-owner --no-acl \
    --single-transaction --exit-on-error < bookorbit.dump
```

Start the matching BookOrbit release and verify the existing account, book count,
reader, source credentials and request history before reopening ingress. Keep a
fresh backup of the current deployment before replacing any existing data.

## Changelog

- [2026-12-22: deployment and end-to-end verification](changelog/2026-12-22-bookorbit.md)
