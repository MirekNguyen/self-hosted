# 2026-12-22 — BookOrbit

## Choice of library manager

The goal was to request a title and have the server pick a release, download it
and add it to a readable library. The official Anna's Archive endpoints checked on
December 22 showed a closure notice. In Shelfmark 1.8.0 the Z-Library mirror
requires a result from Anna's Archive. The user chose
[BookOrbit 3.13.0](https://github.com/bookorbit/bookorbit/releases/tag/v3.13.0)
for automatic release selection, retries and filing. BookOrbit owns the library.
Calibre, Calibre-Web Automated and Shelfmark were not deployed.

The [community Z-Library adapter](https://github.com/orbit-plugins/bookorbit-plugins-extra)
can search independently but requires an account and a trusted endpoint. It was
left uninstalled. No personal Z-Library credentials were used.

## Changes

- Added `apps/bookorbit.yml`, `charts/bookorbit/` and `volumes/bookorbit.volume.yml`.
  Pinned BookOrbit 3.13.0 and pgvector 1.0.0 for PostgreSQL 18 on Debian Trixie.
  PostgreSQL reported 18.7 and the `vector` extension reported 1.0.0.
- Prepared three retained volumes on the NVMe. The existing exFAT volume is
  read-only in BookOrbit. The application copies completed downloads into its
  staging area before verification and import.
- Bootstrapped locally with ingress disabled. Created the administrator and
  confirmed registration was closed before enabling Traefik and adding the
  DNS-only A record for `books.mirekng.com`. No passwords or keys went into Git.
- Added an in-repo Gutenberg adapter and weekly catalog job. The community
  adapter searches an endpoint excluded by Gutenberg's crawler policy.
  The local catalog contained 78,572 text records. The adapter checks file size
  because a matching direct EPUB without size or a format preference would
  score below BookOrbit's default auto-grab threshold.
- Connected Prowlarr indexers 9 and 3 and the existing qBittorrent WebUI login.
  Created only the `bookorbit` category. Retained existing global download and
  share limits. Revoked the temporary qBittorrent API key created while evaluating
  Shelfmark and removed both temporary Secrets and the inspection pod.
- Configured [automatic fulfillment and recovery](../bookorbit.md). Application
  settings and encrypted client credentials are persisted in the database.

## Verification

- Helm lint and render, server dry runs with ingress off and on, app-of-apps and
  child sync, and repeated source connection tests passed. All 19 Argo CD
  applications were Synced and Healthy.
- HTTP redirected to HTTPS with a valid wildcard certificate. Anonymous requests
  for library data, book files, requests and administrative endpoints returned 401.
- In the browser, searched for Jane Austen's *Pride and Prejudice*, selected
  **Get automatically** without a format override, and left the server to finish.
  With only Gutenberg enabled during this test, it auto-approved the request,
  selected Gutenberg 1342 (82/100), downloaded 609,131 bytes, verified the match
  (100/100), and filed the EPUB in Books in about 11 seconds.
- Verified the EPUB archive, opened the cover and text in the web reader,
  confirmed the library count after reload and reset the test reading position
  to unread. The title remains in Books as a working example.
- Enabled both torrent sources and repeated the release search. It returned
  3 Gutenberg, 6 Knaben and 6 The Pirate Bay results, with Gutenberg ranked
  first. qBittorrent reported v5.3.1 and the shared path was readable. No live
  torrent transfer was attempted. Amazon metadata queries returned 503 during
  this search; other metadata providers supplied the title.
- The admin browser and temporary setup API sessions were closed. Source
  and catalog tests live in `tests/bookorbit/`.

## Recovery snapshot

`~/.local/share/self-hosted/backups/bookorbit-2026-12-22/` on the workstation
contains `bookorbit.dump`, `files.tar.gz` and `SHA256SUMS` with restricted access.
The Secret recovery file is separate in `~/.local/secrets/bookorbit.env`.
The snapshot is sensitive and covers the initial deployment only.

Both checksums passed. Restored the dump into a temporary database created from
`template0` and verified the extension, one account, one library, one book,
the available request and imported download, three enabled sources and one
download client. The archived EPUB matched the live file's SHA-256
`cb0d439ee71c4a14f18249759ad5bf1f753b201a298ccb0b10b53536bf5818b6`.
Dropped the temporary database after verification.
