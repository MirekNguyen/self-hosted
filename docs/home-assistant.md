# Home Assistant

`https://home.mirekng.com` serves Home Assistant `2026.12.3` from
`linuxserver/homeassistant:2026.12.3`. `apps/home-assistant.yml` supplies
the values for `charts/home-assistant`, in namespace `home-assistant`.

The single pod uses `hostNetwork: true` and TCP port 8123. A rolling
update can leave the new pod waiting for the old pod to release the port.
`Recreate` stops the previous pod first. Expect a short outage during
upgrades: first boot can take several minutes while the image updates
Python package permissions. The readiness probe waits for port 8123.

`home-assistant-config-pvc` mounts `/storage/config/home-assistant` at
`/config` as UID/GID 1000. Back up the configuration, `.storage` and the
recorder database before updates. Check the rollout, version and HTTPS
endpoint after the Argo CD sync:

```sh
kubectl --context=k3s -n home-assistant rollout status deploy/home-assistant-deployment
kubectl --context=k3s -n home-assistant exec deploy/home-assistant-deployment -- cat /config/.HA_VERSION
curl -fsS -o /dev/null -w '%{http_code}\n' https://home.mirekng.com/
```

## Changelog

- [2026-12-21](changelog/2026-12-21-app-updates.md) — Upgraded to 2026.12.3 and resolved the host port conflict during upgrades.
