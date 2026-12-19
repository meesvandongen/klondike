const fs = require("node:fs");
const { hash, verify } = require("../desktop/updates.cjs");
const { packageName, checksum, limit } = require("../desktop/native.cjs");
const games = require("../desktop/games.json");

async function publish() {
  const run = Number(process.env.GITHUB_RUN_NUMBER);
  const commit = process.env.GITHUB_SHA;
  const targets = {};
  fs.mkdirSync("distribution", { recursive: true });
  for (const game of Object.keys(games)) {
    for (const platform of ["linux", "darwin", "win32"]) {
      const target = game + "-" + platform;
      const base = "incoming/" + target;
      const meta = JSON.parse(fs.readFileSync(base + ".json", "utf8"));
      const data = fs.readFileSync(base + ".bundle");
      if (meta.target !== target || meta.run !== run || meta.digest !== hash(data)) {
        throw new Error("Invalid build artifact: " + target);
      }
      targets[target] = { host: meta.host, digest: meta.digest };
      if (platform !== "linux") {
        const name = packageName(target, meta.arch, run);
        if (!name || meta.appId !== games[game].appId)
          throw new Error("Invalid installer metadata: " + target);
        const file = "installers/" + name;
        const size = fs.statSync(file).size;
        if (!size || size > limit) throw new Error("Invalid installer size: " + name);
        targets[target].installer = { name, size, digest: await checksum(file) };
      }
      fs.copyFileSync(base + ".bundle", "distribution/" + target + ".bundle");
    }
  }
  const payload = JSON.stringify({ run, commit, targets });
  if (process.argv.includes("--check")) return;
  if (process.env.GITHUB_REF !== "refs/heads/main" || process.env.GITHUB_EVENT_NAME !== "push") {
    throw new Error("Only main pushes may sign releases");
  }
  const data = Buffer.from(payload);
  const signature = await require("sigstore").sign(data, { timeout: 30000 });
  // Verify with the same offline roots and workflow policy shipped to clients.
  await verify(signature, data);
  fs.writeFileSync("distribution/updates.json", JSON.stringify({ payload, signature }));
}

publish().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
