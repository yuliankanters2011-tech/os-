# 💿 HP OS Installer — Handleiding

Een Windows-achtige wizard die je USB-schijf automatisch voorbereidt en HP OS installeert.

## Stappen

1. **Welkom** — Uitleg van wat er gebeurt
2. **Taal** — Nederlands / English / Deutsch / Français / Español
3. **Schijf kiezen** — Kies je USB-HDD/SSD of USB-stick (wordt automatisch gedetecteerd via `lsblk`)
   - *USB wissen & installeren* (aanbevolen)
   - *Hele schijf wissen*
   - *Naast Windows* (dual-boot)
4. **Gebruiker** — Gebruikersnaam, wachtwoord, computernaam
5. **Installeren** — Live voortgang met log (partities → kopiëren → GRUB → Waydroid → Remote)
6. **Klaar** — Remote-adressen worden getoond, opnieuw opstarten

## Handmatig installeren (zonder GUI)

```bash
sudo ./os/scripts/usb-install.sh /dev/sdX
```

## Demo-modus (zonder installeren)

```bash
python3 os/installer/installer.py --demo
```

## Wat gebeurt er technisch?

- `parted` maakt GPT-partities: 512 MB EFI (FAT32) + rest EXT4
- `rsync` kopieert het live systeem naar de schijf
- `grub-install` installeert de bootloader (UEFI + BIOS)
- Gebruiker wordt aangemaakt, Waydroid geïnitialiseerd, remote service enabled
