const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");

const channel = "https://github.com/meesvandongen/klondike/releases/latest/download/";
const maxBundle = 16 * 1024 * 1024;
const hash = (data) => createHash("sha256").update(data).digest("hex");
const isDigest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

async function download(name, limit) {
  const response = await fetch(channel + name, {
    signal: AbortSignal.timeout(30000),
    headers: { "Cache-Control": "no-cache" },
  });
  if (!response.ok || !response.url.startsWith("https://")) {
    throw new Error("Update download returned " + response.status);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw new Error("Update exceeds size limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function verify(signature, payload) {
  // Detached message signatures only. A DSSE envelope would sign its own payload.
  if (!signature?.messageSignature || signature.dsseEnvelope) throw new Error("Missing signature");
  require("./output/verifier.cjs")(signature, payload);
}

function write(file, data) {
  const temp = file + "." + randomUUID();
  fs.writeFileSync(temp, data, { mode: 0o600 });
  fs.renameSync(temp, file);
}

function updater(root, build, get = download, authenticate = verify, downloadPackage) {
  const native = require("./native.cjs").nativeCache(root, build, authenticate, downloadPackage);
  const dir = path.join(root, "updates", build.target, build.host);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const pointer = path.join(dir, "current.json");
  const file = (digest) => path.join(dir, digest + ".lynx.bundle");
  const read = () => {
    try {
      const state = JSON.parse(fs.readFileSync(pointer, "utf8"));
      if (Number.isSafeInteger(state.highest) && state.highest >= build.run) return state;
    } catch (error) {
      if (error.code !== "ENOENT") console.warn("Ignoring unreadable update cache", error.message);
    }
    return { highest: build.run };
  };
  const save = (state) => write(pointer, JSON.stringify(state));
  function valid(digest) {
    if (!isDigest(digest)) return false;
    try {
      return hash(fs.readFileSync(file(digest))) === digest;
    } catch {
      return false;
    }
  }

  function select(installed) {
    const state = read();
    const previous = valid(state.active) ? file(state.active) : installed;
    const trial = state.pending;
    if (!trial) return { path: previous };
    // Consume the trial before loading it. Even a process crash leaves the previous game intact.
    delete state.pending;
    save(state);
    if (!valid(trial)) return { path: previous };
    return {
      path: file(trial),
      fallback: previous,
      accept() {
        const latest = read();
        if (latest.highest === state.highest) save({ ...latest, active: trial });
      },
    };
  }

  async function check() {
    const { payload, signature } = JSON.parse(await get("updates.json", 128 * 1024));
    if (typeof payload !== "string") throw new Error("Invalid update manifest");
    const { run, targets } = JSON.parse(payload);
    const state = read();
    if (!Number.isSafeInteger(run) || run <= state.highest) return;
    const entry = targets?.[build.target];
    if (!isDigest(entry?.digest)) return;
    if (entry.host !== build.host) {
      const envelope = { payload, signature };
      if (!(await native.stage(envelope))) return;
      const latest = read();
      if (run > latest.highest) save({ highest: run, active: latest.active, installer: envelope });
      return;
    }
    await authenticate(signature, Buffer.from(payload));
    const { digest } = entry;
    if (digest !== build.digest && !valid(digest)) {
      const data = await get(build.target + ".bundle", maxBundle);
      if (hash(data) !== digest) throw new Error("Bundle checksum mismatch");
      write(file(digest), data);
    }
    const latest = read();
    if (run <= latest.highest) return;
    // A code revert can deliberately restore the original installed bundle.
    const active = digest === build.digest ? undefined : latest.active;
    const pending = digest === build.digest || digest === active ? undefined : digest;
    save({ highest: run, active, pending });
    for (const name of fs.readdirSync(dir)) {
      const key = name.split(".")[0];
      if (isDigest(key) && name === key + ".lynx.bundle" && key !== active && key !== pending) {
        fs.rmSync(file(key), { force: true });
      }
    }
  }
  async function apply(install) {
    const state = read();
    native.clean(state.installer ? state.highest - 1 : state.highest);
    if (!state.installer) return false;
    const info = await native.prepare(state.installer, state.highest);
    // Consume once before handoff so an OS refusal cannot create a restart loop.
    const latest = read();
    if (latest.highest !== info.run || !latest.installer) return false;
    delete latest.installer;
    save(latest);
    await install(info);
    return true;
  }
  return { check, select, apply };
}

module.exports = { hash, updater, verify };
