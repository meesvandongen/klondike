// Only the authenticated release manifest supplies package hashes. Paths and
// installer arguments are derived locally, never interpreted from release text.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { createHash, randomUUID } = require("node:crypto");
const { pipeline } = require("node:stream/promises");

const limit = 512 * 1024 * 1024;

function packageName(target, arch, run) {
  const match = /^([a-z]+)-(win32|darwin)$/.exec(target);
  if (!match || !["arm64", "x64"].includes(arch) || !Number.isSafeInteger(run) || run <= 0) return;
  return match[1] + "-1.3." + run + "-" + arch + (match[2] === "win32" ? ".exe" : ".zip");
}

async function checksum(file) {
  const digest = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) digest.update(chunk);
  return digest.digest("hex");
}

async function downloadPackage(name, file, size) {
  const response = await fetch(
    "https://github.com/meesvandongen/klondike/releases/latest/download/" + name,
    {
      signal: AbortSignal.timeout(15 * 60 * 1000),
    },
  );
  if (!response.ok || !response.url.startsWith("https://"))
    throw new Error("Installer unavailable");
  await pipeline(
    response.body,
    async function* (source) {
      let bytes = 0;
      for await (const chunk of source) {
        bytes += chunk.length;
        if (bytes > size) throw new Error("Oversized installer");
        yield chunk;
      }
    },
    fs.createWriteStream(file, { flags: "wx", mode: 0o600 }),
  );
}

function nativeCache(root, build, authenticate, download = downloadPackage) {
  const dir = path.join(root, "updates", build.target, "packages");
  function describe(payload) {
    const { run, targets } = JSON.parse(payload);
    const entry = targets?.[build.target];
    const pkg = entry?.installer;
    const name = packageName(build.target, build.arch, run);
    if (
      !name ||
      run <= build.run ||
      !entry?.host ||
      entry.host === build.host ||
      pkg?.name !== name ||
      !Number.isSafeInteger(pkg.size) ||
      pkg.size <= 0 ||
      pkg.size > limit ||
      !/^[a-f0-9]{64}$/.test(pkg.digest)
    )
      return;
    return { ...pkg, run, file: path.join(dir, name) };
  }
  async function validate(info) {
    if (fs.lstatSync(info.file).size !== info.size || (await checksum(info.file)) !== info.digest)
      throw new Error("Installer checksum mismatch");
  }
  async function stage(envelope) {
    const info = describe(envelope.payload);
    if (!info) return false;
    await authenticate(envelope.signature, Buffer.from(envelope.payload));
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const temp = info.file + "." + randomUUID();
    try {
      await download(info.name, temp, info.size);
      await validate({ ...info, file: temp });
      fs.renameSync(temp, info.file);
      return true;
    } finally {
      fs.rmSync(temp, { force: true });
    }
  }
  async function prepare(envelope, highest) {
    const info = describe(envelope.payload);
    if (!info || info.run !== highest) throw new Error("Stale installer");
    await authenticate(envelope.signature, Buffer.from(envelope.payload));
    await validate(info);
    return info;
  }
  function clean(keep) {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const run = Number(name.split("-1.3.")[1]?.split("-")[0]);
      const base = packageName(build.target, build.arch, run);
      if (
        base &&
        run <= keep &&
        (name === base ||
          (name.startsWith(base + ".") && /^[a-f0-9-]{36}$/.test(name.slice(base.length + 1))))
      )
        fs.rmSync(path.join(dir, name), { force: true });
    }
  }
  return { stage, prepare, clean };
}

// Keep the old app on the same volume until Launch Services accepts its replacement.
const swap = `
set -eu
while kill -0 "$1" 2>/dev/null; do sleep 0.2; done
if ! /bin/mv "$2" "$3/previous.app"; then /usr/bin/open "$2"; exit 1; fi
if /bin/mv "$4" "$2" && /usr/bin/open "$2"; then
  /bin/rm -rf "$3"
else
  if [ -e "$2" ]; then /bin/mv "$2" "$3/failed.app"; fi
  /bin/mv "$3/previous.app" "$2"
  /usr/bin/open "$2"
fi
`;

function detach(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      detached: true,
      stdio: "ignore",
      cwd: path.dirname(program),
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

function unpackMac(info, identity, stage) {
  execFileSync("/usr/bin/ditto", ["-x", "-k", info.file, stage]);
  const replacement = path.join(stage, identity.title + ".app");
  const plist = path.join(replacement, "Contents", "Info.plist");
  const read = (key) =>
    execFileSync("/usr/libexec/PlistBuddy", ["-c", "Print :" + key, plist], {
      encoding: "utf8",
    }).trim();
  if (
    read("CFBundleIdentifier") !== identity.appId ||
    read("CFBundleShortVersionString") !== "1.3." + info.run
  )
    throw new Error("Unexpected application identity");
  return replacement;
}

async function install(info, identity) {
  if (process.platform === "win32") {
    // Lynxtron Builder uses one-click NSIS. Preserve user data and relaunch.
    return detach(info.file, ["/S", "--updated", "--force-run"]);
  }
  if (process.platform !== "darwin") throw new Error("Unsupported platform");
  const current = path.resolve(process.execPath, "../../..");
  if (!current.endsWith(".app") || current.includes("/AppTranslocation/"))
    throw new Error("Move the application to a writable Applications folder first");
  const stage = fs.mkdtempSync(path.join(path.dirname(current), ".solitaire-"));
  try {
    const replacement = unpackMac(info, identity, stage);
    await detach("/bin/sh", [
      "-c",
      swap,
      "update",
      String(process.pid),
      current,
      stage,
      replacement,
    ]);
  } catch (error) {
    fs.rmSync(stage, { recursive: true, force: true });
    throw error;
  }
}
module.exports = { unpackMac, packageName, checksum, nativeCache, install, limit };
