#!/usr/bin/env bash
# Build a bootable Ubuntu-based HP OS live ISO (BIOS + UEFI).
# Run on Ubuntu 24.04 with root: sudo ./build-iso.sh
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
WORKDIR="${WORKDIR:-$ROOT/build}"
CHROOT="$WORKDIR/chroot"
ISO_DIR="$WORKDIR/iso"
ISO_NAME="${ISO_NAME:-$ROOT/hp-os-1.0.1-amd64.iso}"
RELEASE=noble
ARCH=amd64
MIRROR=https://archive.ubuntu.com/ubuntu

fail() { printf 'HP OS build error: %s\n' "$*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || fail 'Start als root: sudo ./build-iso.sh'
for tool in debootstrap mksquashfs xorriso grub-mkrescue; do
    command -v "$tool" >/dev/null || fail "Ontbrekend hulpprogramma '$tool'. Installeer: debootstrap squashfs-tools xorriso grub-pc-bin grub-efi-amd64-bin mtools"
done
[[ -f "$ROOT/os/boot/grub.cfg" ]] || fail 'Start dit script vanuit de HP OS repository.'

cleanup() {
    for mountpoint in "$CHROOT/run" "$CHROOT/sys" "$CHROOT/proc" "$CHROOT/dev"; do
        mountpoint -q "$mountpoint" && umount -lf "$mountpoint" || true
    done
}
trap cleanup EXIT
rm -rf "$WORKDIR"
mkdir -p "$CHROOT" "$ISO_DIR/casper" "$ISO_DIR/boot/grub"

echo '[1/6] Ubuntu Noble base installeren...'
debootstrap --arch="$ARCH" --variant=minbase "$RELEASE" "$CHROOT" "$MIRROR"
printf 'deb %s %s main universe restricted multiverse\n' "$MIRROR" "$RELEASE" > "$CHROOT/etc/apt/sources.list"
printf 'deb %s %s-updates main universe restricted multiverse\n' "$MIRROR" "$RELEASE" >> "$CHROOT/etc/apt/sources.list"
printf 'deb http://security.ubuntu.com/ubuntu %s-security main universe restricted multiverse\n' "$RELEASE" >> "$CHROOT/etc/apt/sources.list"
printf 'hp-os\n' > "$CHROOT/etc/hostname"

# Mount kernel interfaces for package installation inside the target.
mount --bind /dev "$CHROOT/dev"
mount -t proc proc "$CHROOT/proc"
mount -t sysfs sys "$CHROOT/sys"
mount --bind /run "$CHROOT/run"
cp "$ROOT/os/packages.list" "$CHROOT/tmp/hp-os-packages.list"

# Waydroid is optional: a missing upstream repo must not break the base ISO.
if curl -fsSL https://repo.waydro.id/waydroid.gpg -o "$CHROOT/tmp/waydroid.gpg"; then
    install -D -m 0644 "$CHROOT/tmp/waydroid.gpg" "$CHROOT/usr/share/keyrings/waydroid.gpg"
    printf 'deb [signed-by=/usr/share/keyrings/waydroid.gpg] https://repo.waydro.id/ noble main\n' > "$CHROOT/etc/apt/sources.list.d/waydroid.list"
    echo waydroid >> "$CHROOT/tmp/hp-os-packages.list"
fi

cat > "$CHROOT/tmp/install-hpos-packages" <<'CHROOT_EOF'
#!/bin/bash
set -e
export DEBIAN_FRONTEND=noninteractive
apt-get update
grep -vE '^[[:space:]]*(#|$)' /tmp/hp-os-packages.list | xargs -r apt-get install -y --no-install-recommends
apt-get clean
rm -rf /var/lib/apt/lists/* /tmp/*
CHROOT_EOF
chmod +x "$CHROOT/tmp/install-hpos-packages"
echo '[2/6] Desktop en systeemsoftware installeren...'
chroot "$CHROOT" /tmp/install-hpos-packages

# Install project applications and configure the live desktop.
echo '[3/6] HP OS configureren...'
install -d "$CHROOT/opt/hp-os" "$CHROOT/etc/skel/.config/autostart" "$CHROOT/etc/skel/.config/xfce4/xfconf/xfce-perchannel-xml" "$CHROOT/etc/skel/Desktop" "$CHROOT/etc/lightdm/lightdm.conf.d" "$CHROOT/etc/lightdm/lightdm-gtk-greeter.conf.d" "$CHROOT/usr/share/backgrounds/hp-os"
cp -a "$ROOT/os/." "$CHROOT/opt/hp-os/"
cp "$ROOT/os/desktop/"*.desktop "$CHROOT/etc/skel/Desktop/"
cp "$ROOT/os/desktop/xfce-config/"*.xml "$CHROOT/etc/skel/.config/xfce4/xfconf/xfce-perchannel-xml/"
cp "$ROOT/os/desktop/wallpaper.svg" "$CHROOT/usr/share/backgrounds/hp-os/hp-landscape.svg"
cat > "$CHROOT/etc/lightdm/lightdm-gtk-greeter.conf.d/50-hp-os.conf" <<'EOF'
[greeter]
theme-name=Arc-Dark
icon-theme-name=Papirus-Dark
font-name=Noto Sans 10
background=/usr/share/backgrounds/hp-os/hp-landscape.svg
EOF
chmod +x "$CHROOT/opt/hp-os/installer/installer.py" "$CHROOT/opt/hp-os/android/apk-installer.py" "$CHROOT/opt/hp-os/remote/remote-service.sh" "$CHROOT/opt/hp-os/remote/status-server.py" "$CHROOT/opt/hp-os/scripts/"*.sh
cat > "$CHROOT/etc/lightdm/lightdm.conf.d/50-hp-os.conf" <<'EOF'
[Seat:*]
autologin-user=hpuser
autologin-user-timeout=0
user-session=xfce
EOF
install -d "$CHROOT/etc/skel/.config/autostart"
cat > "$CHROOT/etc/skel/.config/autostart/hp-remote.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=HP OS Remote Control
Exec=/opt/hp-os/remote/remote-service.sh
X-GNOME-Autostart-enabled=true
EOF
chroot "$CHROOT" /bin/bash -e <<'CHROOT_EOF'
useradd -m -s /bin/bash -G sudo,audio,video,plugdev hpuser || true
printf 'hpuser:hpuser\n' | chpasswd
cp -a /etc/skel/. /home/hpuser/
chown -R hpuser:hpuser /home/hpuser
systemctl enable NetworkManager lightdm ssh avahi-daemon || true
CHROOT_EOF

# Kernel and initramfs for casper live boot.
echo '[4/6] Live boot bestanden maken...'
KERNEL=$(find "$CHROOT/boot" -maxdepth 1 -name 'vmlinuz-*' -type f | sort -V | tail -1)
INITRD=$(find "$CHROOT/boot" -maxdepth 1 -name 'initrd.img-*' -type f | sort -V | tail -1)
[[ -n "$KERNEL" && -n "$INITRD" ]] || fail 'Kernel/initramfs ontbreken na pakketinstallatie.'
cp "$KERNEL" "$ISO_DIR/casper/vmlinuz"
cp "$INITRD" "$ISO_DIR/casper/initrd.img"
printf '%s\n' "$(du -sx --block-size=1 "$CHROOT" | cut -f1)" > "$ISO_DIR/casper/filesystem.size"
chroot "$CHROOT" dpkg-query -W -f='${Package} ${Version}\n' > "$ISO_DIR/casper/filesystem.manifest"

# Unmount host interfaces before squashing so host runtime files never enter the image.
cleanup
# Avoid copying ephemeral state and reduce image size.
rm -rf "$CHROOT/var/cache/apt/archives/"*.deb "$CHROOT/tmp/"* "$CHROOT/var/tmp/"*
echo '[5/6] Rootbestand comprimeren...'
mksquashfs "$CHROOT" "$ISO_DIR/casper/filesystem.squashfs" -comp xz -b 1M -noappend -processors "$(nproc)"
cp "$ROOT/os/boot/grub.cfg" "$ISO_DIR/boot/grub/grub.cfg"

# grub-mkrescue creates hybrid BIOS/UEFI boot media; Rufus can write the ISO in DD mode.
echo '[6/6] Hybride ISO bouwen...'
grub-mkrescue -o "$ISO_NAME" "$ISO_DIR"
printf '\nGereed: %s (%s)\n' "$ISO_NAME" "$(du -h "$ISO_NAME" | cut -f1)"
printf 'Rufus: selecteer dit ISO-bestand en schrijf naar een USB. De gekozen USB wordt gewist.\n'
