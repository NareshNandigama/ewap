#!/usr/bin/env bash
set -euo pipefail
umask 077

release=$1
registry_user=$2
install_root=/home/ubuntu/ewap
runtime_env="$install_root/.env.stack-local"
cd "$release"

# Reuse the live Compose project and its existing persistent volumes.
exec 9>"$install_root/.deploy.lock"
flock -n 9
test -f "$runtime_env"
systemctl cat ewap-demo.service >/dev/null
python3 "$release/scripts/lightsail_runtime_preflight.py" "$runtime_env"

IFS= read -r registry_token
export DOCKER_CONFIG
DOCKER_CONFIG=$(mktemp -d)
trap 'rm -rf -- "$DOCKER_CONFIG"' EXIT
printf '%s\n' "$registry_token" | docker login ghcr.io --username "$registry_user" --password-stdin
unset registry_token

compose=(docker compose --project-name ewap-local --env-file "$runtime_env" -f compose.local.yml -f compose.release.json)
"${compose[@]}" config --quiet
python3 "$release/scripts/lightsail_backup.py" "$install_root" "$release"
"${compose[@]}" pull api migrate worker web ai-service

# The existing Compose dependency graph runs migrate and requires it to succeed
# before the API starts. Keep earlier releases for a schema-compatible rollback.
"${compose[@]}" up -d --no-build --wait --wait-timeout 300

# Nginx resolves upstream container IPs at startup.
"${compose[@]}" exec -T gateway nginx -s reload
"${compose[@]}" run --rm --no-deps --entrypoint node \
  -v "$release/scripts/local-smoke.mjs:/verify/local-smoke.mjs:ro" \
  migrate /verify/local-smoke.mjs

curl -fsS --max-time 15 http://127.0.0.1:18080/api/v1/health/ready >/dev/null
if [[ -L "$install_root/active-release" ]]; then
  ln -sfn "$(readlink "$install_root/active-release")" "$install_root/previous-release"
fi
ln -sfn "$release" "$install_root/.active-release.next"
mv -Tf "$install_root/.active-release.next" "$install_root/active-release"

# On reboot, use the same digest-pinned Compose files as the last healthy rollout.
mkdir -p /etc/systemd/system/ewap-demo.service.d
cat > /etc/systemd/system/ewap-demo.service.d/10-release.conf <<'UNIT'
[Service]
ExecStart=
ExecStart=/usr/bin/docker compose --project-name ewap-local --env-file /home/ubuntu/ewap/.env.stack-local -f /home/ubuntu/ewap/active-release/compose.local.yml -f /home/ubuntu/ewap/active-release/compose.release.json up -d --no-build --wait --wait-timeout 300
ExecStop=
ExecStop=/usr/bin/docker compose --project-name ewap-local --env-file /home/ubuntu/ewap/.env.stack-local -f /home/ubuntu/ewap/active-release/compose.local.yml -f /home/ubuntu/ewap/active-release/compose.release.json stop
TimeoutStartSec=360
UNIT
systemctl daemon-reload
bash "$release/scripts/install-lightsail-health.sh"
