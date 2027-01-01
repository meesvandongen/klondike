// Search seeds for deals a solver can win, check each win by replaying it through
// the game rules, and write the winning seeds to src/shared/deals.json.
// Takes an hour or more: pnpm run deals
// Finished lists are kept in desktop/output/deals, so a stopped run resumes.
import fs from "node:fs";
import os from "node:os";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { engines, solvers, replay } from "./solvers";

// [list, game, options for newState, deals wanted, solver node limit]
/** @type {[string, string, object, number, number][]} */
export const variants = [
  ["klondike-draw1", "klondike", { draw: 1 }, 900, 60000],
  ["klondike-draw3", "klondike", { draw: 3 }, 900, 60000],
  ["freecell-4", "freecell", { numCells: 4 }, 500, 50000],
  ["freecell-2", "freecell", { numCells: 2 }, 500, 50000],
  ["freecell-1", "freecell", { numCells: 1 }, 400, 50000],
  ["spider-1", "spider", { suits: 1 }, 300, 3000],
  ["spider-2", "spider", { suits: 2 }, 300, 5000],
  ["spider-4", "spider", { suits: 4 }, 150, 15000],
  ["tripeaks-wrap", "tripeaks", { wrap: true }, 500, 200000],
  ["tripeaks-nowrap", "tripeaks", { wrap: false }, 500, 200000],
  ["pyramid-3", "pyramid", { maxCycles: 3 }, 500, 500000],
  ["pyramid-1", "pyramid", { maxCycles: 1 }, 500, 500000],
  ["pyramid-0", "pyramid", { maxCycles: 0 }, 300, 500000],
];

// Returns the solver's effort if this seed is proven winnable, else 0.
export function prove([, game, options, , maxNodes], seed) {
  const deal = () => engines[game].newState({ ...options, seed });
  const result = solvers[game](deal(), maxNodes);
  return result && replay(game, deal(), result.moves) ? result.nodes + 1 : 0;
}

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
