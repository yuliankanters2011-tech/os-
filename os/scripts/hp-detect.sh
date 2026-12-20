#!/usr/bin/env bash
# HP OS — HP hardware detectie & optimalisatie
# Detecteert HP Slimline 450 en vergelijkbare modellen
set -e

log() { echo "[HP Detect] $*"; }

MODEL=$(cat /sys/devices/virtual/dmi/id/product_name 2>/dev/null || echo "Onbekend")
VENDOR=$(cat /sys/devices/virtual/dmi/id/sys_vendor 2>/dev/null || echo "Onbekend")
CPU=$(lscpu | grep "Model name" | cut -d: -f2 | xargs)
RAM=$(free -h | awk '/Mem:/ {print $2}')

log "Vendor : $VENDOR"
log "Model  : $MODEL"
log "CPU    : $CPU"
log "RAM    : $RAM"

# --- HP Slimline 450 optimalisatie ---
if echo "$MODEL" | grep -qi "Slimline 450"; then
    log "✅ HP Slimline 450 gedetecteerd — optimalisaties toepassen..."
    # Energiebeheer voor AMD A8/A10
    if lscpu | grep -qi AMD; then
        echo "ondemand" > /sys/devices/system/cpu/cpu0/cpufreq/scaling_governor 2>/dev/null || true
        log "CPU governor: ondemand (energiezuinig)"
    fi
    # WiFi power-save uit voor stabiliteit
    iwconfig wlan0 power off 2>/dev/null || true
    # USB autosuspend uit (voorkomt USB-HDD slaapproblemen)
    echo "disabled" > /sys/bus/usb/devices/*/power/control 2>/dev/null || true
    log "USB autosuspend uitgeschakeld (USB-HDD blijft wakker)"
fi

# --- Algemene optimalisaties voor oudere pc's ---
# Swappiness verlagen (meer RAM gebruiken, minder swap)
sysctl -w vm.swappiness=10 2>/dev/null || true
# Cache pressure
sysctl -w vm.vfs_cache_pressure=50 2>/dev/null || true
# I/O scheduler voor HDD/USB
for d in /sys/block/sd*/queue/scheduler; do
    echo "bfq" > "$d" 2>/dev/null || echo "deadline" > "$d" 2>/dev/null || true
done
log "Kernel optimalisaties toegepast (swappiness, cache, I/O)"

# --- Drivers check ---
log "WiFi drivers:"
lspci -k | grep -A2 -i network || true
log "Grafische kaart:"
lspci | grep -i vga || true

log "HP detectie voltooid."
