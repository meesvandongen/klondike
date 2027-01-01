// Bundle the deal finder, with the solvers and game rules, for a worker.
module.exports = (outfile, platform) =>
  require("esbuild").buildSync({
    entryPoints: ["desktop/dealer.js"],
    external: ["node:worker_threads"],
    outfile,
    bundle: true,
    minify: true,
    platform,
  });
