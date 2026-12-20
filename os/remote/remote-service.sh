#!/usr/bin/env bash
# ============================================================
#  HP OS — Remote Control Service
#  Start: x11vnc (VNC :5900) + noVNC (:6080) + status server (:8080)
#  Live meekijken via IP, met QR-code en screenshot-stream.
# ============================================================
set -e

VNC_PORT=5900
NOVNC_PORT=6080
STATUS_PORT=8080
DISPLAY_NUM=${DISPLAY_NUM:-:0}
USER_NAME=${SUDO_USER:-$USER}

log() { echo "[HP Remote] $*"; }

# --- IP bepalen ---
get_ip() {
    hostname -I 2>/dev/null | awk '{print $1}' || ip route get 8.8.8.8 2>/dev/null | awk '{print $7}'
}
IP=$(get_ip)
log "IP: $IP"

# --- Wacht op X-server ---
log "Wachten op X-server ($DISPLAY_NUM)..."
for i in $(seq 1 30); do
    if [ -S "/tmp/.X11-unix/X${DISPLAY_NUM#:}" ]; then break; fi
    sleep 1
done

# --- 1. x11vnc starten ---
log "x11vnc starten op poort $VNC_PORT..."
# Wachtwoord: geen (alleen lokaal netwerk) of stel in met: x11vnc -storepasswd
x11vnc -display "$DISPLAY_NUM" \
    -rfbport $VNC_PORT \
    -forever -shared -nopw \
    -xkb -noxdamage \
    -o /tmp/x11vnc.log &
VNC_PID=$!
log "x11vnc PID: $VNC_PID"

# --- 2. noVNC (VNC in browser) ---
log "noVNC starten op poort $NOVNC_PORT..."
websockify --web=/usr/share/novnc $NOVNC_PORT localhost:$VNC_PORT &
NOVNC_PID=$!
log "noVNC PID: $NOVNC_PID"

# --- 3. Status server (live preview + info) ---
log "Status server starten op poort $STATUS_PORT..."
python3 /opt/hp-os-remote/status-server.py --port $STATUS_PORT &
STATUS_PID=$!
log "Status server PID: $STATUS_PID"

# --- 4. QR-code tonen in log ---
if command -v qrencode >/dev/null 2>&1; then
    log "Scan om te verbinden:"
    qrencode -t ansi256 "http://$IP:$NOVNC_PORT" 2>/dev/null || true
fi

log "=== Remote control actief ==="
log "  📊 Status + live preview : http://$IP:$STATUS_PORT"
log "  🖥️  Volledige bediening    : http://$IP:$NOVNC_PORT"
log "  🔑 SSH                    : ssh $USER_NAME@$IP"
log "  📱 VNC app (bijv. RealVNC): $IP:$VNC_PORT"

# --- Netjes afsluiten bij SIGTERM ---
trap "kill $VNC_PID $NOVNC_PID $STATUS_PID 2>/dev/null; exit 0" SIGTERM SIGINT
wait
