# HP OS — Lichtgewicht OS voor je HP Slimline (USB-schijf)

> Een Mint-achtig, lichtgewicht Linux-systeem dat draait op een iets oudere HP-pc
> (zoals de HP Slimline 450-a101nd), geïnstalleerd op een **USB-harde schijf**,
> met een **mooie Windows-achtige installer**, **Android APK-ondersteuning**
> en **live remote control via je IP-adres**.

![HP OS Desktop](demo/preview.svg)

---

## ✨ Wat zit erin?

| Functie | Beschrijving |
|---|---|
| 🖥️ **Desktop** | XFCE — licht, snel, Mint-achtig (groen accent, startmenu, taakbalk). Draait soepel op 4 GB RAM. |
| 💿 **Installer** | Windows-achtige wizard: Welkom → Taal → Schijf kiezen → Gebruiker → Installeren → Klaar. Formatteert je USB-schijf automatisch. |
| 📱 **Android APK's** | Waydroid ingebouwd: installeer `.apk`-bestanden met dubbelklik, sleep-en-drop, of via de APK-installer. Inclusief F-Droid. |
| 📡 **Remote Control** | Live meekijken & besturen via je IP: `http://<IP>:8080` (status + live preview) en `http://<IP>:6080` (volledige VNC in je browser). QR-code om snel te verbinden. |
| 🔧 **HP-optimalisatie** | Auto-detectie van HP-hardware, WiFi/Bluetooth-drivers, energiebeheer voor oudere CPU's. |
| 💾 **USB-first** | Live USB én installatie op USB-HDD/SSD. Werkt ook vanaf interne schijf. |
| 🔒 **Veilig** | Geen telemetry, open source, updates via Debian/Ubuntu-repo's. |

---

## 🚀 Snel starten (demo in je browser)

Wil je het eerst **live zien** zonder iets te installeren?

```bash
cd demo
python3 -m http.server 8000
# Open: http://localhost:8000
```

Je krijgt een klikbare desktop met installer, Android-venster en remote-control live view.

---

## 💿 ISO bouwen & op USB zetten

### 1. Bouw de ISO (op Ubuntu 24.04)

```bash
sudo apt install debootstrap squashfs-tools xorriso grub-pc-bin grub-efi-amd64-bin mtools
sudo ./build-iso.sh
# Resultaat: hp-os-1.0.1-amd64.iso
```

Of start **Actions → Build HP OS ISO → Run workflow** in GitHub. De artifact is 14 dagen beschikbaar na een geslaagde build. De eerste bootbare image is een minimale live-image; Android support is afhankelijk van Waydroid en compatibele kernelmodules/hardware.

### 2. Schrijf naar USB (min. 8 GB, liefst USB-HDD/SSD)

```bash
# LET OP: vervang /dev/sdX door JOUW USB-schijf (check met: lsblk)
sudo dd if=hp-os.iso of=/dev/sdX bs=4M status=progress conv=fsync
```

Of gebruik **Rufus** (Windows) / **Balena Etcher** — kies "DD Image mode".

### 3. Opstarten op de HP

1. USB erin, pc aan
2. Tijdens opstarten **`F9`** (Boot Menu) of **`F10`** (BIOS) indrukken
3. Kies je USB-schijf → HP OS start live
4. Klik op **"HP OS installeren"** op het bureaublad
5. Kies je USB-schijf → **Installeren** → klaar! (5–10 min)

> 💡 **Tip:** Zet in BIOS (F10) SATA op AHCI en Secure Boot uit als de USB niet wil booten.

---

## 📱 Android APK's draaien

- **Dubbelklik** op een `.apk` → wordt automatisch geïnstalleerd via Waydroid
- Of open **APK-installer** in het startmenu en sleep het bestand erin
- Android-apps verschijnen als vensters op je bureaublad (zoals een telefoon in je pc)
- Inclusief: **F-Droid** (vrije app-winkel) — geen Google-account nodig

Zie [docs/ANDROID.md](docs/ANDROID.md).

---

## 📡 Remote control via IP

Na installatie start de remote service automatisch:

| Wat | Adres |
|---|---|
| 📊 Statuspagina + live preview | `http://<IP-van-pc>:8080` |
| 🖥️ Volledige bediening (VNC in browser) | `http://<IP-van-pc>:6080` |
| 🔑 SSH (terminal) | `ssh <gebruiker>@<IP>` |
| 📱 Snel verbinden | Scan de QR-code in **Remote Control** app |

Zie [docs/REMOTE.md](docs/REMOTE.md).

---

## 📁 Projectstructuur

```
.
├── build-iso.sh              # Bouwt de volledige ISO
├── os/
│   ├── packages.list         # Alle pakketten (XFCE, Waydroid, VNC...)
│   ├── installer/            # Windows-achtige installer (Python/GTK)
│   ├── desktop/              # XFCE-config, thema, wallpaper, startmenu
│   ├── android/              # Waydroid + APK-installer
│   ├── remote/               # Remote service (VNC + web live view)
│   ├── scripts/              # First-boot, HP-detectie, USB-tools
│   └── boot/grub.cfg         # Bootmenu voor USB
├── demo/                     # Klikbare browser-demo van de desktop
└── docs/                     # Handleidingen (NL)
```

---

## ⚙️ Systeemvereisten

- CPU: 2-core (werkt op AMD A8/A10 & Intel Pentium/Celeron uit ~2015)
- RAM: 4 GB (2 GB werkt, maar trager)
- Schijf: USB-HDD/SSD of interne schijf, min. 16 GB vrij
- Scherm: 1366×768 of hoger

---

## 🛠️ Ontwikkelen

```bash
# Installer testen (op Linux met GTK3):
python3 os/installer/installer.py --demo

# Remote server testen:
python3 os/remote/status-server.py --demo

# Demo website:
cd demo && python3 -m http.server 8000
```

---

*Gebouwd voor de HP Slimline 450-a101nd — licht, snel en alles-in-één.*
