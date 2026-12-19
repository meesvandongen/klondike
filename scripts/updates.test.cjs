const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { hash, updater, verify } = require("../desktop/updates.cjs");

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "klondike-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const build = { target: "klondike-linux", host: "native-v1", digest: hash("installed"), run: 5 };
  const remote = { run: 6, host: build.host, body: "six", signature: "approved" };
  const requests = [];
  async function get(name) {
    requests.push(name);
    if (remote.offline) throw new Error("offline");
    if (name !== "updates.json") {
      assert.equal(name, "klondike-linux.bundle");
      return Buffer.from(remote.corrupt ? "broken" : remote.body);
    }
    const payload = JSON.stringify({
      run: remote.run,
      targets: {
        [remote.target || build.target]: { host: remote.host, digest: hash(remote.body) },
      },
    });
    return Buffer.from(JSON.stringify({ payload, signature: remote.signature }));
  }
  const client = () =>
    updater(dir, build, get, async (signature) => {
      if (signature !== "approved") throw new Error("untrusted signature");
    });
  return { client, remote, requests, build };
}

test("a download applies once at next launch and survives offline restart", async (t) => {
  const { client, remote, requests } = fixture(t);
  const original = client().select("installed");
  await client().check();
  assert.equal(original.path, "installed");
  const trial = client().select("installed");
  assert.equal(fs.readFileSync(trial.path, "utf8"), "six");
  assert.equal(trial.fallback, "installed");
  trial.accept();
  await client().check();
  assert.deepEqual(requests, ["updates.json", "klondike-linux.bundle", "updates.json"]);
  remote.offline = true;
  await assert.rejects(client().check(), /offline/);
  assert.equal(client().select("installed").path, trial.path);
});

test("interrupted trial restores the last healthy version and does not retry it", async (t) => {
  const { client, remote } = fixture(t);
  await client().check();
  const good = client().select("installed");
  good.accept();
  Object.assign(remote, { run: 7, body: "seven" });
  await client().check();
  assert.equal(client().select("installed").fallback, good.path);
  // A crash stops the trial before accept().
  await client().check();
  assert.deepEqual(client().select("installed"), { path: good.path });
  Object.assign(remote, { run: 8, body: "installed" });
  await client().check();
  assert.equal(client().select("installed").path, "installed");
});

test("rejects signatures and hash mismatches before activation", async (t) => {
  const { client, remote, requests } = fixture(t);
  remote.signature = "other";
  await assert.rejects(client().check(), /signature/);
  assert.equal(requests.length, 1);
  Object.assign(remote, { signature: "approved", corrupt: true });
  await assert.rejects(client().check(), /checksum/);
  assert.equal(client().select("installed").path, "installed");
  remote.corrupt = false;
  await client().check();
  const trial = client().select("installed");
  trial.accept();
  fs.writeFileSync(trial.path, "tampered");
  assert.equal(client().select("installed").path, "installed");
});

test("skips other games, incompatible hosts and older releases", async (t) => {
  const { client, remote, requests } = fixture(t);
  remote.target = "hearts-linux";
  await client().check();
  Object.assign(remote, { target: null, host: "native-v2" });
  await client().check();
  Object.assign(remote, { host: "native-v1", run: 4 });
  await client().check();
  assert.deepEqual(requests, Array(3).fill("updates.json"));
});

test("the packaged verifier fails closed on malformed or unrelated envelopes", async () => {
  await assert.rejects(verify({ dsseEnvelope: {} }, Buffer.from("data")), /Missing signature/);
  await assert.rejects(
    verify({ messageSignature: {} }, Buffer.from("data")),
    (e) => e.code !== "MODULE_NOT_FOUND",
  );
});

function nativeFixture(t, platform = "win32") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "native-update-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const target = "klondike-" + platform;
  const build = { target, arch: "x64", host: "host-a", run: 5, digest: hash("installed") };
  const body = Buffer.from("installer");
  const name = "klondike-1.3.6-x64." + (platform === "win32" ? "exe" : "zip");
  const installer = { name, size: body.length, digest: hash(body) };
  const manifest = {
    run: 6,
    targets: { [target]: { host: "host-b", digest: hash("next"), installer } },
  };
  const remote = { body, signature: "approved", offline: false, downloads: 0, checks: 0 };
  const client = () =>
    updater(
      root,
      build,
      async (asset) => {
        assert.equal(asset, "updates.json");
        if (remote.offline) throw new Error("offline");
        return JSON.stringify({ payload: JSON.stringify(manifest), signature: remote.signature });
      },
      async (signature) => {
        remote.checks++;
        if (signature !== "approved") throw new Error("untrusted signature");
      },
      async (asset, file, size) => {
        assert.equal(asset, name);
        assert.equal(size, body.length);
        remote.downloads++;
        fs.writeFileSync(file, remote.body);
      },
    );
  return {
    client,
    remote,
    installer,
    manifest,
    build,
    file: path.join(root, "updates", target, "packages", name),
  };
}

for (const platform of ["win32", "darwin"]) {
  void test(
    platform + " stages once, re-verifies offline and hands off only on restart",
    async (t) => {
      const { client, remote, file, build } = nativeFixture(t, platform);
      await client().check();
      await client().check();
      assert.equal(remote.downloads, 1);
      assert.equal(client().select("installed").path, "installed");
      remote.offline = true;
      const calls = [];
      assert.equal(await client().apply((info) => calls.push(info.file)), true);
      assert.deepEqual(calls, [file]);
      assert.equal(remote.checks, 2);
      build.run = 6;
      build.host = "host-b";
      assert.equal(await client().apply(assert.fail), false);
      assert.equal(fs.existsSync(file), false);
    },
  );
}

void test("refuses other games, architectures, stale versions and unauthenticated installers", async (t) => {
  const { client, remote, installer } = nativeFixture(t);
  const original = installer.name;
  for (const name of [
    "hearts-1.3.6-x64.exe",
    "klondike-1.3.6-arm64.exe",
    "klondike-1.3.5-x64.exe",
    "../" + original,
  ]) {
    installer.name = name;
    await client().check();
  }
  installer.name = original;
  remote.signature = "rejected";
  await assert.rejects(client().check(), /untrusted/);
  assert.equal(remote.downloads, 0);
});

void test("rejects corruption both during download and before handoff", async (t) => {
  const { client, remote, file } = nativeFixture(t);
  const good = remote.body;
  remote.body = Buffer.from("corrupted");
  await assert.rejects(client().check(), /checksum/);
  assert.equal(fs.existsSync(file), false);
  remote.body = good;
  await client().check();
  fs.writeFileSync(file, "corrupted");
  await assert.rejects(client().apply(assert.fail), /checksum/);
});

void test("a failed handoff cannot cause a relaunch loop", async (t) => {
  const { client, remote } = nativeFixture(t);
  await client().check();
  await assert.rejects(
    client().apply(async () => {
      throw new Error("permission denied");
    }),
    /permission/,
  );
  await client().check();
  assert.equal(remote.downloads, 1);
  assert.equal(await client().apply(assert.fail), false);
  assert.equal(client().select("old").path, "old");
});

void test("a newer compatible release supersedes a queued installer", async (t) => {
  const { client, manifest, build } = nativeFixture(t);
  await client().check();
  manifest.run++;
  manifest.targets[build.target] = { host: build.host, digest: build.digest };
  await client().check();
  assert.equal(await client().apply(assert.fail), false);
});
