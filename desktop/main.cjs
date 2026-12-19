const path = require("node:path");
const { app, LynxWindow } = require("lynxtron");
const { windowOptions } = require("./output/game.json");

const { updater } = require("./updates.cjs");
const smoke = process.env.SOLITAIRE_SMOKE === "1";
const linux = process.platform === "linux";
let mainWindow;

function fail(...details) {
  console.error("Desktop startup failed", ...details);
  app.exit(1);
}

function attachLinuxDisplay(win) {
  const { spawn, spawnSync } = require("node:child_process");
  const { createInterface } = require("node:readline");
  const script = path.join(app.isPackaged ? path.dirname(process.execPath) : __dirname, "linux.py");
  const systemTk =
    spawnSync("/usr/bin/python3", ["-I", "-c", "import tkinter; from PIL import ImageTk"])
      .status === 0;
  const host = spawn(
    systemTk ? "/usr/bin/python3" : "python3",
    ["-I", script, String(windowOptions.width), String(windowOptions.height)],
    {
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  host.once("error", fail);
  host.once("exit", (code) => {
    if (code === 0) app.quit();
    else fail("Linux display requires Python 3, Tk, Pillow with ImageTk and a graphical session.");
  });
  host.stdin.on("error", (err) => {
    if (err.code !== "EPIPE") fail(err);
  });
  createInterface({ input: host.stdout }).on("line", (line) => {
    if (/^\d+$/.test(line)) win.sendGlobalEvent("solitaireTap", Number(line));
  });
  win.on("-lynx-message", (name, data) => {
    if (name === "board") host.stdin.write(JSON.stringify(data) + "\n");
  });
}

app.on("window-all-closed", () => app.quit());
app
  .whenReady()
  .then(() => {
    // Lynxtron aborts in NativeWindowLinux unless windowless is set.
    mainWindow = new LynxWindow({ ...windowOptions, windowless: linux });
    mainWindow.on("receive-lynx-window-error", (_event, type, code, message) => {
      if (smoke) fail(type, code, message);
      else console.error(type, code, message);
    });
    if (smoke) {
      setTimeout(() => fail("Timed out waiting for the game"), 30000);
      // Renderer exceptions can arrive after ready-to-show.
      const finish = () => setTimeout(() => app.exit(0), 1500);
      if (linux) {
        let restarted = false;
        mainWindow.on("-lynx-message", (name, board) => {
          if (name !== "board" || !board.layers.length) return;
          if (restarted) return finish();
          restarted = true;
          mainWindow.sendGlobalEvent("solitaireTap", board.newGame);
        });
      } else mainWindow.once("ready-to-show", finish);
    } else if (linux) attachLinuxDisplay(mainWindow);
    if (!linux) mainWindow.show();
    const installed = path.join(__dirname, "build", "main.lynx.bundle");
    if (smoke || !app.isPackaged) {
      if (!mainWindow.loadFile(installed)) fail("Could not load the Lynx game bundle");
      return;
    }
    let updates;
    let selected = { path: installed };
    try {
      updates = updater(app.getPath("userData"), require("./output/update.json"));
      selected = updates.select(installed);
    } catch (error) {
      console.warn("Update cache unavailable", error.message);
    }
    // Never block a deal on network access or replace a game in progress.
    function schedule() {
      if (!updates) return;
      async function poll() {
        try {
          await updates.check();
        } catch (error) {
          console.warn("Could not check for updates", error.message);
        }
        setTimeout(poll, 30 * 60 * 1000).unref();
      }
      void poll();
    }
    if (!selected.accept) {
      if (!mainWindow.loadFile(selected.path)) fail("Could not load the Lynx game bundle");
      schedule();
      return;
    }
    let settled = false;
    function finish(ok) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      mainWindow.off("receive-lynx-window-error", rollback);
      if (ok) {
        try {
          selected.accept();
        } catch (error) {
          console.warn(error.message);
        }
      } else if (!mainWindow.loadFile(selected.fallback)) {
        fail("Could not restore the previous game");
      }
      schedule();
    }
    const rollback = () => finish(false);
    const deadline = setTimeout(rollback, 30000);
    mainWindow.once("receive-lynx-window-error", rollback);
    const ready = () => setTimeout(() => finish(true), 5000);
    if (linux) mainWindow.once("-lynx-message", ready);
    else mainWindow.once("ready-to-show", ready);
    try {
      if (!mainWindow.loadFile(selected.path)) rollback();
    } catch {
      rollback();
    }
  })
  .catch(fail);
