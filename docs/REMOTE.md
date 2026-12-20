# 📡 Remote Control — Live via IP

HP OS start automatisch een remote service. Je kunt je pc **live zien en besturen** vanaf je telefoon, tablet of andere pc — zonder extra software.

## Adressen (vervang IP door het IP van je HP-pc)

| Dienst | Adres | Wat |
|---|---|---|
| 📊 Status + live preview | `http://<IP>:8080` | Live screenshot (elke 2 sec), systeeminformatie |
| 🖥️ Volledige bediening | `http://<IP>:6080` | noVNC — muis + toetsenbord in je browser |
| 🔑 SSH | `ssh hpuser@<IP>` | Terminal-toegang |
| 📱 VNC app | `<IP>:5900` | RealVNC / VNC Viewer app op telefoon |

## IP vinden

- Op de pc: open **Remote Control** in het startmenu, of kijk in de taakbalk
- Via terminal: `hostname -I`
- QR-code: de service logt een QR-code die je kunt scannen met je telefoon

## Vanaf je telefoon verbinden

1. Zorg dat telefoon en pc op **hetzelfde WiFi-netwerk** zitten
2. Open `http://<IP>:6080` in je mobiele browser
3. Je ziet het bureaublad live — tik om te klikken, sleep om te slepen

## Beveiliging

- Alleen bereikbaar op je **lokale netwerk** (niet internet)
- Voor externe toegang: gebruik een VPN (WireGuard) of SSH-tunnel
- Wachtwoord instellen voor VNC: `x11vnc -storepasswd` (zie remote-service.sh)

## Services beheren

```bash
sudo systemctl status hp-remote.service
sudo systemctl restart hp-remote.service
sudo systemctl stop hp-remote.service
```

## API (voor eigen apps)

- `GET /api/info` — JSON met hostname, IP, CPU, RAM, services
- `GET /api/screenshot` — JSON met base64 screenshot
- `GET /api/health` — `{"status":"ok"}`
