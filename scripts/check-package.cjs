// Check the exact file clients will request on each native build runner.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { packageName, unpackMac, limit } = require("../desktop/native.cjs");
const { target, arch, run, appId } = require("../desktop/output/update.json");
const { windowOptions } = require("../desktop/output/game.json");
const file = path.join("desktop/release", packageName(target, arch, run));
const size = fs.statSync(file).size;
if (size <= 0 || size > limit) throw new Error("Invalid native package size");
if (process.platform === "darwin") {
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), "check-package-"));
  try {
    unpackMac({ file, run }, { appId, title: windowOptions.title }, stage);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
} else {
  const header = Buffer.alloc(2);
  const fd = fs.openSync(file, "r");
  fs.readSync(fd, header);
  fs.closeSync(fd);
  if (header.toString() !== "MZ") throw new Error("Expected a Windows executable");
}
