#!/bin/bash
set -euo pipefail
install -m 0755 "$(dirname "$0")/lightsail-health.py" /usr/local/sbin/ewap-health
cat > /etc/systemd/system/ewap-health.service <<'UNIT'
[Unit]
Description=Check EWAP resources and containers
After=docker.service

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 /usr/local/sbin/ewap-health
TimeoutStartSec=35
UNIT
cat > /etc/systemd/system/ewap-health.timer <<'UNIT'
[Unit]
Description=Monitor EWAP every five minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now ewap-health.timer
systemctl start ewap-health.service
