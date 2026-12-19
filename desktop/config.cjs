const fs = require("node:fs");
const games = require("./games.json");
const game = process.env.GAME || "klondike";
if (!Object.hasOwn(games, game)) throw new Error("Unknown game: " + game);
const { appId, ...windowOptions } = games[game];
fs.mkdirSync("desktop/output", { recursive: true });
fs.writeFileSync("desktop/output/game.json", JSON.stringify({ game, windowOptions }));
fs.writeFileSync(
  "electron-builder.yml",
  JSON.stringify({
    appId,
    productName: windowOptions.title,
    directories: { output: "desktop/release" },
    files: ["desktop/main.cjs", "desktop/output/game.json", "desktop/build/*.bundle"],
    mac: { target: "zip", icon: "desktop/icons/" + game + "/icon.icns" },
    win: { target: "nsis", icon: "desktop/icons/" + game + "/icon.ico" },
    linux: {
      extraFiles: [{ from: "desktop/linux.py", to: "linux.py" }],
      target: "dir",
      icon: "desktop/icons/" + game + "/icon.png",
    },
  }),
);
