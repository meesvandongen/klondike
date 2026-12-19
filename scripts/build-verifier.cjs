const path = require("node:path");
// Use the exact components installed alongside the pinned Sigstore client.
require("esbuild").buildSync({
  entryPoints: ["scripts/verifier.cjs"],
  nodePaths: [path.resolve(path.dirname(require.resolve("sigstore")), "../..")],
  outfile: "desktop/output/verifier.cjs",
  bundle: true,
  minify: true,
  platform: "node",
});
