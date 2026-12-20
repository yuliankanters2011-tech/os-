#!/usr/bin/env bash
# HP OS — First Boot setup (draait 1x na installatie)
set -e
log() { echo "[First Boot] $*"; }

log "HP detectie..."
/opt/hp-os-scripts/hp-detect.sh || true

log "Waydroid initialiseren (Android)..."
if command -v waydroid >/dev/null 2>&1; then
    waydroid init -s GAPPS -f 2>/dev/null || waydroid init -f 2>/dev/null || true
    systemctl enable waydroid-container 2>/dev/null || true
    log "Waydroid klaar — installeer APK's via APK-installer"
fi

log "Remote control starten..."
systemctl enable hp-remote.service 2>/dev/null || true
/opt/hp-os-remote/remote-service.sh &

log "Updates controleren..."
apt-get update -qq 2>/dev/null || true

log "Klaar! Welkom bij HP OS."
touch /var/lib/hp-os-first-boot-done
