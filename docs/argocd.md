# Argo CD

Host: `argocd.mirekng.com` (Traefik, wildcard `ssl-certificate`, `server.insecure` → TLS ends at Traefik)
Version: **v3.6.7** (Dex v2.46.0, Redis 8.10.1-alpine, Helm v4.3.3)

## How it is deployed

Argo CD manages itself through the `argocd` Application (`apps/argocd.yml`,
created by app-of-apps). `charts/argocd` is a **Kustomize** directory, not a
Helm chart:

```yaml
resources:
  - https://github.com/argoproj/argo-cd//manifests/cluster-install?ref=v3.6.7
  - ingress.yml
patches: server.insecure=true in argocd-cmd-params-cm; CRDs Prune=false,Delete=false
```

- `ServerSideApply=true` on the Application: the ApplicationSet CRD is too large
  for client-side apply (256 KiB `last-applied-configuration` limit).
- CRDs carry `argocd.argoproj.io/sync-options: Prune=false,Delete=false`. If a
  CRD were deleted, every Application would be deleted with it.
- Everything else (including `argocd-cm`) is the upstream default. Settings that
  should survive upgrades must be added as patches in `kustomization.yaml`.
  Changes made by hand are reverted by selfHeal.

Render locally: `kubectl --context=k3s kustomize charts/argocd`.

## Upgrading

1. Read `docs/operator-manual/upgrading/<from>-<to>.md` in the argo-cd repo for
   every minor version you skip.
2. Bump `?ref=` in `charts/argocd/kustomization.yaml`.
3. Optional dry-run:
   `kubectl --context=k3s kustomize charts/argocd | kubectl --context=k3s apply --server-side --force-conflicts --dry-run=server -f -`
4. Commit and push. Argo CD upgrades itself: pods restart, and syncs pause for
   about a minute.

If the upgrade breaks the controller so it can't sync itself, apply the
rendered output by hand with `kubectl --context=k3s apply --server-side --force-conflicts -f -`.
That is how the 2026-12-03 upgrade was bootstrapped.

## Helm compatibility

The repo-server uses Helm 4.3.3. Charts with external JSON Schema references
must bundle the definitions for validation. Immich chart 0.14.0 does so;
0.13.4 fails to render as published. Use the prepared [recovery bundle](changelog/2026-12-21-app-updates.md#immich-recovery)
if the previous chart is needed.

## Known quirks

- The repo-server sometimes hangs (`Unknown` pod / init `copyutil` "Already
  exists"). Every app then shows sync `Unknown`. Fix: delete the repo-server pod.

## Changelog

- [2026-12-21](changelog/2026-12-21-app-updates.md) — Upgraded to v3.6.7 and checked chart rendering with Helm 4.3.3.

- [2026-12-03](changelog/2026-12-03-argocd.md) — v3.3.6 → v3.6.4, self-managed via Kustomize, ApplicationSet crash loop fixed
