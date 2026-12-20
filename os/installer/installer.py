#!/usr/bin/env python3
# ============================================================
#  HP OS Installer — Windows-achtige wizard
#  Stappen: Welkom → Taal → Schijf → Gebruiker → Installeren → Klaar
#  Werkt met GTK3 (XFCE). Demo-modus: python3 installer.py --demo
# ============================================================
import os, sys, subprocess, threading, time, shutil, getpass

try:
    import gi
    gi.require_version('Gtk', '3.0')
    from gi.repository import Gtk, Gdk, GLib
    HAS_GTK = True
except Exception:
    HAS_GTK = False

DEMO = '--demo' in sys.argv
APP_NAME = "HP OS"
APP_VERSION = "1.0"
MINT_GREEN = "#87a752"
HP_BLUE = "#0096d6"

# ---------- Helpers ----------
def run(cmd, **kw):
    if DEMO:
        print(f"[DEMO] {' '.join(cmd) if isinstance(cmd, list) else cmd}")
        time.sleep(0.3)
        return subprocess.CompletedProcess(cmd, 0)
    return subprocess.run(cmd, shell=isinstance(cmd, str), **kw)

def get_disks():
    """Lees schijven via lsblk (USB + interne)."""
    if DEMO:
        return [
            {"dev": "/dev/sdb", "name": "USB-HDD 500 GB (ST500LM012)", "size": "500G", "type": "disk", "model": "ST500LM012", "usb": True},
            {"dev": "/dev/sda", "name": "Interne schijf 1 TB (WDC WD10EZEX)", "size": "1000G", "type": "disk", "model": "WDC WD10EZEX", "usb": False},
            {"dev": "/dev/sdc", "name": "USB-stick 32 GB (SanDisk)", "size": "32G", "type": "disk", "model": "SanDisk 3.2Gen1", "usb": True},
        ]
    disks = []
    try:
        out = subprocess.check_output(
            ["lsblk", "-d", "-o", "NAME,SIZE,TYPE,MODEL,TRAN", "-J"],
            text=True, timeout=10)
        import json
        for d in json.loads(out).get("blockdevices", []):
            if d["type"] != "disk":
                continue
            disks.append({
                "dev": f"/dev/{d['name']}",
                "name": f"{d.get('model','Schijf').strip()} {d['size']}",
                "size": d["size"], "type": d["type"],
                "model": d.get("model", ""), "usb": d.get("tran") == "usb",
            })
    except Exception as e:
        print(f"lsblk fout: {e}")
    return disks or [{"dev": "/dev/sdb", "name": "USB-schijf", "size": "500G", "usb": True}]

def get_ip():
    try:
        import socket
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "192.168.1.42"

# ---------- Installer stappen ----------
class Installer:
    def __init__(self):
        self.step = 0
        self.language = "Nederlands"
        self.disk = None
        self.username = "hpuser"
        self.password = ""
        self.hostname = "hp-os"
        self.install_type = "usb"  # usb | erase | alongside
        self.steps = ["Welkom", "Taal", "Schijf kiezen", "Gebruiker", "Installeren", "Klaar"]
        self.ip = get_ip()

    def do_install(self, log_fn, progress_fn):
        """Voer installatie uit (in thread)."""
        steps = [
            ("Schijf voorbereiden (partities)...", 5),
            ("USB-schijf formatteren (EXT4 + EFI)...", 15),
            ("Systeem bestanden kopiëren...", 35),
            ("Bootloader installeren (GRUB)...", 55),
            ("Gebruiker aanmaken...", 65),
            ("Waydroid (Android) instellen...", 75),
            ("Remote control activeren...", 85),
            ("Drivers & HP-optimalisatie...", 92),
            ("Afronden...", 100),
        ]
        for label, pct in steps:
            log_fn(label)
            progress_fn(pct)
            if DEMO:
                time.sleep(0.6)
            else:
                self._real_step(label)
        log_fn("✅ Installatie voltooid!")
        return True

    def _real_step(self, label):
        """Echte installatie-acties (alleen als niet-demo)."""
        dev = self.disk["dev"] if self.disk else "/dev/sdb"
        if "formatteren" in label:
            run(f"parted -s {dev} mklabel gpt", shell=True)
            run(f"parted -s {dev} mkpart ESP fat32 1MiB 513MiB", shell=True)
            run(f"parted -s {dev} set 1 esp on", shell=True)
            run(f"parted -s {dev} mkpart root ext4 513MiB 100%", shell=True)
            run(f"mkfs.fat -F 32 {dev}1", shell=True)
            run(f"mkfs.ext4 -F {dev}2", shell=True)
        elif "kopiëren" in label:
            os.makedirs("/mnt/hpos", exist_ok=True)
            run(f"mount {dev}2 /mnt/hpos", shell=True)
            run("rsync -aAXHv --exclude=/dev/* --exclude=/proc/* --exclude=/sys/* / /mnt/hpos/", shell=True)
        elif "Bootloader" in label:
            run(f"grub-install --target=x86_64-efi --efi-directory=/mnt/hpos/boot/efi --bootloader-id=hpos {dev}", shell=True)
            run(f"update-grub", shell=True)
        elif "Gebruiker" in label:
            run(f"useradd -m -s /bin/bash {self.username}", shell=True)
            run(f"echo '{self.username}:{self.password}' | chpasswd", shell=True)
        elif "Remote" in label:
            run("systemctl enable hp-remote.service", shell=True)

# ---------- GTK UI ----------
if HAS_GTK and not DEMO:
    class InstallerWindow(Gtk.Window):
        def __init__(self):
            super().__init__(title=f"{APP_NAME} Installer")
            self.set_default_size(760, 560)
            self.set_position(Gtk.WindowPosition.CENTER)
            self.set_resizable(False)
            self.installer = Installer()
            self.build_ui()
            self.show_step(0)

        def build_ui(self):
            # Hoofd layout: sidebar + content + footer
            main = Gtk.Box(orientation=Gtk.ORIENTATION_HORIZONTAL, spacing=0)
            self.add(main)

            # Sidebar (blauw, Windows-stijl)
            side = Gtk.Box(orientation=Gtk.ORIENTATION_VERTICAL, spacing=6)
            side.set_size_request(220, -1)
            side.override_background_color(Gtk.StateFlags.NORMAL, Gdk.RGBA(0.0, 0.45, 0.75, 1))
            side.set_border_width(20)
            title = Gtk.Label(label=f"{APP_NAME}\nInstaller")
            title.override_color(Gtk.StateFlags.NORMAL, Gdk.RGBA(1, 1, 1, 1))
            title.set_xalign(0)
            title.set_markup('<span size="x-large"><b>HP OS</b></span>\n<span size="small">Installer</span>')
            side.pack_start(title, False, False, 0)
            self.step_labels = []
            for i, s in enumerate(self.installer.steps):
                lbl = Gtk.Label(label=f"{i+1}. {s}")
                lbl.override_color(Gtk.StateFlags.NORMAL, Gdk.RGBA(1, 1, 1, 0.7))
                lbl.set_xalign(0)
                side.pack_start(lbl, False, False, 4)
                self.step_labels.append(lbl)
            main.pack_start(side, False, False, 0)

            # Content + footer
            right = Gtk.Box(orientation=Gtk.ORIENTATION_VERTICAL, spacing=0)
            self.content = Gtk.Box(orientation=Gtk.ORIENTATION_VERTICAL, spacing=12)
            self.content.set_border_width(28)
            right.pack_start(self.content, True, True, 0)

            footer = Gtk.Box(orientation=Gtk.ORIENTATION_HORIZONTAL, spacing=8)
            footer.set_border_width(12)
            self.btn_back = Gtk.Button(label="← Terug")
            self.btn_back.connect("clicked", self.on_back)
            self.btn_next = Gtk.Button(label="Volgende →")
            self.btn_next.connect("clicked", self.on_next)
            self.btn_next.set_sensitive(True)
            footer.pack_end(self.btn_next, False, False, 0)
            footer.pack_end(self.btn_back, False, False, 0)
            right.pack_start(footer, False, False, 0)
            main.pack_start(right, True, True, 0)

        def clear_content(self):
            for child in self.content.get_children():
                self.content.remove(child)

        def show_step(self, n):
            self.installer.step = n
            self.clear_content()
            for i, lbl in enumerate(self.step_labels):
                lbl.override_color(Gtk.StateFlags.NORMAL,
                    Gdk.RGBA(1, 1, 1, 1) if i == n else Gdk.RGBA(1, 1, 1, 0.6))
            self.btn_back.set_sensitive(n > 0 and n < 5)
            self.btn_next.set_label("Installeren" if n == 4 else ("Voltooien" if n == 5 else "Volgende →"))
            getattr(self, f"step_{n}")()

        # --- Stappen ---
        def step_0(self):
            self.content.pack_start(Gtk.Label(label="Welkom bij HP OS", xalign=0), False, False, 0)
            self.content.pack_start(Gtk.Label(
                label="Deze wizard installeert HP OS op je USB-schijf.\n\n"
                      "• Lichtgewicht XFCE desktop (Mint-achtig)\n"
                      "• Android APK's via Waydroid\n"
                      "• Live remote control via je IP-adres\n"
                      "• Geoptimaliseerd voor oudere HP-pc's\n\n"
                      "Klik op Volgende om te beginnen.", xalign=0, wrap=True), False, False, 0)

        def step_1(self):
            self.content.pack_start(Gtk.Label(label="Kies je taal", xalign=0), False, False, 0)
            combo = Gtk.ComboBoxText()
            for lang in ["Nederlands", "English", "Deutsch", "Français", "Español"]:
                combo.append_text(lang)
            combo.set_active(0)
            combo.connect("changed", lambda c: setattr(self.installer, 'language', c.get_active_text()))
            self.content.pack_start(combo, False, False, 0)

        def step_2(self):
            self.content.pack_start(Gtk.Label(label="Kies je schijf", xalign=0), False, False, 0)
            self.content.pack_start(Gtk.Label(
                label="⚠️ Alle gegevens op de gekozen schijf worden gewist!\nKies je USB-harde schijf of USB-stick.", xalign=0), False, False, 0)
            self.disk_list = Gtk.ListBox()
            for d in get_disks():
                row = Gtk.ListBoxRow()
                box = Gtk.Box(orientation=Gtk.ORIENTATION_HORIZONTAL, spacing=8)
                box.pack_start(Gtk.Label(label=f"💾 {d['name']}  ({d['dev']})"), True, True, 0)
                if d.get("usb"):
                    box.pack_end(Gtk.Label(label="USB"), False, False, 0)
                row.add(box)
                row.disk = d
                self.disk_list.append(row)
            self.disk_list.select_row(self.disk_list.get_row_at_index(0))
            self.installer.disk = get_disks()[0]
            self.disk_list.connect("row-selected", self.on_disk_selected)
            self.content.pack_start(self.disk_list, True, True, 0)
            # Installatie type
            self.content.pack_start(Gtk.Label(label="Installatie type:", xalign=0), False, False, 0)
            for label, val in [("USB-schijf wissen & installeren (aanbevolen)", "usb"),
                               ("Hele schijf wissen & installeren", "erase"),
                               ("Naast Windows installeren (dual-boot)", "alongside")]:
                rb = Gtk.RadioButton(label=label)
                if val == "usb":
                    self.install_type_group = rb.get_group()
                else:
                    rb.set_group(self.install_type_group)
                rb.connect("toggled", lambda r, v=val: setattr(self.installer, 'install_type', v) if r.get_active() else None)
                self.content.pack_start(rb, False, False, 0)

        def on_disk_selected(self, listbox, row):
            if row and hasattr(row, 'disk'):
                self.installer.disk = row.disk

        def step_3(self):
            self.content.pack_start(Gtk.Label(label="Gebruikersaccount", xalign=0), False, False, 0)
            for label, key in [("Gebruikersnaam:", "username"), ("Wachtwoord:", "password"), ("Computernaam:", "hostname")]:
                box = Gtk.Box(orientation=Gtk.ORIENTATION_HORIZONTAL, spacing=8)
                box.pack_start(Gtk.Label(label=label), False, False, 0)
                entry = Gtk.Entry()
                entry.set_text(getattr(self.installer, key))
                if key == "password":
                    entry.set_visibility(False)
                entry.connect("changed", lambda e, k=key: setattr(self.installer, k, e.get_text()))
                box.pack_start(entry, True, True, 0)
                self.content.pack_start(box, False, False, 4)

        def step_4(self):
            self.content.pack_start(Gtk.Label(label="Installeren...", xalign=0), False, False, 0)
            self.progress = Gtk.ProgressBar()
            self.content.pack_start(self.progress, False, False, 0)
            self.log_view = Gtk.TextView()
            self.log_view.set_editable(False)
            self.content.pack_start(self.log_view, True, True, 0)
            self.btn_next.set_sensitive(False)
            self.btn_back.set_sensitive(False)
            def log(msg):
                GLib.idle_add(lambda: self._append_log(msg))
            def prog(pct):
                GLib.idle_add(lambda: self.progress.set_fraction(pct / 100))
            threading.Thread(target=lambda: (self.installer.do_install(log, prog),
                GLib.idle_add(lambda: self.show_step(5))), daemon=True).start()

        def _append_log(self, msg):
            buf = self.log_view.get_buffer()
            buf.insert(buf.get_end_iter(), msg + "\n")
            return False

        def step_5(self):
            self.content.pack_start(Gtk.Label(label="✅ Installatie voltooid!", xalign=0), False, False, 0)
            self.content.pack_start(Gtk.Label(
                label=f"HP OS is geïnstalleerd op {self.installer.disk['dev'] if self.installer.disk else 'USB'}.\n\n"
                      f"📡 Remote control: http://{self.installer.ip}:8080\n"
                      f"🖥️ VNC in browser: http://{self.installer.ip}:6080\n"
                      f"📱 Android: open Waydroid en installeer APK's\n\n"
                      "Haal de USB eruit en start opnieuw op om HP OS te gebruiken.", xalign=0, wrap=True), False, False, 0)
            self.btn_next.set_label("Opnieuw opstarten")
            self.btn_next.set_sensitive(True)

        def on_back(self, btn):
            if self.installer.step > 0:
                self.show_step(self.installer.step - 1)

        def on_next(self, btn):
            s = self.installer.step
            if s == 5:
                run(["reboot"]) if not DEMO else print("[DEMO] reboot")
                Gtk.main_quit()
            elif s < 5:
                self.show_step(s + 1)

    def main():
        win = InstallerWindow()
        win.connect("destroy", Gtk.main_quit)
        Gtk.main()

else:
    def main():
        print(f"{APP_NAME} Installer v{APP_VERSION} (demo-modus)")
        print(f"IP: {get_ip()}")
        print("Schijven:")
        for d in get_disks():
            print(f"  {d['dev']}  {d['name']}  {'[USB]' if d.get('usb') else ''}")
        inst = Installer()
        inst.disk = get_disks()[0]
        print("\nSimulatie installatie:")
        inst.do_install(print, lambda p: print(f"  {p}%"))
        print("\n✅ Demo voltooid! Start met GTK voor de echte wizard.")

if __name__ == "__main__":
    main()
