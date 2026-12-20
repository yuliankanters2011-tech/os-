#!/usr/bin/env python3
# ============================================================
#  HP OS — APK Installer (Waydroid)
#  Sleep een .apk erop, dubbelklik, of kies via menu.
#  Gebruik: python3 apk-installer.py [bestand.apk]
# ============================================================
import os, sys, subprocess, threading

try:
    import gi
    gi.require_version('Gtk', '3.0')
    from gi.repository import Gtk, Gdk, GLib
    HAS_GTK = True
except Exception:
    HAS_GTK = False

def waydroid_available():
    return subprocess.run(["which", "waydroid"], capture_output=True).returncode == 0

def install_apk(path, log_fn=None):
    log = log_fn or print
    if not path.endswith(".apk"):
        log("❌ Geen .apk bestand")
        return False
    if not os.path.exists(path):
        log(f"❌ Bestand niet gevonden: {path}")
        return False
    log(f"📱 Installeren: {os.path.basename(path)}")
    if not waydroid_available():
        log("⚠️ Waydroid niet gevonden — installeer met: sudo apt install waydroid")
        log("   (In demo-modus zou hier 'waydroid app install' lopen)")
        return False
    # Waydroid starten indien nodig
    subprocess.run(["waydroid", "session", "start"], capture_output=True)
    result = subprocess.run(["waydroid", "app", "install", path],
                            capture_output=True, text=True)
    if result.returncode == 0:
        log("✅ APK geïnstalleerd! Vind de app in Waydroid / startmenu.")
        return True
    log(f"❌ Fout: {result.stderr}")
    return False

def list_apps():
    if not waydroid_available():
        return ["(Waydroid niet actief — demo) WhatsApp", "Spotify", "Netflix", "F-Droid"]
    out = subprocess.run(["waydroid", "app", "list"], capture_output=True, text=True)
    return out.stdout.strip().split("\n") if out.returncode == 0 else []

if HAS_GTK:
    class ApkWindow(Gtk.Window):
        def __init__(self):
            super().__init__(title="HP OS — APK Installer")
            self.set_default_size(560, 420)
            self.set_position(Gtk.WindowPosition.CENTER)
            box = Gtk.Box(orientation=Gtk.ORIENTATION_VERTICAL, spacing=10)
            box.set_border_width(16)
            self.add(box)
            box.pack_start(Gtk.Label(label="📱 Android APK Installer", xalign=0), False, False, 0)
            box.pack_start(Gtk.Label(
                label="Sleep een .apk bestand hierheen, of klik op 'Kies APK'.\n"
                      "Apps draaien via Waydroid als vensters op je bureaublad.", xalign=0, wrap=True), False, False, 0)
            btn = Gtk.Button(label="📂 Kies APK bestand...")
            btn.connect("clicked", self.on_choose)
            box.pack_start(btn, False, False, 0)
            self.log = Gtk.TextView()
            self.log.set_editable(False)
            box.pack_start(self.log, True, True, 0)
            box.pack_start(Gtk.Label(label="Geïnstalleerde apps:", xalign=0), False, False, 0)
            self.apps = Gtk.ListBox()
            for app in list_apps():
                if app:
                    self.apps.append(Gtk.ListBoxRow(child=Gtk.Label(label=f"  📲 {app}", xalign=0)))
            box.pack_start(self.apps, False, False, 0)

        def on_choose(self, btn):
            dlg = Gtk.FileChooserDialog(title="Kies APK", parent=self, action=Gtk.FileChooserAction.OPEN)
            dlg.add_button("Installeren", Gtk.ResponseType.OK)
            dlg.add_button("Annuleren", Gtk.ResponseType.CANCEL)
            f = Gtk.FileFilter(); f.set_name("Android APK")
            f.add_pattern("*.apk"); dlg.add_filter(f)
            if dlg.run() == Gtk.ResponseType.OK:
                path = dlg.get_filename()
                threading.Thread(target=lambda: install_apk(path, self._log), daemon=True).start()
            dlg.destroy()

        def _log(self, msg):
            GLib.idle_add(lambda: (self.log.get_buffer().insert(
                self.log.get_buffer().get_end_iter(), msg + "\n"), False)[1])

    def main():
        win = ApkWindow()
        win.connect("destroy", Gtk.main_quit)
        # Drag & drop
        win.drag_dest_set(Gdk.DragAction.COPY)
        Gtk.main()

else:
    def main():
        print("HP OS APK Installer (CLI)")
        if len(sys.argv) > 1:
            install_apk(sys.argv[1])
        else:
            print("Gebruik: python3 apk-installer.py mijn-app.apk")
            print("Geïnstalleerde apps:", list_apps())

if __name__ == "__main__":
    main()
