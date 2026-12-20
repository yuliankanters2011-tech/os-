#!/usr/bin/env bash
# HP OS — USB schijf installatie helper
# Gebruik: sudo ./usb-install.sh /dev/sdX
# WIST de schijf! Alleen voor USB-HDD/SSD bestemd voor HP OS.
set -euo pipefail

DEV="${1:-}"
[[ -z "$DEV" ]] && { echo "Gebruik: sudo $0 /dev/sdX  (check met: lsblk)"; exit 1; }
[[ "$DEV" == "/dev/sda" ]] && { echo "⛔ /dev/sda is meestal je interne schijf — weiger!"; exit 1; }

echo "=== HP OS USB Installatie ==="
echo "Schijf: $DEV"
lsblk "$DEV"
echo ""
read -p "⚠️  ALLE gegevens op $DEV worden gewist. Doorgaan? (ja/NEE) " -r
[[ "$REPLY" != "ja" ]] && { echo "Geannuleerd."; exit 0; }

echo "[1/5] Partities maken (GPT)..."
parted -s "$DEV" mklabel gpt
parted -s "$DEV" mkpart ESP fat32 1MiB 513MiB
parted -s "$DEV" set 1 esp on
parted -s "$DEV" mkpart root ext4 513MiB 100%

echo "[2/5] Formatteren..."
mkfs.fat -F 32 "${DEV}1"
mkfs.ext4 -F "${DEV}2"

echo "[3/5] Mounten..."
mkdir -p /mnt/hpos
mount "${DEV}2" /mnt/hpos
mkdir -p /mnt/hpos/boot/efi
mount "${DEV}1" /mnt/hpos/boot/efi

echo "[4/5] Systeem kopiëren (rsync)..."
rsync -aAXHv --exclude=/dev/* --exclude=/proc/* --exclude=/sys/* --exclude=/mnt/* / /mnt/hpos/

echo "[5/5] Bootloader installeren..."
grub-install --target=x86_64-efi --efi-directory=/mnt/hpos/boot/efi --bootloader-id=hpos "$DEV" || \
grub-install --target=i386-pc "$DEV"
update-grub || true

echo ""
echo "✅ HP OS geïnstalleerd op $DEV"
echo "   Haal USB eruit, start opnieuw op, kies USB in F9 bootmenu."
umount /mnt/hpos/boot/efi /mnt/hpos || true
