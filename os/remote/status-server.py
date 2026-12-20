#!/usr/bin/env python3
# ============================================================
#  HP OS — Remote Status Server (poort 8080)
#  Live preview (screenshot), systeeminformatie, QR-code.
#  Alleen stdlib — geen extra deps nodig.
#  Gebruik: python3 status-server.py [--port 8080] [--demo]
# ============================================================
import argparse, base64, io, json, os, platform, socket, subprocess, sys, time
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse

DEMO = '--demo' in sys.argv

def get_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "192.168.1.42"

def system_info():
    if DEMO:
        return {
            "hostname": "hp-os", "ip": "192.168.1.42", "os": "HP OS 1.0 (XFCE)",
            "kernel": "6.8.0-hpos", "cpu": "AMD A8-7410 (4 cores)",
            "ram": "6.2 / 8 GB", "disk": "USB-HDD 500 GB — 42% gebruikt",
            "uptime": "2 uur 14 min", "users": ["hpuser"],
            "services": {"vnc": True, "novnc": True, "ssh": True, "waydroid": True},
        }
    info = {"hostname": platform.node(), "ip": get_ip(), "os": platform.system(),
            "kernel": platform.release(), "cpu": platform.processor() or "x86_64",
            "uptime": "", "services": {}}
    try:
        info["ram"] = subprocess.check_output(["free", "-h"], text=True).splitlines()[1]
    except Exception:
        info["ram"] = "onbekend"
    try:
        info["uptime"] = subprocess.check_output(["uptime", "-p"], text=True).strip()
    except Exception:
        pass
    for svc, port in [("vnc", 5900), ("novnc", 6080), ("ssh", 22)]:
        try:
            s = socket.create_connection(("127.0.0.1", port), timeout=1)
            info["services"][svc] = True
            s.close()
        except Exception:
            info["services"][svc] = False
    return info

def screenshot_b64():
    """Maak screenshot via xwd/import en geef base64 terug."""
    if DEMO:
        return None  # demo gebruikt CSS-preview
    for cmd in (["import", "-window", "root", "-display", ":0", "png:-"],
                ["xwd", "-root", "-silent", "-display", ":0"]):
        try:
            out = subprocess.check_output(cmd, timeout=5)
            if out:
                return base64.b64encode(out).decode()
        except Exception:
            continue
    return None

HTML = """<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>HP OS — Remote Control</title>
<style>
body{font-family:system-ui,sans-serif;background:#1a1a2e;color:#eee;margin:0;padding:20px}
h1{color:#87a752} .card{background:#16213e;border-radius:12px;padding:16px;margin:12px 0}
a{color:#0096d6} img{max-width:100%;border-radius:8px;border:2px solid #333}
.badge{display:inline-block;background:#87a752;color:#fff;padding:2px 8px;border-radius:10px;font-size:12px}
.badge.off{background:#c0392b}
</style></head><body>
<h1>🖥️ HP OS — Remote Control</h1>
<div class="card"><h2>Live preview</h2>
<img id="shot" alt="Live scherm"><p><a id="vnc" href="#">Open volledige bediening (noVNC) →</a></p></div>
<div class="card"><h2>Systeem</h2><pre id="info">Laden...</pre></div>
<div class="card"><h2>Verbinden</h2><p id="links"></p></div>
<script>
const ip=location.hostname;
document.getElementById('vnc').href='http://'+ip+':6080';
document.getElementById('links').innerHTML=
 '📊 Status: <a href="http://'+ip+':8080">http://'+ip+':8080</a><br>'+
 '🖥️ VNC web: <a href="http://'+ip+':6080">http://'+ip+':6080</a><br>'+
 '🔑 SSH: <code>ssh hpuser@'+ip+'</code><br>'+
 '📱 VNC app: <code>'+ip+':5900</code>';
async function refresh(){
  try{const r=await fetch('/api/info');const d=await r.json();
    document.getElementById('info').textContent=JSON.stringify(d,null,2);}catch(e){}
  try{const r=await fetch('/api/screenshot');const d=await r.json();
    if(d.image) document.getElementById('shot').src='data:image/png;base64,'+d.image;}catch(e){}
}
refresh(); setInterval(refresh,2000);
</script></body></html>"""

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/info":
            self._json(system_info())
        elif path == "/api/screenshot":
            self._json({"image": screenshot_b64(), "time": time.time()})
        elif path == "/api/health":
            self._json({"status": "ok", "time": time.time()})
        else:
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(HTML.encode())
    def _json(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *a):
        pass

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--demo", action="store_true")
    args = ap.parse_args()
    ip = get_ip()
    print(f"HP OS Remote Status Server")
    print(f"  📊 http://{ip}:{args.port}")
    print(f"  🖥️  http://{ip}:6080 (noVNC)")
    print(f"  🔑 ssh hpuser@{ip}")
    HTTPServer(("0.0.0.0", args.port), Handler).serve_forever()

if __name__ == "__main__":
    main()
