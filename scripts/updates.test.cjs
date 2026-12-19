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
