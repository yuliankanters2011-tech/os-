# 📱 Android APK's draaien op HP OS

HP OS gebruikt **Waydroid** — een echte Android-omgeving in een container, die als vensters op je bureaublad draait. Geen emulator nodig, werkt snel op oudere hardware.

## APK installeren (3 manieren)

### 1. Dubbelklik (makkelijkst)
Dubbelklik op een `.apk`-bestand in Bestanden → wordt automatisch geïnstalleerd.

### 2. APK Installer app
Open **APK Installer** in het startmenu → **Kies APK** → selecteer bestand → Installeren.

### 3. Sleep-en-drop
Sleep een `.apk` op het APK Installer venster.

### 4. Terminal (voor gevorderden)
```bash
waydroid app install mijn-app.apk
waydroid app list          # geïnstalleerde apps
waydroid app remove com.voorbeeld.app
```

## Apps starten

- Android-apps verschijnen in het **startmenu** onder "Android"
- Of open **Waydroid** app en klik op het app-icoon
- Apps openen als gewone vensters — je kunt ze naast je andere programma's gebruiken

## F-Droid (vrije app-winkel, geen Google nodig)

1. Download F-Droid APK van f-droid.org
2. Installeer via APK Installer
3. Open F-Droid en installeer apps zoals Signal, VLC, etc.

## Google Play (optioneel)

Waydroid ondersteunt GAPPS:
```bash
sudo waydroid init -s GAPPS -f
```
Hiermee krijg je Play Store, maar je hebt een Google-account nodig.

## Tips voor oudere HP-pc's

- Sluit zware apps als je RAM vol zit (4 GB is krap voor meerdere Android-apps)
- Gebruik **scrcpy** om je echte telefoon te spiegelen (sneller dan Waydroid voor sommige apps):
  ```bash
  scrcpy  # via USB of WiFi
  ```
- Android-apps werken het best met een scherm van 1366×768 of hoger

## Veelgestelde problemen

| Probleem | Oplossing |
|---|---|
| "Waydroid niet actief" | `waydroid session start` of herstart |
| App crasht | `waydroid log` bekijken, app opnieuw installeren |
| Geen internet in Android | `waydroid shell` → check DNS, herstart container |
| APK weigert te installeren | Controleer of het een geldige APK is (geen .xapk/.apks) |
