// Run after Rspeedy. Keep build metadata outside the bundle so unchanged code
// can be reused across GitHub workflow runs.
const fs = require("node:fs");
const { hash } = require("../desktop/updates.cjs");
const { game } = require("../desktop/output/game.json");
const runtime = require("../package.json").devDependencies["@lynx-js/lynxtron"];
const target = game + "-" + process.platform;
const inputs = [
  runtime,
  process.arch,
  require("../package.json").devDependencies["@lynx-js/lynxtron-builder"],
];
for (const name of [
  "main.cjs",
  "updates.cjs",
  "native.cjs",
  "config.cjs",
  "output/verifier.cjs",
  "output/dealer.cjs",
  "output/game.json",
]) {
  inputs.push(name, hash(fs.readFileSync("desktop/" + name, "utf8").replaceAll("\r\n", "\n")));
}
const icon =
  process.platform === "darwin"
    ? "icon.icns"
    : process.platform === "win32"
      ? "icon.ico"
      : "icon.png";
inputs.push(hash(fs.readFileSync("desktop/icons/" + game + "/" + icon)));
if (process.platform === "linux") {
  inputs.push(fs.readFileSync("desktop/linux.py", "utf8").replaceAll("\r\n", "\n"));
  if (fs.existsSync("desktop/art")) {
    for (const name of fs.readdirSync("desktop/art", { recursive: true }).sort()) {
      if (/\.(png|jpg|ttf)$/.test(name)) inputs.push(name, hash(fs.readFileSync("desktop/art/" + name)));
    }
  }
}
const directory = "desktop/output/updates";
fs.mkdirSync(directory, { recursive: true });
const data = fs.readFileSync("desktop/build/main.lynx.bundle");
const metadata = JSON.stringify({
  target,
  arch: process.arch,
  appId: require("../desktop/games.json")[game].appId,
  host: hash(JSON.stringify(inputs)),
  digest: hash(data),
  run: Number(process.env.GITHUB_RUN_NUMBER || 0),
});
fs.writeFileSync("desktop/output/update.json", metadata);
fs.writeFileSync(directory + "/" + target + ".json", metadata);
fs.writeFileSync(directory + "/" + target + ".bundle", data);
