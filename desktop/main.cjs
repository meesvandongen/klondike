const path = require("node:path");
const { app, LynxWindow } = require("lynxtron");
const { game, windowOptions } = require("./output/game.json");

const { updater } = require("./updates.cjs");
const smoke = process.env.SOLITAIRE_SMOKE === "1";
const linux = process.platform === "linux";
let mainWindow;

function fail(...details) {
  console.error("Desktop startup failed", ...details);
  app.exit(1);
}

// Searches for winnable deals on a second thread. The code is read here because
// a worker cannot always load a file from inside the packaged app.
let dealer;
// The startup check also waits for the first fresh deal.
let dealt = () => {};
const firstDeal = new Promise((resolve) => (dealt = resolve));
function findDeal(win, list) {
  if (!dealer) {
    const { Worker } = require("node:worker_threads");
    const code = require("node:fs").readFileSync(
      path.join(__dirname, "output", "dealer.cjs"),
      "utf8",
    );
    dealer = new Worker(code, { eval: true });
    dealer.on("message", (deal) => {
      win.sendGlobalEvent("deal", JSON.stringify(deal));
      dealt();
    });
    // The game still deals from its built-in list.
    dealer.on("error", (error) => {
      if (smoke) fail("Could not find new deals", error.message);
      else console.warn("Could not find new deals", error.message);
    });
    dealer.on("exit", () => (dealer = undefined));
    dealer.unref();
  }
  dealer.postMessage(list);
}

function attachControls(win) {
  const fs = require("node:fs");
  const file = path.join(app.getPath("userData"), game + "-profile.json");
  win.on("-lynx-message", (name, data) => {
    if (name === "loadProfile") {
      if (smoke) return win.sendGlobalEvent("profile", "{}");
      let profile = {};
      try {
        const saved = JSON.parse(fs.readFileSync(file, "utf8"));
        if (saved && typeof saved === "object") profile = saved;
      } catch (error) {
        if (error.code !== "ENOENT") console.warn(error.message);
      }
      win.sendGlobalEvent("profile", JSON.stringify(profile));
    }
    if (name === "findDeal") findDeal(win, data.list);
    if (name === "saveProfile" && !smoke) {
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file + ".tmp", JSON.stringify(data));
        fs.renameSync(file + ".tmp", file);
      } catch (error) {
        console.warn("Could not save preferences", error.message);
      }
    }
  });
  if (linux) return;
  const { Menu } = require("lynxtron");
  const command = (label, accelerator, key) => ({
    label,
    accelerator,
    click: () => win.sendGlobalEvent("command", key),
  });
  const template = game === "lettertop" ? wordMenu(command) : [
    {
      label: "Game",
      submenu: [
        command("New game", "F2", "new"),
        command("Options", "CmdOrCtrl+,", "options"),
        command("Statistics", "CmdOrCtrl+I", "stats"),
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        command("Undo", "CmdOrCtrl+Z", "undo"),
        ...(game === "hearts" ? [] : [command("Hint", "H", "hint")]),
        ...(["klondike", "freecell"].includes(game)
          ? [command("Auto-play", "CmdOrCtrl+A", "auto")]
          : []),
      ],
    },
    {
      label: "View",
      submenu: [
        command("Zoom in", "CmdOrCtrl+=", "in"),
        command("Zoom out", "CmdOrCtrl+-", "out"),
        command("Actual size", "CmdOrCtrl+0", "reset"),
      ],
    },
    {
      label: "Help",
      submenu: [command("How to play", "F1", "help"), command("Back to table", "Escape", "close")],
    },
  ];
  if (process.platform === "darwin") template.unshift({ role: "appMenu" });
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function wordMenu(command) {
  return [
    { label: "Lettertop", submenu: [command("Menu", "CmdOrCtrl+,", "menu"), { role: "quit" }] },
    {
      label: "Word",
      submenu: [
        command("Play", "Enter", "save"),
        command("Recall", "Escape", "close"),
        command("Remove last tile", "Backspace", "back"),
        command("Turn direction", "Space", "turn"),
        command("Shuffle rack", "CmdOrCtrl+R", "shuffle"),
        // Letters type onto the board.
        ...[..."abcdefghijklmnopqrstuvwxyz"].map((letter) =>
          command(letter.toUpperCase(), letter.toUpperCase(), "type" + letter),
        ),
      ],
    },
    { label: "Help", submenu: [command("How to play", "F1", "help")] },
  ];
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
    else if (/^(?:[a-z]+|drop \d+ \d+|hover \d+|at -?\d+ -?\d+)$/.test(line)) win.sendGlobalEvent("command", line);
  });
  win.on("-lynx-message", (name, data) => {
    if (name === "board") host.stdin.write(JSON.stringify(data) + "\n");
  });
}

app.on("window-all-closed", () => app.quit());
app
  .whenReady()
  .then(async () => {
    let updates;
    if (!smoke && app.isPackaged) {
      try {
        const build = require("./output/update.json");
        updates = updater(app.getPath("userData"), build);
        const { install } = require("./native.cjs");
        if (
          await updates.apply((info) =>
            install(info, { appId: build.appId, title: windowOptions.title }),
          )
        ) {
          app.exit(0);
          return;
        }
      } catch (error) {
        console.warn("Could not apply native update", error.message);
      }
    }
    // Lynxtron aborts in NativeWindowLinux unless windowless is set.
    mainWindow = new LynxWindow({ ...windowOptions, windowless: linux });
    attachControls(mainWindow);
    mainWindow.on("receive-lynx-window-error", (_event, type, code, message) => {
      if (smoke) fail(type, code, message);
      else console.error(type, code, message);
    });
    if (smoke) {
      setTimeout(() => fail("Timed out waiting for the game"), 30000);
      // Renderer exceptions can arrive after ready-to-show.
      const finish = async () => {
        // Hearts and Lettertop do not ask for deals.
        if (!["hearts", "lettertop"].includes(game)) await firstDeal;
        setTimeout(() => app.exit(0), 1500);
      };
      if (linux && game === "lettertop") {
        // Start a climb and reach the first duel through the input bridge.
        // "AMULET" stands for the first card of the opening choice, whatever its tier.
        const path = ["Nieuwe klim", "Op weg!", "AMULET", "Kies dit pad", "SPEEL"];
        const matches = (layer) =>
          layer.text === path[stage] || (path[stage] === "AMULET" && String(layer.text).endsWith("AMULET"));
        let stage = 0;
        mainWindow.on("-lynx-message", (name, board) => {
          if (name !== "board" || stage >= path.length) return;
          const item = board.layers.find((layer) => matches(layer) && layer.id != null);
          const shown = board.layers.some(matches);
          if (stage === path.length - 1 && shown) {
            stage++;
            void finish();
          } else if (item) {
            stage++;
            mainWindow.sendGlobalEvent("solitaireTap", item.id);
          }
        });
      } else if (linux) {
        let stage = 0;
        mainWindow.on("-lynx-message", (name, board) => {
          if (name !== "board" || !board.layers.length) return;
          const item = (label) => board.layers.find((layer) => layer.text === label);
          if (stage === 0) {
            stage++;
            mainWindow.sendGlobalEvent("command", "options");
          } else if (stage === 1 && item("Hard")) {
            stage++;
            mainWindow.sendGlobalEvent("solitaireTap", item("Hard").id);
          } else if (stage === 2 && item("Save & deal")) {
            stage++;
            mainWindow.sendGlobalEvent("solitaireTap", item("Save & deal").id);
          } else if (stage === 3 && item("HARD")) {
            stage++;
            mainWindow.sendGlobalEvent("solitaireTap", board.newGame);
          } else if (stage === 4 && item("HARD")) {
            stage++;
            void finish();
          }
        });
      } else
        mainWindow.on("-lynx-message", (name) => {
          if (name === "tableReady") void finish();
        });
    } else if (linux) attachLinuxDisplay(mainWindow);
    if (!linux) mainWindow.show();
    const installed = path.join(__dirname, "build", "main.lynx.bundle");
    if (smoke || !app.isPackaged) {
      if (!mainWindow.loadFile(installed)) fail("Could not load the Lynx game bundle");
      return;
    }
    let selected = { path: installed };
    try {
      if (updates) selected = updates.select(installed);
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
    function onReady(name) {
      if (name !== "tableReady") return;
      mainWindow.off("-lynx-message", onReady);
      ready();
    }
    mainWindow.on("-lynx-message", onReady);
    try {
      if (!mainWindow.loadFile(selected.path)) rollback();
    } catch {
      rollback();
    }
  })
  .catch(fail);
