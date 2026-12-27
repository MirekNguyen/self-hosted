# Ferrofin

Add **[https://ferrofin.mirekng.com](https://ferrofin.mirekng.com)** as another server in a Jellyfin client, or open it in a browser. Select **Mira Ferrofin** and sign in with the Jellyfin username and password from the December 27 copy. Clients may report **Jellyfin Server 12.4.0** for compatibility. The deployed binary is [Ferrofin v1.6.2](https://github.com/mangoleaf/ferrofin/releases/tag/v1.6.2).

[**Mira Jellyfin**](https://tv.mirekng.com) remains the primary server. It has its own server ID, sessions, API keys and database. New watch progress, favorites, account changes and settings stay on the server where you make them. Both servers can see new files in the same three media directories. Leave integrations pointed at Jellyfin during the trial.

## Data and access

| Content | Beelink path | Ferrofin path | Access |
| --- | --- | --- | --- |
| Config, cache, database, metadata | `/storage/config/ferrofin` | `/config` | Read/write, `ferrofin-config-pvc` |
| Anime, Movies, TV Shows | `/ext-storage/media/{anime,movies,tv-shows}` | `/downloads/{anime,movies,tv-shows}` | Read-only subdirectories of `media-pvc` |
| Initial snapshot | `/storage/backups/ferrofin-2026-12-27` | Outside the pod | Private to the node account |

- The database is `/config/data/data/jellyfin.db`. **Never open this migrated file with Jellyfin** or mount the live Jellyfin config PVC in Ferrofin. The two programs can apply incompatible migrations.
- `/config/data/root/default` contains the three library definitions. `/config/data/metadata` contains artwork. Ferrofin imported `system.xml`, `network.xml`, `encoding.xml`, `branding.xml` and per-library XML into JSON. After adoption use the dashboard or the corresponding JSON files.
- TMDb, OMDb, MusicBrainz, Studio Images and Open Subtitles settings were imported. Jellyfin .NET plugins such as AniDB, Ani-Sync, AniList and Trakt were left on Jellyfin. Their sync behavior and credentials were not transferred to Ferrofin. Media deletes and writes alongside video files are blocked by the mounts.

## Deployment and playback

[Argo CD values](../apps/ferrofin.yml) · [Helm chart](../charts/ferrofin/) · [Retained volume](../volumes/ferrofin.volume.yml)

- A single `Recreate` replica runs on `beelink` as UID/GID 1000. The init container checks for a database, configuration and nonempty library directories before starting. The server and sidecar run without privileges or a service account token.
- Cloudflare has a DNS-only A record to `109.239.79.2`. Traefik redirects HTTP to HTTPS and serves `ssl-certificate`. The NetworkPolicy admits Traefik on ports 8096 and 8097. Ferrofin trusts the cluster pod subnet `10.42.0.0/24` for forwarded addresses.
- Traefik routes `POST /Items/{id}/PlaybackInfo` through the OpenResty sidecar on 8097. It sets `AlwaysBurnInSubtitleWhenTranscoding` on JSON requests for clients such as Streamyfin and Fladder. The web UI, WebSockets and media streams go directly to Ferrofin on 8096.
- The `ferrofin-render-device` DaemonSet registers only `/dev/dri/renderD128` with the kubelet using `squat/generic-device-plugin:0.3.0`. Ferrofin requests one `devices.mirekng.com/ferrofin-render` resource, uses group 993 and the Intel iHD driver. If the pod is Pending, check the DaemonSet, node allocatable resources and device group before changing permissions.

## Health and recovery

```sh
kubectl --context=k3s -n argocd get app ferrofin jellyfin
kubectl --context=k3s -n default get deploy/ferrofin-deployment ds/ferrofin-render-device
curl -fsS https://ferrofin.mirekng.com/health/ready
curl -fsS https://ferrofin.mirekng.com/System/Info/Public
```

Expect `ready`, `Mira Ferrofin` and `StartupWizardCompleted: true`. Anonymous requests to `/Startup/Configuration` and `/Users` should return HTTP 401. A setup wizard indicates a missing or incorrect data directory. Disable ingress in Git immediately if this happens.

To end a trial, select `tv.mirekng.com` in the client. No database restoration is needed. To take Ferrofin offline, set `ingress.enabled: false` in its Application and `spec.replicas: 0` in its Deployment template, push to `kubernetes` and verify the pod has stopped. Leave Jellyfin running.

For a Ferrofin backup or restore, stop Ferrofin as above. Save the **entire** `/storage/config/ferrofin` directory, including `system_id` and any SQLite side files. Restore a matching-version backup into an empty directory with the same ownership and mode `0700`. Start one replica with ingress disabled. Verify the server ID, setup status, accounts, playback and libraries before re-enabling ingress.

The initial snapshot is a separate, pre-adoption Jellyfin copy on the same NVMe. It contains sensitive settings and credentials. Check it on Beelink with `cd /storage/backups/ferrofin-2026-12-27 && sha256sum --quiet -c SHA256SUMS`. To start over from it, [repeat the selective import](changelog/2026-12-27-ferrofin.md#copy-and-adoption) in an empty private directory; copying the full snapshot would also copy Jellyfin's identity and tokens. Re-importing loses subsequent trial changes. For a future cutover, decide which watch history to retain first.

## Changelog

- [2026-12-27: isolated Jellyfin import, playback and recovery checks](changelog/2026-12-27-ferrofin.md)
