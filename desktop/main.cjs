const path = require("node:path");
const { app, LynxWindow } = require("lynxtron");
const { windowOptions } = require("./output/game.json");

let mainWindow;
app.on("window-all-closed", () => app.quit());
app.whenReady().then(() => {
  mainWindow = new LynxWindow(windowOptions);
  if (process.env.SOLITAIRE_SMOKE === "1") {
    setTimeout(() => app.exit(1), 30000);
    mainWindow.once("--lynx-error", () => app.exit(1));
    mainWindow.once("ready-to-show", () => setTimeout(() => app.exit(0), 1000));
  }
  mainWindow.show();
  if (!mainWindow.loadFile(path.join(__dirname, "build", "main.lynx.bundle"))) {
    throw new Error("Could not load the Lynx game bundle");
  }
});
