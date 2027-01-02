// Search seeds for deals a solver can win, check each win by replaying it through
// the game rules, and write the winning seeds to src/shared/deals.json.
// Takes an hour or more: pnpm run deals
// Finished lists are kept in desktop/output/deals, so a stopped run resumes.
import fs from "node:fs";
import os from "node:os";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { variants, prove } from "../src/shared/winnable";

const CHUNK = 10;

async function find(variant, workers) {
  const wanted = variant[3];
  const chunks = [];
  let next = 0;
  let done = 0; // chunks finished with no gap before them
  let solved = 0;
  await Promise.all(
    workers.map(
      (worker) =>
        new Promise((resolve) => {
          const ask = () => {
            if (solved >= wanted) {
              worker.removeAllListeners("message");
              return resolve();
            }
            worker.postMessage({ name: variant[0], index: next, first: next++ * CHUNK + 1 });
          };
          worker.on("message", ({ index, found }) => {
            chunks[index] = found;
            while (chunks[done]) solved += chunks[done++].length;
            ask();
          });
          ask();
        }),
    ),
  );
  // The first `wanted` winners in seed order, however the workers were scheduled.
  return chunks.slice(0, done).flat().slice(0, wanted);
}

async function main() {
  const cache = "desktop/output/deals/";
  fs.mkdirSync(cache, { recursive: true });
  const lists = {};
  for (const variant of variants) {
    const name = variant[0];
    const game = variant[1];
    const started = Date.now();
    const file = `${cache}${name}.json`;
    let found;
    if (fs.existsSync(file)) found = JSON.parse(fs.readFileSync(file, "utf8"));
    else {
      // Fresh workers free each list's memory. Four suits needs far more of it.
      const count = name === "spider-4" ? 2 : os.cpus().length;
      const workers = Array.from({ length: count }, () => new Worker(__filename));
      found = await find(variant, workers);
      for (const worker of workers) await worker.terminate();
      fs.writeFileSync(file, JSON.stringify(found));
    }
    if (game === "klondike") {
      // Grade by how hard the solver had to work.
      found.sort((a, b) => a[1] - b[1]);
      for (const [i, level] of ["easy", "medium", "hard"].entries())
        lists[name + "-" + level] = found
          .slice((i * found.length) / 3, ((i + 1) * found.length) / 3)
          .map(([seed]) => seed)
          .sort((a, b) => a - b);
    } else lists[name] = found.map(([seed]) => seed);
    console.log(name, found.length, "deals,", Math.round((Date.now() - started) / 1000) + "s");
  }
  const rows = Object.entries(lists).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  fs.writeFileSync("src/shared/deals.json", `{\n${rows.join(",\n")}\n}\n`);
}

if (!isMainThread)
  parentPort.on("message", ({ name, index, first }) => {
    const variant = variants.find((v) => v[0] === name);
    const found = [];
    for (let seed = first; seed < first + CHUNK; seed++) {
      const nodes = prove(variant, seed);
      if (nodes) found.push([seed, nodes]);
    }
    parentPort.postMessage({ index, found });
  });
else if (process.argv[1] === __filename) void main();
