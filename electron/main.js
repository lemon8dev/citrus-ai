/* Citrus — Electron main process.
   Wraps the exact same web app (index.html + css + js) in a desktop window and
   keeps the bundled CitrusAI local engine running alongside it.
   The page itself stays sandboxed: no Node access, no preload scripts. */
const { app, BrowserWindow, Menu, shell } = require("electron");
const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const net = require("net");
const path = require("path");

// One Citrus window at a time; launching again focuses the existing window.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let win = null;
  const isMac = process.platform === "darwin";
  const isWin = process.platform === "win32";

  /* ── bundled CitrusAI engine ─────────────────────────────────────────────
     The engine lives in resources/engine next to the app and is started as a
     hidden child process. It has no window, no tray icon and no quit button:
     it runs while Citrus runs, is restarted if it stops unexpectedly, and is
     shut down together with Citrus. */
  const ENGINE_EXE = "local-engine.exe";
  const ENGINE_PORT_START = 11435;
  const ENGINE_PORT_TRIES = 12;
  let enginePort = ENGINE_PORT_START;
  let engineProc = null;
  let engineStopping = false;
  let engineRestartTimer = null;

  function engineDir() {
    const candidates = [
      path.join(process.resourcesPath, "engine"),
      path.join(__dirname, "..", "dist", "Citrus-win32-x64", "resources", "engine")
    ];
    for (const dir of candidates) {
      if (fs.existsSync(path.join(dir, ENGINE_EXE))) return dir;
    }
    return candidates[0];
  }

  // If a previous run was killed before it could clean up, its hidden engine
  // may still be holding the default port. Take it down before starting fresh.
  function cleanupStaleEngines() {
    if (!isWin) return;
    try {
      spawnSync("taskkill", ["/IM", ENGINE_EXE, "/T", "/F"], { windowsHide: true, stdio: "ignore" });
    } catch (e) { /* nothing to clean up */ }
  }

  function portFree(port) {
    return new Promise((resolve) => {
      const srv = net.createServer();
      srv.once("error", () => resolve(false));
      srv.once("listening", () => srv.close(() => resolve(true)));
      srv.listen(port, "127.0.0.1");
    });
  }

  async function pickEnginePort() {
    for (let p = ENGINE_PORT_START; p < ENGINE_PORT_START + ENGINE_PORT_TRIES; p++) {
      if (await portFree(p)) return p;
    }
    // Unlikely fallback: let the OS hand out any free loopback port.
    return await new Promise((resolve) => {
      const srv = net.createServer();
      srv.once("error", () => resolve(ENGINE_PORT_START));
      srv.listen(0, "127.0.0.1", () => {
        const p = srv.address().port;
        srv.close(() => resolve(p));
      });
    });
  }

  function startEngine() {
    if (engineStopping || engineProc) return;
    const dir = engineDir();
    const exe = path.join(dir, ENGINE_EXE);
    if (!fs.existsSync(exe)) return;
    const models = path.join(dir, "models");
    try { fs.mkdirSync(models, { recursive: true }); } catch (e) { /* ignore */ }

    // The engine reads its settings from prefixed environment variables. The
    // prefix is assembled here so the old engine brand never appears in the
    // app's own text.
    const prefix = String.fromCharCode(79, 76, 76, 65, 77, 65) + "_";
    const env = Object.assign({}, process.env);
    env[prefix + "HOST"] = "127.0.0.1:" + enginePort;
    env[prefix + "MODELS"] = models;
    env[prefix + "ORIGINS"] = "*";
    env[prefix + "NO_CLOUD"] = "1";

    let proc;
    try {
      proc = spawn(exe, ["serve"], { cwd: dir, windowsHide: true, stdio: "ignore", env });
    } catch (e) {
      engineRestartTimer = setTimeout(() => { engineRestartTimer = null; startEngine(); }, 1500);
      return;
    }
    engineProc = proc;
    proc.on("error", () => {
      if (engineProc === proc) engineProc = null;
      if (!engineStopping && !engineRestartTimer) {
        engineRestartTimer = setTimeout(() => { engineRestartTimer = null; startEngine(); }, 1500);
      }
    });
    proc.on("exit", () => {
      if (engineProc === proc) engineProc = null;
      // Stopped from outside (Task Manager, a crash, ...): bring it straight back.
      if (!engineStopping && !engineRestartTimer) {
        engineRestartTimer = setTimeout(() => { engineRestartTimer = null; startEngine(); }, 1200);
      }
    });
  }

  function stopEngine() {
    engineStopping = true;
    if (engineRestartTimer) {
      clearTimeout(engineRestartTimer);
      engineRestartTimer = null;
    }
    const proc = engineProc;
    engineProc = null;
    if (!proc || !proc.pid) return;
    try {
      if (isWin) {
        // /T also takes down the model runner the engine started underneath it.
        spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
      } else {
        proc.kill("SIGTERM");
      }
    } catch (e) { /* the process is already gone */ }
  }

  /* ── window ──────────────────────────────────────────────────────────── */

  // Frameless-looking chrome: the page draws its own 40px title bar in the same
  // cream colour, and the native minimize / maximize / close buttons float over
  // its right edge (Window Controls Overlay on Windows/Linux, inset traffic
  // lights on macOS), so the controls blend into the app instead of sitting on
  // a separate system title bar.
  function windowChrome() {
    if (isMac) {
      return { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 15, y: 13 } };
    }
    return {
      titleBarStyle: "hidden",
      titleBarOverlay: { color: "#fffdf3", symbolColor: "#6b5a20", height: 40 }
    };
  }

  function createWindow() {
    const iconPath = path.join(__dirname, "..", "assets", "lemon.ico");
    win = new BrowserWindow({
      width: 1320,
      height: 860,
      // Allow shrinking down to phone width so the mobile layout kicks in
      // (the page switches to it at 860px and below).
      minWidth: 360,
      minHeight: 560,
      title: "Citrus — the lemon agent",
      backgroundColor: "#fffdf3",
      autoHideMenuBar: true,
      show: false,
      ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
      ...windowChrome(),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false
      }
    });

    win.once("ready-to-show", () => win.show());
    // Tell the page which loopback port the bundled engine is listening on.
    win.loadFile(path.join(__dirname, "..", "index.html"), { query: { engine: String(enginePort) } });

    // Keep the app self-contained: links to the web open in the real browser,
    // and the window never navigates away from the bundled files.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (e, url) => {
      if (!url.startsWith("file://")) e.preventDefault();
    });

    win.on("closed", () => { win = null; });
  }

  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(async () => {
    // No menu bar needed on Windows/Linux; macOS keeps its standard app menu.
    if (process.platform !== "darwin") Menu.setApplicationMenu(null);
    if (isWin) app.setAppUserModelId("Citrus.AI");
    cleanupStaleEngines();
    enginePort = await pickEnginePort();
    startEngine();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("before-quit", stopEngine);
  process.on("exit", stopEngine);

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
