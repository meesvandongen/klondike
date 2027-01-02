// Build the desktop games for the browser: the same ReactLynx bundle, hosted by
// Lynx for Web. Writes a static site to dist/.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const games = require("../desktop/games.json");

const core = path.dirname(require.resolve("@lynx-js/web-core/package.json"));
fs.rmSync("dist", { recursive: true, force: true });
fs.cpSync(path.join(core, "dist/client_prod/static"), "dist/static", { recursive: true });
for (const file of ["index.html", "host.js", "bridge.js"])
  fs.copyFileSync("web/" + file, "dist/" + file);

require("./build-dealer.cjs")("dist/dealer.js", "browser");

const page = fs.readFileSync("web/game.html", "utf8");
const rspeedy = path.join(
  path.dirname(require.resolve("@lynx-js/rspeedy/package.json")),
  "bin/rspeedy.js",
);
for (const [game, { title }] of Object.entries(games)) {
  const run = (...args) =>
    execFileSync(process.execPath, args, { stdio: "inherit", env: { ...process.env, GAME: game } });
  run("desktop/config.cjs");
  run(rspeedy, "build", "--environment", "web");
  fs.mkdirSync("dist/" + game, { recursive: true });
  fs.copyFileSync("output/bundle/web/main.web.bundle", "dist/" + game + "/main.web.bundle");
  fs.copyFileSync("desktop/icons/" + game + "/128x128.png", "dist/" + game + "/icon.png");
  if (game === "lettertop")
    for (const notice of ["WORDLIST-NOTICES.txt", "art/word/FONT-LICENSES.txt"])
      fs.copyFileSync("desktop/" + notice, "dist/lettertop/" + path.basename(notice));
  fs.writeFileSync(
    "dist/" + game + "/index.html",
    page.replaceAll("{{game}}", game).replaceAll("{{title}}", title),
  );
}
