/* HP OS Demo — Window manager + apps */
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
let winId = 0, zTop = 100;
const openWindows = new Map();

/* ============ BOOT ============ */
const bootSteps = ["HP OS laden...", "Kernel 6.8.0-hpos...", "USB-schijf koppelen (/dev/sdb)...",
  "XFCE desktop starten...", "Waydroid (Android) laden...", "Remote control starten (poort 8080)...", "Klaar!"];
let bootIdx = 0;
const bootTimer = setInterval(() => {
  bootIdx++;
  $("#boot-progress").style.width = (bootIdx / bootSteps.length * 100) + "%";
  $("#boot-text").textContent = bootSteps[Math.min(bootIdx, bootSteps.length - 1)];
  if (bootIdx >= bootSteps.length) {
    clearInterval(bootTimer);
    setTimeout(() => { $("#boot").classList.add("hidden"); $("#desktop").classList.remove("hidden"); initDesktop(); }, 500);
  }
}, 450);

/* ============ DESKTOP ============ */
const DESKTOP_ICONS = [
  { id: "computer", ic: "🖥️", label: "Computer" },
  { id: "files", ic: "📁", label: "Bestanden" },
  { id: "terminal", ic: "⬛", label: "Terminal" },
  { id: "browser", ic: "🌐", label: "Browser" },
  { id: "android", ic: "📱", label: "Android APK's" },
  { id: "remote", ic: "📡", label: "Remote Control" },
  { id: "installer", ic: "💿", label: "HP OS Installeren" },
  { id: "trash", ic: "🗑️", label: "Prullenbak" },
];
const APPS = [
  { id: "files", ic: "📁", name: "Bestanden" },
  { id: "terminal", ic: "⬛", name: "Terminal" },
  { id: "browser", ic: "🌐", name: "Firefox Browser" },
  { id: "android", ic: "📱", name: "Android (Waydroid)" },
  { id: "apk", ic: "📲", name: "APK Installer" },
  { id: "remote", ic: "📡", name: "Remote Control" },
  { id: "installer", ic: "💿", name: "HP OS Installer" },
  { id: "software", ic: "🛒", name: "Software Manager" },
  { id: "settings", ic: "⚙️", name: "Instellingen" },
  { id: "help", ic: "❓", name: "Help & Docs" },
];
const APP_META = {
  files: { title: "Bestanden", ic: "📁", w: 620, h: 400 },
  terminal: { title: "Terminal — hpuser@hp-os", ic: "⬛", w: 560, h: 360 },
  browser: { title: "Firefox", ic: "🌐", w: 680, h: 440 },
  android: { title: "Android — Waydroid", ic: "📱", w: 300, h: 520 },
  apk: { title: "APK Installer", ic: "📲", w: 480, h: 380 },
  remote: { title: "Remote Control", ic: "📡", w: 640, h: 480 },
  installer: { title: "HP OS Installer", ic: "💿", w: 680, h: 500 },
  software: { title: "Software Manager", ic: "🛒", w: 600, h: 420 },
  settings: { title: "Instellingen", ic: "⚙️", w: 520, h: 400 },
  help: { title: "Help & Docs", ic: "❓", w: 560, h: 440 },
  computer: { title: "Computer", ic: "🖥️", w: 520, h: 360 },
  trash: { title: "Prullenbak", ic: "🗑️", w: 420, h: 300 },
};

function initDesktop() {
  // Iconen
  const box = $("#desktop-icons");
  DESKTOP_ICONS.forEach(d => {
    const el = document.createElement("div");
    el.className = "dicon";
    el.innerHTML = `<span class="ic">${d.ic}</span>${d.label}`;
    el.ondblclick = () => openApp(d.id);
    el.onclick = () => { $$(".dicon").forEach(x => x.style.background = ""); el.style.background = "rgba(255,255,255,.2)"; };
    box.appendChild(el);
  });
  // Startmenu apps
  const sa = $("#start-apps");
  APPS.forEach(a => {
    const el = document.createElement("div");
    el.className = "start-app";
    el.innerHTML = `<span class="ic">${a.ic}</span>${a.name}`;
    el.onclick = () => { openApp(a.id); toggleStart(false); };
    sa.appendChild(el);
  });
  // Startknop
  $("#start-btn").onclick = e => { e.stopPropagation(); toggleStart(); };
  document.addEventListener("click", e => {
    if (!e.target.closest("#startmenu") && !e.target.closest("#start-btn")) toggleStart(false);
    if (!e.target.closest("#context-menu")) $("#context-menu").classList.add("hidden");
  });
  // Startmenu zijknoppen
  $$(".start-side button").forEach(b => b.onclick = () => { openApp(b.dataset.app); toggleStart(false); });
  $("#start-search").oninput = e => {
    const q = e.target.value.toLowerCase();
    $$(".start-app").forEach(el => el.style.display = el.textContent.toLowerCase().includes(q) ? "" : "none");
  };
  // Power knoppen
  $("#btn-power").onclick = () => doShutdown("Afsluiten...");
  $("#btn-reboot").onclick = () => doShutdown("Opnieuw opstarten...");
  $("#btn-logout").onclick = () => doShutdown("Uitloggen...");
  $("#btn-lock").onclick = () => doShutdown("Vergrendeld — klik om te ontgrendelen");
  $("#shutdown-back").onclick = () => { $("#shutdown").classList.add("hidden"); };
  // Context menu
  $("#desktop").addEventListener("contextmenu", e => {
    if (e.target.closest(".window") || e.target.closest("#taskbar")) return;
    e.preventDefault();
    const m = $("#context-menu");
    m.style.left = e.clientX + "px"; m.style.top = e.clientY + "px";
    m.classList.remove("hidden");
  });
  $$("#context-menu button").forEach(b => b.onclick = () => {
    $("#context-menu").classList.add("hidden");
    const act = b.dataset.act;
    if (act === "wallpaper") cycleWallpaper();
    else if (act === "refresh") location.reload();
    else openApp(act);
  });
  // Klok
  setInterval(updateClock, 1000); updateClock();
  // Welkom venster
  setTimeout(() => openApp("remote"), 600);
}

function updateClock() {
  const d = new Date();
  $("#clock").textContent = d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
}
function toggleStart(force) {
  const m = $("#startmenu");
  const show = force !== undefined ? force : m.classList.contains("hidden");
  m.classList.toggle("hidden", !show);
  if (show) $("#start-search").focus();
}
function doShutdown(text) {
  toggleStart(false);
  $("#shutdown-text").textContent = text;
  $("#shutdown").classList.remove("hidden");
  $("#shutdown-back").classList.toggle("hidden", !text.includes("Vergrendeld"));
}
let wpIdx = 0;
function cycleWallpaper() {
  wpIdx = (wpIdx + 1) % 4;
  const d = $("#desktop");
  d.className = wpIdx ? `wallpaper-${wpIdx + 1}` : "";
}

/* ============ WINDOW MANAGER ============ */
function openApp(id) {
  if (openWindows.has(id)) { focusWin(id); const w = openWindows.get(id); w.el.classList.remove("minimized"); return; }
  const meta = APP_META[id] || { title: id, ic: "📄", w: 500, h: 380 };
  const el = document.createElement("div");
  el.className = "window focused";
  const n = openWindows.size;
  el.style.width = meta.w + "px"; el.style.height = meta.h + "px";
  el.style.left = (60 + n * 36) + "px"; el.style.top = (30 + n * 28) + "px";
  el.style.zIndex = ++zTop;
  el.innerHTML = `
    <div class="win-titlebar"><span class="win-ic">${meta.ic}</span>${meta.title}
      <div class="win-btns">
        <button class="min" title="Minimaliseren">─</button>
        <button class="max" title="Maximaliseren">▢</button>
        <button class="close" title="Sluiten">✕</button>
      </div></div>
    <div class="win-body"></div>`;
  $("#windows").appendChild(el);
  const rec = { el, id };
  openWindows.set(id, rec);
  // Knoppen
  el.querySelector(".close").onclick = () => closeWin(id);
  el.querySelector(".min").onclick = () => { el.classList.add("minimized"); updateTasks(); };
  el.querySelector(".max").onclick = () => { el.classList.toggle("maximized"); };
  el.addEventListener("mousedown", () => focusWin(id));
  // Drag
  const bar = el.querySelector(".win-titlebar");
  bar.addEventListener("mousedown", e => {
    if (e.target.closest(".win-btns") || el.classList.contains("maximized")) return;
    const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop;
    const move = ev => { el.style.left = Math.max(0, ev.clientX - sx) + "px"; el.style.top = Math.max(0, ev.clientY - sy) + "px"; };
    const up = () => { document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up); };
    document.addEventListener("mousemove", move); document.addEventListener("mouseup", up);
  });
  bar.addEventListener("dblclick", e => { if (!e.target.closest(".win-btns")) el.classList.toggle("maximized"); });
  focusWin(id);
  // App inhoud
  const body = el.querySelector(".win-body");
  (APP_BUILDERS[id] || buildGeneric)(body, id);
  updateTasks();
}
function focusWin(id) {
  openWindows.forEach((r, k) => r.el.classList.toggle("focused", k === id));
  const r = openWindows.get(id);
  if (r) { r.el.style.zIndex = ++zTop; r.el.classList.remove("minimized"); }
  updateTasks();
}
function closeWin(id) {
  const r = openWindows.get(id);
  if (r) { r.el.remove(); openWindows.delete(id); }
  updateTasks();
}
function updateTasks() {
  const tb = $("#task-buttons"); tb.innerHTML = "";
  openWindows.forEach((r, id) => {
    const b = document.createElement("button");
    b.className = "task-btn" + (r.el.classList.contains("focused") && !r.el.classList.contains("minimized") ? " active" : "");
    b.textContent = (APP_META[id]?.ic || "📄") + " " + (APP_META[id]?.title || id);
    b.onclick = () => r.el.classList.contains("minimized") ? focusWin(id) : r.el.classList.add("minimized");
    tb.appendChild(b);
  });
}

/* ============ APP BUILDERS ============ */
const APP_BUILDERS = {};

/* --- Bestanden --- */
APP_BUILDERS.files = (body) => {
  body.innerHTML = `<div class="files">
    <div class="files-side">
      <button class="active">🏠 Thuis</button><button>📄 Documenten</button>
      <button>🖼️ Afbeeldingen</button><button>🎵 Muziek</button>
      <button>🎬 Video's</button><button>⬇️ Downloads</button>
      <button>💾 USB-schijf (500 GB)</button><button>🗑️ Prullenbak</button>
    </div>
    <div class="files-main">
      <b>📁 /home/hpuser</b> <span style="color:#888">— 8 items · 42% van 500 GB gebruikt</span>
      <div class="files-grid">
        ${[["📁","Documenten"],["📁","Downloads"],["📁","Afbeeldingen"],["📁","Muziek"],["📁","Video's"],
           ["📄","notities.txt"],["📱","mijn-app.apk"],["🖼️","wallpaper.jpg"]].map(([ic,n]) =>
           `<div class="file-item" ondblclick="alert('Demo: ${n} openen')"><span class="ic">${ic}</span>${n}</div>`).join("")}
      </div>
      <p style="margin-top:14px;color:#666;font-size:12px">💡 Sleep een <b>.apk</b> hierheen om een Android-app te installeren.</p>
    </div></div>`;
};

/* --- Terminal --- */
APP_BUILDERS.terminal = (body) => {
  body.innerHTML = `<div class="term" id="term-out"></div>`;
  const term = body.querySelector("#term-out");
  const hist = [];
  let hIdx = -1;
  function print(html) { term.innerHTML += html + "\n"; term.scrollTop = term.scrollHeight; }
  function prompt() {
    term.innerHTML += `<span class="prompt">hpuser@hp-os:~$</span> <span class="cmd" id="cur"></span>`;
    const cur = term.querySelector("#cur");
    cur.contentEditable = true; cur.focus();
    cur.onkeydown = e => {
      if (e.key === "Enter") {
        e.preventDefault();
        const cmd = cur.textContent.trim();
        cur.contentEditable = false; cur.removeAttribute("id");
        print("");
        runCmd(cmd);
        hist.unshift(cmd); hIdx = -1;
        prompt();
      } else if (e.key === "ArrowUp") { e.preventDefault(); if (hist[hIdx+1]) cur.textContent = hist[++hIdx]; }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (hist[hIdx-1]) cur.textContent = hist[--hIdx] || ""; }
    };
  }
  function runCmd(cmd) {
    const [c, ...args] = cmd.split(/\s+/);
    const cmds = {
      help: "Beschikbaar: help, neofetch, ls, ip, clear, echo, whoami, android, remote, exit",
      neofetch: `<span style="color:#87a752">hpuser@hp-os</span>\n─────────────\nOS: HP OS 1.0 (XFCE) x86_64\nKernel: 6.8.0-hpos\nCPU: AMD A8-7410 (4) @ 2.10GHz\nRAM: 6.2 / 8 GB\nDisk: USB-HDD 500 GB (42%)\nDE: Xfce 4.18 · Shell: bash`,
      ls: "Documenten  Downloads  Afbeeldingen  Muziek  Video's  notities.txt  mijn-app.apk  wallpaper.jpg",
      ip: "192.168.1.42  (eth0)  ·  Remote: http://192.168.1.42:8080  ·  VNC: http://192.168.1.42:6080",
      whoami: "hpuser", hostname: "hp-os", clear: "__CLEAR__",
      android: "Waydroid actief — gebruik 'waydroid app list' of open Android app",
      remote: "Remote control actief op poorten 5900 (VNC), 6080 (web), 8080 (status)",
      exit: "__CLOSE__",
      echo: args.join(" "),
    };
    if (!cmd) return;
    if (cmds[c] === "__CLEAR__") { term.innerHTML = ""; return; }
    if (cmds[c] === "__CLOSE__") { closeWin("terminal"); return; }
    print(`<span class="out">${cmds[c] || `bash: ${c}: commando niet gevonden (probeer 'help')`}</span>`);
  }
  print(`<span style="color:#87a752">HP OS Terminal</span> — typ <b>help</b> voor commando's`);
  prompt();
};

/* --- Browser --- */
APP_BUILDERS.browser = (body) => {
  body.innerHTML = `
    <div style="display:flex;gap:6px;margin-bottom:10px">
      <button class="btn secondary" onclick="alert('Demo: terug')">←</button>
      <input type="text" value="https://www.hp-os.local" style="flex:1">
      <button class="btn">↻</button>
    </div>
    <div class="card" style="text-align:center;padding:30px">
      <div style="font-size:48px">🌐</div>
      <h2>Welkom bij HP OS Browser</h2>
      <p style="color:#666;margin:10px 0">Firefox ESR — lichtgewicht en snel op oudere pc's.</p>
      <p>📌 Bladwijzers: <a href="#" onclick="return false">F-Droid</a> · <a href="#" onclick="return false">Wikipedia</a> · <a href="#" onclick="return false">YouTube</a></p>
    </div>`;
};

/* --- Android / Waydroid --- */
const ANDROID_APPS = [
  ["💬","WhatsApp"],["🎵","Spotify"],["🎬","Netflix"],["📺","YouTube"],
  ["🗺️","Maps"],["📧","Gmail"],["📸","Camera"],["🛒","Play Store"],
  ["🎮","Games"],["📚","F-Droid"],["🌦️","Weer"],["📰","Nieuws"],
];
APP_BUILDERS.android = (body) => {
  body.innerHTML = `
    <div style="text-align:center;margin-bottom:10px">
      <span class="badge">● Waydroid actief</span>
      <span class="badge blue">Android 13</span>
    </div>
    <div class="phone">
      <div class="phone-status"><span id="ph-clock">14:32</span><span>📶 🔋 87%</span></div>
      <div class="phone-screen">
        <div style="color:#fff;font-size:13px;margin-bottom:6px">📱 Android-apps</div>
        <div class="phone-apps">
          ${ANDROID_APPS.map(([ic,n]) => `<div class="phone-app" onclick="alert('Demo: ${n} openen in Waydroid')"><span class="ic">${ic}</span>${n}</div>`).join("")}
        </div>
      </div>
      <div class="phone-dock"><span style="font-size:22px">📞</span><span style="font-size:22px">💬</span><span style="font-size:22px">🌐</span></div>
      <div class="phone-home"></div>
    </div>
    <p style="text-align:center;margin-top:10px;font-size:12px;color:#666">Installeer meer apps via <b>APK Installer</b> →</p>`;
  setInterval(() => { const el = body.querySelector("#ph-clock"); if (el) el.textContent = new Date().toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"}); }, 1000);
};

/* --- APK Installer --- */
APP_BUILDERS.apk = (body) => {
  body.innerHTML = `
    <h3 style="margin-bottom:8px">📲 Android APK Installer</h3>
    <p style="color:#666;margin-bottom:12px">Sleep een <b>.apk</b> hierheen, of kies een bestand. Apps draaien via Waydroid als vensters.</p>
    <div id="apk-drop" style="border:2px dashed #87a752;border-radius:8px;padding:24px;text-align:center;background:#f7faf0;cursor:pointer">
      <div style="font-size:36px">📱</div><b>Sleep .apk hierheen</b><br><small>of klik om te kiezen</small>
      <input type="file" id="apk-file" accept=".apk" style="display:none">
    </div>
    <div id="apk-log" class="log" style="margin-top:12px;height:110px">Klaar om te installeren...</div>
    <h4 style="margin:12px 0 6px">Geïnstalleerde apps:</h4>
    <div id="apk-apps">${ANDROID_APPS.slice(0,6).map(([ic,n]) => `<span class="badge blue" style="margin:2px">${ic} ${n}</span>`).join("")}</div>`;
  const drop = body.querySelector("#apk-drop"), file = body.querySelector("#apk-file"), log = body.querySelector("#apk-log");
  drop.onclick = () => file.click();
  file.onchange = () => { if (file.files[0]) fakeInstall(file.files[0].name, log, body); };
  drop.ondragover = e => { e.preventDefault(); drop.style.background = "#e8f0d8"; };
  drop.ondragleave = () => drop.style.background = "#f7faf0";
  drop.ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) fakeInstall(f.name, log, body); };
};
function fakeInstall(name, log, body) {
  log.innerHTML += `\n📱 Installeren: ${name}...`;
  setTimeout(() => {
    log.innerHTML += `\n✅ ${name} geïnstalleerd via Waydroid!`;
    const apps = body.querySelector("#apk-apps");
    if (apps) apps.innerHTML += ` <span class="badge" style="margin:2px">📲 ${name.replace(".apk","")}</span>`;
    log.scrollTop = log.scrollHeight;
  }, 1200);
}

/* --- Remote Control --- */
APP_BUILDERS.remote = (body) => {
  const ip = "192.168.1.42";
  body.innerHTML = `
    <h3 style="margin-bottom:10px">📡 Remote Control — Live via IP</h3>
    <div class="remote-grid">
      <div>
        <div class="card">
          <b>Verbinden vanaf telefoon / pc</b>
          <div class="stat-row"><span>📊 Status + live preview</span><a href="#" onclick="return false">http://${ip}:8080</a></div>
          <div class="stat-row"><span>🖥️ Volledige bediening (VNC web)</span><a href="#" onclick="return false">http://${ip}:6080</a></div>
          <div class="stat-row"><span>🔑 SSH</span><code>ssh hpuser@${ip}</code></div>
          <div class="stat-row"><span>📱 VNC app</span><code>${ip}:5900</code></div>
          <div style="margin-top:10px;display:flex;gap:6px">
            <button class="btn" onclick="alert('Demo: noVNC openen op http://${ip}:6080')">🖥️ Open noVNC</button>
            <button class="btn secondary" onclick="alert('Demo: statuspagina openen')">📊 Status</button>
          </div>
        </div>
        <div class="card">
          <b>Systeem</b>
          <div class="stat-row"><span>Host</span><span>hp-os</span></div>
          <div class="stat-row"><span>CPU</span><span>AMD A8-7410 (4 cores)</span></div>
          <div class="stat-row"><span>RAM</span><span id="rm-ram">6.2 / 8 GB</span></div>
          <div class="stat-row"><span>Schijf</span><span>USB-HDD 500 GB</span></div>
          <div class="stat-row"><span>Uptime</span><span id="rm-up">2 uur 14 min</span></div>
          <div class="stat-row"><span>Services</span><span><span class="badge">VNC</span> <span class="badge">noVNC</span> <span class="badge">SSH</span> <span class="badge">Waydroid</span></span></div>
        </div>
      </div>
      <div>
        <div class="card" style="text-align:center">
          <b>📱 Scan om te verbinden</b>
          <div class="qr-box" style="margin-top:8px"><canvas id="qr" width="140" height="140"></canvas></div>
          <small style="color:#666">Zelfde WiFi-netwerk nodig</small>
        </div>
        <div class="card">
          <b>🔴 Live preview</b> <span class="badge" style="background:#e81123">LIVE</span>
          <div class="live-preview" style="margin-top:8px">
            <div class="mini-desktop">
              <div style="font-size:28px">⬢ HP OS</div>
              <div style="margin-top:12px;font-size:16px">🖥️ Bureaublad · 📁 Bestanden · 📱 Android</div>
              <div style="margin-top:8px;font-size:14px;opacity:.8">Dit is een live spiegel van je scherm — ververst elke 2 sec.</div>
            </div>
            <span class="live-dot">● LIVE</span>
          </div>
          <small style="color:#666">In de echte installatie: screenshot-stream via x11vnc + noVNC</small>
        </div>
      </div>
    </div>`;
  drawQR(body.querySelector("#qr"), `http://${ip}:6080`);
  // Live stats
  const ramEl = body.querySelector("#rm-ram");
  setInterval(() => { if (ramEl) ramEl.textContent = (5.8 + Math.random() * 0.8).toFixed(1) + " / 8 GB"; }, 3000);
};
function drawQR(canvas, text) {
  const ctx = canvas.getContext("2d"), s = 140, n = 25, cell = s / n;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = "#000";
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (rnd() > 0.52) ctx.fillRect(x * cell, y * cell, cell, cell);
  // Finder squares
  [[0,0],[n-7,0],[0,n-7]].forEach(([fx,fy]) => {
    ctx.fillStyle = "#000"; ctx.fillRect(fx*cell, fy*cell, 7*cell, 7*cell);
    ctx.fillStyle = "#fff"; ctx.fillRect((fx+1)*cell, (fy+1)*cell, 5*cell, 5*cell);
    ctx.fillStyle = "#000"; ctx.fillRect((fx+2)*cell, (fy+2)*cell, 3*cell, 3*cell);
  });
}

/* --- Installer (Windows-achtig) --- */
APP_BUILDERS.installer = (body) => {
  const disks = [
    { dev: "/dev/sdb", name: "USB-HDD 500 GB", model: "ST500LM012", usb: true },
    { dev: "/dev/sda", name: "Interne schijf 1 TB", model: "WDC WD10EZEX", usb: false },
    { dev: "/dev/sdc", name: "USB-stick 32 GB", model: "SanDisk 3.2Gen1", usb: true },
  ];
  let step = 0, selDisk = disks[0], installType = "usb";
  const steps = ["Welkom", "Taal", "Schijf kiezen", "Gebruiker", "Installeren", "Klaar"];
  body.innerHTML = `
    <div style="display:flex;height:100%;margin:-14px">
      <div style="width:190px;background:linear-gradient(180deg,#0078d4,#005a9e);color:#fff;padding:18px 14px">
        <div style="font-size:22px;font-weight:700">⬢ HP OS</div>
        <div style="font-size:12px;opacity:.8;margin-bottom:18px">Installer</div>
        <div id="inst-steps">${steps.map((s,i) => `<div class="inst-step" style="padding:6px 8px;border-radius:4px;font-size:13px;opacity:.65">${i+1}. ${s}</div>`).join("")}</div>
      </div>
      <div style="flex:1;padding:20px;display:flex;flex-direction:column">
        <div id="inst-content" style="flex:1;overflow:auto"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
          <button class="btn secondary" id="inst-back">← Terug</button>
          <button class="btn" id="inst-next">Volgende →</button>
        </div>
      </div>
    </div>`;
  const content = body.querySelector("#inst-content");
  const back = body.querySelector("#inst-back"), next = body.querySelector("#inst-next");
  function render() {
    body.querySelectorAll(".inst-step").forEach((el,i) => el.style.opacity = i === step ? "1" : ".65");
    back.disabled = step === 0 || step === 4;
    next.textContent = step === 4 ? "Installeren" : step === 5 ? "Opnieuw opstarten" : "Volgende →";
    next.disabled = step === 4;
    const views = [
      () => `<h2>Welkom bij HP OS</h2><p style="margin-top:10px;color:#555">Deze wizard installeert HP OS op je USB-schijf.<br><br>• Lichtgewicht XFCE desktop (Mint-achtig)<br>• Android APK's via Waydroid<br>• Live remote control via je IP-adres<br>• Geoptimaliseerd voor oudere HP-pc's</p>`,
      () => `<h2>Kies je taal</h2><div style="margin-top:14px"><select id="lang"><option>Nederlands</option><option>English</option><option>Deutsch</option><option>Français</option></select></div>`,
      () => `<h2>Kies je schijf</h2><p style="color:#c0392b;margin:8px 0">⚠️ Alle gegevens op de gekozen schijf worden gewist!</p>
        ${disks.map((d,i) => `<div class="disk-item ${d===selDisk?'selected':''}" data-i="${i}">💾 <div><b>${d.name}</b><br><small style="color:#888">${d.dev} · ${d.model}</small></div>${d.usb?'<span class="usb-badge">USB</span>':''}</div>`).join("")}
        <h4 style="margin:12px 0 6px">Installatie type:</h4>
        ${[["usb","USB-schijf wissen & installeren (aanbevolen)"],["erase","Hele schijf wissen & installeren"],["alongside","Naast Windows installeren (dual-boot)"]].map(([v,l]) =>
          `<label class="radio-row"><input type="radio" name="itype" value="${v}" ${v===installType?'checked':''}> ${l}</label>`).join("")}`,
      () => `<h2>Gebruikersaccount</h2><div style="margin-top:14px;display:flex;flex-direction:column;gap:10px">
        <label>Gebruikersnaam:<input type="text" id="u-name" value="hpuser"></label>
        <label>Wachtwoord:<input type="password" id="u-pass" value="••••••••"></label>
        <label>Computernaam:<input type="text" id="u-host" value="hp-os"></label></div>`,
      () => `<h2>Installeren...</h2><div class="progress" style="margin:14px 0"><div id="inst-bar" style="width:0%"></div></div><div class="log" id="inst-log"></div>`,
      () => `<h2>✅ Installatie voltooid!</h2><p style="margin-top:10px;color:#555">HP OS is geïnstalleerd op ${selDisk.dev}.<br><br>📡 Remote control: <b>http://192.168.1.42:8080</b><br>🖥️ VNC in browser: <b>http://192.168.1.42:6080</b><br>📱 Android: open Waydroid en installeer APK's<br><br>Haal de USB eruit en start opnieuw op.</p>`,
    ];
    content.innerHTML = views[step]();
    if (step === 2) {
      content.querySelectorAll(".disk-item").forEach(el => el.onclick = () => { selDisk = disks[+el.dataset.i]; render(); });
      content.querySelectorAll("input[name=itype]").forEach(r => r.onchange = () => installType = r.value);
    }
    if (step === 4) runInstall();
  }
  function runInstall() {
    const bar = content.querySelector("#inst-bar"), log = content.querySelector("#inst-log");
    const items = [["Schijf voorbereiden (partities)...",8],["USB-schijf formatteren (EXT4 + EFI)...",22],
      ["Systeem bestanden kopiëren...",48],["Bootloader installeren (GRUB)...",66],
      ["Gebruiker aanmaken...",74],["Waydroid (Android) instellen...",84],
      ["Remote control activeren...",92],["Drivers & HP-optimalisatie...",97],["Afronden...",100]];
    let i = 0;
    const tick = () => {
      if (i >= items.length) { setTimeout(() => { step = 5; render(); }, 600); return; }
      const [label, pct] = items[i++];
      log.innerHTML += label + "\n"; log.scrollTop = log.scrollHeight;
      bar.style.width = pct + "%";
      setTimeout(tick, 650);
    };
    tick();
  }
  back.onclick = () => { if (step > 0) { step--; render(); } };
  next.onclick = () => {
    if (step === 5) { doShutdown("Opnieuw opstarten..."); return; }
    if (step < 5) { step++; render(); }
  };
  render();
};

/* --- Software --- */
APP_BUILDERS.software = (body) => {
  const apps = [["🌐","Firefox","Browser"],["📧","Thunderbird","E-mail"],["🎬","VLC","Video"],
    ["🎵","Spotify","Muziek"],["💬","WhatsApp","Chat"],["🖼️","GIMP","Foto's"],
    ["📄","LibreOffice","Kantoor"],["🎮","Steam","Games"],["📱","F-Droid","Android apps"],
    ["🔒","Bitwarden","Wachtwoorden"],["📦","Synaptic","Pakketten"],["🗂️","Nextcloud","Cloud"]];
  body.innerHTML = `<h3 style="margin-bottom:10px">🛒 Software Manager</h3>
    <div class="app-grid">${apps.map(([ic,n,c]) => `<div class="app-card"><span class="ic">${ic}</span><b>${n}</b><br><small style="color:#888">${c}</small><br><button class="btn" onclick="this.textContent='✓ Geïnstalleerd';this.disabled=true">Installeren</button></div>`).join("")}</div>`;
};

/* --- Instellingen --- */
APP_BUILDERS.settings = (body) => {
  body.innerHTML = `<h3 style="margin-bottom:12px">⚙️ Instellingen</h3>
    <div class="card"><b>🖼️ Achtergrond</b><div style="display:flex;gap:8px;margin-top:8px">
      ${[1,2,3,4].map(i => `<button class="btn secondary" onclick="cycleWallpaper()">Thema ${i}</button>`).join("")}</div></div>
    <div class="card"><b>📡 Remote Control</b>
      <div class="stat-row"><span>Remote service</span><span class="badge">Actief</span></div>
      <div class="stat-row"><span>Adres</span><code>http://192.168.1.42:8080</code></div>
      <div class="stat-row"><span>VNC wachtwoord</span><span>Geen (alleen lokaal netwerk)</span></div></div>
    <div class="card"><b>📱 Android (Waydroid)</b>
      <div class="stat-row"><span>Waydroid</span><span class="badge">Actief</span></div>
      <div class="stat-row"><span>Android versie</span><span>13</span></div></div>
    <div class="card"><b>💾 Schijf</b>
      <div class="stat-row"><span>USB-HDD 500 GB</span><span>42% gebruikt</span></div>
      <div class="progress" style="margin-top:8px"><div style="width:42%"></div></div></div>`;
};

/* --- Help --- */
APP_BUILDERS.help = (body) => {
  body.innerHTML = `<h3 style="margin-bottom:10px">❓ Help & Docs</h3>
    <div class="card"><b>💿 Installeren</b><p style="color:#555;margin-top:4px">Open <b>HP OS Installeren</b> op het bureaublad. Kies je USB-schijf en klik Installeren. Zie docs/INSTALLER.md</p></div>
    <div class="card"><b>📱 Android APK's</b><p style="color:#555;margin-top:4px">Dubbelklik op een .apk of gebruik de APK Installer. Apps draaien via Waydroid. Zie docs/ANDROID.md</p></div>
    <div class="card"><b>📡 Remote Control</b><p style="color:#555;margin-top:4px">Open http://192.168.1.42:8080 voor live preview, of :6080 voor volledige bediening. Zie docs/REMOTE.md</p></div>
    <div class="card"><b>⬛ Terminal</b><p style="color:#555;margin-top:4px">Probeer: <code>neofetch</code>, <code>ip</code>, <code>help</code></p></div>`;
};

/* --- Computer / Prullenbak --- */
APP_BUILDERS.computer = (body) => {
  body.innerHTML = `<h3 style="margin-bottom:10px">🖥️ Computer — HP Slimline 450-a101nd</h3>
    <div class="stat-row"><span>Model</span><b>HP Slimline 450-a101nd</b></div>
    <div class="stat-row"><span>CPU</span><span>AMD A8-7410 (4 cores) @ 2.10 GHz</span></div>
    <div class="stat-row"><span>RAM</span><span>8 GB DDR3</span></div>
    <div class="stat-row"><span>Schijf</span><span>USB-HDD 500 GB (ST500LM012)</span></div>
    <div class="stat-row"><span>Grafisch</span><span>AMD Radeon R5 (integrated)</span></div>
    <div class="stat-row"><span>Netwerk</span><span>WiFi + Ethernet</span></div>
    <div class="stat-row"><span>OS</span><span>HP OS 1.0 (XFCE)</span></div>`;
};
APP_BUILDERS.trash = (body) => {
  body.innerHTML = `<h3 style="margin-bottom:10px">🗑️ Prullenbak</h3><p style="color:#888">Leeg — geen verwijderde bestanden.</p><button class="btn secondary" style="margin-top:10px" disabled>Prullenbak legen</button>`;
};
function buildGeneric(body, id) { body.innerHTML = `<p>Demo-app: ${id}</p>`; }
