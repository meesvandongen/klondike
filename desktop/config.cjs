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
      ...(game === "lettertop" ? ["desktop/WORDLIST-NOTICES.txt"] : []),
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
// The word game has its own artwork, and dictionaries to compile.
const folder = game === "lettertop" ? "word/" : "";
if (folder) require("../scripts/build-words.cjs");
const artwork = {};
for (const file of fs.readdirSync("desktop/art/" + folder)) {
  const type = { ".png": "png", ".jpg": "jpeg" }[file.slice(-4)];
  if (!type) continue;
  artwork[folder + file.slice(0, -4)] =
    `data:image/${type};base64,` + fs.readFileSync("desktop/art/" + folder + file, "base64");
}
fs.writeFileSync("desktop/output/art.json", JSON.stringify(artwork));
// Its typefaces travel inside the bundle, as the pictures do.
if (folder)
  fs.writeFileSync(
    "desktop/output/fonts.css",
    [
      ["Lettertop Head", "font_head.ttf"],
      ["Lettertop Body", "font_body.ttf"],
    ]
      .map(([family, file]) => {
        const data = fs.readFileSync("desktop/art/word/" + file, "base64");
        return `@font-face {\n  font-family: "${family}";\n  src: url("data:font/ttf;base64,${data}");\n}\n`;
      })
      .join(""),
  );
