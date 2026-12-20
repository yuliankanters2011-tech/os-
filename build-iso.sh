#!/usr/bin/env bash
# ============================================================
#  HP OS — ISO Builder
#  Bouwt een bootbare Live ISO (XFCE + Waydroid + Remote)
#  Gebruik: sudo ./build-iso.sh
#  Vereist: Ubuntu/Debian met: xorriso squashfs-tools
#           grub-pc-bin mtools debootstrap
# ============================================================
set -euo pipefail

OS_NAME="HP OS"
OS_VERSION="1.0"
ISO_NAME="hp-os-${OS_VERSION}.iso"
WORKDIR="$(pwd)/build"
CHROOT="$WORKDIR/chroot"
ISO_DIR="$WORKDIR/iso"
MIRROR="http://archive.ubuntu.com/ubuntu"
RELEASE="noble"   # Ubuntu 24.04 LTS (stabiel, werkt op oude HP)
ARCH="amd64"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
log()  { echo -e "${GREEN}[HP OS]${NC} $*"; }
warn() { echo -e "${YELLOW}[WAARSCHUWING]${NC} $*"; }
die()  { echo -e "${RED}[FOUT]${NC} $*" >&2; exit 1; }

[[ $EUID -ne 0 ]] && die "Run als root: sudo ./build-iso.sh"

# --- Check tools ---
for tool in debootstrap mksquashfs xorriso grub-mkrescue; do
    command -v "$tool" >/dev/null 2>&1 || die "Ontbrekend: $tool — installeer met: sudo apt install debootstrap squashfs-tools xorriso grub-pc-bin mtools"
done

log "=== ${OS_NAME} v${OS_VERSION} bouwen ==="
log "Werkmap: $WORKDIR"
rm -rf "$WORKDIR"
mkdir -p "$CHROOT" "$ISO_DIR"/{casper,boot/grub,EFI/BOOT}

# --- 1. Debootstrap basis ---
log "[1/7] Debootstrap ${RELEASE} ${ARCH}..."
debootstrap --arch=$ARCH --variant=minbase $RELEASE "$CHROOT" "$MIRROR"

# --- 2. Pakketten installeren in chroot ---
log "[2/7] Pakketten installeren..."
cp os/packages.list "$CHROOT/packages.list"
# Waydroid repo toevoegen
cat > "$CHROOT/etc/apt/sources.list.d/waydroid.list" <<'EOF'
deb [signed-by=/usr/share/keyrings/waydroid.gpg] https://repo.waydro.id/ noble main
EOF
curl -s https://repo.waydro.id/waydroid.gpg -o "$CHROOT/usr/share/keyrings/waydroid.gpg" || warn "Waydroid key download mislukt — probeer handmatig"

chroot "$CHROOT" /bin/bash -e <<'CHROOT_EOF'
export DEBIAN_FRONTEND=noninteractive
apt-get update
# Installeer in batches (voorkomt geheugenproblemen op kleine machines)
while read -r pkg; do
  [[ "$pkg" =~ ^#.*$ || -z "$pkg" ]] && continue
  apt-get install -y --no-install-recommends "$pkg" || echo "WAARSCHUWING: $pkg mislukt"
done < /packages.list
apt-get clean
rm -rf /var/lib/apt/lists/*
CHROOT_EOF

# --- 3. HP OS bestanden kopiëren ---
log "[3/7] HP OS bestanden kopiëren..."
cp -r os/installer   "$CHROOT/opt/hp-os-installer"
cp -r os/desktop     "$CHROOT/opt/hp-os-desktop"
cp -r os/android     "$CHROOT/opt/hp-os-android"
cp -r os/remote      "$CHROOT/opt/hp-os-remote"
cp -r os/scripts     "$CHROOT/opt/hp-os-scripts"
cp os/boot/grub.cfg  "$CHROOT/boot/grub/grub.cfg"
chmod +x "$CHROOT/opt/hp-os-installer/installer.py"
chmod +x "$CHROOT/opt/hp-os-android/apk-installer.py"
chmod +x "$CHROOT/opt/hp-os-remote/remote-service.sh"
chmod +x "$CHROOT/opt/hp-os-remote/status-server.py"
chmod +x "$CHROOT/opt/hp-os-scripts/"*.sh

# --- 4. Gebruiker + autostart ---
log "[4/7] Gebruiker & autostart configureren..."
chroot "$CHROOT" /bin/bash -e <<'CHROOT_EOF'
useradd -m -s /bin/bash hpuser || true
echo "hpuser:hpuser" | chpasswd
echo "hp-os" > /etc/hostname
# Autostart installer in live sessie
mkdir -p /home/hpuser/.config/autostart
cat > /home/hpuser/.config/autostart/hp-os-installer.desktop <<'DESK'
[Desktop Entry]
Type=Application
Name=HP OS Installer
Exec=/usr/bin/python3 /opt/hp-os-installer/installer.py
X-GNOME-Autostart-enabled=true
DESK
chown -R hpuser:hpuser /home/hpuser/.config
# Remote service als systemd service
cat > /etc/systemd/system/hp-remote.service <<'SVC'
[Unit]
Description=HP OS Remote Control
After=graphical.target
[Service]
Type=simple
ExecStart=/opt/hp-os-remote/remote-service.sh
Restart=on-failure
User=hpuser
[Install]
WantedBy=multi-user.target
SVC
systemctl enable hp-remote.service || true
CHROOT_EOF

# --- 5. Kernel + initrd ---
log "[5/7] Kernel kopiëren..."
KERNEL=$(ls "$CHROOT"/boot/vmlinuz-* | head -1)
INITRD=$(ls "$CHROOT"/boot/initrd.img-* | head -1)
cp "$KERNEL" "$ISO_DIR/casper/vmlinuz"
cp "$INITRD" "$ISO_DIR/casper/initrd.img"
cp "$CHROOT"/boot/memtest86+.bin "$ISO_DIR/boot/" 2>/dev/null || true

# --- 6. SquashFS ---
log "[6/7] SquashFS comprimeren (kan 5-15 min duren)..."
mksquashfs "$CHROOT" "$ISO_DIR/casper/filesystem.squashfs" \
    -b 1M -comp xz -Xcompression-level 9 -noappend -quiet

# --- 7. ISO bouwen (BIOS + UEFI) ---
log "[7/7] ISO bouwen..."
cp os/boot/grub.cfg "$ISO_DIR/boot/grub/grub.cfg"
cp os/boot/grub.cfg "$ISO_DIR/EFI/BOOT/grub.cfg"
grub-mkrescue -o "$ISO_NAME" \
    -d /usr/lib/grub/i386-pc \
    --modules="part_msdos part_gpt fat iso9660" \
    "$ISO_DIR" 2>/dev/null || \
xorriso -as mkisofs -o "$ISO_NAME" \
    -V "HP_OS_LIVE" -J -r -l \
    -b boot/grub/i386-pc/eltorito.img -no-emul-boot \
    -boot-load-size 4 -boot-info-table \
    -eltorito-alt-boot -e EFI/BOOT/efiboot.img -no-emul-boot \
    "$ISO_DIR"

log "=== KLAAR! ==="
log "ISO: $(pwd)/$ISO_NAME ($(du -h "$ISO_NAME" | cut -f1))"
log ""
log "Nu naar USB schrijven:"
log "  sudo dd if=$ISO_NAME of=/dev/sdX bs=4M status=progress conv=fsync"
log "  (vervang /dev/sdX door jouw USB — check met: lsblk)"
log ""
log "Of gebruik Rufus / Balena Etcher (kies DD Image mode)."
