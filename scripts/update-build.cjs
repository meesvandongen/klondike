// Run after Rspeedy. Keep build metadata outside the bundle so unchanged code
// can be reused across GitHub workflow runs.
const fs = require("node:fs");
const { hash } = require("../desktop/updates.cjs");
const { game } = require("../desktop/output/game.json");
const runtime = require("../package.json").devDependencies["@lynx-js/lynxtron"];
const target = game + "-" + process.platform;
const inputs = [runtime, "bridge-v2"];
if (process.platform === "linux") {
  inputs.push(fs.readFileSync("desktop/linux.py", "utf8").replaceAll("\r\n", "\n"));
  if (fs.existsSync("desktop/art")) {
    for (const name of fs.readdirSync("desktop/art").sort()) {
      inputs.push(name, hash(fs.readFileSync("desktop/art/" + name)));
    }
  }
}
const directory = "desktop/output/updates";
fs.mkdirSync(directory, { recursive: true });
const data = fs.readFileSync("desktop/build/main.lynx.bundle");
const metadata = JSON.stringify({
  target,
  host: hash(JSON.stringify(inputs)),
  digest: hash(data),
  run: Number(process.env.GITHUB_RUN_NUMBER || 0),
});
fs.writeFileSync("desktop/output/update.json", metadata);
fs.writeFileSync(directory + "/" + target + ".json", metadata);
fs.writeFileSync(directory + "/" + target + ".bundle", data);
