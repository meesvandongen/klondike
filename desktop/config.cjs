const fs = require("node:fs");
const games = require("./games.json");
const game = process.env.GAME || "klondike";
if (!Object.hasOwn(games, game)) throw new Error("Unknown game: " + game);
require("../scripts/build-verifier.cjs");
require("../scripts/build-dealer.cjs")("desktop/output/dealer.cjs", "node");
const { appId, ...windowOptions } = games[game];
fs.mkdirSync("desktop/output", { recursive: true });
fs.writeFileSync("desktop/output/game.json", JSON.stringify({ game, windowOptions }));
fs.writeFileSync(
  "electron-builder.yml",
  JSON.stringify({
    appId,
    productName: windowOptions.title,
    directories: { output: "desktop/release" },
    files: [
      "desktop/main.cjs",
      "desktop/updates.cjs",
      "desktop/native.cjs",
      "desktop/output/verifier.cjs",
      "desktop/output/dealer.cjs",
      "desktop/output/update.json",
      "desktop/output/game.json",
      "desktop/build/*.bundle",
    ],
    mac: {
      artifactName: game + "-${version}-${arch}.zip",
      target: "zip",
      icon: "desktop/icons/" + game + "/icon.icns",
    },
    nsis: { artifactName: game + "-${version}-${arch}.exe" },
    win: { target: "nsis", icon: "desktop/icons/" + game + "/icon.ico" },
    linux: {
      extraFiles: [
        { from: "desktop/art", to: "art" },
        { from: "desktop/output/linux-icon.png", to: "output/linux-icon.png" },
        { from: "desktop/linux.py", to: "linux.py" },
      ],
      target: "dir",
      icon: "desktop/icons/" + game + "/icon.png",
    },
  }),
);

// Embed the deck in the bundle so native views never depend on network access.
fs.copyFileSync("desktop/icons/" + game + "/128x128.png", "desktop/output/linux-icon.png");
const artwork = {};
for (const file of fs.readdirSync("desktop/art")) {
  if (!file.endsWith(".png")) continue;
  artwork[file.slice(0, -4)] =
    "data:image/png;base64," + fs.readFileSync("desktop/art/" + file, "base64");
}
fs.writeFileSync("desktop/output/art.json", JSON.stringify(artwork));
